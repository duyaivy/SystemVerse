import type { ArrivalPattern, SeededRandomSource, SimTimeMs } from "./types";

const ZERO_RPS_POLL_MS = 100;

/**
 * Computes the next inter-arrival delay (ms) for a client node at virtual timestamp `nowMs`.
 * Returns a positive finite delay in milliseconds (minimum 0.001ms when active to
 * preserve strict causal separation, or a polling interval when current RPS <= 0).
 */
export function sampleNextArrivalDelayMs(
  pattern: ArrivalPattern,
  nowMs: SimTimeMs,
  prng: SeededRandomSource,
  trafficMultiplier = 1,
): { readonly delayMs: number; readonly emitRequestAfterDelay: boolean } {
  const safeMult = Math.max(0, trafficMultiplier);

  switch (pattern.kind) {
    case "constant": {
      const rps = pattern.rps * safeMult;
      if (rps <= 0) {
        return { delayMs: ZERO_RPS_POLL_MS, emitRequestAfterDelay: false };
      }
      return { delayMs: Math.max(0.001, 1000 / rps), emitRequestAfterDelay: true };
    }

    case "poisson": {
      const rps = pattern.rps * safeMult;
      if (rps <= 0) {
        return { delayMs: ZERO_RPS_POLL_MS, emitRequestAfterDelay: false };
      }
      const meanIntervalMs = 1000 / rps;
      return {
        delayMs: Math.max(0.001, prng.exponential(meanIntervalMs)),
        emitRequestAfterDelay: true,
      };
    }

    case "burst": {
      const cyclePos =
        pattern.burstEveryMs > 0 ? nowMs % pattern.burstEveryMs : 0;
      const inBurst = cyclePos < pattern.burstDurationMs;
      const rps = (inBurst ? pattern.burstRps : pattern.baseRps) * safeMult;
      if (rps <= 0) {
        return { delayMs: ZERO_RPS_POLL_MS, emitRequestAfterDelay: false };
      }
      return { delayMs: Math.max(0.001, 1000 / rps), emitRequestAfterDelay: true };
    }

    case "step": {
      let currentRps = 0;
      let nextPhaseAtMs: number | undefined;
      for (const phase of pattern.phases) {
        if (phase.atMs <= nowMs) {
          currentRps = phase.rps;
        } else if (nextPhaseAtMs === undefined || phase.atMs < nextPhaseAtMs) {
          nextPhaseAtMs = phase.atMs;
        }
      }
      const effectiveRps = currentRps * safeMult;
      if (effectiveRps <= 0) {
        const waitMs =
          nextPhaseAtMs !== undefined
            ? Math.max(0.001, nextPhaseAtMs - nowMs)
            : ZERO_RPS_POLL_MS;
        return { delayMs: Math.min(waitMs, ZERO_RPS_POLL_MS), emitRequestAfterDelay: false };
      }
      return { delayMs: Math.max(0.001, 1000 / effectiveRps), emitRequestAfterDelay: true };
    }
  }
}
