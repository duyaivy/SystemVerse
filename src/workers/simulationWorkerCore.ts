import { SimulationEngine } from "@/engine/engine";
import type { SimulationDomainEvent } from "@/engine/types";
import type {
  WorkerCommand,
  WorkerEvent,
  WorkerRuntimeOptions,
} from "./protocol";

export interface WorkerTimerProvider {
  now(): number;
  setInterval(fn: () => void, ms: number): ReturnType<typeof setInterval>;
  clearInterval(id: ReturnType<typeof setInterval>): void;
}

const DEFAULT_BATCH_INTERVAL_MS = 120;
const DEFAULT_SNAPSHOT_THROTTLE_MS = 120;
const DEFAULT_MAX_VIRTUAL_ADVANCE_MS = 250;
const DEFAULT_MAX_BUFFERED_EVENTS = 250;

/**
 * Pure controller wrapping SimulationEngine with:
 * - bounded outbound event buffering
 * - throttled snapshot emission
 * - batched virtual-time advancement decoupled from display frame rate
 */
export class SimulationWorkerController {
  private readonly postMessage: (event: WorkerEvent) => void;
  private readonly timers: WorkerTimerProvider;
  private readonly batchIntervalMs: number;
  private readonly snapshotThrottleMs: number;
  private readonly maxVirtualAdvancePerBatchMs: number;
  private readonly maxBufferedEvents: number;

  private engine: SimulationEngine | null = null;
  private unsubscribeEngine: (() => void) | null = null;
  private loopHandle: ReturnType<typeof setInterval> | null = null;

  private lastWallTickMs = 0;
  private lastSnapshotEmitMs = Number.NEGATIVE_INFINITY;
  private eventBuffer: SimulationDomainEvent[] = [];
  private droppedEventsCount = 0;

  constructor(
    postMessage: (event: WorkerEvent) => void,
    options: WorkerRuntimeOptions = {},
    timers: WorkerTimerProvider = {
      now: () => Date.now(),
      setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
      clearInterval: (id) => globalThis.clearInterval(id),
    },
  ) {
    this.postMessage = postMessage;
    this.timers = timers;
    this.batchIntervalMs = options.batchIntervalMs ?? DEFAULT_BATCH_INTERVAL_MS;
    this.snapshotThrottleMs =
      options.snapshotThrottleMs ?? DEFAULT_SNAPSHOT_THROTTLE_MS;
    this.maxVirtualAdvancePerBatchMs =
      options.maxVirtualAdvancePerBatchMs ?? DEFAULT_MAX_VIRTUAL_ADVANCE_MS;
    this.maxBufferedEvents =
      options.maxBufferedEvents ?? DEFAULT_MAX_BUFFERED_EVENTS;
  }

  public handleCommand(command: WorkerCommand): void {
    try {
      switch (command.type) {
        case "INIT": {
          this.teardownEngine();
          const engine = new SimulationEngine(command.config);
          this.engine = engine;
          this.eventBuffer = [];
          this.droppedEventsCount = 0;
          this.lastSnapshotEmitMs = this.timers.now();
          this.unsubscribeEngine = engine.subscribe((ev) => {
            this.bufferEvent(ev);
          });
          this.postMessage({
            type: "READY",
            requestId: command.requestId,
            snapshot: engine.getSnapshot(),
          });
          break;
        }

        case "PLAY": {
          const engine = this.requireEngine();
          engine.play();
          this.startBatchLoop();
          this.emitStatus(engine);
          break;
        }

        case "PAUSE": {
          const engine = this.requireEngine();
          this.stopBatchLoop();
          engine.pause();
          this.flushEvents();
          this.emitSnapshot(engine, true);
          this.emitStatus(engine);
          break;
        }

        case "STEP_MS": {
          const engine = this.requireEngine();
          engine.step(command.deltaMs);
          this.flushEvents();
          this.emitSnapshot(engine, true);
          break;
        }

        case "STEP_EVENT": {
          const engine = this.requireEngine();
          const steps = Math.max(1, command.count ?? 1);
          for (let i = 0; i < steps; i += 1) {
            if (!engine.stepNextEvent()) break;
          }
          this.flushEvents();
          this.emitSnapshot(engine, true);
          break;
        }

        case "SET_SPEED": {
          const engine = this.requireEngine();
          engine.setSpeed(command.speed);
          this.emitStatus(engine);
          break;
        }

        case "RESET": {
          const engine = this.requireEngine();
          this.stopBatchLoop();
          this.eventBuffer = [];
          this.droppedEventsCount = 0;
          engine.reset(command.seed);
          this.emitSnapshot(engine, true);
          this.emitStatus(engine);
          break;
        }

        case "INJECT_FAULT": {
          const engine = this.requireEngine();
          engine.injectFault(command.action, command.faultId);
          this.flushEvents();
          this.emitSnapshot(engine, true);
          break;
        }

        case "SCHEDULE_FAULT": {
          const engine = this.requireEngine();
          engine.scheduleFault(command.fault);
          break;
        }

        case "GET_SNAPSHOT": {
          const engine = this.requireEngine();
          this.emitSnapshot(engine, true);
          break;
        }
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown simulation worker error.";
      this.postMessage({
        type: "ERROR",
        requestId: "requestId" in command ? command.requestId : undefined,
        message,
      });
    }
  }

  public dispose(): void {
    this.teardownEngine();
  }

  private requireEngine(): SimulationEngine {
    if (!this.engine) {
      throw new Error("Simulation engine is not initialized. Send INIT first.");
    }
    return this.engine;
  }

  private teardownEngine(): void {
    this.stopBatchLoop();
    if (this.unsubscribeEngine) {
      this.unsubscribeEngine();
      this.unsubscribeEngine = null;
    }
    this.engine = null;
  }

  private bufferEvent(event: SimulationDomainEvent): void {
    if (this.eventBuffer.length >= this.maxBufferedEvents) {
      this.eventBuffer.shift();
      this.droppedEventsCount += 1;
    }
    this.eventBuffer.push(event);
  }

  private startBatchLoop(): void {
    if (this.loopHandle !== null) return;
    this.lastWallTickMs = this.timers.now();
    this.loopHandle = this.timers.setInterval(() => {
      this.runScheduledBatch();
    }, this.batchIntervalMs);
  }

  private stopBatchLoop(): void {
    if (this.loopHandle !== null) {
      this.timers.clearInterval(this.loopHandle);
      this.loopHandle = null;
    }
  }

  private runScheduledBatch(): void {
    if (!this.engine || this.engine.simulationStatus !== "running") {
      this.stopBatchLoop();
      return;
    }

    try {
      const nowWallMs = this.timers.now();
      const wallElapsed = Math.max(0, nowWallMs - this.lastWallTickMs);
      this.lastWallTickMs = nowWallMs;

      const speed = this.engine.playbackSpeed;
      const scaledVirtualAdvance = wallElapsed * speed;
      const effectiveMaxAdvance = Math.min(
        2000,
        Math.max(
          this.maxVirtualAdvancePerBatchMs,
          Math.round(this.batchIntervalMs * speed * 1.5),
        ),
      );
      const boundedAdvance = Math.min(
        effectiveMaxAdvance,
        scaledVirtualAdvance,
      );

      if (boundedAdvance > 0) {
        this.engine.step(boundedAdvance);
      }

      if (nowWallMs - this.lastSnapshotEmitMs >= this.snapshotThrottleMs) {
        this.flushEvents();
        this.emitSnapshot(this.engine, false, nowWallMs);
      }
    } catch (error) {
      this.stopBatchLoop();
      this.engine?.pause();
      this.postMessage({
        type: "ERROR",
        message:
          error instanceof Error ? error.message : "Simulation execution error.",
      });
    }
  }

  private flushEvents(): void {
    if (this.eventBuffer.length === 0 && this.droppedEventsCount === 0) {
      return;
    }
    const batch = this.eventBuffer;
    const dropped = this.droppedEventsCount;
    this.eventBuffer = [];
    this.droppedEventsCount = 0;
    this.postMessage({
      type: "EVENT_BATCH",
      events: batch,
      droppedCount: dropped,
    });
  }

  private emitSnapshot(
    engine: SimulationEngine,
    force: boolean,
    wallNowMs = this.timers.now(),
  ): void {
    if (!force && wallNowMs - this.lastSnapshotEmitMs < this.snapshotThrottleMs) {
      return;
    }
    this.lastSnapshotEmitMs = wallNowMs;
    const dropped = this.droppedEventsCount;
    this.postMessage({
      type: "SNAPSHOT_BATCH",
      snapshot: engine.getSnapshot(),
      droppedEventsCount: dropped,
    });
  }

  private emitStatus(engine: SimulationEngine): void {
    this.postMessage({
      type: "STATUS_CHANGED",
      status: engine.simulationStatus,
      simTimeMs: engine.simTimeMs,
      speed: engine.playbackSpeed,
    });
  }
}
