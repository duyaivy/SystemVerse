import type {
  LoadBalancerAlgorithm,
  LoadBalancerTarget,
  LoadBalancingStrategy,
  NodeId,
  SeededRandomSource,
} from "@/engine/types";

export interface RingPoint {
  readonly hash: number;
  readonly nodeId: NodeId;
  readonly vnodeIndex: number;
}

export interface RedistributionReport {
  readonly totalKeys: number;
  readonly movedKeys: number;
  readonly movedFraction: number;
  readonly expectedTheoreticalFraction: number;
}

/**
 * Deterministic 32-bit FNV-1a hash followed by Murmur3 fmix32 finalizer so
 * sequential short strings (e.g. "shard-a#v0", "tenant-key:1") diffuse uniformly
 * around the 32-bit consistent hash ring without low-entropy clustering.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Deterministic Consistent Hashing ring with configurable virtual nodes (vnodes).
 */
export class ConsistentHashRing {
  private readonly points: RingPoint[] = [];
  private readonly nodeIds = new Set<NodeId>();
  private readonly virtualNodes: number;

  constructor(virtualNodes = 32, initialNodes: ReadonlyArray<NodeId> = []) {
    this.virtualNodes = Math.max(1, Math.floor(virtualNodes));
    for (const nodeId of initialNodes) {
      this.addNode(nodeId);
    }
  }

  public get nodes(): ReadonlyArray<NodeId> {
    return Array.from(this.nodeIds).sort();
  }

  public get ringPoints(): ReadonlyArray<RingPoint> {
    return this.points;
  }

  public addNode(nodeId: NodeId): void {
    if (this.nodeIds.has(nodeId)) return;
    this.nodeIds.add(nodeId);
    for (let v = 0; v < this.virtualNodes; v += 1) {
      this.points.push({
        hash: fnv1a32(`${nodeId}#v${v}`),
        nodeId,
        vnodeIndex: v,
      });
    }
    this.points.sort(
      (a, b) =>
        a.hash - b.hash || (a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0),
    );
  }

  public removeNode(nodeId: NodeId): void {
    if (!this.nodeIds.delete(nodeId)) return;
    let writeIdx = 0;
    for (let i = 0; i < this.points.length; i += 1) {
      const point = this.points[i];
      if (point && point.nodeId !== nodeId) {
        this.points[writeIdx] = point;
        writeIdx += 1;
      }
    }
    this.points.length = writeIdx;
  }

  public getNodeForKey(key: string): NodeId | undefined {
    if (this.points.length === 0) return undefined;
    const keyHash = fnv1a32(key);

    let lo = 0;
    let hi = this.points.length - 1;
    let foundIdx = 0;

    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const midPoint = this.points[mid];
      if (!midPoint) break;
      if (midPoint.hash >= keyHash) {
        foundIdx = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }

    return this.points[foundIdx]?.nodeId;
  }

  public measureKeyDistribution(keys: ReadonlyArray<string>): Readonly<Record<NodeId, number>> {
    const counts: Record<NodeId, number> = {};
    for (const nodeId of this.nodeIds) {
      counts[nodeId] = 0;
    }
    for (const key of keys) {
      const owner = this.getNodeForKey(key);
      if (owner !== undefined) {
        counts[owner] = (counts[owner] ?? 0) + 1;
      }
    }
    return counts;
  }

  public static compareRedistribution(
    beforeNodes: ReadonlyArray<NodeId>,
    afterNodes: ReadonlyArray<NodeId>,
    keys: ReadonlyArray<string>,
    virtualNodes = 32,
  ): RedistributionReport {
    const beforeRing = new ConsistentHashRing(virtualNodes, beforeNodes);
    const afterRing = new ConsistentHashRing(virtualNodes, afterNodes);

    let movedKeys = 0;
    for (const key of keys) {
      if (beforeRing.getNodeForKey(key) !== afterRing.getNodeForKey(key)) {
        movedKeys += 1;
      }
    }

    const nMax = Math.max(beforeNodes.length, afterNodes.length, 1);
    return {
      totalKeys: keys.length,
      movedKeys,
      movedFraction: keys.length > 0 ? movedKeys / keys.length : 0,
      expectedTheoreticalFraction: Math.abs(afterNodes.length - beforeNodes.length) / nMax,
    };
  }
}

/**
 * LoadBalancerAlgorithm adapter routing deterministic request keys onto a consistent hash ring.
 */
export class ConsistentHashBalancer implements LoadBalancerAlgorithm {
  public readonly strategy: LoadBalancingStrategy = "consistent_hash";
  private seq = 0;
  private cachedTargetsKey = "";
  private cachedRing: ConsistentHashRing | null = null;

  public selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    _prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined {
    void _prng;
    const healthyTargets = targets.filter((t) => t.healthy);
    if (healthyTargets.length === 0) return undefined;

    let targetsKey = "";
    for (let i = 0; i < healthyTargets.length; i += 1) {
      if (i > 0) targetsKey += "\u0000";
      targetsKey += healthyTargets[i]!.nodeId;
    }

    if (!this.cachedRing || this.cachedTargetsKey !== targetsKey) {
      this.cachedRing = new ConsistentHashRing(
        16,
        healthyTargets.map((t) => t.nodeId),
      );
      this.cachedTargetsKey = targetsKey;
    }

    const key = `session-${this.seq % 64}`;
    this.seq += 1;
    const chosenNodeId = this.cachedRing.getNodeForKey(key);
    return healthyTargets.find((t) => t.nodeId === chosenNodeId) ?? healthyTargets[0];
  }

  public reset(): void {
    this.seq = 0;
    this.cachedTargetsKey = "";
    this.cachedRing = null;
  }
}
