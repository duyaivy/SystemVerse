import type { LabFixture, TopologyNodeFixture } from "@/content/fixtures/curriculum";
import type { SimulationSnapshot } from "@/engine/types";
import type {
  SceneBounds,
  SceneEdgeViewModel,
  SceneNodeKind,
  SceneNodeViewModel,
  SceneRegionViewModel,
  Vec3Tuple,
} from "../types";
import { deriveNodeVisualState } from "./visualSemantics";

export interface SpatialNodeLayout {
  readonly position: Vec3Tuple;
  readonly regionId?: string;
}

function mapFixtureKindToSceneKind(kind: TopologyNodeFixture["kind"]): SceneNodeKind {
  switch (kind) {
    case "client":
      return "client";
    case "load-balancer":
      return "load_balancer";
    case "service":
      return "app_server";
    case "cache":
      return "cache";
    case "database":
      return "database";
    case "queue":
      return "message_queue";
  }
}

/**
 * Projects normalized [0..100, 0..100] topology schematic coords cleanly into
 * isometric-friendly 3D world space centered around [0, 0, 0].
 */
export function projectSchematicToWorld(xPct: number, yPct: number): Vec3Tuple {
  const x = (xPct - 50) * 0.16;
  const z = (yPct - 50) * 0.12;
  return [Number(x.toFixed(3)), 0, Number(z.toFixed(3))];
}

/**
 * Computes default 3D layout positions for nodes when adapting a live engine snapshot.
 */
export function buildLayoutFromFixture(
  lab: LabFixture,
): Readonly<Record<string, SpatialNodeLayout>> {
  const layout: Record<string, SpatialNodeLayout> = {};
  for (const node of lab.nodes) {
    const regionId =
      node.kind === "client"
        ? "region-ingress"
        : node.kind === "load-balancer"
          ? "region-routing"
          : "region-compute";
    layout[node.id] = {
      position: projectSchematicToWorld(node.x, node.y),
      regionId,
    };
  }
  return layout;
}

/**
 * Builds SceneNodeViewModels, SceneEdgeViewModels, and Regions purely from an
 * immutable SimulationSnapshot (or LabFixture fallback before worker initialization).
 */
export function adaptSnapshotToScene(args: {
  readonly snapshot: SimulationSnapshot | null;
  readonly lab: LabFixture;
  readonly layout: Readonly<Record<string, SpatialNodeLayout>>;
  readonly selectedNodeId: string | null;
  readonly hoveredNodeId: string | null;
  readonly recoveredNodeIds?: ReadonlySet<string>;
}): {
  readonly nodes: SceneNodeViewModel[];
  readonly edges: SceneEdgeViewModel[];
  readonly regions: SceneRegionViewModel[];
  readonly bounds: SceneBounds;
} {
  const { snapshot, lab, layout, selectedNodeId, hoveredNodeId, recoveredNodeIds } = args;

  const connectedToActiveFocus = new Set<string>();
  const activeFocusId = hoveredNodeId ?? selectedNodeId;

  if (snapshot) {
    for (const edge of Object.values(snapshot.edges)) {
      if (activeFocusId && (edge.sourceId === activeFocusId || edge.targetId === activeFocusId)) {
        connectedToActiveFocus.add(edge.sourceId);
        connectedToActiveFocus.add(edge.targetId);
      }
    }
  } else {
    for (const edge of lab.edges) {
      if (activeFocusId && (edge.from === activeFocusId || edge.to === activeFocusId)) {
        connectedToActiveFocus.add(edge.from);
        connectedToActiveFocus.add(edge.to);
      }
    }
  }

  const nodes: SceneNodeViewModel[] = [];
  const positionById = new Map<string, Vec3Tuple>();

  if (snapshot) {
    const entries = Object.values(snapshot.nodes);
    entries.forEach((nodeSnap, idx) => {
      const fallbackPos: Vec3Tuple = [((idx % 4) - 1.5) * 3.2, 0, Math.floor(idx / 4) * 3.0];
      const pos = layout[nodeSnap.id]?.position ?? fallbackPos;
      const regionId = layout[nodeSnap.id]?.regionId;
      positionById.set(nodeSnap.id, pos);

      const visualState = deriveNodeVisualState(
        nodeSnap,
        recoveredNodeIds?.has(nodeSnap.id) ?? false,
      );

      nodes.push({
        id: nodeSnap.id,
        kind: nodeSnap.kind,
        label: nodeSnap.label,
        position: pos,
        regionId,
        status: nodeSnap.status,
        visualState,
        utilization: nodeSnap.modeledUtilization,
        queueDepth: nodeSnap.queueDepth,
        maxQueueDepth: nodeSnap.maxQueueDepth,
        activeRequests: nodeSnap.activeRequests,
        maxConcurrency: nodeSnap.maxConcurrency,
        processedCount: nodeSnap.processedCount,
        rejectedCount: nodeSnap.rejectedCount,
        failedCount: nodeSnap.failedCount,
        isBackpressured: nodeSnap.isBackpressured,
        isSelected: nodeSnap.id === selectedNodeId,
        isHovered: nodeSnap.id === hoveredNodeId,
        isConnectedToSelected:
          activeFocusId !== null && connectedToActiveFocus.has(nodeSnap.id),
      });
    });
  } else {
    for (const fixNode of lab.nodes) {
      const pos = layout[fixNode.id]?.position ?? projectSchematicToWorld(fixNode.x, fixNode.y);
      const regionId = layout[fixNode.id]?.regionId;
      positionById.set(fixNode.id, pos);

      const visualState =
        fixNode.status === "failed"
          ? "offline"
          : fixNode.status === "degraded"
            ? "recovering"
            : fixNode.metrics.cpuPct >= 85
              ? "overloaded"
              : "healthy";

      nodes.push({
        id: fixNode.id,
        kind: mapFixtureKindToSceneKind(fixNode.kind),
        label: fixNode.label,
        position: pos,
        regionId,
        status: fixNode.status,
        visualState,
        utilization: Math.min(1, Math.max(0, fixNode.metrics.cpuPct / 100)),
        queueDepth: fixNode.metrics.queueDepth,
        maxQueueDepth: 64,
        activeRequests: Math.round(fixNode.metrics.rps * 0.02),
        maxConcurrency: fixNode.config.maxConcurrency,
        processedCount: 0,
        rejectedCount: 0,
        failedCount: 0,
        isBackpressured: fixNode.metrics.cpuPct >= 85,
        isSelected: fixNode.id === selectedNodeId,
        isHovered: fixNode.id === hoveredNodeId,
        isConnectedToSelected:
          activeFocusId !== null && connectedToActiveFocus.has(fixNode.id),
        replicas: fixNode.config.replicas,
      });
    }
  }

  const edges: SceneEdgeViewModel[] = [];
  if (snapshot) {
    for (const edgeSnap of Object.values(snapshot.edges)) {
      const from = positionById.get(edgeSnap.sourceId);
      const to = positionById.get(edgeSnap.targetId);
      if (!from || !to) continue;
      const isHighlighted =
        activeFocusId !== null &&
        (edgeSnap.sourceId === activeFocusId || edgeSnap.targetId === activeFocusId);

      edges.push({
        id: edgeSnap.id,
        sourceId: edgeSnap.sourceId,
        targetId: edgeSnap.targetId,
        from,
        to,
        enabled: edgeSnap.enabled,
        inFlightCount: edgeSnap.inFlightCount,
        packetLossRate: edgeSnap.packetLossRate,
        latencyMultiplier: edgeSnap.effectiveLatencyMultiplier,
        isHighlighted,
        isDegraded: edgeSnap.effectiveLatencyMultiplier > 1.2 || edgeSnap.packetLossRate > 0,
        isPartitioned: !edgeSnap.enabled,
      });
    }
  } else {
    for (const fixEdge of lab.edges) {
      const from = positionById.get(fixEdge.from);
      const to = positionById.get(fixEdge.to);
      if (!from || !to) continue;
      const isHighlighted =
        activeFocusId !== null &&
        (fixEdge.from === activeFocusId || fixEdge.to === activeFocusId);

      edges.push({
        id: fixEdge.id,
        sourceId: fixEdge.from,
        targetId: fixEdge.to,
        from,
        to,
        enabled: fixEdge.status !== "partitioned",
        inFlightCount: 0,
        packetLossRate: 0,
        latencyMultiplier: fixEdge.status === "degraded" ? 2 : 1,
        isHighlighted,
        isDegraded: fixEdge.status === "degraded",
        isPartitioned: fixEdge.status === "partitioned",
      });
    }
  }

  const regions: SceneRegionViewModel[] = [
    {
      id: "region-ingress",
      label: "Client Ingress Tier",
      center: [-5.8, -0.04, 0],
      size: [3.2, 7.6],
      accentHex: "#38bdf8",
      tierCode: "AZ-INGRESS",
    },
    {
      id: "region-routing",
      label: "Edge Control Plane",
      center: [-1.8, -0.04, 0],
      size: [3.4, 7.6],
      accentHex: "#22d3ee",
      tierCode: "AZ-ROUTER",
    },
    {
      id: "region-compute",
      label: "Service & Data Tier",
      center: [3.2, -0.04, 0],
      size: [5.4, 8.8],
      accentHex: "#3b82f6",
      tierCode: "AZ-CLUSTER",
    },
  ];

  const bounds = computeSceneBounds(nodes);
  return { nodes, edges, regions, bounds };
}

export function computeSceneBounds(nodes: ReadonlyArray<SceneNodeViewModel>): SceneBounds {
  if (nodes.length === 0) {
    return { center: [0, 0, 0], radius: 8 };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const node of nodes) {
    const [x, , z] = node.position;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const radius = Math.max(5.5, Math.hypot(spanX, spanZ) * 0.65 + 2.5);

  return {
    center: [centerX, 0, centerZ],
    radius,
  };
}
