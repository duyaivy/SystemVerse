"use client";

import * as React from "react";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SimulationSnapshot } from "@/engine/types";
import {
  ArchitectureNodeKindSchema,
  type ArchitectureConnectionDoc,
  type ArchitectureDocument,
  type ArchitectureNodeDoc,
  type ArchitectureNodeKind,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { getComponentCatalogItem } from "@/lib/playground/catalog";
import { snapCoordinate } from "@/lib/playground/commands";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

const LOGICAL_WIDTH = 1000;
const LOGICAL_HEIGHT = 640;
const NODE_WIDTH = 128;
const NODE_HEIGHT = 66;
const NODE_HALF_W = NODE_WIDTH / 2;
const NODE_HALF_H = NODE_HEIGHT / 2;
const PORT_RADIUS = 6;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.2;

export function exportSvgElementToPng(
  svgEl: SVGSVGElement,
  filename: string,
): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.setAttribute("width", String(LOGICAL_WIDTH));
  clone.setAttribute("height", String(LOGICAL_HEIGHT));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`);
  }

  const serializer = new XMLSerializer();
  const xml = serializer.serializeToString(clone);
  const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    try {
      const exportWidth = LOGICAL_WIDTH * 2;
      const exportHeight = LOGICAL_HEIGHT * 2;
      const canvas = document.createElement("canvas");
      canvas.width = exportWidth;
      canvas.height = exportHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return;
      }

      ctx.fillStyle = "#060a14";
      ctx.fillRect(0, 0, exportWidth, exportHeight);
      ctx.drawImage(img, 0, 0, exportWidth, exportHeight);

      const pngUrl = canvas.toDataURL("image/png");
      const anchor = document.createElement("a");
      anchor.href = pngUrl;
      anchor.download = filename.endsWith(".png") ? filename : `${filename}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(objectUrl);
  };
  img.src = objectUrl;
}

export interface Playground2DCanvasProps {
  readonly document: ArchitectureDocument;
  readonly snapshot: SimulationSnapshot | null;
  readonly selectedNodeIds: ReadonlyArray<string>;
  readonly selectedConnectionId: string | null;
  readonly editorTool: "select" | "connect";
  readonly connectSourceNodeId: string | null;
  readonly snapToGrid: boolean;
  readonly inspectedTraceId: string | null;
  readonly readOnly?: boolean;
  readonly svgRef?: React.RefObject<SVGSVGElement | null>;
  readonly onSelectNodes: (nodeIds: ReadonlyArray<string>) => void;
  readonly onToggleSelectNode: (nodeId: string, multi: boolean) => void;
  readonly onSelectConnection: (connectionId: string | null) => void;
  readonly onMoveNodes: (
    positions: Readonly<Record<string, { readonly x: number; readonly y: number }>>,
  ) => void;
  readonly onConnectNodes: (sourceId: string, targetId: string) => void;
  readonly onSetConnectSource: (nodeId: string | null) => void;
  readonly onDropNewComponent?: (
    kind: ArchitectureNodeKind,
    xPct: number,
    yPct: number,
  ) => void;
  readonly className?: string;
}

interface NodePositionPct {
  readonly x: number;
  readonly y: number;
}

interface DragNodesSession {
  readonly kind: "move_nodes";
  readonly pointerId: number;
  readonly startClientX: number;
  readonly startClientY: number;
  readonly startSvgX: number;
  readonly startSvgY: number;
  readonly initialPositions: Readonly<Record<string, NodePositionPct>>;
  readonly moved: boolean;
}

interface WireDragSession {
  readonly kind: "wire_connect";
  readonly pointerId: number;
  readonly sourceNodeId: string;
  readonly currentSvgX: number;
  readonly currentSvgY: number;
  readonly hoveredTargetNodeId: string | null;
}

interface MarqueeSession {
  readonly kind: "marquee";
  readonly pointerId: number;
  readonly startSvgX: number;
  readonly startSvgY: number;
  readonly currentSvgX: number;
  readonly currentSvgY: number;
}

interface PanSession {
  readonly kind: "pan";
  readonly pointerId: number;
  readonly startClientX: number;
  readonly startClientY: number;
  readonly initialPanX: number;
  readonly initialPanY: number;
}

type ActiveInteraction =
  | DragNodesSession
  | WireDragSession
  | MarqueeSession
  | PanSession
  | null;

interface EdgeGeometry {
  readonly pathD: string;
  readonly startX: number;
  readonly startY: number;
  readonly ctrlX: number;
  readonly ctrlY: number;
  readonly endX: number;
  readonly endY: number;
  readonly midX: number;
  readonly midY: number;
  readonly isCurved: boolean;
}

function getFallbackPosition(node: ArchitectureNodeDoc, idx: number): NodePositionPct {
  return {
    x: node.position?.x ?? 18 + (idx % 5) * 16,
    y: node.position?.y ?? 24 + Math.floor(idx / 5) * 20,
  };
}

function pctToSvg(pos: NodePositionPct): { readonly x: number; readonly y: number } {
  return {
    x: pos.x * 10,
    y: pos.y * 6.4,
  };
}

function svgToPct(x: number, y: number): NodePositionPct {
  return {
    x: x / 10,
    y: y / 6.4,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1))}…`;
}

function computeRectBoundaryIntersection(
  cx: number,
  cy: number,
  targetX: number,
  targetY: number,
  halfW: number,
  halfH: number,
): { readonly x: number; readonly y: number } {
  const dx = targetX - cx;
  const dy = targetY - cy;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
    return { x: cx, y: cy };
  }
  const scaleX = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const scaleY = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const scale = Math.min(scaleX, scaleY);
  return {
    x: cx + dx * scale,
    y: cy + dy * scale,
  };
}

function computeEdgeGeometry(
  fromCenter: { readonly x: number; readonly y: number },
  toCenter: { readonly x: number; readonly y: number },
  hasReverseEdge: boolean,
): EdgeGeometry {
  const dx = toCenter.x - fromCenter.x;
  const dy = toCenter.y - fromCenter.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;

  const curveOffset = hasReverseEdge ? 26 : 0;
  const rawCtrlX = (fromCenter.x + toCenter.x) / 2 + nx * curveOffset;
  const rawCtrlY = (fromCenter.y + toCenter.y) / 2 + ny * curveOffset;

  const startEdge = computeRectBoundaryIntersection(
    fromCenter.x,
    fromCenter.y,
    hasReverseEdge ? rawCtrlX : toCenter.x,
    hasReverseEdge ? rawCtrlY : toCenter.y,
    NODE_HALF_W + 2,
    NODE_HALF_H + 2,
  );
  const endEdge = computeRectBoundaryIntersection(
    toCenter.x,
    toCenter.y,
    hasReverseEdge ? rawCtrlX : fromCenter.x,
    hasReverseEdge ? rawCtrlY : fromCenter.y,
    NODE_HALF_W + 7,
    NODE_HALF_H + 7,
  );

  if (hasReverseEdge) {
    const midX = 0.25 * startEdge.x + 0.5 * rawCtrlX + 0.25 * endEdge.x;
    const midY = 0.25 * startEdge.y + 0.5 * rawCtrlY + 0.25 * endEdge.y;
    return {
      pathD: `M ${startEdge.x.toFixed(1)} ${startEdge.y.toFixed(1)} Q ${rawCtrlX.toFixed(1)} ${rawCtrlY.toFixed(1)} ${endEdge.x.toFixed(1)} ${endEdge.y.toFixed(1)}`,
      startX: startEdge.x,
      startY: startEdge.y,
      ctrlX: rawCtrlX,
      ctrlY: rawCtrlY,
      endX: endEdge.x,
      endY: endEdge.y,
      midX,
      midY,
      isCurved: true,
    };
  }

  const midX = (startEdge.x + endEdge.x) / 2;
  const midY = (startEdge.y + endEdge.y) / 2;
  return {
    pathD: `M ${startEdge.x.toFixed(1)} ${startEdge.y.toFixed(1)} L ${endEdge.x.toFixed(1)} ${endEdge.y.toFixed(1)}`,
    startX: startEdge.x,
    startY: startEdge.y,
    ctrlX: midX,
    ctrlY: midY,
    endX: endEdge.x,
    endY: endEdge.y,
    midX,
    midY,
    isCurved: false,
  };
}

function interpolateAlongEdge(
  geom: EdgeGeometry,
  progress: number,
): { readonly x: number; readonly y: number } {
  const t = clamp(progress, 0, 1);
  if (!geom.isCurved) {
    return {
      x: geom.startX + (geom.endX - geom.startX) * t,
      y: geom.startY + (geom.endY - geom.startY) * t,
    };
  }
  const omt = 1 - t;
  return {
    x: omt * omt * geom.startX + 2 * omt * t * geom.ctrlX + t * t * geom.endX,
    y: omt * omt * geom.startY + 2 * omt * t * geom.ctrlY + t * t * geom.endY,
  };
}

export function Playground2DCanvas({
  document,
  snapshot,
  selectedNodeIds,
  selectedConnectionId,
  editorTool,
  connectSourceNodeId,
  snapToGrid,
  inspectedTraceId,
  readOnly = false,
  svgRef,
  onSelectNodes,
  onToggleSelectNode,
  onSelectConnection,
  onMoveNodes,
  onConnectNodes,
  onSetConnectSource,
  onDropNewComponent,
  className,
}: Playground2DCanvasProps): React.JSX.Element {
  const locale = useLocale();
  const internalSvgRef = React.useRef<SVGSVGElement | null>(null);
  const resolvedSvgRef = svgRef ?? internalSvgRef;

  const [zoom, setZoom] = React.useState<number>(1);
  const [pan, setPan] = React.useState<{ readonly x: number; readonly y: number }>({
    x: 0,
    y: 0,
  });
  const [interaction, setInteraction] = React.useState<ActiveInteraction>(null);
  const [dragPositionsPct, setDragPositionsPct] = React.useState<
    Readonly<Record<string, NodePositionPct>> | null
  >(null);
  const [dropPreviewPct, setDropPreviewPct] = React.useState<NodePositionPct | null>(
    null,
  );
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);

  const selectedNodeSet = React.useMemo(
    () => new Set(selectedNodeIds),
    [selectedNodeIds],
  );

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

  const clientToSceneSvg = React.useCallback(
    (clientX: number, clientY: number): { readonly x: number; readonly y: number } => {
      const svg = resolvedSvgRef.current;
      if (!svg) {
        return { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 };
      }
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 };
      }

      // Account for preserveAspectRatio="xMidYMid meet"
      const scale = Math.min(
        rect.width / LOGICAL_WIDTH,
        rect.height / LOGICAL_HEIGHT,
      );
      const renderedW = LOGICAL_WIDTH * scale;
      const renderedH = LOGICAL_HEIGHT * scale;
      const offsetX = rect.left + (rect.width - renderedW) / 2;
      const offsetY = rect.top + (rect.height - renderedH) / 2;

      const viewX = (clientX - offsetX) / scale;
      const viewY = (clientY - offsetY) / scale;

      const sceneX = (viewX - pan.x) / zoom;
      const sceneY = (viewY - pan.y) / zoom;
      return { x: sceneX, y: sceneY };
    },
    [pan.x, pan.y, resolvedSvgRef, zoom],
  );

  const nodePositionsPct = React.useMemo(() => {
    const map = new Map<string, NodePositionPct>();
    document.nodes.forEach((node, idx) => {
      const preview = dragPositionsPct?.[node.id];
      map.set(node.id, preview ?? getFallbackPosition(node, idx));
    });
    return map;
  }, [document.nodes, dragPositionsPct]);

  const nodePositionsSvg = React.useMemo(() => {
    const map = new Map<string, { readonly x: number; readonly y: number }>();
    for (const [id, pct] of nodePositionsPct.entries()) {
      map.set(id, pctToSvg(pct));
    }
    return map;
  }, [nodePositionsPct]);

  const connectionLookup = React.useMemo(() => {
    const pairSet = new Set<string>();
    for (const conn of document.connections) {
      pairSet.add(`${conn.sourceId}->${conn.targetId}`);
    }
    return pairSet;
  }, [document.connections]);

  const edgeGeometries = React.useMemo(() => {
    const map = new Map<string, EdgeGeometry>();
    for (const conn of document.connections) {
      const from = nodePositionsSvg.get(conn.sourceId);
      const to = nodePositionsSvg.get(conn.targetId);
      if (!from || !to) continue;
      const hasReverse = connectionLookup.has(`${conn.targetId}->${conn.sourceId}`);
      map.set(conn.id, computeEdgeGeometry(from, to, hasReverse));
    }
    return map;
  }, [connectionLookup, document.connections, nodePositionsSvg]);

  const findNodeAtSvgPoint = React.useCallback(
    (svgX: number, svgY: number, excludeNodeId?: string): string | null => {
      for (let i = document.nodes.length - 1; i >= 0; i -= 1) {
        const node = document.nodes[i];
        if (!node || node.id === excludeNodeId) continue;
        const center = nodePositionsSvg.get(node.id);
        if (!center) continue;
        if (
          Math.abs(svgX - center.x) <= NODE_HALF_W + 6 &&
          Math.abs(svgY - center.y) <= NODE_HALF_H + 6
        ) {
          return node.id;
        }
      }
      return null;
    },
    [document.nodes, nodePositionsSvg],
  );

  const handleZoomIn = (): void => {
    setZoom((prev) => Number(clamp(prev + 0.15, MIN_ZOOM, MAX_ZOOM).toFixed(2)));
  };

  const handleZoomOut = (): void => {
    setZoom((prev) => Number(clamp(prev - 0.15, MIN_ZOOM, MAX_ZOOM).toFixed(2)));
  };

  const handleResetView = (): void => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFitView = (): void => {
    if (document.nodes.length === 0) {
      handleResetView();
      return;
    }
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const pos of nodePositionsSvg.values()) {
      if (pos.x - NODE_HALF_W < minX) minX = pos.x - NODE_HALF_W;
      if (pos.x + NODE_HALF_W > maxX) maxX = pos.x + NODE_HALF_W;
      if (pos.y - NODE_HALF_H < minY) minY = pos.y - NODE_HALF_H;
      if (pos.y + NODE_HALF_H > maxY) maxY = pos.y + NODE_HALF_H;
    }
    const contentW = Math.max(200, maxX - minX + 120);
    const contentH = Math.max(140, maxY - minY + 120);
    const nextZoom = Number(
      clamp(
        Math.min(LOGICAL_WIDTH / contentW, LOGICAL_HEIGHT / contentH),
        MIN_ZOOM,
        1.4,
      ).toFixed(2),
    );
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: LOGICAL_WIDTH / 2 - centerX * nextZoom,
      y: LOGICAL_HEIGHT / 2 - centerY * nextZoom,
    });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>): void => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => Number(clamp(prev + delta, MIN_ZOOM, MAX_ZOOM).toFixed(2)));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>): void => {
    // Middle click or Alt+Left click pans the viewport
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setInteraction({
        kind: "pan",
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPanX: pan.x,
        initialPanY: pan.y,
      });
      return;
    }

    if (e.button !== 0) return;

    if (editorTool === "connect") {
      onSetConnectSource(null);
      onSelectConnection(null);
      return;
    }

    const pt = clientToSceneSvg(e.clientX, e.clientY);
    if (readOnly) {
      onSelectNodes([]);
      onSelectConnection(null);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setInteraction({
      kind: "marquee",
      pointerId: e.pointerId,
      startSvgX: pt.x,
      startSvgY: pt.y,
      currentSvgX: pt.x,
      currentSvgY: pt.y,
    });
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    node: ArchitectureNodeDoc,
  ): void => {
    if (e.button !== 0 || e.altKey) return;
    e.stopPropagation();

    if (!readOnly && editorTool === "connect") {
      if (!connectSourceNodeId) {
        onSetConnectSource(node.id);
      } else if (connectSourceNodeId === node.id) {
        onSetConnectSource(null);
      } else {
        onConnectNodes(connectSourceNodeId, node.id);
        onSetConnectSource(null);
      }
      return;
    }

    const isMulti = e.shiftKey || e.metaKey || e.ctrlKey;
    if (isMulti) {
      onToggleSelectNode(node.id, true);
      return;
    }

    onSelectConnection(null);
    const alreadySelected = selectedNodeSet.has(node.id);
    if (!alreadySelected) {
      onToggleSelectNode(node.id, false);
    }

    if (readOnly) return;

    const dragIds = alreadySelected ? selectedNodeIds : [node.id];
    const initialPositions: Record<string, NodePositionPct> = {};
    for (const id of dragIds) {
      const pos = nodePositionsPct.get(id);
      if (pos) {
        initialPositions[id] = pos;
      }
    }

    const pt = clientToSceneSvg(e.clientX, e.clientY);
    resolvedSvgRef.current?.setPointerCapture(e.pointerId);
    setInteraction({
      kind: "move_nodes",
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startSvgX: pt.x,
      startSvgY: pt.y,
      initialPositions,
      moved: false,
    });
  };

  const handlePortPointerDown = (
    e: React.PointerEvent<SVGCircleElement>,
    sourceNodeId: string,
  ): void => {
    if (readOnly || e.button !== 0) return;
    e.stopPropagation();
    const pt = clientToSceneSvg(e.clientX, e.clientY);
    resolvedSvgRef.current?.setPointerCapture(e.pointerId);
    setInteraction({
      kind: "wire_connect",
      pointerId: e.pointerId,
      sourceNodeId,
      currentSvgX: pt.x,
      currentSvgY: pt.y,
      hoveredTargetNodeId: null,
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (!interaction || interaction.pointerId !== e.pointerId) return;

    if (interaction.kind === "pan") {
      const svg = resolvedSvgRef.current;
      const rect = svg?.getBoundingClientRect();
      const scale =
        rect && rect.width > 0 && rect.height > 0
          ? Math.min(rect.width / LOGICAL_WIDTH, rect.height / LOGICAL_HEIGHT)
          : 1;
      const dx = (e.clientX - interaction.startClientX) / scale;
      const dy = (e.clientY - interaction.startClientY) / scale;
      setPan({
        x: interaction.initialPanX + dx,
        y: interaction.initialPanY + dy,
      });
      return;
    }

    const pt = clientToSceneSvg(e.clientX, e.clientY);

    if (interaction.kind === "marquee") {
      setInteraction({
        ...interaction,
        currentSvgX: pt.x,
        currentSvgY: pt.y,
      });
      return;
    }

    if (interaction.kind === "wire_connect") {
      const hoveredTarget = findNodeAtSvgPoint(
        pt.x,
        pt.y,
        interaction.sourceNodeId,
      );
      setInteraction({
        ...interaction,
        currentSvgX: pt.x,
        currentSvgY: pt.y,
        hoveredTargetNodeId: hoveredTarget,
      });
      return;
    }

    if (interaction.kind === "move_nodes") {
      const deltaPctX = (pt.x - interaction.startSvgX) / 10;
      const deltaPctY = (pt.y - interaction.startSvgY) / 6.4;
      const movedEnough =
        interaction.moved ||
        Math.hypot(
          e.clientX - interaction.startClientX,
          e.clientY - interaction.startClientY,
        ) > 3;

      if (!movedEnough) return;

      const nextPositions: Record<string, NodePositionPct> = {};
      for (const [id, initPos] of Object.entries(interaction.initialPositions)) {
        nextPositions[id] = {
          x: snapCoordinate(initPos.x + deltaPctX, snapToGrid),
          y: snapCoordinate(initPos.y + deltaPctY, snapToGrid),
        };
      }
      setDragPositionsPct(nextPositions);
      if (!interaction.moved) {
        setInteraction({ ...interaction, moved: true });
      }
    }
  };

  const finishInteraction = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (!interaction || interaction.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (interaction.kind === "move_nodes") {
      if (interaction.moved && dragPositionsPct) {
        onMoveNodes(dragPositionsPct);
      }
      setDragPositionsPct(null);
      setInteraction(null);
      return;
    }

    if (interaction.kind === "wire_connect") {
      const pt = clientToSceneSvg(e.clientX, e.clientY);
      const targetId =
        findNodeAtSvgPoint(pt.x, pt.y, interaction.sourceNodeId) ??
        interaction.hoveredTargetNodeId;
      if (targetId && targetId !== interaction.sourceNodeId) {
        onConnectNodes(interaction.sourceNodeId, targetId);
      }
      setInteraction(null);
      return;
    }

    if (interaction.kind === "marquee") {
      const minX = Math.min(interaction.startSvgX, interaction.currentSvgX);
      const maxX = Math.max(interaction.startSvgX, interaction.currentSvgX);
      const minY = Math.min(interaction.startSvgY, interaction.currentSvgY);
      const maxY = Math.max(interaction.startSvgY, interaction.currentSvgY);

      if (maxX - minX > 8 || maxY - minY > 8) {
        const matchedIds: string[] = [];
        for (const node of document.nodes) {
          const pos = nodePositionsSvg.get(node.id);
          if (!pos) continue;
          if (
            pos.x >= minX &&
            pos.x <= maxX &&
            pos.y >= minY &&
            pos.y <= maxY
          ) {
            matchedIds.push(node.id);
          }
        }
        onSelectNodes(matchedIds);
        onSelectConnection(null);
      } else {
        onSelectNodes([]);
        onSelectConnection(null);
      }
      setInteraction(null);
      return;
    }

    setInteraction(null);
  };

  const handleDragOver = (e: React.DragEvent<SVGSVGElement>): void => {
    if (readOnly || !onDropNewComponent) return;
    const hasCustomType = e.dataTransfer.types.includes(
      "application/x-systemverse-component",
    );
    if (!hasCustomType && e.dataTransfer.types.length > 0) return;

    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    const pt = clientToSceneSvg(e.clientX, e.clientY);
    const pct = svgToPct(pt.x, pt.y);
    setDropPreviewPct({
      x: snapCoordinate(pct.x, snapToGrid),
      y: snapCoordinate(pct.y, snapToGrid),
    });
  };

  const handleDragLeave = (): void => {
    setDropPreviewPct(null);
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>): void => {
    setDropPreviewPct(null);
    if (readOnly || !onDropNewComponent) return;
    const raw = e.dataTransfer.getData("application/x-systemverse-component");
    if (!raw) return;

    e.preventDefault();
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("kind" in parsed)
      ) {
        return;
      }
      const result = ArchitectureNodeKindSchema.safeParse(
        (parsed as { readonly kind: unknown }).kind,
      );
      if (!result.success) return;

      const pt = clientToSceneSvg(e.clientX, e.clientY);
      const pct = svgToPct(pt.x, pt.y);
      onDropNewComponent(
        result.data,
        snapCoordinate(pct.x, snapToGrid),
        snapCoordinate(pct.y, snapToGrid),
      );
    } catch {
      // Ignore malformed external drag payloads
    }
  };

  const activeWireLine = React.useMemo(() => {
    if (interaction?.kind !== "wire_connect") return null;
    const srcPos = nodePositionsSvg.get(interaction.sourceNodeId);
    if (!srcPos) return null;
    const targetSnap = interaction.hoveredTargetNodeId
      ? nodePositionsSvg.get(interaction.hoveredTargetNodeId)
      : null;
    return {
      x1: srcPos.x + NODE_HALF_W,
      y1: srcPos.y,
      x2: targetSnap ? targetSnap.x - NODE_HALF_W : interaction.currentSvgX,
      y2: targetSnap ? targetSnap.y : interaction.currentSvgY,
      snapped: Boolean(targetSnap),
    };
  }, [interaction, nodePositionsSvg]);

  const marqueeRect = React.useMemo(() => {
    if (interaction?.kind !== "marquee") return null;
    const x = Math.min(interaction.startSvgX, interaction.currentSvgX);
    const y = Math.min(interaction.startSvgY, interaction.currentSvgY);
    const width = Math.abs(interaction.currentSvgX - interaction.startSvgX);
    const height = Math.abs(interaction.currentSvgY - interaction.startSvgY);
    if (width < 4 && height < 4) return null;
    return { x, y, width, height };
  }, [interaction]);

  const isDraggingNodes =
    interaction?.kind === "move_nodes" && interaction.moved;

  const snapIndicatorPoints = React.useMemo(() => {
    if (!snapToGrid) return [];
    if (dropPreviewPct) return [pctToSvg(dropPreviewPct)];
    if (isDraggingNodes && dragPositionsPct) {
      return Object.values(dragPositionsPct).map((p) => pctToSvg(p));
    }
    return [];
  }, [dragPositionsPct, dropPreviewPct, isDraggingNodes, snapToGrid]);

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#060a14] select-none",
        className,
      )}
    >
      {/* Top-left Status & Mode Hints */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
        {readOnly ? (
          <Badge variant="muted" className="bg-slate-950/85 backdrop-blur-sm">
            {tBi(locale, "Chỉ xem", "Read-only")}
          </Badge>
        ) : editorTool === "connect" ? (
          <Badge variant="accent" className="bg-slate-950/90 backdrop-blur-sm">
            {connectSourceNodeId
              ? tBi(
                  locale,
                  "Chọn node đích để nối dây",
                  "Click target node to connect",
                )
              : tBi(
                  locale,
                  "Chọn node nguồn để bắt đầu nối",
                  "Click source node to start wiring",
                )}
          </Badge>
        ) : (
          <Badge variant="muted" className="bg-slate-950/80 text-slate-300 backdrop-blur-sm">
            {tBi(
              locale,
              "Kéo node • Kéo cổng phải để nối • Shift+Click chọn nhiều",
              "Drag nodes • Drag right port to wire • Shift+Click multi-select",
            )}
          </Badge>
        )}

        {snapToGrid && !readOnly && (
          <Badge variant="default" className="bg-slate-950/80 text-sky-300 border-sky-500/30">
            {tBi(locale, "Bám lưới 5%", "Snap 5%")}
          </Badge>
        )}
      </div>

      {/* Top-right Zoom / Pan Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/85 p-1 backdrop-blur-sm">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-slate-300 hover:bg-slate-800 hover:text-white"
          onClick={handleZoomOut}
          aria-label={tBi(locale, "Thu nhỏ", "Zoom out")}
          title={tBi(locale, "Thu nhỏ", "Zoom out")}
        >
          <Minus className="h-3.5 w-3.5" />
        </Button>
        <span className="min-w-[42px] text-center font-mono text-[11px] text-slate-300">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-slate-300 hover:bg-slate-800 hover:text-white"
          onClick={handleZoomIn}
          aria-label={tBi(locale, "Phóng to", "Zoom in")}
          title={tBi(locale, "Phóng to", "Zoom in")}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-slate-300 hover:bg-slate-800 hover:text-white"
          onClick={handleFitView}
          aria-label={tBi(locale, "Vừa khung hình", "Fit to view")}
          title={tBi(locale, "Vừa khung hình", "Fit to view")}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
          onClick={handleResetView}
          aria-label={tBi(locale, "Đặt lại góc nhìn", "Reset view")}
          title={tBi(locale, "Đặt lại góc nhìn", "Reset view")}
        >
          <RotateCcw className="h-3 w-3" />
          <span>{tBi(locale, "Đặt lại", "Reset")}</span>
        </Button>
      </div>

      {/* Main Interactive SVG */}
      <svg
        ref={resolvedSvgRef}
        viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={tBi(
          locale,
          "Bảng vẽ kiến trúc hệ thống 2D",
          "2D System Architecture Canvas",
        )}
        className={cn(
          "h-full w-full touch-none",
          interaction?.kind === "pan"
            ? "cursor-grabbing"
            : editorTool === "connect" && !readOnly
              ? "cursor-crosshair"
              : "cursor-default",
        )}
        onWheel={handleWheel}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={finishInteraction}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <defs>
          {/* Minor 2.5% technical grid */}
          <pattern
            id="sv-grid-minor"
            width={25}
            height={16}
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 25 0 L 0 0 0 16"
              fill="none"
              stroke="#0d1729"
              strokeWidth="0.75"
            />
          </pattern>

          {/* Major 5% snap grid */}
          <pattern
            id="sv-grid-major"
            width={50}
            height={32}
            patternUnits="userSpaceOnUse"
          >
            <rect width={50} height={32} fill="url(#sv-grid-minor)" />
            <path
              d="M 50 0 L 0 0 0 32"
              fill="none"
              stroke="#132038"
              strokeWidth="1"
            />
          </pattern>

          {/* Packet glow filter */}
          <filter id="sv-packet-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Directional Arrowhead Markers */}
          <marker
            id="sv-arrow-default"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#64748b" />
          </marker>
          <marker
            id="sv-arrow-active"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#38bdf8" />
          </marker>
          <marker
            id="sv-arrow-selected"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#22d3ee" />
          </marker>
          <marker
            id="sv-arrow-trace"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#a855f7" />
          </marker>
          <marker
            id="sv-arrow-degraded"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#f59e0b" />
          </marker>
          <marker
            id="sv-arrow-partitioned"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#ef4444" />
          </marker>
        </defs>

        {/* Base Background */}
        <rect
          x={0}
          y={0}
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          fill="#060a14"
        />

        {/* Transformed Viewport Layer */}
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Infinite-feel Grid Sheet */}
          <rect
            x={-1000}
            y={-640}
            width={LOGICAL_WIDTH * 3}
            height={LOGICAL_HEIGHT * 3}
            fill="url(#sv-grid-major)"
          />

          {/* Snap-to-grid Crosshair Guides during Drag/Drop */}
          {snapIndicatorPoints.map((pt, idx) => (
            <g key={`snap-${idx}`} pointerEvents="none" opacity={0.55}>
              <line
                x1={pt.x}
                y1={0}
                x2={pt.x}
                y2={LOGICAL_HEIGHT}
                stroke="#38bdf8"
                strokeWidth={0.8}
                strokeDasharray="4 4"
              />
              <line
                x1={0}
                y1={pt.y}
                x2={LOGICAL_WIDTH}
                y2={pt.y}
                stroke="#38bdf8"
                strokeWidth={0.8}
                strokeDasharray="4 4"
              />
            </g>
          ))}

          {/* Drop Target Ghost */}
          {dropPreviewPct && (
            <g
              transform={`translate(${dropPreviewPct.x * 10}, ${dropPreviewPct.y * 6.4})`}
              pointerEvents="none"
            >
              <rect
                x={-NODE_HALF_W}
                y={-NODE_HALF_H}
                width={NODE_WIDTH}
                height={NODE_HEIGHT}
                rx={10}
                fill="#0ea5e91a"
                stroke="#38bdf8"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            </g>
          )}

          {/* Region & Cluster Group Boundaries */}
          {(document.groups ?? []).map((group) => {
            const memberPts = group.memberNodeIds
              .map((id) => nodePositionsSvg.get(id))
              .filter(
                (pt): pt is { readonly x: number; readonly y: number } =>
                  Boolean(pt),
              );
            if (memberPts.length === 0) return null;

            let minX = Number.POSITIVE_INFINITY;
            let maxX = Number.NEGATIVE_INFINITY;
            let minY = Number.POSITIVE_INFINITY;
            let maxY = Number.NEGATIVE_INFINITY;
            for (const pt of memberPts) {
              if (pt.x - NODE_HALF_W < minX) minX = pt.x - NODE_HALF_W;
              if (pt.x + NODE_HALF_W > maxX) maxX = pt.x + NODE_HALF_W;
              if (pt.y - NODE_HALF_H < minY) minY = pt.y - NODE_HALF_H;
              if (pt.y + NODE_HALF_H > maxY) maxY = pt.y + NODE_HALF_H;
            }

            const padX = group.kind === "region" ? 30 : 22;
            const padTop = group.kind === "region" ? 34 : 28;
            const padBottom = group.kind === "region" ? 24 : 18;
            const boxX = minX - padX;
            const boxY = minY - padTop;
            const boxW = maxX - minX + padX * 2;
            const boxH = maxY - minY + padTop + padBottom;
            const colorHex =
              group.colorHex ??
              (group.kind === "region" ? "#38bdf8" : "#818cf8");
            const kindTag = group.kind === "region" ? "REGION" : "CLUSTER";
            const badgeText = `${kindTag} · ${truncateLabel(group.label, 24)}`;
            const badgeWidth = Math.min(boxW - 16, Math.max(88, badgeText.length * 6.4 + 18));

            return (
              <g key={group.id} pointerEvents="none">
                <rect
                  x={boxX}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx={12}
                  fill={`${colorHex}12`}
                  stroke={colorHex}
                  strokeOpacity={0.65}
                  strokeWidth={1.4}
                  strokeDasharray={group.kind === "region" ? "8 5" : "4 4"}
                />
                <rect
                  x={boxX + 10}
                  y={boxY - 10}
                  width={badgeWidth}
                  height={20}
                  rx={6}
                  fill="#0b1222"
                  stroke={colorHex}
                  strokeOpacity={0.75}
                  strokeWidth={1}
                />
                <text
                  x={boxX + 18}
                  y={boxY + 3.5}
                  fill={colorHex}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {badgeText}
                </text>
              </g>
            );
          })}

          {/* Network Connections */}
          {document.connections.map((conn: ArchitectureConnectionDoc) => {
            const geom = edgeGeometries.get(conn.id);
            if (!geom) return null;

            const liveEdge = snapshot?.edges[conn.id];
            const isEnabled = liveEdge
              ? liveEdge.enabled
              : (conn.enabled ?? true);
            const isPartitioned = !isEnabled;
            const packetLossRate =
              liveEdge?.packetLossRate ?? conn.packetLossRate ?? 0;
            const latencyMultiplier = liveEdge?.effectiveLatencyMultiplier ?? 1;
            const isDegraded =
              !isPartitioned &&
              (latencyMultiplier > 1.2 || packetLossRate > 0);
            const isTrace = traceEdgeKeys.has(
              `${conn.sourceId}->${conn.targetId}`,
            );
            const isSelected = conn.id === selectedConnectionId;
            const hasTraffic = (liveEdge?.inFlightCount ?? 0) > 0;

            let stroke = "#475569";
            let markerUrl = "url(#sv-arrow-default)";
            let strokeWidth = 2;

            if (isPartitioned) {
              stroke = "#ef4444";
              markerUrl = "url(#sv-arrow-partitioned)";
              strokeWidth = 2.2;
            } else if (isSelected) {
              stroke = "#22d3ee";
              markerUrl = "url(#sv-arrow-selected)";
              strokeWidth = 3;
            } else if (isTrace) {
              stroke = "#a855f7";
              markerUrl = "url(#sv-arrow-trace)";
              strokeWidth = 3;
            } else if (isDegraded) {
              stroke = "#f59e0b";
              markerUrl = "url(#sv-arrow-degraded)";
              strokeWidth = 2.4;
            } else if (hasTraffic) {
              stroke = "#38bdf8";
              markerUrl = "url(#sv-arrow-active)";
              strokeWidth = 2.4;
            }

            const effectiveLatency = Math.round(
              (conn.baseLatencyMs ?? 5) * latencyMultiplier,
            );
            const protoText = conn.protocol
              ? `${conn.protocol.toUpperCase()} · `
              : "";
            const lossText =
              packetLossRate > 0
                ? ` · ${Math.round(packetLossRate * 100)}%`
                : "";
            const badgeLabel = isPartitioned
              ? `✕ ${tBi(locale, "ĐỨT", "DOWN")}`
              : `${protoText}${effectiveLatency}ms${lossText}`;
            const badgeW = Math.max(46, badgeLabel.length * 6.1 + 14);

            return (
              <g
                key={conn.id}
                className="cursor-pointer"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNodes([]);
                  onSelectConnection(conn.id);
                }}
              >
                {/* Wide Invisible Hit Target */}
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                />

                {/* Trace / Selected Glow Underlay */}
                {(isSelected || isTrace) && (
                  <path
                    d={geom.pathD}
                    fill="none"
                    stroke={isSelected ? "#22d3ee" : "#a855f7"}
                    strokeOpacity={0.28}
                    strokeWidth={7}
                  />
                )}

                {/* Visible Connection Line */}
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={isPartitioned ? "6 4" : undefined}
                  markerEnd={markerUrl}
                />

                {/* Midpoint Latency / Protocol / Loss Badge */}
                <g transform={`translate(${geom.midX}, ${geom.midY})`}>
                  <rect
                    x={-badgeW / 2}
                    y={-9.5}
                    width={badgeW}
                    height={19}
                    rx={5}
                    fill="#090f1d"
                    stroke={
                      isPartitioned
                        ? "#ef4444"
                        : isSelected
                          ? "#22d3ee"
                          : isTrace
                            ? "#a855f7"
                            : isDegraded
                              ? "#f59e0b"
                              : "#1e293b"
                    }
                    strokeWidth={1}
                  />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    fill={
                      isPartitioned
                        ? "#fca5a5"
                        : isDegraded
                          ? "#fcd34d"
                          : isSelected
                            ? "#67e8f9"
                            : isTrace
                              ? "#d8b4fe"
                              : "#cbd5e1"
                    }
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {badgeLabel}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Live Animated Packets */}
          {(snapshot?.activePackets ?? []).map((packet) => {
            const geom = edgeGeometries.get(packet.edgeId);
            if (!geom) return null;
            const pos = interpolateAlongEdge(geom, packet.progress);
            return (
              <g
                key={`${packet.requestId}-${packet.edgeId}`}
                transform={`translate(${pos.x}, ${pos.y})`}
                pointerEvents="none"
              >
                <circle
                  r={7}
                  fill="#22d3ee"
                  fillOpacity={0.28}
                  filter="url(#sv-packet-glow)"
                />
                <circle
                  r={3.5}
                  fill="#67e8f9"
                  stroke="#ffffff"
                  strokeWidth={0.8}
                />
              </g>
            );
          })}

          {/* Wire-Connect Live Drag Preview */}
          {activeWireLine && (
            <g pointerEvents="none">
              <line
                x1={activeWireLine.x1}
                y1={activeWireLine.y1}
                x2={activeWireLine.x2}
                y2={activeWireLine.y2}
                stroke={activeWireLine.snapped ? "#10b981" : "#22d3ee"}
                strokeWidth={2.2}
                strokeDasharray="5 4"
              />
              <circle
                cx={activeWireLine.x2}
                cy={activeWireLine.y2}
                r={4.5}
                fill={activeWireLine.snapped ? "#10b981" : "#22d3ee"}
              />
            </g>
          )}

          {/* Architecture Nodes */}
          {document.nodes.map((node) => {
            const center = nodePositionsSvg.get(node.id);
            if (!center) return null;

            const catalog = getComponentCatalogItem(node.kind);
            const live = snapshot?.nodes[node.id];
            const isSelected = selectedNodeSet.has(node.id);
            const isTrace = traceNodeIds.has(node.id);
            const isConnectSource = connectSourceNodeId === node.id;
            const isWireTargetHover =
              interaction?.kind === "wire_connect" &&
              interaction.hoveredTargetNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;

            const utilization = clamp(live?.modeledUtilization ?? 0, 0, 1);
            const queueDepth = live?.queueDepth ?? 0;
            const isFailed = live?.status === "failed";
            const isOverloaded =
              !isFailed &&
              (live?.status === "degraded" ||
                Boolean(live?.isBackpressured) ||
                utilization >= 0.85);

            const statusGlyph = isFailed ? "✕" : isOverloaded ? "▲" : "✓";
            const statusColor = isFailed
              ? "#ef4444"
              : isOverloaded
                ? "#f59e0b"
                : "#10b981";

            let borderStroke = "#1e293b";
            let borderWidth = 1.4;
            if (isWireTargetHover || isConnectSource) {
              borderStroke = "#10b981";
              borderWidth = 2.4;
            } else if (isSelected) {
              borderStroke = "#22d3ee";
              borderWidth = 2.4;
            } else if (isTrace) {
              borderStroke = "#a855f7";
              borderWidth = 2.2;
            } else if (isFailed) {
              borderStroke = "#ef4444";
              borderWidth = 2;
            } else if (isOverloaded) {
              borderStroke = "#f59e0b";
              borderWidth = 1.8;
            } else if (isHovered) {
              borderStroke = catalog.accentHex;
              borderWidth = 1.8;
            }

            const utilColor =
              utilization >= 0.85
                ? "#ef4444"
                : utilization >= 0.6
                  ? "#f59e0b"
                  : catalog.accentHex;

            return (
              <g
                key={node.id}
                transform={`translate(${center.x}, ${center.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${node.label} (${catalog.shortCode})`}
                className={
                  readOnly
                    ? "cursor-pointer"
                    : editorTool === "connect"
                      ? "cursor-crosshair"
                      : "cursor-grab active:cursor-grabbing"
                }
                onPointerEnter={() => setHoveredNodeId(node.id)}
                onPointerLeave={() =>
                  setHoveredNodeId((prev) => (prev === node.id ? null : prev))
                }
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onToggleSelectNode(node.id, e.shiftKey);
                  }
                }}
              >
                <title>{`${node.label} (${catalog.shortCode})`}</title>

                {/* Selection / Trace Outer Halo */}
                {(isSelected || isTrace || isConnectSource || isWireTargetHover) && (
                  <rect
                    x={-NODE_HALF_W - 4}
                    y={-NODE_HALF_H - 4}
                    width={NODE_WIDTH + 8}
                    height={NODE_HEIGHT + 8}
                    rx={13}
                    fill="none"
                    stroke={
                      isWireTargetHover || isConnectSource
                        ? "#10b981"
                        : isSelected
                          ? "#22d3ee"
                          : "#a855f7"
                    }
                    strokeOpacity={0.45}
                    strokeWidth={2}
                    strokeDasharray={isConnectSource ? "4 3" : undefined}
                  />
                )}

                {/* Main Node Card */}
                <rect
                  x={-NODE_HALF_W}
                  y={-NODE_HALF_H}
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx={10}
                  fill="#0c1324"
                  stroke={borderStroke}
                  strokeWidth={borderWidth}
                />

                {/* Top Accent Strip */}
                <rect
                  x={-NODE_HALF_W + 1}
                  y={-NODE_HALF_H + 1}
                  width={NODE_WIDTH - 2}
                  height={4}
                  rx={2}
                  fill={catalog.accentHex}
                  fillOpacity={0.85}
                />

                {/* Catalog ShortCode Pill */}
                <rect
                  x={-NODE_HALF_W + 8}
                  y={-NODE_HALF_H + 10}
                  width={Math.max(32, catalog.shortCode.length * 7 + 10)}
                  height={16}
                  rx={4}
                  fill={`${catalog.accentHex}24`}
                  stroke={catalog.accentHex}
                  strokeOpacity={0.55}
                  strokeWidth={0.8}
                />
                <text
                  x={-NODE_HALF_W + 8 + Math.max(32, catalog.shortCode.length * 7 + 10) / 2}
                  y={-NODE_HALF_H + 21.5}
                  textAnchor="middle"
                  fill={catalog.accentHex}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {catalog.shortCode}
                </text>

                {/* Queue Depth Badge (when snapshot exists) */}
                {live && (
                  <g transform={`translate(${NODE_HALF_W - 26}, ${-NODE_HALF_H + 18})`}>
                    <rect
                      x={-20}
                      y={-8}
                      width={26}
                      height={15}
                      rx={4}
                      fill={queueDepth > 0 ? "#1e293b" : "#090f1d"}
                      stroke={queueDepth > 10 ? "#f59e0b" : "#334155"}
                      strokeWidth={0.8}
                    />
                    <text
                      x={-7}
                      y={2.5}
                      textAnchor="middle"
                      fill={queueDepth > 10 ? "#fcd34d" : "#94a3b8"}
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {`Q${queueDepth}`}
                    </text>
                  </g>
                )}

                {/* Status Glyph */}
                <text
                  x={NODE_HALF_W - 12}
                  y={-NODE_HALF_H + 22}
                  textAnchor="middle"
                  fill={statusColor}
                  fontSize="11"
                  fontWeight="800"
                >
                  {statusGlyph}
                </text>

                {/* Node Label */}
                <text
                  x={-NODE_HALF_W + 9}
                  y={5}
                  fill="#f1f5f9"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {truncateLabel(node.label, 16)}
                </text>

                {/* Utilization Track & Fill */}
                <rect
                  x={-NODE_HALF_W + 9}
                  y={NODE_HALF_H - 14}
                  width={NODE_WIDTH - 46}
                  height={5}
                  rx={2.5}
                  fill="#172033"
                />
                <rect
                  x={-NODE_HALF_W + 9}
                  y={NODE_HALF_H - 14}
                  width={Math.max(0, (NODE_WIDTH - 46) * utilization)}
                  height={5}
                  rx={2.5}
                  fill={utilColor}
                />
                <text
                  x={NODE_HALF_W - 9}
                  y={NODE_HALF_H - 9.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontWeight="600"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {`${Math.round(utilization * 100)}%`}
                </text>

                {/* Right-side Output Wiring Port Handle */}
                {!readOnly && (
                  <g>
                    <circle
                      cx={NODE_HALF_W}
                      cy={0}
                      r={PORT_RADIUS + 4}
                      fill="transparent"
                      className="cursor-crosshair"
                      onPointerDown={(e) => handlePortPointerDown(e, node.id)}
                    />
                    <circle
                      cx={NODE_HALF_W}
                      cy={0}
                      r={PORT_RADIUS}
                      fill="#0b1222"
                      stroke={
                        isConnectSource || isWireTargetHover
                          ? "#10b981"
                          : "#38bdf8"
                      }
                      strokeWidth={1.8}
                      className="pointer-events-none"
                    />
                    <circle
                      cx={NODE_HALF_W}
                      cy={0}
                      r={2.2}
                      fill="#38bdf8"
                      className="pointer-events-none"
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* Marquee Selection Rectangle */}
          {marqueeRect && (
            <rect
              x={marqueeRect.x}
              y={marqueeRect.y}
              width={marqueeRect.width}
              height={marqueeRect.height}
              rx={4}
              fill="#38bdf81f"
              stroke="#38bdf8"
              strokeWidth={1.4}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>
    </div>
  );
}
