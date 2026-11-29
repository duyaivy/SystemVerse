import type { SimTimeMs } from "./types";

/**
 * Virtual discrete-event simulation clock measured in virtual milliseconds.
 * Never depends on wall-clock timers or browser frame rate.
 */
export class SimClock {
  private currentMs: SimTimeMs = 0;

  public get nowMs(): SimTimeMs {
    return this.currentMs;
  }

  public advanceTo(targetMs: SimTimeMs): SimTimeMs {
    if (!Number.isFinite(targetMs) || targetMs < 0) {
      throw new Error(`Invalid virtual timestamp: ${targetMs}`);
    }
    if (targetMs < this.currentMs) {
      throw new Error(
        `Virtual clock cannot move backward from ${this.currentMs}ms to ${targetMs}ms.`,
      );
    }
    this.currentMs = targetMs;
    return this.currentMs;
  }

  public advanceBy(deltaMs: SimTimeMs): SimTimeMs {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new Error(`Clock delta must be non-negative finite ms, received ${deltaMs}.`);
    }
    this.currentMs += deltaMs;
    return this.currentMs;
  }

  public reset(): void {
    this.currentMs = 0;
  }
}
