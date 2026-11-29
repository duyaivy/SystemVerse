import { describe, it, expect } from "vitest";
import { createLoadBalancingScenario, type SimulationSnapshot } from "@/engine";
import { type WorkerEvent } from "@/workers/protocol";
import {
  SimulationWorkerController,
  type WorkerTimerProvider,
} from "@/workers/simulationWorkerCore";

class FakeWorkerTimers implements WorkerTimerProvider {
  private wallMs = 0;
  private nextId = 1;
  private intervals = new Map<
    number,
    { fn: () => void; intervalMs: number; nextFireMs: number }
  >();

  public now(): number {
    return this.wallMs;
  }

  public setInterval(fn: () => void, ms: number): ReturnType<typeof setInterval> {
    const id = this.nextId++;
    this.intervals.set(id, {
      fn,
      intervalMs: ms,
      nextFireMs: this.wallMs + ms,
    });
    return id as unknown as ReturnType<typeof setInterval>;
  }

  public clearInterval(id: ReturnType<typeof setInterval>): void {
    this.intervals.delete(id as unknown as number);
  }

  public advanceBy(deltaMs: number): void {
    const targetMs = this.wallMs + deltaMs;
    while (true) {
      let earliestId: number | undefined;
      let earliestFire = Number.POSITIVE_INFINITY;

      for (const [id, entry] of this.intervals.entries()) {
        if (entry.nextFireMs <= targetMs && entry.nextFireMs < earliestFire) {
          earliestFire = entry.nextFireMs;
          earliestId = id;
        }
      }

      if (earliestId === undefined) {
        break;
      }

      const entry = this.intervals.get(earliestId);
      if (!entry) break;

      this.wallMs = earliestFire;
      entry.nextFireMs = earliestFire + entry.intervalMs;
      entry.fn();
    }
    this.wallMs = targetMs;
  }

  public jumpWallClockAndTriggerOnce(deltaMs: number): void {
    this.wallMs += deltaMs;
    for (const entry of Array.from(this.intervals.values())) {
      entry.nextFireMs = this.wallMs + entry.intervalMs;
      entry.fn();
    }
  }
}

function createControllerHarness(
  options: ConstructorParameters<typeof SimulationWorkerController>[1] = {},
) {
  const timers = new FakeWorkerTimers();
  const emitted: WorkerEvent[] = [];
  const controller = new SimulationWorkerController(
    (event) => {
      emitted.push(event);
    },
    options,
    timers,
  );

  const drainEvents = (): WorkerEvent[] => emitted.splice(0, emitted.length);

  return { timers, emitted, controller, drainEvents };
}

describe("SimulationWorkerController Protocol & Frame-Rate Independence", () => {
  it("emits ERROR if commands are sent before INIT and transitions INIT -> READY", () => {
    const { controller, drainEvents } = createControllerHarness();

    controller.handleCommand({ type: "PLAY", requestId: "cmd-0" });
    const preInit = drainEvents();
    expect(preInit).toHaveLength(1);
    expect(preInit[0]?.type).toBe("ERROR");
    if (preInit[0]?.type === "ERROR") {
      expect(preInit[0].requestId).toBe("cmd-0");
    }

    const config = createLoadBalancingScenario({ seed: "worker-init" });
    controller.handleCommand({ type: "INIT", requestId: "cmd-1", config });
    const initEvents = drainEvents();

    expect(initEvents).toHaveLength(1);
    expect(initEvents[0]?.type).toBe("READY");
    if (initEvents[0]?.type === "READY") {
      expect(initEvents[0].requestId).toBe("cmd-1");
      expect(initEvents[0].snapshot.simTimeMs).toBe(0);
      expect(initEvents[0].snapshot.status).toBe("idle");
      expect(initEvents[0].snapshot.seed).toBe("worker-init");
    }

    controller.dispose();
  });

  it("handles PLAY, PAUSE (freezing virtual time), STEP_MS, STEP_EVENT, and SET_SPEED", () => {
    const { controller, timers, drainEvents } = createControllerHarness({
      batchIntervalMs: 25,
      snapshotThrottleMs: 50,
    });
    const config = createLoadBalancingScenario({ seed: "worker-controls" });
    controller.handleCommand({ type: "INIT", requestId: "init-1", config });
    drainEvents();

    // PLAY starts advancing virtual time
    controller.handleCommand({ type: "PLAY", requestId: "play-1" });
    const playOut = drainEvents();
    expect(playOut.some((e) => e.type === "STATUS_CHANGED" && e.status === "running")).toBe(true);

    timers.advanceBy(100);
    const runOut = drainEvents();
    const snapshotsDuringPlay = runOut.filter((e) => e.type === "SNAPSHOT_BATCH");
    expect(snapshotsDuringPlay.length).toBe(2); // at 50ms and 100ms
    const lastRunSnap = snapshotsDuringPlay[snapshotsDuringPlay.length - 1];
    expect(lastRunSnap?.type).toBe("SNAPSHOT_BATCH");
    if (lastRunSnap?.type === "SNAPSHOT_BATCH") {
      expect(lastRunSnap.snapshot.simTimeMs).toBe(100);
    }

    // PAUSE freezes virtual time progression even as wall clock advances
    controller.handleCommand({ type: "PAUSE", requestId: "pause-1" });
    const pauseOut = drainEvents();
    expect(pauseOut.some((e) => e.type === "STATUS_CHANGED" && e.status === "paused")).toBe(true);
    const pausedSnap = pauseOut.find((e) => e.type === "SNAPSHOT_BATCH");
    expect(pausedSnap?.type).toBe("SNAPSHOT_BATCH");

    timers.advanceBy(500);
    expect(drainEvents()).toHaveLength(0);

    controller.handleCommand({ type: "GET_SNAPSHOT", requestId: "snap-check" });
    const afterPauseAdvance = drainEvents();
    expect(afterPauseAdvance).toHaveLength(1);
    if (afterPauseAdvance[0]?.type === "SNAPSHOT_BATCH") {
      expect(afterPauseAdvance[0].snapshot.simTimeMs).toBe(100);
      expect(afterPauseAdvance[0].snapshot.status).toBe("paused");
    }

    // STEP_MS advances exact virtual deltaMs
    controller.handleCommand({ type: "STEP_MS", requestId: "step-ms-1", deltaMs: 75 });
    const stepMsOut = drainEvents();
    const stepMsSnap = stepMsOut.find((e) => e.type === "SNAPSHOT_BATCH");
    expect(stepMsSnap?.type).toBe("SNAPSHOT_BATCH");
    if (stepMsSnap?.type === "SNAPSHOT_BATCH") {
      expect(stepMsSnap.snapshot.simTimeMs).toBe(175);
    }

    // STEP_EVENT advances by discrete events
    controller.handleCommand({ type: "STEP_EVENT", requestId: "step-ev-1", count: 3 });
    const stepEvOut = drainEvents();
    const stepEvSnap = stepEvOut.find((e) => e.type === "SNAPSHOT_BATCH");
    expect(stepEvSnap?.type).toBe("SNAPSHOT_BATCH");
    if (stepEvSnap?.type === "SNAPSHOT_BATCH") {
      expect(stepEvSnap.snapshot.simTimeMs).toBeGreaterThanOrEqual(175);
      expect(stepEvSnap.snapshot.tickSeq).toBeGreaterThan(0);
    }

    // SET_SPEED updates speed and validates invalid inputs
    controller.handleCommand({ type: "SET_SPEED", requestId: "speed-1", speed: 4 });
    const speedOut = drainEvents();
    expect(speedOut).toEqual([
      {
        type: "STATUS_CHANGED",
        status: "paused",
        simTimeMs: expect.any(Number),
        speed: 4,
      },
    ]);

    controller.handleCommand({ type: "SET_SPEED", requestId: "speed-bad", speed: 0 });
    const speedErr = drainEvents();
    expect(speedErr[0]?.type).toBe("ERROR");

    controller.dispose();
  });

  it("handles INJECT_FAULT, SCHEDULE_FAULT, and RESET with optional newSeed", () => {
    const { controller, drainEvents } = createControllerHarness();
    const config = createLoadBalancingScenario({ seed: "fault-reset-seed" });
    controller.handleCommand({ type: "INIT", requestId: "init-1", config });
    drainEvents();

    controller.handleCommand({
      type: "SCHEDULE_FAULT",
      requestId: "sched-1",
      fault: {
        id: "sched-crash-3",
        triggerAtMs: 50,
        action: { type: "NODE_CRASH", nodeId: "app-3" },
      },
    });
    expect(drainEvents()).toHaveLength(0);

    controller.handleCommand({
      type: "INJECT_FAULT",
      requestId: "fault-1",
      action: { type: "NODE_CRASH", nodeId: "app-2" },
      faultId: "manual-crash-2",
    });
    const injectOut = drainEvents();
    const injectSnap = injectOut.find((e) => e.type === "SNAPSHOT_BATCH");
    expect(injectSnap?.type).toBe("SNAPSHOT_BATCH");
    if (injectSnap?.type === "SNAPSHOT_BATCH") {
      expect(injectSnap.snapshot.nodes["app-2"]?.status).toBe("failed");
    }

    // Stepping past 50ms triggers the scheduled fault
    controller.handleCommand({ type: "STEP_MS", requestId: "step-1", deltaMs: 100 });
    const afterSched = drainEvents().find((e) => e.type === "SNAPSHOT_BATCH");
    if (afterSched?.type === "SNAPSHOT_BATCH") {
      expect(afterSched.snapshot.nodes["app-3"]?.status).toBe("failed");
    }

    // RESET with new seed clears state back to t=0
    controller.handleCommand({
      type: "RESET",
      requestId: "reset-1",
      seed: "fresh-worker-seed",
    });
    const resetOut = drainEvents();
    const resetSnap = resetOut.find((e) => e.type === "SNAPSHOT_BATCH");
    const resetStatus = resetOut.find((e) => e.type === "STATUS_CHANGED");
    expect(resetSnap?.type).toBe("SNAPSHOT_BATCH");
    if (resetSnap?.type === "SNAPSHOT_BATCH") {
      expect(resetSnap.snapshot.simTimeMs).toBe(0);
      expect(resetSnap.snapshot.seed).toBe("fresh-worker-seed");
      expect(resetSnap.snapshot.nodes["app-2"]?.status).toBe("healthy");
      expect(resetSnap.snapshot.nodes["app-3"]?.status).toBe("healthy");
      expect(resetSnap.droppedEventsCount).toBe(0);
    }
    expect(resetStatus).toEqual({
      type: "STATUS_CHANGED",
      status: "idle",
      simTimeMs: 0,
      speed: 1,
    });

    controller.dispose();
  });

  it("bounds outbound event buffer and increments droppedCount when overflowing maxBufferedEvents", () => {
    const { controller, timers, drainEvents } = createControllerHarness({
      batchIntervalMs: 10,
      snapshotThrottleMs: 100,
      maxBufferedEvents: 5,
    });
    const config = createLoadBalancingScenario({
      seed: "bounded-buffer-seed",
      arrivalPattern: { kind: "constant", rps: 400 }, // high event volume
    });

    controller.handleCommand({ type: "INIT", requestId: "init-1", config });
    drainEvents();

    // Advance 50ms in 10ms ticks (< snapshotThrottleMs=100) so buffer accumulates & overflows
    controller.handleCommand({ type: "PLAY", requestId: "play-1" });
    drainEvents();
    timers.advanceBy(50);

    // Inspect un-flushed droppedEventsCount via GET_SNAPSHOT
    controller.handleCommand({ type: "GET_SNAPSHOT", requestId: "snap-mid" });
    const midEvents = drainEvents();
    const midSnap = midEvents.find((e) => e.type === "SNAPSHOT_BATCH");
    expect(midSnap?.type).toBe("SNAPSHOT_BATCH");
    if (midSnap?.type === "SNAPSHOT_BATCH") {
      expect(midSnap.droppedEventsCount).toBeGreaterThan(0);
    }

    // GET_SNAPSHOT updated lastSnapshotEmitMs to t=50ms, so advancing 100ms reaches t=150ms
    // and triggers the throttled flush emitting EVENT_BATCH capped at maxBufferedEvents=5
    timers.advanceBy(100);
    const flushEvents = drainEvents();
    const eventBatch = flushEvents.find((e) => e.type === "EVENT_BATCH");
    expect(eventBatch?.type).toBe("EVENT_BATCH");
    if (eventBatch?.type === "EVENT_BATCH") {
      expect(eventBatch.events).toHaveLength(5);
      expect(eventBatch.droppedCount).toBeGreaterThan(0);
    }

    controller.dispose();
  });

  it("throttles SNAPSHOT_BATCH emissions strictly according to snapshotThrottleMs", () => {
    const { controller, timers, drainEvents } = createControllerHarness({
      batchIntervalMs: 10,
      snapshotThrottleMs: 50,
    });
    const config = createLoadBalancingScenario({ seed: "throttle-seed" });
    controller.handleCommand({ type: "INIT", requestId: "init-1", config });
    controller.handleCommand({ type: "PLAY", requestId: "play-1" });
    drainEvents();

    // 4 ticks (t=10, 20, 30, 40): below 50ms throttle, zero SNAPSHOT_BATCH emitted
    timers.advanceBy(40);
    expect(drainEvents().filter((e) => e.type === "SNAPSHOT_BATCH")).toHaveLength(0);

    // 5th tick (t=50): 1 SNAPSHOT_BATCH emitted
    timers.advanceBy(10);
    expect(drainEvents().filter((e) => e.type === "SNAPSHOT_BATCH")).toHaveLength(1);

    // Another 40ms (t=60..90): zero emitted
    timers.advanceBy(40);
    expect(drainEvents().filter((e) => e.type === "SNAPSHOT_BATCH")).toHaveLength(0);

    // t=100: 1 emitted
    timers.advanceBy(10);
    expect(drainEvents().filter((e) => e.type === "SNAPSHOT_BATCH")).toHaveLength(1);

    controller.dispose();
  });

  it("maintains frame-rate independence: virtual clock scales by (elapsed * speed) up to maxVirtualAdvancePerBatchMs", () => {
    // 100 Hz controller (10ms ticks) vs 20 Hz controller (50ms ticks) at speed=2 over 200ms wall time
    const fastLoop = createControllerHarness({
      batchIntervalMs: 10,
      snapshotThrottleMs: 200,
      maxVirtualAdvancePerBatchMs: 500,
    });
    const slowLoop = createControllerHarness({
      batchIntervalMs: 50,
      snapshotThrottleMs: 200,
      maxVirtualAdvancePerBatchMs: 500,
    });

    const config = createLoadBalancingScenario({
      seed: "fps-independence-seed",
      arrivalPattern: { kind: "poisson", rps: 120 },
    });

    fastLoop.controller.handleCommand({ type: "INIT", requestId: "i1", config });
    slowLoop.controller.handleCommand({ type: "INIT", requestId: "i1", config });
    fastLoop.controller.handleCommand({ type: "SET_SPEED", requestId: "s1", speed: 2 });
    slowLoop.controller.handleCommand({ type: "SET_SPEED", requestId: "s1", speed: 2 });
    fastLoop.controller.handleCommand({ type: "PLAY", requestId: "p1" });
    slowLoop.controller.handleCommand({ type: "PLAY", requestId: "p1" });
    fastLoop.drainEvents();
    slowLoop.drainEvents();

    fastLoop.timers.advanceBy(200);
    slowLoop.timers.advanceBy(200);

    const fastBatch = fastLoop.drainEvents().find((e) => e.type === "SNAPSHOT_BATCH");
    const slowBatch = slowLoop.drainEvents().find((e) => e.type === "SNAPSHOT_BATCH");
    expect(fastBatch?.type).toBe("SNAPSHOT_BATCH");
    expect(slowBatch?.type).toBe("SNAPSHOT_BATCH");

    if (fastBatch?.type === "SNAPSHOT_BATCH" && slowBatch?.type === "SNAPSHOT_BATCH") {
      const fastSnap: SimulationSnapshot = fastBatch.snapshot;
      const slowSnap: SimulationSnapshot = slowBatch.snapshot;
      expect(fastSnap.simTimeMs).toBe(400);
      expect(slowSnap.simTimeMs).toBe(400);
      expect(fastSnap.metrics).toEqual(slowSnap.metrics);
      expect(fastSnap.nodes).toEqual(slowSnap.nodes);
      expect(fastSnap.edges).toEqual(slowSnap.edges);
      expect(fastSnap.recentEvents).toEqual(slowSnap.recentEvents);
    }

    // Spiral-of-death safeguard: huge wall-clock stall (2000ms * speed=2 = 4000ms) is capped at maxVirtualAdvancePerBatchMs=250ms
    const capped = createControllerHarness({
      batchIntervalMs: 25,
      snapshotThrottleMs: 50,
      maxVirtualAdvancePerBatchMs: 250,
    });
    capped.controller.handleCommand({ type: "INIT", requestId: "i-cap", config });
    capped.controller.handleCommand({ type: "SET_SPEED", requestId: "s-cap", speed: 2 });
    capped.controller.handleCommand({ type: "PLAY", requestId: "p-cap" });
    capped.drainEvents();

    capped.timers.jumpWallClockAndTriggerOnce(2000);
    const cappedSnap = capped.drainEvents().find((e) => e.type === "SNAPSHOT_BATCH");
    expect(cappedSnap?.type).toBe("SNAPSHOT_BATCH");
    if (cappedSnap?.type === "SNAPSHOT_BATCH") {
      expect(cappedSnap.snapshot.simTimeMs).toBe(250);
    }

    fastLoop.controller.dispose();
    slowLoop.controller.dispose();
    capped.controller.dispose();
  });
});
