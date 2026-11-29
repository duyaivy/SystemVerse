import type {
  FaultAction,
  FaultId,
  ScheduledFault,
  SimulationConfig,
  SimTimeMs,
} from "@/engine/types";
import type { WorkerCommand, WorkerEvent } from "./protocol";

export type WorkerEventListener = (event: WorkerEvent) => void;

/**
 * Typed main-thread wrapper for the DES Web Worker.
 * Safe to instantiate only in browser environments supporting `Worker`.
 */
export class SimulationWorkerClient {
  private readonly worker: Worker;
  private readonly listeners = new Set<WorkerEventListener>();
  private reqCounter = 1;
  private disposed = false;

  constructor(workerFactory?: () => Worker) {
    if (workerFactory) {
      this.worker = workerFactory();
    } else {
      this.worker = new Worker(new URL("./simulation.worker.ts", import.meta.url), {
        type: "module",
      });
    }

    this.worker.onmessage = (msg: MessageEvent<WorkerEvent>) => {
      for (const listener of this.listeners) {
        listener(msg.data);
      }
    };

    this.worker.onerror = (err: ErrorEvent) => {
      const errorEvent: WorkerEvent = {
        type: "ERROR",
        message: err.message || "Simulation worker encountered an unexpected error.",
      };
      for (const listener of this.listeners) {
        listener(errorEvent);
      }
    };
  }

  public subscribe(listener: WorkerEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public init(config: SimulationConfig): string {
    const requestId = this.nextId();
    this.send({ type: "INIT", requestId, config });
    return requestId;
  }

  public play(): string {
    const requestId = this.nextId();
    this.send({ type: "PLAY", requestId });
    return requestId;
  }

  public pause(): string {
    const requestId = this.nextId();
    this.send({ type: "PAUSE", requestId });
    return requestId;
  }

  public stepMs(deltaMs: SimTimeMs): string {
    const requestId = this.nextId();
    this.send({ type: "STEP_MS", requestId, deltaMs });
    return requestId;
  }

  public stepEvent(count = 1): string {
    const requestId = this.nextId();
    this.send({ type: "STEP_EVENT", requestId, count });
    return requestId;
  }

  public setSpeed(speed: number): string {
    const requestId = this.nextId();
    this.send({ type: "SET_SPEED", requestId, speed });
    return requestId;
  }

  public reset(seed?: number | string): string {
    const requestId = this.nextId();
    this.send({ type: "RESET", requestId, seed });
    return requestId;
  }

  public injectFault(action: FaultAction, faultId?: FaultId): string {
    const requestId = this.nextId();
    this.send({ type: "INJECT_FAULT", requestId, action, faultId });
    return requestId;
  }

  public scheduleFault(fault: ScheduledFault): string {
    const requestId = this.nextId();
    this.send({ type: "SCHEDULE_FAULT", requestId, fault });
    return requestId;
  }

  public requestSnapshot(): string {
    const requestId = this.nextId();
    this.send({ type: "GET_SNAPSHOT", requestId });
    return requestId;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.listeners.clear();
    this.worker.terminate();
  }

  private send(command: WorkerCommand): void {
    if (this.disposed) {
      throw new Error("Cannot post command to a disposed SimulationWorkerClient.");
    }
    this.worker.postMessage(command);
  }

  private nextId(): string {
    const id = `cmd-${this.reqCounter}`;
    this.reqCounter += 1;
    return id;
  }
}
