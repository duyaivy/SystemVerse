import type { NodeSnapshot } from "@/engine/types";
import type {
  GraphicsQuality,
  PacketVisualKind,
  SceneNodeKind,
  SceneVisualState,
} from "../types";

export interface NodeStateVisualToken {
  readonly state: SceneVisualState;
  readonly label: string;
  readonly primaryHex: string;
  readonly emissiveHex: string;
  readonly ringHex: string;
  /** Accessible non-color geometric symbol / pattern identifier. */
  readonly glyph: "✓" | "▲" | "✕" | "↻";
  readonly indicatorShape: "ring" | "pyramid" | "cross" | "split_arc";
  readonly dashedRing: boolean;
  readonly elevationOffsetY: number;
}

const NODE_STATE_TOKENS: Record<SceneVisualState, NodeStateVisualToken> = {
  healthy: {
    state: "healthy",
    label: "Healthy",
    primaryHex: "#10b981", // emerald-500
    emissiveHex: "#059669",
    ringHex: "#22d3ee", // cyan-400
    glyph: "✓",
    indicatorShape: "ring",
    dashedRing: false,
    elevationOffsetY: 0,
  },
  overloaded: {
    state: "overloaded",
    label: "Overloaded",
    primaryHex: "#f59e0b", // amber-500
    emissiveHex: "#d97706",
    ringHex: "#f59e0b",
    glyph: "▲",
    indicatorShape: "pyramid",
    dashedRing: true,
    elevationOffsetY: 0.08,
  },
  offline: {
    state: "offline",
    label: "Offline",
    primaryHex: "#ef4444", // red-500
    emissiveHex: "#7f1d1d",
    ringHex: "#ef4444",
    glyph: "✕",
    indicatorShape: "cross",
    dashedRing: true,
    elevationOffsetY: -0.14,
  },
  recovering: {
    state: "recovering",
    label: "Recovering",
    primaryHex: "#38bdf8", // sky-400
    emissiveHex: "#0284c7",
    ringHex: "#fbbf24",
    glyph: "↻",
    indicatorShape: "split_arc",
    dashedRing: true,
    elevationOffsetY: 0.03,
  },
};

export interface PacketVisualToken {
  readonly kind: PacketVisualKind;
  readonly label: string;
  readonly colorHex: string;
  readonly badgeSymbol: string;
  readonly scaleMultiplier: number;
}

const PACKET_VISUAL_TOKENS: Record<PacketVisualKind, PacketVisualToken> = {
  in_flight: {
    kind: "in_flight",
    label: "In-Flight Request",
    colorHex: "#22d3ee",
    badgeSymbol: "→",
    scaleMultiplier: 1.0,
  },
  succeeded: {
    kind: "succeeded",
    label: "Successful Request",
    colorHex: "#10b981",
    badgeSymbol: "✓",
    scaleMultiplier: 1.05,
  },
  failed: {
    kind: "failed",
    label: "Failed / Dropped",
    colorHex: "#ef4444",
    badgeSymbol: "✕",
    scaleMultiplier: 1.25,
  },
  queued: {
    kind: "queued",
    label: "Queued Request",
    colorHex: "#f59e0b",
    badgeSymbol: "≡",
    scaleMultiplier: 0.9,
  },
  cache_hit: {
    kind: "cache_hit",
    label: "Cache Hit",
    colorHex: "#34d399",
    badgeSymbol: "⚡",
    scaleMultiplier: 1.15,
  },
  cache_miss: {
    kind: "cache_miss",
    label: "Cache Miss",
    colorHex: "#fb923c",
    badgeSymbol: "○",
    scaleMultiplier: 1.1,
  },
  replication: {
    kind: "replication",
    label: "Replication Event",
    colorHex: "#a78bfa",
    badgeSymbol: "⇄",
    scaleMultiplier: 1.15,
  },
};

const NODE_KIND_COLORS: Record<SceneNodeKind, string> = {
  client: "#38bdf8",
  load_balancer: "#22d3ee",
  app_server: "#3b82f6",
  database: "#6366f1",
  cache: "#14b8a6",
  api_gateway: "#06b6d4",
  message_queue: "#eab308",
  worker: "#8b5cf6",
  external_service: "#94a3b8",
  cluster: "#0ea5e9",
};

export function getNodeVisualToken(state: SceneVisualState): NodeStateVisualToken {
  return NODE_STATE_TOKENS[state];
}

export function getPacketVisualToken(kind: PacketVisualKind): PacketVisualToken {
  return PACKET_VISUAL_TOKENS[kind];
}

export function getNodeKindAccentColor(kind: SceneNodeKind): string {
  return NODE_KIND_COLORS[kind];
}

/**
 * Purely maps an immutable NodeSnapshot into an accessible SceneVisualState.
 * Never mutates engine state or makes routing decisions.
 */
export function deriveNodeVisualState(
  snapshot: Pick<
    NodeSnapshot,
    "status" | "isBackpressured" | "modeledUtilization" | "queueDepth" | "maxQueueDepth"
  >,
  recentlyRecovered = false,
): SceneVisualState {
  if (snapshot.status === "failed") {
    return "offline";
  }
  if (recentlyRecovered || snapshot.status === "degraded") {
    return "recovering";
  }
  const queueRatio =
    snapshot.maxQueueDepth > 0 ? snapshot.queueDepth / snapshot.maxQueueDepth : 0;
  if (
    snapshot.isBackpressured ||
    snapshot.modeledUtilization >= 0.85 ||
    queueRatio >= 0.7
  ) {
    return "overloaded";
  }
  return "healthy";
}

export function getQualitySettings(quality: GraphicsQuality): {
  readonly maxDpr: number;
  readonly maxVisualPackets: number;
  readonly shadows: boolean;
  readonly antialias: boolean;
} {
  switch (quality) {
    case "low":
      return { maxDpr: 1, maxVisualPackets: 96, shadows: false, antialias: false };
    case "balanced":
      return { maxDpr: 1.5, maxVisualPackets: 256, shadows: false, antialias: true };
    case "high":
      return { maxDpr: 2, maxVisualPackets: 500, shadows: true, antialias: true };
  }
}
