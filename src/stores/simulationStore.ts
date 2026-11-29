"use client";

import { create } from "zustand";
import { SimulationEngine } from "@/engine/engine";
import type {
  FaultAction,
  LoadBalancingStrategy,
  SimulationConfig,
  SimulationDomainEvent,
  SimulationSnapshot,
  SimulationStatus,
  SimTimeMs,
} from "@/engine/types";
import {
  buildLoadBalancerLabSimulationConfig,
  LOAD_BALANCER_BASE_RPS,
} from "@/content/labs/loadBalancerLabConfig";
import { prefersReducedMotion } from "@/scene/lib/webglSupport";
import type {
  CameraPreset,
  GraphicsQuality,
  ViewportMode,
} from "@/scene/types";
import { SimulationWorkerClient } from "@/workers/client";
import type { WorkerEvent } from "@/workers/protocol";
import { SimulationWorkerController } from "@/workers/simulationWorkerCore";

interface WorkerBridge {
  init(config: SimulationConfig): void;
  play(): void;
  pause(): void;
  stepMs(deltaMs: SimTimeMs): void;
  setSpeed(speed: number): void;
  reset(seed?: number | string): void;
  injectFault(action: FaultAction, faultId?: string): void;
  dispose(): void;
}

const MAX_UI_EVENT_LOG = 80;

export interface SimulationStoreState {
  readonly initialized: boolean;
  readonly usingWebWorker: boolean;
  readonly snapshot: SimulationSnapshot | null;
  readonly status: SimulationStatus;
  readonly speed: number;
  readonly targetRps: number;
  readonly strategy: LoadBalancingStrategy;
  readonly nodeBSlowdown: boolean;
  readonly slowedNodeIds: Readonly<Record<string, boolean>>;
  readonly recoveredNodeIds: Readonly<Record<string, boolean>>;
  readonly eventLog: ReadonlyArray<SimulationDomainEvent>;
  readonly droppedEventsCount: number;
  readonly selectedNodeId: string | null;
  readonly hoveredNodeId: string | null;
  readonly inspectedRequestId: string | null;
  readonly viewMode: ViewportMode;
  readonly cameraPreset: CameraPreset;
  readonly cameraResetNonce: number;
  readonly graphicsQuality: GraphicsQuality;
  readonly reducedMotion: boolean;
  readonly lastError: string | null;

  initLoadBalancerLab(options?: {
    readonly selectedNodeId?: string | null;
    readonly seed?: number | string;
  }): void;
  play(): void;
  pause(): void;
  togglePlay(): void;
  stepMs(deltaMs: SimTimeMs): void;
  reset(): void;
  setSpeed(speed: number): void;
  setTargetRps(rps: number): void;
  setRoutingStrategy(strategy: LoadBalancingStrategy): void;
  toggleNodeFailure(nodeId: string): void;
  toggleNodeSlowdown(nodeId: string): void;
  selectNode(nodeId: string | null): void;
  hoverNode(nodeId: string | null): void;
  inspectRequest(requestId: string | null): void;
  setViewMode(mode: ViewportMode): void;
  setCameraPreset(preset: CameraPreset): void;
  triggerResetCamera(): void;
  setGraphicsQuality(quality: GraphicsQuality): void;
  setReducedMotion(reduced: boolean): void;
  dispose(): void;
}

let activeBridge: WorkerBridge | null = null;
let fallbackCmdSeq = 1;
let playLoopTimer: ReturnType<typeof setTimeout> | null = null;
let stepInFlight = false;

function clearPlayLoop(): void {
  if (playLoopTimer !== null) {
    clearTimeout(playLoopTimer);
    playLoopTimer = null;
  }
  stepInFlight = false;
}

function createWorkerBridge(onEvent: (event: WorkerEvent) => void): {
  readonly bridge: WorkerBridge;
  readonly usingWebWorker: boolean;
} {
  if (typeof window !== "undefined" && typeof Worker !== "undefined") {
    try {
      const client = new SimulationWorkerClient();
      client.subscribe(onEvent);
      return {
        usingWebWorker: true,
        bridge: {
          init: (config) => client.init(config),
          play: () => client.play(),
          pause: () => client.pause(),
          stepMs: (deltaMs) => client.stepMs(deltaMs),
          setSpeed: (speed) => client.setSpeed(speed),
          reset: (seed) => client.reset(seed),
          injectFault: (action, faultId) => client.injectFault(action, faultId),
          dispose: () => client.dispose(),
        },
      };
    } catch {
      // Fall through cleanly to local WorkerController if bundled Worker creation fails
    }
  }

  const controller = new SimulationWorkerController(onEvent);
  const nextReqId = () => `local-${fallbackCmdSeq++}`;

  return {
    usingWebWorker: false,
    bridge: {
      init: (config) => controller.handleCommand({ type: "INIT", requestId: nextReqId(), config }),
      play: () => controller.handleCommand({ type: "PLAY", requestId: nextReqId() }),
      pause: () => controller.handleCommand({ type: "PAUSE", requestId: nextReqId() }),
      stepMs: (deltaMs) =>
        controller.handleCommand({ type: "STEP_MS", requestId: nextReqId(), deltaMs }),
      setSpeed: (speed) =>
        controller.handleCommand({ type: "SET_SPEED", requestId: nextReqId(), speed }),
      reset: (seed) =>
        controller.handleCommand({ type: "RESET", requestId: nextReqId(), seed }),
      injectFault: (action, faultId) =>
        controller.handleCommand({
          type: "INJECT_FAULT",
          requestId: nextReqId(),
          action,
          faultId,
        }),
      dispose: () => controller.dispose(),
    },
  };
}

export const useSimulationStore = create<SimulationStoreState>((set, get) => ({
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

  initLoadBalancerLab: (options) => {
    clearPlayLoop();
    activeBridge?.dispose();
    activeBridge = null;

    const currentStrategy = get().strategy;
    const currentRps = get().targetRps;
    const nodeBSlowdown = get().nodeBSlowdown;

    const config = buildLoadBalancerLabSimulationConfig({
      seed: options?.seed ?? 4201,
      strategy: currentStrategy,
      baseRps: LOAD_BALANCER_BASE_RPS,
      nodeBSlowdown,
    });

    // Synchronous initial snapshot guarantees immediate zero-flicker hydration
    const initialEngine = new SimulationEngine(config);
    const initialSnapshot = initialEngine.getSnapshot();

    const scheduleCreditStep = (): void => {
      if (playLoopTimer !== null) {
        clearTimeout(playLoopTimer);
      }
      playLoopTimer = setTimeout(() => {
        playLoopTimer = null;
        if (get().status !== "running" || !activeBridge || stepInFlight) {
          return;
        }
        stepInFlight = true;
        const virtualDeltaMs = Math.max(10, Math.round(50 * get().speed));
        activeBridge.stepMs(virtualDeltaMs);
      }, 65);
    };

    const handleWorkerEvent = (ev: WorkerEvent): void => {
      switch (ev.type) {
        case "READY":
          set({
            initialized: true,
            snapshot: ev.snapshot,
            status: ev.snapshot.status,
            speed: ev.snapshot.speed,
            lastError: null,
          });
          break;
        case "SNAPSHOT_BATCH": {
          const wasInFlight = stepInFlight;
          stepInFlight = false;
          set((state) => {
            const recoveredMap: Record<string, boolean> = { ...state.recoveredNodeIds };
            for (const node of Object.values(ev.snapshot.nodes)) {
              const lbTargets = ev.snapshot.nodes["lb-primary"]?.healthyTargets;
              if (
                node.status === "healthy" &&
                lbTargets &&
                lbTargets.includes(node.id)
              ) {
                delete recoveredMap[node.id];
              }
            }
            return {
              snapshot: ev.snapshot,
              speed: ev.snapshot.speed,
              droppedEventsCount: state.droppedEventsCount + ev.droppedEventsCount,
              recoveredNodeIds: recoveredMap,
            };
          });
          if (wasInFlight && get().status === "running") {
            scheduleCreditStep();
          }
          break;
        }
        case "EVENT_BATCH":
          set((state) => {
            const combined = [...state.eventLog, ...ev.events];
            const trimmed =
              combined.length > MAX_UI_EVENT_LOG
                ? combined.slice(combined.length - MAX_UI_EVENT_LOG)
                : combined;
            return {
              eventLog: trimmed,
              droppedEventsCount: state.droppedEventsCount + ev.droppedCount,
            };
          });
          break;
        case "STATUS_CHANGED":
          set({ speed: ev.speed });
          break;
        case "ERROR":
          stepInFlight = false;
          set({ lastError: ev.message });
          break;
      }
    };

    const { bridge, usingWebWorker } = createWorkerBridge(handleWorkerEvent);
    activeBridge = bridge;

    set({
      initialized: true,
      usingWebWorker,
      snapshot: initialSnapshot,
      status: initialSnapshot.status,
      eventLog: [],
      droppedEventsCount: 0,
      lastError: null,
      reducedMotion: prefersReducedMotion(),
      selectedNodeId:
        options?.selectedNodeId !== undefined
          ? options.selectedNodeId
          : (get().selectedNodeId ?? "api-2"),
    });

    bridge.init(config);
    if (currentRps !== LOAD_BALANCER_BASE_RPS) {
      bridge.injectFault({
        type: "TRAFFIC_MULTIPLIER",
        nodeId: "client-edge",
        multiplier: currentRps / LOAD_BALANCER_BASE_RPS,
      });
    }
  },

  play: () => {
    if (get().status === "running") return;
    set({ status: "running" });
    if (activeBridge && !stepInFlight) {
      stepInFlight = true;
      const virtualDeltaMs = Math.max(10, Math.round(50 * get().speed));
      activeBridge.stepMs(virtualDeltaMs);
    }
  },

  pause: () => {
    clearPlayLoop();
    set({ status: "paused" });
  },

  togglePlay: () => {
    if (get().status === "running") {
      get().pause();
    } else {
      get().play();
    }
  },

  stepMs: (deltaMs) => {
    activeBridge?.stepMs(deltaMs);
  },

  reset: () => {
    clearPlayLoop();
    const rps = get().targetRps;
    set({
      status: "idle",
      eventLog: [],
      droppedEventsCount: 0,
      recoveredNodeIds: {},
      inspectedRequestId: null,
    });
    activeBridge?.reset();
    if (rps !== LOAD_BALANCER_BASE_RPS) {
      activeBridge?.injectFault({
        type: "TRAFFIC_MULTIPLIER",
        nodeId: "client-edge",
        multiplier: rps / LOAD_BALANCER_BASE_RPS,
      });
    }
  },

  setSpeed: (speed) => {
    set({ speed });
    activeBridge?.setSpeed(speed);
  },

  setTargetRps: (rps) => {
    const clamped = Math.max(10, Math.min(1200, Math.round(rps)));
    set({ targetRps: clamped });
    activeBridge?.injectFault({
      type: "TRAFFIC_MULTIPLIER",
      nodeId: "client-edge",
      multiplier: clamped / LOAD_BALANCER_BASE_RPS,
    });
  },

  setRoutingStrategy: (strategy) => {
    const wasPlaying = get().status === "running";
    set({ strategy });
    get().initLoadBalancerLab({ selectedNodeId: get().selectedNodeId });
    if (wasPlaying) {
      get().play();
    }
  },

  toggleNodeFailure: (nodeId) => {
    const snap = get().snapshot;
    const node = snap?.nodes[nodeId];
    if (!node) return;
    if (node.status === "failed") {
      set((state) => ({
        recoveredNodeIds: { ...state.recoveredNodeIds, [nodeId]: true },
      }));
      activeBridge?.injectFault({ type: "NODE_RECOVER", nodeId });
    } else {
      activeBridge?.injectFault({ type: "NODE_CRASH", nodeId });
    }
  },

  toggleNodeSlowdown: (nodeId) => {
    const currentlySlow = Boolean(get().slowedNodeIds[nodeId]);
    set((state) => ({
      slowedNodeIds: { ...state.slowedNodeIds, [nodeId]: !currentlySlow },
    }));
    if (currentlySlow) {
      activeBridge?.injectFault({
        type: "CLEAR_LATENCY_SPIKE",
        targetType: "node",
        targetId: nodeId,
      });
    } else {
      activeBridge?.injectFault({
        type: "LATENCY_SPIKE",
        targetType: "node",
        targetId: nodeId,
        multiplier: 5.5,
        additiveMs: 40,
      });
    }
  },

  selectNode: (nodeId) => set({ selectedNodeId: nodeId }),
  hoverNode: (nodeId) => set({ hoveredNodeId: nodeId }),
  inspectRequest: (requestId) => set({ inspectedRequestId: requestId }),
  setViewMode: (viewMode) => set({ viewMode }),
  setCameraPreset: (cameraPreset) =>
    set((state) => ({ cameraPreset, cameraResetNonce: state.cameraResetNonce + 1 })),
  triggerResetCamera: () =>
    set((state) => ({
      cameraPreset: "isometric",
      cameraResetNonce: state.cameraResetNonce + 1,
    })),
  setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),

  dispose: () => {
    clearPlayLoop();
    activeBridge?.dispose();
    activeBridge = null;
    set({ initialized: false, snapshot: null, status: "idle" });
  },
}));
