import type {
  FaultId,
  ScheduledFault,
  SimulationConfig,
  SimulationDomainEvent,
  SimulationSnapshot,
  SimulationStatus,
  SimTimeMs,
  FaultAction,
} from "@/engine/types";

/**
 * Commands sent from the main thread to the Web Worker running SimulationEngine.
 */
export type WorkerCommand =
  | {
      readonly type: "INIT";
      readonly requestId: string;
      readonly config: SimulationConfig;
    }
  | {
      readonly type: "PLAY";
      readonly requestId: string;
    }
  | {
      readonly type: "PAUSE";
      readonly requestId: string;
    }
  | {
      readonly type: "STEP_MS";
      readonly requestId: string;
      readonly deltaMs: SimTimeMs;
    }
  | {
      readonly type: "STEP_EVENT";
      readonly requestId: string;
      readonly count?: number;
    }
  | {
      readonly type: "SET_SPEED";
      readonly requestId: string;
      readonly speed: number;
    }
  | {
      readonly type: "RESET";
      readonly requestId: string;
      readonly seed?: number | string;
    }
  | {
      readonly type: "INJECT_FAULT";
      readonly requestId: string;
      readonly action: FaultAction;
      readonly faultId?: FaultId;
    }
  | {
      readonly type: "SCHEDULE_FAULT";
      readonly requestId: string;
      readonly fault: ScheduledFault;
    }
  | {
      readonly type: "GET_SNAPSHOT";
      readonly requestId: string;
    };

/**
 * Responses and throttled telemetry batches emitted from the Web Worker.
 */
export type WorkerEvent =
  | {
      readonly type: "READY";
      readonly requestId: string;
      readonly snapshot: SimulationSnapshot;
    }
  | {
      readonly type: "SNAPSHOT_BATCH";
      readonly snapshot: SimulationSnapshot;
      readonly droppedEventsCount: number;
    }
  | {
      readonly type: "EVENT_BATCH";
      readonly events: ReadonlyArray<SimulationDomainEvent>;
      readonly droppedCount: number;
    }
  | {
      readonly type: "STATUS_CHANGED";
      readonly status: SimulationStatus;
      readonly simTimeMs: SimTimeMs;
      readonly speed: number;
    }
  | {
      readonly type: "ERROR";
      readonly requestId?: string;
      readonly message: string;
    };

export interface WorkerRuntimeOptions {
  /**
   * Wall-clock interval for advancing virtual batches when running (default 25ms).
   * Note: virtual clock progression = tickElapsedMs * speed, bounded to avoid stalls.
   */
  readonly batchIntervalMs?: number;
  /**
   * Minimum wall-clock interval between posted SNAPSHOT_BATCH messages (default 50ms = 20 Hz).
   */
  readonly snapshotThrottleMs?: number;
  /**
   * Maximum virtual ms advanced in a single wall-clock batch to prevent spiral-of-death.
   */
  readonly maxVirtualAdvancePerBatchMs?: number;
  /**
   * Maximum events retained in outbound EVENT_BATCH before oldest events are dropped.
   */
  readonly maxBufferedEvents?: number;
}
