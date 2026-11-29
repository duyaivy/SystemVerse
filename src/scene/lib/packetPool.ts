import type {
  SimulationDomainEvent,
  VisualPacketDescriptor,
} from "@/engine/types";
import type {
  PacketPoolFrame,
  PacketVisualKind,
  PooledPacketDescriptor,
  SceneEdgeViewModel,
} from "../types";

/**
 * Event-pooled visual packet mapper.
 * Pre-allocates descriptor slots and deterministically samples high-RPS streams
 * down to a bounded GPU instance count without altering engine metrics.
 */
export class PacketVisualPool {
  private readonly maxCapacity: number;
  private readonly pool: Array<{
    id: string;
    edgeId: string;
    from: readonly [number, number, number];
    to: readonly [number, number, number];
    progress: number;
    kind: PacketVisualKind;
    scale: number;
  }>;

  constructor(maxCapacity = 256) {
    this.maxCapacity = Math.max(16, maxCapacity);
    this.pool = Array.from({ length: this.maxCapacity }, () => ({
      id: "",
      edgeId: "",
      from: [0, 0, 0],
      to: [0, 0, 0],
      progress: 0,
      kind: "in_flight" as PacketVisualKind,
      scale: 1,
    }));
  }

  public get capacity(): number {
    return this.maxCapacity;
  }

  /**
   * Projects immutable engine packets + recent domain events into pooled visual slots.
   */
  public buildFrame(
    enginePackets: ReadonlyArray<VisualPacketDescriptor>,
    edges: ReadonlyArray<SceneEdgeViewModel>,
    recentEvents: ReadonlyArray<SimulationDomainEvent>,
    targetCap: number = this.maxCapacity,
  ): PacketPoolFrame {
    const effectiveCap = Math.min(this.maxCapacity, Math.max(1, targetCap));
    const edgeLookup = new Map<string, SceneEdgeViewModel>();
    for (const edge of edges) {
      edgeLookup.set(edge.id, edge);
    }

    // Track latest semantic outcome tags from recent events per requestId / edgeId
    const requestKindHints = new Map<string, PacketVisualKind>();
    for (let i = Math.max(0, recentEvents.length - 64); i < recentEvents.length; i += 1) {
      const ev = recentEvents[i];
      if (!ev?.requestId) continue;
      if (ev.kind === "REQUEST_FAILED" || ev.kind === "REQUEST_REJECTED") {
        requestKindHints.set(ev.requestId, "failed");
      } else if (ev.kind === "REQUEST_QUEUED") {
        requestKindHints.set(ev.requestId, "queued");
      } else if (ev.kind === "REQUEST_SUCCEEDED") {
        requestKindHints.set(ev.requestId, "succeeded");
      } else if (ev.kind === "REQUEST_ROUTED") {
        if (!requestKindHints.has(ev.requestId)) {
          requestKindHints.set(ev.requestId, "in_flight");
        }
      }
    }

    const total = enginePackets.length;
    const isSampled = total > effectiveCap;
    const stride = isSampled ? Math.ceil(total / effectiveCap) : 1;

    let writeCount = 0;
    for (let i = 0; i < total && writeCount < effectiveCap; i += stride) {
      const pkt = enginePackets[i];
      if (!pkt) continue;
      const edge = edgeLookup.get(pkt.edgeId);
      if (!edge) continue;

      const slot = this.pool[writeCount];
      if (!slot) break;

      const semanticKind: PacketVisualKind = !edge.enabled
        ? "failed"
        : (requestKindHints.get(pkt.requestId) ??
          (edge.isDegraded ? "queued" : "in_flight"));

      slot.id = pkt.requestId;
      slot.edgeId = pkt.edgeId;
      slot.from = edge.from;
      slot.to = edge.to;
      slot.progress = pkt.progress;
      slot.kind = semanticKind;
      slot.scale = isSampled ? Math.min(1.45, 1 + Math.log10(stride) * 0.25) : 1;
      writeCount += 1;
    }

    const descriptors: PooledPacketDescriptor[] = [];
    for (let i = 0; i < writeCount; i += 1) {
      const slot = this.pool[i];
      if (!slot) continue;
      descriptors.push({
        id: slot.id,
        edgeId: slot.edgeId,
        from: slot.from,
        to: slot.to,
        progress: slot.progress,
        kind: slot.kind,
        scale: slot.scale,
      });
    }

    return {
      descriptors,
      totalActiveInEngine: total,
      renderedCount: descriptors.length,
      isSampled,
      samplingStride: stride,
    };
  }
}
