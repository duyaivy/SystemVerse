import type { NodeHealthStatus, NodeKind } from "@/engine/types";

export type SceneNodeKind = NodeKind | "cluster";

export type SceneVisualState =
  | "healthy"
  | "overloaded"
  | "offline"
  | "recovering";

export type PacketVisualKind =
  | "in_flight"
  | "succeeded"
  | "failed"
  | "queued"
  | "cache_hit"
  | "cache_miss"
  | "replication";

export type CameraPreset = "isometric" | "top_down" | "fit";

export type GraphicsQuality = "low" | "balanced" | "high";

export type ViewportMode = "3d" | "2d" | "text";

export type Vec3Tuple = readonly [number, number, number];

export interface SceneNodeViewModel {
  readonly id: string;
  readonly kind: SceneNodeKind;
  readonly label: string;
  readonly position: Vec3Tuple;
  readonly regionId?: string;
  readonly status: NodeHealthStatus;
  readonly visualState: SceneVisualState;
  readonly utilization: number;
  readonly queueDepth: number;
  readonly maxQueueDepth: number;
  readonly activeRequests: number;
  readonly maxConcurrency: number;
  readonly processedCount: number;
  readonly rejectedCount: number;
  readonly failedCount: number;
  readonly isBackpressured: boolean;
  readonly isSelected: boolean;
  readonly isHovered: boolean;
  readonly isConnectedToSelected: boolean;
  readonly isTraceHighlighted?: boolean;
  readonly replicas?: number;
}

export interface SceneEdgeViewModel {
  readonly id: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly from: Vec3Tuple;
  readonly to: Vec3Tuple;
  readonly enabled: boolean;
  readonly inFlightCount: number;
  readonly packetLossRate: number;
  readonly latencyMultiplier: number;
  readonly isHighlighted: boolean;
  readonly isSelected?: boolean;
  readonly isTraceHighlighted?: boolean;
  readonly isDegraded: boolean;
  readonly isPartitioned: boolean;
}

export interface SceneRegionViewModel {
  readonly id: string;
  readonly label: string;
  readonly center: Vec3Tuple;
  readonly size: readonly [number, number];
  readonly accentHex: string;
  readonly tierCode: string;
}

export interface PooledPacketDescriptor {
  readonly id: string;
  readonly edgeId: string;
  readonly from: Vec3Tuple;
  readonly to: Vec3Tuple;
  readonly progress: number;
  readonly kind: PacketVisualKind;
  readonly scale: number;
}

export interface PacketPoolFrame {
  readonly descriptors: ReadonlyArray<PooledPacketDescriptor>;
  readonly totalActiveInEngine: number;
  readonly renderedCount: number;
  readonly isSampled: boolean;
  readonly samplingStride: number;
}

export interface SceneBounds {
  readonly center: Vec3Tuple;
  readonly radius: number;
}
