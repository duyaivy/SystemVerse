"use client";

import { create } from "zustand";
import { SimulationEngine } from "@/engine/engine";
import type {
  FaultAction,
  SimulationConfig,
  SimulationDomainEvent,
  SimulationSnapshot,
  SimulationStatus,
  SimTimeMs,
} from "@/engine/types";
import type {
  ArchitectureDocument,
  ArchitectureVisibilityType,
  SavedArchitectureDto,
} from "@/lib/backendContracts";
import {
  canRedo,
  canUndo,
  createInitialHistory,
  executeEditorCommand,
  redoHistory,
  undoHistory,
  type CommandExecutionResult,
  type EditorCommand,
  type EditorHistoryState,
} from "@/lib/playground/commands";
import {
  compileArchitectureToSimulationConfig,
  runDeterministicBenchmark,
  type PlaygroundBenchmarkResult,
} from "@/lib/playground/compiler";
import { parseUntrustedArchitectureJson } from "@/lib/playground/serialization";
import { cloneTemplateDocument, PLAYGROUND_TEMPLATES } from "@/lib/playground/templates";
import {
  validateArchitecture,
  type ArchitectureValidationReport,
} from "@/lib/playground/validator";
import { prefersReducedMotion } from "@/scene/lib/webglSupport";
import type {
  CameraPreset,
  GraphicsQuality,
  ViewportMode,
} from "@/scene/types";
import { SimulationWorkerClient } from "@/workers/client";
import type { WorkerEvent } from "@/workers/protocol";
import { SimulationWorkerController } from "@/workers/simulationWorkerCore";

export const PLAYGROUND_GUEST_DRAFT_KEY = "systemverse:playground-draft:v2";
const MAX_PLAYGROUND_EVENT_LOG = 120;
const MAX_METRICS_HISTORY = 60;

export interface MetricsTimePoint {
  readonly simTimeMs: number;
  readonly incomingRps: number;
  readonly completedRps: number;
  readonly p50LatencyMs: number;
  readonly p95LatencyMs: number;
  readonly p99LatencyMs: number;
  readonly errorRatePct: number;
  readonly queueDepth: number;
}

export interface BaselineSnapshotRecord {
  readonly label: string;
  readonly capturedAtIso: string;
  readonly nodeCount: number;
  readonly connectionCount: number;
  readonly benchmark: PlaygroundBenchmarkResult;
}

export type AutosaveStatus = "idle" | "saving" | "saved" | "conflict" | "error";

export interface PlaygroundGuestDraftPayload {
  readonly schemaVersion: 2;
  readonly savedAtIso: string;
  readonly title: string;
  readonly description: string;
  readonly document: ArchitectureDocument;
}

interface WorkerBridge {
  init(config: SimulationConfig): void;
  play(): void;
  pause(): void;
  stepMs(deltaMs: SimTimeMs): void;
  stepEvents(count: number): void;
  setSpeed(speed: number): void;
  reset(seed?: number | string): void;
  injectFault(action: FaultAction, faultId?: string): void;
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
          stepEvents: (count) => client.stepEvent(count),
          setSpeed: (speed) => client.setSpeed(speed),
          reset: (seed) => client.reset(seed),
          injectFault: (action, faultId) => client.injectFault(action, faultId),
          dispose: () => client.dispose(),
        },
      };
    } catch {
      // Fallback to synchronous local controller when worker instantiation fails
    }
  }

  const controller = new SimulationWorkerController(onEvent);
  const nextReqId = () => `pg-local-${fallbackCmdSeq++}`;

  return {
    usingWebWorker: false,
    bridge: {
      init: (config) =>
        controller.handleCommand({ type: "INIT", requestId: nextReqId(), config }),
      play: () =>
        controller.handleCommand({ type: "PLAY", requestId: nextReqId() }),
      pause: () =>
        controller.handleCommand({ type: "PAUSE", requestId: nextReqId() }),
      stepMs: (deltaMs) =>
        controller.handleCommand({
          type: "STEP_MS",
          requestId: nextReqId(),
          deltaMs,
        }),
      stepEvents: (count) =>
        controller.handleCommand({
          type: "STEP_EVENT",
          requestId: nextReqId(),
          count,
        }),
      setSpeed: (speed) =>
        controller.handleCommand({
          type: "SET_SPEED",
          requestId: nextReqId(),
          speed,
        }),
      reset: (seed) =>
        controller.handleCommand({
          type: "RESET",
          requestId: nextReqId(),
          seed,
        }),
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

function toMetricsPoint(snapshot: SimulationSnapshot): MetricsTimePoint {
  return {
    simTimeMs: snapshot.simTimeMs,
    incomingRps: snapshot.metrics.incomingRps,
    completedRps: snapshot.metrics.completedRps,
    p50LatencyMs: snapshot.metrics.p50LatencyMs,
    p95LatencyMs: snapshot.metrics.p95LatencyMs,
    p99LatencyMs: snapshot.metrics.p99LatencyMs,
    errorRatePct: Number((snapshot.metrics.errorRate * 100).toFixed(2)),
    queueDepth: snapshot.metrics.queueDepth,
  };
}

const DEFAULT_TEMPLATE = PLAYGROUND_TEMPLATES[0]!;
const INITIAL_DOC = cloneTemplateDocument(DEFAULT_TEMPLATE.id);
const INITIAL_VALIDATION = validateArchitecture(INITIAL_DOC);

export interface PlaygroundStoreState {
  // Editor Document & History
  readonly history: EditorHistoryState;
  readonly validation: ArchitectureValidationReport;
  readonly selectedNodeIds: ReadonlyArray<string>;
  readonly selectedConnectionId: string | null;
  readonly selectedGroupId: string | null;
  readonly hoveredNodeId: string | null;
  readonly editorTool: "select" | "connect";
  readonly connectSourceNodeId: string | null;
  readonly snapToGrid: boolean;
  readonly viewMode: ViewportMode;
  readonly cameraPreset: CameraPreset;
  readonly cameraResetNonce: number;
  readonly graphicsQuality: GraphicsQuality;
  readonly reducedMotion: boolean;
  readonly lastEditorError: string | null;

  // Simulation Runtime
  readonly simInitialized: boolean;
  readonly usingWebWorker: boolean;
  readonly snapshot: SimulationSnapshot | null;
  readonly status: SimulationStatus;
  readonly speed: number;
  readonly seed: number | string;
  readonly eventLog: ReadonlyArray<SimulationDomainEvent>;
  readonly droppedEventsCount: number;
  readonly metricsHistory: ReadonlyArray<MetricsTimePoint>;
  readonly inspectedTraceId: string | null;
  readonly lastSimError: string | null;

  // Baseline vs Modified Comparison
  readonly baseline: BaselineSnapshotRecord | null;
  readonly currentComparison: PlaygroundBenchmarkResult | null;

  // Persistence & Autosave
  readonly activeArchId: string | null;
  readonly activeTitle: string;
  readonly activeDescription: string;
  readonly activeVisibility: ArchitectureVisibilityType;
  readonly serverVersion: number | null;
  readonly isDirty: boolean;
  readonly autosaveEnabled: boolean;
  readonly autosaveStatus: AutosaveStatus;
  readonly conflictServerVersion: number | null;
  readonly lastSavedAtIso: string | null;
  readonly hasHydratedDraft: boolean;

  // Actions
  initSimulation(): void;
  hydrateGuestDraft(): void;
  persistGuestDraftNow(): void;
  clearGuestDraft(): void;
  dispatchCommand(command: EditorCommand): CommandExecutionResult;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  selectNodes(nodeIds: ReadonlyArray<string>): void;
  toggleSelectNode(nodeId: string, multi: boolean): void;
  selectConnection(connectionId: string | null): void;
  selectGroup(groupId: string | null): void;
  hoverNode(nodeId: string | null): void;
  setEditorTool(tool: "select" | "connect"): void;
  setConnectSourceNodeId(nodeId: string | null): void;
  setSnapToGrid(snap: boolean): void;
  setViewMode(mode: ViewportMode): void;
  setCameraPreset(preset: CameraPreset): void;
  triggerResetCamera(): void;
  setGraphicsQuality(quality: GraphicsQuality): void;
  setReducedMotion(reduced: boolean): void;
  setActiveMeta(patch: {
    readonly title?: string;
    readonly description?: string;
    readonly visibility?: ArchitectureVisibilityType;
  }): void;
  loadTemplate(templateId: string): void;
  resetArchitecture(): void;
  loadSavedArchitecture(arch: SavedArchitectureDto): void;
  markCloudSaved(arch: SavedArchitectureDto): void;
  setAutosaveEnabled(enabled: boolean): void;
  setAutosaveState(patch: {
    readonly status?: AutosaveStatus;
    readonly conflictServerVersion?: number | null;
    readonly lastSavedAtIso?: string | null;
    readonly isDirty?: boolean;
  }): void;
  clearCloudBinding(): void;

  // Simulation controls
  play(): void;
  pause(): void;
  togglePlay(): void;
  stepMs(deltaMs: SimTimeMs): void;
  stepEvents(count?: number): void;
  resetSimulation(): void;
  setSpeed(speed: number): void;
  setSeed(seed: number | string): void;
  injectFault(action: FaultAction): void;
  inspectTrace(traceId: string | null): void;

  // Baseline comparison
  captureBaseline(label?: string): void;
  compareWithBaseline(): void;
  clearBaseline(): void;

  disposeSimulation(): void;
}

export const usePlaygroundStore = create<PlaygroundStoreState>((set, get) => {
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
          simInitialized: true,
          snapshot: ev.snapshot,
          status: ev.snapshot.status,
          speed: ev.snapshot.speed,
          metricsHistory: [toMetricsPoint(ev.snapshot)],
          lastSimError: null,
        });
        break;
      case "SNAPSHOT_BATCH": {
        const wasInFlight = stepInFlight;
        stepInFlight = false;
        set((state) => {
          const prevLast = state.metricsHistory[state.metricsHistory.length - 1];
          const nextHistory =
            prevLast && prevLast.simTimeMs === ev.snapshot.simTimeMs
              ? state.metricsHistory
              : [...state.metricsHistory, toMetricsPoint(ev.snapshot)].slice(
                  -MAX_METRICS_HISTORY,
                );
          return {
            snapshot: ev.snapshot,
            speed: ev.snapshot.speed,
            metricsHistory: nextHistory,
            droppedEventsCount: state.droppedEventsCount + ev.droppedEventsCount,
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
            combined.length > MAX_PLAYGROUND_EVENT_LOG
              ? combined.slice(combined.length - MAX_PLAYGROUND_EVENT_LOG)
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
        set({ lastSimError: ev.message, status: "paused" });
        break;
    }
  };

  const syncSimulationToDocument = (doc: ArchitectureDocument): void => {
    clearPlayLoop();
    const report = validateArchitecture(doc);
    if (!report.validForSimulation) {
      activeBridge?.dispose();
      activeBridge = null;
      set({
        validation: report,
        simInitialized: false,
        snapshot: null,
        status: "idle",
        eventLog: [],
        metricsHistory: [],
        inspectedTraceId: null,
        lastSimError: null,
      });
      return;
    }

    const compiled = compileArchitectureToSimulationConfig(doc, {
      seed: get().seed,
    });
    const engine = new SimulationEngine(compiled.config);
    const initialSnapshot = engine.getSnapshot();

    let bridge = activeBridge;
    let usingWebWorker = get().usingWebWorker;
    if (!bridge) {
      const created = createWorkerBridge(handleWorkerEvent);
      bridge = created.bridge;
      usingWebWorker = created.usingWebWorker;
      activeBridge = bridge;
    }

    set({
      validation: report,
      simInitialized: true,
      usingWebWorker,
      snapshot: initialSnapshot,
      status: "idle",
      eventLog: [],
      droppedEventsCount: 0,
      metricsHistory: [toMetricsPoint(initialSnapshot)],
      inspectedTraceId: null,
      lastSimError: null,
    });

    bridge.init(compiled.config);
  };

  const persistDraftIfClient = (): void => {
    if (typeof window === "undefined") return;
    try {
      const s = get();
      const payload: PlaygroundGuestDraftPayload = {
        schemaVersion: 2,
        savedAtIso: new Date().toISOString(),
        title: s.activeTitle,
        description: s.activeDescription,
        document: s.history.present,
      };
      window.localStorage.setItem(
        PLAYGROUND_GUEST_DRAFT_KEY,
        JSON.stringify(payload),
      );
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  };

  return {
    history: createInitialHistory(INITIAL_DOC),
    validation: INITIAL_VALIDATION,
    selectedNodeIds: INITIAL_DOC.nodes[0] ? [INITIAL_DOC.nodes[0].id] : [],
    selectedConnectionId: null,
    selectedGroupId: null,
    hoveredNodeId: null,
    editorTool: "select",
    connectSourceNodeId: null,
    snapToGrid: true,
    viewMode: "3d",
    cameraPreset: "isometric",
    cameraResetNonce: 0,
    graphicsQuality: "balanced",
    reducedMotion: false,
    lastEditorError: null,

    simInitialized: false,
    usingWebWorker: false,
    snapshot: null,
    status: "idle",
    speed: 1,
    seed: 4201,
    eventLog: [],
    droppedEventsCount: 0,
    metricsHistory: [],
    inspectedTraceId: null,
    lastSimError: null,

    baseline: null,
    currentComparison: null,

    activeArchId: null,
    activeTitle: DEFAULT_TEMPLATE.titleEn,
    activeDescription: DEFAULT_TEMPLATE.descriptionEn,
    activeVisibility: "PRIVATE",
    serverVersion: null,
    isDirty: false,
    autosaveEnabled: true,
    autosaveStatus: "idle",
    conflictServerVersion: null,
    lastSavedAtIso: null,
    hasHydratedDraft: false,

    initSimulation: () => {
      set({ reducedMotion: prefersReducedMotion() });
      syncSimulationToDocument(get().history.present);
    },

    hydrateGuestDraft: () => {
      if (typeof window === "undefined" || get().hasHydratedDraft) return;
      try {
        const raw = window.localStorage.getItem(PLAYGROUND_GUEST_DRAFT_KEY);
        if (!raw) {
          set({ hasHydratedDraft: true });
          return;
        }
        const parsed = JSON.parse(raw) as Partial<PlaygroundGuestDraftPayload>;
        if (!parsed.document) {
          set({ hasHydratedDraft: true });
          return;
        }
        const migrated = parseUntrustedArchitectureJson(
          JSON.stringify(parsed.document),
        );
        set({
          history: createInitialHistory(migrated.document),
          activeTitle:
            typeof parsed.title === "string" && parsed.title.trim().length > 0
              ? parsed.title.trim()
              : DEFAULT_TEMPLATE.titleEn,
          activeDescription:
            typeof parsed.description === "string" ? parsed.description : "",
          selectedNodeIds: migrated.document.nodes[0]
            ? [migrated.document.nodes[0].id]
            : [],
          selectedConnectionId: null,
          selectedGroupId: null,
          hasHydratedDraft: true,
          isDirty: false,
        });
        syncSimulationToDocument(migrated.document);
      } catch {
        set({ hasHydratedDraft: true });
      }
    },

    persistGuestDraftNow: () => {
      persistDraftIfClient();
    },

    clearGuestDraft: () => {
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(PLAYGROUND_GUEST_DRAFT_KEY);
        } catch {
          // ignore
        }
      }
      get().resetArchitecture();
    },

    dispatchCommand: (command) => {
      const result = executeEditorCommand(get().history, command);
      if (result.error) {
        set({ lastEditorError: result.error });
        return result;
      }

      const nextDoc = result.history.present;
      const nodeIdSet = new Set(nextDoc.nodes.map((n) => n.id));
      const connIdSet = new Set(nextDoc.connections.map((c) => c.id));
      const groupIdSet = new Set((nextDoc.groups ?? []).map((g) => g.id));

      let nextSelectedNodes = get().selectedNodeIds.filter((id) =>
        nodeIdSet.has(id),
      );
      let nextSelectedConn =
        get().selectedConnectionId && connIdSet.has(get().selectedConnectionId!)
          ? get().selectedConnectionId
          : null;
      let nextSelectedGroup =
        get().selectedGroupId && groupIdSet.has(get().selectedGroupId!)
          ? get().selectedGroupId
          : null;

      if (result.createdNodeIds && result.createdNodeIds.length > 0) {
        nextSelectedNodes = [...result.createdNodeIds];
        nextSelectedConn = null;
        nextSelectedGroup = null;
      } else if (result.createdConnectionId) {
        nextSelectedConn = result.createdConnectionId;
        nextSelectedNodes = [];
        nextSelectedGroup = null;
      } else if (result.createdGroupId) {
        nextSelectedGroup = result.createdGroupId;
      }

      set({
        history: result.history,
        selectedNodeIds: nextSelectedNodes,
        selectedConnectionId: nextSelectedConn,
        selectedGroupId: nextSelectedGroup,
        lastEditorError: null,
        isDirty: true,
        currentComparison: null,
      });

      syncSimulationToDocument(nextDoc);
      persistDraftIfClient();
      return result;
    },

    undo: () => {
      const prev = get().history;
      if (!canUndo(prev)) return;
      const nextHistory = undoHistory(prev);
      set({
        history: nextHistory,
        lastEditorError: null,
        isDirty: true,
        currentComparison: null,
      });
      syncSimulationToDocument(nextHistory.present);
      persistDraftIfClient();
    },

    redo: () => {
      const prev = get().history;
      if (!canRedo(prev)) return;
      const nextHistory = redoHistory(prev);
      set({
        history: nextHistory,
        lastEditorError: null,
        isDirty: true,
        currentComparison: null,
      });
      syncSimulationToDocument(nextHistory.present);
      persistDraftIfClient();
    },

    canUndo: () => canUndo(get().history),
    canRedo: () => canRedo(get().history),

    selectNodes: (nodeIds) =>
      set({
        selectedNodeIds: nodeIds,
        selectedConnectionId: null,
        selectedGroupId: null,
      }),

    toggleSelectNode: (nodeId, multi) =>
      set((state) => {
        if (!multi) {
          return {
            selectedNodeIds: [nodeId],
            selectedConnectionId: null,
            selectedGroupId: null,
          };
        }
        const exists = state.selectedNodeIds.includes(nodeId);
        return {
          selectedNodeIds: exists
            ? state.selectedNodeIds.filter((id) => id !== nodeId)
            : [...state.selectedNodeIds, nodeId],
          selectedConnectionId: null,
          selectedGroupId: null,
        };
      }),

    selectConnection: (connectionId) =>
      set({
        selectedConnectionId: connectionId,
        selectedNodeIds: connectionId ? [] : get().selectedNodeIds,
        selectedGroupId: null,
      }),

    selectGroup: (groupId) =>
      set({
        selectedGroupId: groupId,
      }),

    hoverNode: (hoveredNodeId) => set({ hoveredNodeId }),

    setEditorTool: (editorTool) =>
      set({
        editorTool,
        connectSourceNodeId: null,
      }),

    setConnectSourceNodeId: (connectSourceNodeId) => set({ connectSourceNodeId }),
    setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
    setViewMode: (viewMode) => set({ viewMode }),
    setCameraPreset: (cameraPreset) =>
      set((state) => ({
        cameraPreset,
        cameraResetNonce: state.cameraResetNonce + 1,
      })),
    triggerResetCamera: () =>
      set((state) => ({
        cameraPreset: "isometric",
        cameraResetNonce: state.cameraResetNonce + 1,
      })),
    setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
    setReducedMotion: (reducedMotion) => set({ reducedMotion }),

    setActiveMeta: (patch) =>
      set((state) => ({
        activeTitle: patch.title ?? state.activeTitle,
        activeDescription: patch.description ?? state.activeDescription,
        activeVisibility: patch.visibility ?? state.activeVisibility,
        isDirty: true,
      })),

    loadTemplate: (templateId) => {
      const tpl =
        PLAYGROUND_TEMPLATES.find((t) => t.id === templateId) ??
        DEFAULT_TEMPLATE;
      const doc = cloneTemplateDocument(tpl.id);
      get().dispatchCommand({
        type: "REPLACE_DOCUMENT",
        document: doc,
        labelVi: `Nạp mẫu ${tpl.titleVi}`,
        labelEn: `Load template ${tpl.titleEn}`,
      });
      set({
        activeArchId: null,
        serverVersion: null,
        activeTitle: tpl.titleEn,
        activeDescription: tpl.descriptionEn,
        activeVisibility: "PRIVATE",
        selectedNodeIds: doc.nodes[0] ? [doc.nodes[0].id] : [],
        selectedConnectionId: null,
        baseline: null,
        currentComparison: null,
        autosaveStatus: "idle",
        conflictServerVersion: null,
      });
      persistDraftIfClient();
    },

    resetArchitecture: () => {
      const doc = cloneTemplateDocument("minimal-starter");
      get().dispatchCommand({
        type: "REPLACE_DOCUMENT",
        document: doc,
        labelVi: "Đặt lại kiến trúc mặc định",
        labelEn: "Reset architecture",
      });
      set({
        activeArchId: null,
        serverVersion: null,
        activeTitle: "Custom Architecture",
        activeDescription: "",
        activeVisibility: "PRIVATE",
        selectedNodeIds: doc.nodes[0] ? [doc.nodes[0].id] : [],
        selectedConnectionId: null,
        baseline: null,
        currentComparison: null,
        autosaveStatus: "idle",
        conflictServerVersion: null,
      });
      persistDraftIfClient();
    },

    loadSavedArchitecture: (arch) => {
      const migrated = parseUntrustedArchitectureJson(
        JSON.stringify(arch.latestDocument),
      );
      const nextHistory = createInitialHistory(migrated.document);
      set({
        history: nextHistory,
        activeArchId: arch.id,
        activeTitle: arch.title,
        activeDescription: arch.description,
        activeVisibility: arch.visibility,
        serverVersion: arch.currentVersion,
        isDirty: false,
        autosaveStatus: "saved",
        conflictServerVersion: null,
        lastSavedAtIso: arch.updatedAtIso,
        selectedNodeIds: migrated.document.nodes[0]
          ? [migrated.document.nodes[0].id]
          : [],
        selectedConnectionId: null,
        baseline: null,
        currentComparison: null,
        lastEditorError: null,
      });
      syncSimulationToDocument(migrated.document);
      persistDraftIfClient();
    },

    markCloudSaved: (arch) =>
      set({
        activeArchId: arch.id,
        activeTitle: arch.title,
        activeDescription: arch.description,
        activeVisibility: arch.visibility,
        serverVersion: arch.currentVersion,
        isDirty: false,
        autosaveStatus: "saved",
        conflictServerVersion: null,
        lastSavedAtIso: arch.updatedAtIso,
      }),

    setAutosaveEnabled: (autosaveEnabled) => set({ autosaveEnabled }),

    setAutosaveState: (patch) =>
      set((state) => ({
        autosaveStatus: patch.status ?? state.autosaveStatus,
        conflictServerVersion:
          patch.conflictServerVersion !== undefined
            ? patch.conflictServerVersion
            : state.conflictServerVersion,
        lastSavedAtIso:
          patch.lastSavedAtIso !== undefined
            ? patch.lastSavedAtIso
            : state.lastSavedAtIso,
        isDirty: patch.isDirty !== undefined ? patch.isDirty : state.isDirty,
      })),

    clearCloudBinding: () =>
      set({
        activeArchId: null,
        serverVersion: null,
        autosaveStatus: "idle",
        conflictServerVersion: null,
      }),

    play: () => {
      if (!get().validation.validForSimulation || !activeBridge) return;
      if (get().status === "running") return;
      set({ status: "running", lastSimError: null });
      if (!stepInFlight) {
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
      if (!get().validation.validForSimulation || !activeBridge) return;
      activeBridge.stepMs(deltaMs);
    },

    stepEvents: (count = 1) => {
      if (!get().validation.validForSimulation || !activeBridge) return;
      activeBridge.stepEvents(count);
    },

    resetSimulation: () => {
      clearPlayLoop();
      set({
        status: "idle",
        eventLog: [],
        droppedEventsCount: 0,
        inspectedTraceId: null,
        lastSimError: null,
      });
      syncSimulationToDocument(get().history.present);
    },

    setSpeed: (speed) => {
      set({ speed });
      activeBridge?.setSpeed(speed);
    },

    setSeed: (seed) => {
      set({ seed });
      syncSimulationToDocument(get().history.present);
    },

    injectFault: (action) => {
      activeBridge?.injectFault(action);
    },

    inspectTrace: (inspectedTraceId) => set({ inspectedTraceId }),

    captureBaseline: (label) => {
      const state = get();
      if (!state.validation.validForSimulation) return;
      const benchmark = runDeterministicBenchmark(state.history.present, {
        seed: state.seed,
        durationMs: 5000,
      });
      set({
        baseline: {
          label: label ?? state.activeTitle,
          capturedAtIso: new Date().toISOString(),
          nodeCount: state.history.present.nodes.length,
          connectionCount: state.history.present.connections.length,
          benchmark,
        },
        currentComparison: benchmark,
      });
    },

    compareWithBaseline: () => {
      const state = get();
      if (!state.validation.validForSimulation) return;
      const benchmark = runDeterministicBenchmark(state.history.present, {
        seed: state.seed,
        durationMs: 5000,
      });
      set({ currentComparison: benchmark });
    },

    clearBaseline: () => set({ baseline: null, currentComparison: null }),

    disposeSimulation: () => {
      clearPlayLoop();
      activeBridge?.dispose();
      activeBridge = null;
    },
  };
});
