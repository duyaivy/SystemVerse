"use client";

import * as React from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { AdaptiveDpr, Grid } from "@react-three/drei";
import * as THREE from "three";
import type { ArchitectureDocument } from "@/lib/backendContracts";
import type { SimulationSnapshot } from "@/engine/types";
import { getComponentCatalogItem } from "@/lib/playground/catalog";
import { snapCoordinate } from "@/lib/playground/commands";
import { PacketVisualPool } from "@/scene/lib/packetPool";
import { createSharedSceneResources } from "@/scene/lib/resourcePool";
import {
  computeSceneBounds,
  projectSchematicToWorld,
} from "@/scene/lib/topologyAdapter";
import {
  deriveNodeVisualState,
  getQualitySettings,
} from "@/scene/lib/visualSemantics";
import {
  DataPacket,
  NetworkEdge,
  RegionBoundary,
  SceneInfrastructureNode,
} from "@/scene/components";
import { TopologyCameraController } from "@/scene/TopologyCameraController";
import type {
  CameraPreset,
  GraphicsQuality,
  SceneEdgeViewModel,
  SceneNodeViewModel,
  SceneRegionViewModel,
  Vec3Tuple,
} from "@/scene/types";

export interface Playground3DCanvasHandle {
  capturePng(): string | null;
}

export interface Playground3DCanvasProps {
  readonly document: ArchitectureDocument;
  readonly snapshot: SimulationSnapshot | null;
  readonly selectedNodeIds: ReadonlyArray<string>;
  readonly selectedConnectionId: string | null;
  readonly hoveredNodeId: string | null;
  readonly inspectedTraceId: string | null;
  readonly snapToGrid: boolean;
  readonly cameraPreset: CameraPreset;
  readonly cameraResetNonce: number;
  readonly quality: GraphicsQuality;
  readonly reducedMotion: boolean;
  readonly onSelectNode: (nodeId: string, multi: boolean) => void;
  readonly onSelectConnection: (connectionId: string) => void;
  readonly onHoverNode: (nodeId: string | null) => void;
  readonly onMoveNode: (nodeId: string, xPct: number, yPct: number) => void;
  readonly onContextLost?: () => void;
}

function worldToSchematicPct(x: number, z: number): { x: number; y: number } {
  return {
    x: x / 0.16 + 50,
    y: z / 0.12 + 50,
  };
}

function CaptureBridge({
  captureRef,
}: {
  readonly captureRef: React.MutableRefObject<(() => string | null) | null>;
}): null {
  const { gl, scene, camera } = useThree();
  React.useEffect(() => {
    captureRef.current = () => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    };
    return () => {
      captureRef.current = null;
    };
  }, [gl, scene, camera, captureRef]);
  return null;
}

function WebGLContextLostGuard({
  onContextLost,
}: {
  readonly onContextLost?: () => void;
}): null {
  const gl = useThree((s) => s.gl);
  React.useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event): void => {
      event.preventDefault();
      onContextLost?.();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost, false);
    };
  }, [gl, onContextLost]);
  return null;
}

export const Playground3DCanvas = React.forwardRef<
  Playground3DCanvasHandle,
  Playground3DCanvasProps
>(function Playground3DCanvas(
  {
    document,
    snapshot,
    selectedNodeIds,
    selectedConnectionId,
    hoveredNodeId,
    inspectedTraceId,
    snapToGrid,
    cameraPreset,
    cameraResetNonce,
    quality,
    reducedMotion,
    onSelectNode,
    onSelectConnection,
    onHoverNode,
    onMoveNode,
    onContextLost,
  },
  ref,
): React.JSX.Element {
  const resources = React.useMemo(() => createSharedSceneResources(), []);
  const qualitySettings = React.useMemo(() => getQualitySettings(quality), [quality]);
  const captureFnRef = React.useRef<(() => string | null) | null>(null);
  const packetPoolRef = React.useRef<PacketVisualPool | null>(null);
  if (!packetPoolRef.current) {
    packetPoolRef.current = new PacketVisualPool(500);
  }

  const [draggingNodeId, setDraggingNodeId] = React.useState<string | null>(null);
  const [dragPreviewPos, setDragPreviewPos] = React.useState<{
    readonly x: number;
    readonly y: number;
  } | null>(null);

  React.useImperativeHandle(ref, () => ({
    capturePng: () => captureFnRef.current?.() ?? null,
  }));

  React.useEffect(() => {
    return () => {
      resources.dispose();
    };
  }, [resources]);

  const traceNodeIds = React.useMemo(() => {
    if (!inspectedTraceId || !snapshot?.recentTraces) return new Set<string>();
    const trace = snapshot.recentTraces.find((t) => t.id === inspectedTraceId);
    if (!trace) return new Set<string>();
    return new Set(trace.hops.map((h) => h.nodeId));
  }, [inspectedTraceId, snapshot]);

  const traceEdgeKeys = React.useMemo(() => {
    if (!inspectedTraceId || !snapshot?.recentTraces) return new Set<string>();
    const trace = snapshot.recentTraces.find((t) => t.id === inspectedTraceId);
    if (!trace) return new Set<string>();
    const keys = new Set<string>();
    for (let i = 0; i < trace.hops.length - 1; i += 1) {
      const a = trace.hops[i];
      const b = trace.hops[i + 1];
      if (a && b) keys.add(`${a.nodeId}->${b.nodeId}`);
    }
    return keys;
  }, [inspectedTraceId, snapshot]);

  const selectedSet = React.useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const staticBounds = React.useMemo(() => {
    const mockNodes: SceneNodeViewModel[] = document.nodes.map((docNode, idx) => {
      const rawX = docNode.position?.x ?? 18 + (idx % 5) * 16;
      const rawY = docNode.position?.y ?? 24 + Math.floor(idx / 5) * 20;
      const catalog = getComponentCatalogItem(docNode.kind);
      return {
        id: docNode.id,
        kind: catalog.sceneKind,
        label: docNode.label,
        position: projectSchematicToWorld(rawX, rawY),
        status: "healthy",
        visualState: "healthy",
        utilization: 0,
        queueDepth: 0,
        maxQueueDepth: docNode.config?.maxQueueDepth ?? 64,
        activeRequests: 0,
        maxConcurrency: docNode.config?.maxConcurrency ?? 1,
        processedCount: 0,
        rejectedCount: 0,
        failedCount: 0,
        isBackpressured: false,
        isSelected: false,
        isHovered: false,
        isConnectedToSelected: false,
      };
    });
    return computeSceneBounds(mockNodes);
  }, [document.nodes]);

  const staticEdgeGeometry = React.useMemo(() => {
    const posById = new Map<string, Vec3Tuple>();
    document.nodes.forEach((docNode, idx) => {
      const rawX = docNode.position?.x ?? 18 + (idx % 5) * 16;
      const rawY = docNode.position?.y ?? 24 + Math.floor(idx / 5) * 20;
      posById.set(docNode.id, projectSchematicToWorld(rawX, rawY));
    });
    return document.connections
      .map((conn): SceneEdgeViewModel | null => {
        const from = posById.get(conn.sourceId);
        const to = posById.get(conn.targetId);
        if (!from || !to) return null;
        return {
          id: conn.id,
          sourceId: conn.sourceId,
          targetId: conn.targetId,
          from,
          to,
          enabled: conn.enabled ?? true,
          inFlightCount: 0,
          packetLossRate: conn.packetLossRate ?? 0,
          latencyMultiplier: 1,
          isHighlighted: false,
          isDegraded: false,
          isPartitioned: conn.enabled === false,
        };
      })
      .filter((e): e is SceneEdgeViewModel => e !== null);
  }, [document.nodes, document.connections]);

  const sceneData = React.useMemo(() => {
    const posById = new Map<string, Vec3Tuple>();
    const connectedFocus = new Set<string>();
    const focusId = hoveredNodeId ?? selectedNodeIds[0] ?? null;

    if (focusId) {
      for (const conn of document.connections) {
        if (conn.sourceId === focusId || conn.targetId === focusId) {
          connectedFocus.add(conn.sourceId);
          connectedFocus.add(conn.targetId);
        }
      }
    }

    const nodes: SceneNodeViewModel[] = document.nodes.map((docNode, idx) => {
      const rawX =
        draggingNodeId === docNode.id && dragPreviewPos
          ? dragPreviewPos.x
          : (docNode.position?.x ?? 18 + (idx % 5) * 16);
      const rawY =
        draggingNodeId === docNode.id && dragPreviewPos
          ? dragPreviewPos.y
          : (docNode.position?.y ?? 24 + Math.floor(idx / 5) * 20);
      const pos = projectSchematicToWorld(rawX, rawY);
      posById.set(docNode.id, pos);

      const live = snapshot?.nodes[docNode.id];
      const catalog = getComponentCatalogItem(docNode.kind);

      return {
        id: docNode.id,
        kind: catalog.sceneKind,
        label: docNode.label,
        position: pos,
        status: live?.status ?? "healthy",
        visualState: live ? deriveNodeVisualState(live, false) : "healthy",
        utilization: live?.modeledUtilization ?? 0,
        queueDepth: live?.queueDepth ?? 0,
        maxQueueDepth: live?.maxQueueDepth ?? docNode.config?.maxQueueDepth ?? 64,
        activeRequests: live?.activeRequests ?? 0,
        maxConcurrency: live?.maxConcurrency ?? docNode.config?.maxConcurrency ?? 1,
        processedCount: live?.processedCount ?? 0,
        rejectedCount: live?.rejectedCount ?? 0,
        failedCount: live?.failedCount ?? 0,
        isBackpressured: live?.isBackpressured ?? false,
        isSelected: selectedSet.has(docNode.id),
        isHovered: docNode.id === hoveredNodeId,
        isConnectedToSelected: focusId !== null && connectedFocus.has(docNode.id),
        isTraceHighlighted: traceNodeIds.has(docNode.id),
      };
    });

    const edges: SceneEdgeViewModel[] = [];
    for (const conn of document.connections) {
      const from = posById.get(conn.sourceId);
      const to = posById.get(conn.targetId);
      if (!from || !to) continue;
      const liveEdge = snapshot?.edges[conn.id];
      const isTrace = traceEdgeKeys.has(`${conn.sourceId}->${conn.targetId}`);
      edges.push({
        id: conn.id,
        sourceId: conn.sourceId,
        targetId: conn.targetId,
        from,
        to,
        enabled: liveEdge ? liveEdge.enabled : (conn.enabled ?? true),
        inFlightCount: liveEdge?.inFlightCount ?? 0,
        packetLossRate: liveEdge?.packetLossRate ?? conn.packetLossRate ?? 0,
        latencyMultiplier: liveEdge?.effectiveLatencyMultiplier ?? 1,
        isHighlighted:
          conn.id === selectedConnectionId ||
          isTrace ||
          (focusId !== null &&
            (conn.sourceId === focusId || conn.targetId === focusId)),
        isSelected: conn.id === selectedConnectionId,
        isTraceHighlighted: isTrace,
        isDegraded:
          (liveEdge?.effectiveLatencyMultiplier ?? 1) > 1.2 ||
          (liveEdge?.packetLossRate ?? conn.packetLossRate ?? 0) > 0,
        isPartitioned: liveEdge ? !liveEdge.enabled : conn.enabled === false,
      });
    }

    const regions: SceneRegionViewModel[] = (document.groups ?? [])
      .map((grp) => {
        const pts = grp.memberNodeIds
          .map((id) => posById.get(id))
          .filter((p): p is Vec3Tuple => Boolean(p));
        if (pts.length === 0) return null;
        let minX = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let minZ = Number.POSITIVE_INFINITY;
        let maxZ = Number.NEGATIVE_INFINITY;
        for (const [x, , z] of pts) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        return {
          id: grp.id,
          label: grp.label,
          center: [(minX + maxX) / 2, -0.04, (minZ + maxZ) / 2] as Vec3Tuple,
          size: [
            Math.max(2.6, maxX - minX + 2.4),
            Math.max(2.4, maxZ - minZ + 2.2),
          ] as const,
          accentHex:
            grp.colorHex ?? (grp.kind === "region" ? "#38bdf8" : "#818cf8"),
          tierCode: grp.kind === "region" ? "REGION" : "CLUSTER",
        };
      })
      .filter((r): r is SceneRegionViewModel => r !== null);

    return { nodes, edges, regions };
  }, [
    document,
    snapshot,
    draggingNodeId,
    dragPreviewPos,
    hoveredNodeId,
    selectedNodeIds,
    selectedSet,
    selectedConnectionId,
    traceNodeIds,
    traceEdgeKeys,
  ]);

  const packetFrame = React.useMemo(() => {
    const pool = packetPoolRef.current;
    if (!pool || !snapshot) {
      return {
        descriptors: [],
        totalActiveInEngine: 0,
        renderedCount: 0,
        isSampled: false,
        samplingStride: 1,
      };
    }
    return pool.buildFrame(
      snapshot.activePackets,
      staticEdgeGeometry,
      snapshot.recentEvents,
      qualitySettings.maxVisualPackets,
    );
  }, [snapshot, staticEdgeGeometry, qualitySettings.maxVisualPackets]);

  const handlePlanePointerMove = (e: ThreeEvent<PointerEvent>): void => {
    if (!draggingNodeId) return;
    e.stopPropagation();
    const pt = e.point;
    const raw = worldToSchematicPct(pt.x, pt.z);
    setDragPreviewPos({
      x: snapCoordinate(raw.x, snapToGrid),
      y: snapCoordinate(raw.y, snapToGrid),
    });
  };

  const handlePlanePointerUp = (): void => {
    if (!draggingNodeId) return;
    if (dragPreviewPos) {
      onMoveNode(draggingNodeId, dragPreviewPos.x, dragPreviewPos.y);
    }
    setDraggingNodeId(null);
    setDragPreviewPos(null);
  };

  return (
    <Canvas
      dpr={[1, qualitySettings.maxDpr]}
      shadows={qualitySettings.shadows}
      gl={{
        antialias: qualitySettings.antialias,
        powerPreference: "high-performance",
        alpha: false,
      }}
      camera={{ position: [9, 8.5, 10], fov: 42, near: 0.1, far: 120 }}
      onPointerMissed={() => {
        onHoverNode(null);
        handlePlanePointerUp();
      }}
      onPointerUp={handlePlanePointerUp}
      className="h-full w-full"
    >
      <WebGLContextLostGuard onContextLost={onContextLost} />
      <color attach="background" args={["#060a14"]} />
      <fog attach="fog" args={["#060a14", 22, 48]} />
      <AdaptiveDpr pixelated />

      <CaptureBridge captureRef={captureFnRef} />

      <ambientLight intensity={0.7} color="#cbd5e1" />
      <directionalLight
        position={[10, 16, 10]}
        intensity={1.25}
        color="#f8fafc"
        castShadow={qualitySettings.shadows}
      />
      <directionalLight position={[-10, 8, -8]} intensity={0.45} color="#22d3ee" />

      <Grid
        position={[0, -0.09, 0]}
        args={[36, 36]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#132038"
        sectionSize={4}
        sectionThickness={0.9}
        sectionColor="#1e3a5f"
        fadeDistance={30}
        fadeStrength={1.2}
      />

      {/* Invisible drag capture ground plane active while dragging a node */}
      {draggingNodeId && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          onPointerMove={handlePlanePointerMove}
          onPointerUp={handlePlanePointerUp}
        >
          <planeGeometry args={[80, 80]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}

      <TopologyCameraController
        preset={cameraPreset}
        resetNonce={cameraResetNonce}
        bounds={staticBounds}
        reducedMotion={reducedMotion}
        controlsEnabled={!draggingNodeId}
      />

      {sceneData.regions.map((region) => (
        <RegionBoundary key={region.id} region={region} resources={resources} />
      ))}

      {sceneData.edges.map((edge) => (
        <NetworkEdge
          key={edge.id}
          edge={edge}
          resources={resources}
          reducedMotion={reducedMotion}
          onSelectEdge={onSelectConnection}
        />
      ))}

      {sceneData.nodes.map((node) => (
        <SceneInfrastructureNode
          key={node.id}
          node={node}
          resources={resources}
          reducedMotion={reducedMotion}
          onSelectWithEvent={(nodeId, multi) => onSelectNode(nodeId, multi)}
          onPointerDownNode={(nodeId, ev) => {
            if (ev.button === 0 && !ev.shiftKey && !ev.metaKey && !ev.ctrlKey) {
              setDraggingNodeId(nodeId);
            }
          }}
          onHoverChange={onHoverNode}
        />
      ))}

      <DataPacket
        packets={packetFrame.descriptors}
        maxInstances={qualitySettings.maxVisualPackets}
        resources={resources}
        reducedMotion={reducedMotion}
      />
    </Canvas>
  );
});
