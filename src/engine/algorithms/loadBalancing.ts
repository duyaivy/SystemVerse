import { ConsistentHashBalancer } from "./consistentHashing";
import type {
  LoadBalancerAlgorithm,
  LoadBalancerTarget,
  LoadBalancingStrategy,
  NodeId,
  SeededRandomSource,
} from "@/engine/types";

function getHealthyTargets(
  targets: ReadonlyArray<LoadBalancerTarget>,
): LoadBalancerTarget[] {
  return targets.filter((target) => target.healthy);
}

function normalizeTargetWeight(weight: number): number {
  if (!Number.isFinite(weight) || weight < 1) {
    return 1;
  }
  return weight;
}

/**
 * Deterministic Round Robin load balancer over healthy targets.
 */
export class RoundRobinBalancer implements LoadBalancerAlgorithm {
  public readonly strategy: LoadBalancingStrategy = "round_robin";
  private cursor = 0;

  public selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    _prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined {
    void _prng;
    const healthyTargets = getHealthyTargets(targets);
    if (healthyTargets.length === 0) {
      return undefined;
    }

    const index = this.cursor % healthyTargets.length;
    this.cursor = (index + 1) % healthyTargets.length;
    return healthyTargets[index];
  }

  public reset(): void {
    this.cursor = 0;
  }
}

/**
 * Nginx-style Smooth Weighted Round Robin load balancer over healthy targets.
 * Tracks `currentWeight` per `nodeId` so high-weight targets receive proportional
 * share smoothly without bursty consecutive streaks.
 */
export class WeightedRoundRobinBalancer implements LoadBalancerAlgorithm {
  public readonly strategy: LoadBalancingStrategy = "weighted_round_robin";
  private readonly currentWeights = new Map<NodeId, number>();

  public selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    _prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined {
    void _prng;
    const healthyTargets = getHealthyTargets(targets);
    if (healthyTargets.length === 0) {
      return undefined;
    }

    let totalWeight = 0;
    let bestTarget: LoadBalancerTarget | undefined;
    let bestCurrentWeight = Number.NEGATIVE_INFINITY;

    for (const target of healthyTargets) {
      const effectiveWeight = normalizeTargetWeight(target.weight);
      const nextWeight = (this.currentWeights.get(target.nodeId) ?? 0) + effectiveWeight;
      this.currentWeights.set(target.nodeId, nextWeight);
      totalWeight += effectiveWeight;

      if (nextWeight > bestCurrentWeight) {
        bestCurrentWeight = nextWeight;
        bestTarget = target;
      }
    }

    if (bestTarget === undefined) {
      return undefined;
    }

    const selectedWeight = this.currentWeights.get(bestTarget.nodeId) ?? 0;
    this.currentWeights.set(bestTarget.nodeId, selectedWeight - totalWeight);
    return bestTarget;
  }

  public reset(): void {
    this.currentWeights.clear();
  }
}

/**
 * Deterministic PRNG-backed uniform random load balancer over healthy targets.
 */
export class RandomBalancer implements LoadBalancerAlgorithm {
  public readonly strategy: LoadBalancingStrategy = "random";

  public selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined {
    const healthyTargets = getHealthyTargets(targets);
    if (healthyTargets.length === 0) {
      return undefined;
    }

    const index = prng.nextInt(0, healthyTargets.length - 1);
    return healthyTargets[index];
  }

  public reset(): void {
    // Stateless strategy.
  }
}

/**
 * Least-Connections load balancer inspecting `activeConnections + queueDepth`
 * per healthy target and breaking ties deterministically by target order.
 */
export class LeastConnectionsBalancer implements LoadBalancerAlgorithm {
  public readonly strategy: LoadBalancingStrategy = "least_connections";

  public selectTarget(
    targets: ReadonlyArray<LoadBalancerTarget>,
    _prng: SeededRandomSource,
  ): LoadBalancerTarget | undefined {
    void _prng;
    const healthyTargets = getHealthyTargets(targets);
    const first = healthyTargets[0];
    if (first === undefined) {
      return undefined;
    }

    let bestTarget = first;
    let bestWork = first.activeConnections + first.queueDepth;

    for (let i = 1; i < healthyTargets.length; i += 1) {
      const candidate = healthyTargets[i];
      if (candidate === undefined) {
        continue;
      }
      const candidateWork = candidate.activeConnections + candidate.queueDepth;
      if (candidateWork < bestWork) {
        bestWork = candidateWork;
        bestTarget = candidate;
      }
    }

    return bestTarget;
  }

  public reset(): void {
    // Stateless strategy; relies on live target active work counts.
  }
}

/**
 * Creates a load-balancing algorithm instance for the requested strategy.
 */
export function createLoadBalancerAlgorithm(
  strategy: LoadBalancingStrategy,
): LoadBalancerAlgorithm {
  switch (strategy) {
    case "round_robin":
      return new RoundRobinBalancer();
    case "weighted_round_robin":
      return new WeightedRoundRobinBalancer();
    case "random":
      return new RandomBalancer();
    case "least_connections":
      return new LeastConnectionsBalancer();
    case "consistent_hash":
      return new ConsistentHashBalancer();
  }
}
