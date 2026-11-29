import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOAD_BALANCER_BASE_RPS } from "@/content/labs/loadBalancerLabConfig";
import { useSimulationStore } from "@/stores/simulationStore";

function resetStoreDefaults(): void {
  useSimulationStore.getState().dispose();
  useSimulationStore.setState({
    initialized: false,
    usingWebWorker: false,
    snapshot: null,
    status: "idle",
    speed: 1,
    targetRps: LOAD_BALANCER_BASE_RPS,
    strategy: "round_robin",
    nodeBSlowdown: true,
    slowedNodeIds: { "api-2": true },
    recoveredNodeIds: {},
    eventLog: [],
    droppedEventsCount: 0,
    selectedNodeId: "api-2",
    hoveredNodeId: null,
    inspectedRequestId: null,
    viewMode: "3d",
    cameraPreset: "isometric",
    cameraResetNonce: 0,
    graphicsQuality: "balanced",
    reducedMotion: false,
    lastError: null,
  });
}

describe("useSimulationStore", () => {
  beforeEach(() => {
    resetStoreDefaults();
  });

  afterEach(() => {
    useSimulationStore.getState().dispose();
  });

  it("initLoadBalancerLab creates initial snapshot synchronously with all 5 topology nodes", () => {
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });

    const state = useSimulationStore.getState();
    expect(state.initialized).toBe(true);
    expect(state.snapshot).not.toBeNull();
    expect(state.status).toBe("idle");
    expect(state.selectedNodeId).toBe("api-2");

    const nodeIds = Object.keys(state.snapshot?.nodes ?? {});
    expect(nodeIds).toEqual(
      expect.arrayContaining([
        "client-edge",
        "lb-primary",
        "api-1",
        "api-2",
        "api-3",
      ]),
    );
    expect(nodeIds).toHaveLength(5);
  });

  it("stepMs(250) advances virtual time deterministically and generates completed/in-flight requests", () => {
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });
    useSimulationStore.getState().stepMs(250);

    const run1 = useSimulationStore.getState().snapshot;
    expect(run1).not.toBeNull();
    expect(run1?.simTimeMs).toBe(250);
    expect(run1?.metrics.totalRequests ?? 0).toBeGreaterThan(0);
    expect(
      (run1?.metrics.successfulRequests ?? 0) +
        (run1?.metrics.activeRequests ?? 0) +
        (run1?.metrics.queueDepth ?? 0),
    ).toBeGreaterThan(0);
    expect(useSimulationStore.getState().eventLog.length).toBeGreaterThan(0);

    // Re-run identically from scratch to verify determinism
    resetStoreDefaults();
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });
    useSimulationStore.getState().stepMs(250);

    const run2 = useSimulationStore.getState().snapshot;
    expect(run2?.simTimeMs).toBe(run1?.simTimeMs);
    expect(run2?.metrics.totalRequests).toBe(run1?.metrics.totalRequests);
    expect(run2?.metrics.successfulRequests).toBe(run1?.metrics.successfulRequests);
    expect(run2?.metrics.p95LatencyMs).toBe(run1?.metrics.p95LatencyMs);
    expect(run2?.metrics.activeRequests).toBe(run1?.metrics.activeRequests);
  });

  it("supports setTargetRps(900) and setRoutingStrategy('least_connections')", () => {
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });
    useSimulationStore.getState().stepMs(250);
    const baselineRequests = useSimulationStore.getState().snapshot?.metrics.totalRequests ?? 0;

    useSimulationStore.getState().setRoutingStrategy("least_connections");
    expect(useSimulationStore.getState().strategy).toBe("least_connections");
    expect(useSimulationStore.getState().snapshot?.simTimeMs).toBe(0);

    useSimulationStore.getState().setTargetRps(900);
    expect(useSimulationStore.getState().targetRps).toBe(900);

    useSimulationStore.getState().stepMs(250);
    const overloadRequests = useSimulationStore.getState().snapshot?.metrics.totalRequests ?? 0;
    expect(overloadRequests).toBeGreaterThan(baselineRequests);
  });

  it("supports toggleNodeFailure crash and recovery lifecycle with recoveredNodeIds tracking", () => {
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });

    // Crash api-1
    useSimulationStore.getState().toggleNodeFailure("api-1");
    expect(useSimulationStore.getState().snapshot?.nodes["api-1"]?.status).toBe("failed");

    // Advance past health check unhealthyThreshold (2 * 250ms = 500ms)
    useSimulationStore.getState().stepMs(550);
    const healthyAfterCrash =
      useSimulationStore.getState().snapshot?.nodes["lb-primary"]?.healthyTargets ?? [];
    expect(healthyAfterCrash).not.toContain("api-1");

    // Recover api-1
    useSimulationStore.getState().toggleNodeFailure("api-1");
    expect(useSimulationStore.getState().snapshot?.nodes["api-1"]?.status).toBe("healthy");
    expect(useSimulationStore.getState().recoveredNodeIds["api-1"]).toBe(true);
  });

  it("supports toggleNodeSlowdown, setViewMode, setCameraPreset, and reset()", () => {
    useSimulationStore.getState().initLoadBalancerLab({ seed: 4201 });

    // Slowdown toggle on api-3
    expect(Boolean(useSimulationStore.getState().slowedNodeIds["api-3"])).toBe(false);
    useSimulationStore.getState().toggleNodeSlowdown("api-3");
    expect(useSimulationStore.getState().slowedNodeIds["api-3"]).toBe(true);
    useSimulationStore.getState().toggleNodeSlowdown("api-3");
    expect(useSimulationStore.getState().slowedNodeIds["api-3"]).toBe(false);

    // Viewport mode & camera presets
    useSimulationStore.getState().setViewMode("text");
    expect(useSimulationStore.getState().viewMode).toBe("text");
    useSimulationStore.getState().setViewMode("2d");
    expect(useSimulationStore.getState().viewMode).toBe("2d");
    useSimulationStore.getState().setViewMode("3d");
    expect(useSimulationStore.getState().viewMode).toBe("3d");

    const initialNonce = useSimulationStore.getState().cameraResetNonce;
    useSimulationStore.getState().setCameraPreset("top_down");
    expect(useSimulationStore.getState().cameraPreset).toBe("top_down");
    expect(useSimulationStore.getState().cameraResetNonce).toBe(initialNonce + 1);

    useSimulationStore.getState().setCameraPreset("fit");
    expect(useSimulationStore.getState().cameraPreset).toBe("fit");
    expect(useSimulationStore.getState().cameraResetNonce).toBe(initialNonce + 2);

    // Advance simulation, inspect a request, then reset()
    useSimulationStore.getState().setTargetRps(900);
    useSimulationStore.getState().stepMs(250);
    expect(useSimulationStore.getState().snapshot?.simTimeMs).toBe(250);
    expect(
      useSimulationStore
        .getState()
        .eventLog.some((ev) => ev.kind.startsWith("REQUEST_")),
    ).toBe(true);
    useSimulationStore.getState().inspectRequest("req-1");

    useSimulationStore.getState().reset();
    const afterReset = useSimulationStore.getState();
    expect(afterReset.status).toBe("idle");
    expect(afterReset.snapshot?.simTimeMs).toBe(0);
    expect(afterReset.snapshot?.metrics.totalRequests).toBe(0);
    expect(
      afterReset.eventLog.some((ev) => ev.kind.startsWith("REQUEST_")),
    ).toBe(false);
    expect(
      afterReset.eventLog.every(
        (ev) => ev.kind === "SIM_RESET" || ev.kind === "FAULT_APPLIED",
      ),
    ).toBe(true);
    expect(afterReset.recoveredNodeIds).toEqual({});
    expect(afterReset.inspectedRequestId).toBeNull();
    expect(afterReset.targetRps).toBe(900);
  });
});
