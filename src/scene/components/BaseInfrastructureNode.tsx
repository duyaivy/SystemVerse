"use client";

import * as React from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import {
  getNodeKindAccentColor,
  getNodeVisualToken,
} from "../lib/visualSemantics";
import type { SharedSceneResources } from "../lib/resourcePool";
import type { SceneNodeViewModel } from "../types";
import { NodeLabel } from "./NodeLabel";
import { NodeStatusIndicator } from "./NodeStatusIndicator";
import { SelectionOutline } from "./SelectionOutline";

export interface InfrastructureNodeProps {
  readonly node: SceneNodeViewModel;
  readonly resources: SharedSceneResources;
  readonly reducedMotion: boolean;
  readonly onSelect?: (nodeId: string) => void;
  readonly onSelectWithEvent?: (nodeId: string, shiftOrMeta: boolean) => void;
  readonly onPointerDownNode?: (nodeId: string, event: ThreeEvent<PointerEvent>) => void;
  readonly onHoverChange?: (nodeId: string | null) => void;
}

export interface BaseInfrastructureNodeProps extends InfrastructureNodeProps {
  readonly accentHex?: string;
  readonly chassisHeight?: number;
  readonly children: React.ReactNode;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Shared foundation for every 3D infrastructure node: pedestal, live
 * utilization & queue-depth telemetry bars (mutated via refs in useFrame),
 * elevation offset when offline/overloaded, accessible status indicator,
 * selection brackets, pointer raycasting, and floating HTML label.
 */
export function BaseInfrastructureNode({
  node,
  resources,
  reducedMotion,
  onSelect,
  onSelectWithEvent,
  onPointerDownNode,
  onHoverChange,
  accentHex,
  chassisHeight = 1.2,
  children,
}: BaseInfrastructureNodeProps): React.JSX.Element {
  const token = getNodeVisualToken(node.visualState);
  const resolvedAccent = accentHex ?? getNodeKindAccentColor(node.kind);

  const rootGroupRef = React.useRef<THREE.Group | null>(null);
  const utilBarRef = React.useRef<THREE.Mesh | null>(null);
  const queueBarRef = React.useRef<THREE.Mesh | null>(null);
  const isHoveredRef = React.useRef(false);

  const targetUtilHeight = Math.max(0.05, clamp01(node.utilization) * 0.88);
  const queueRatio =
    node.maxQueueDepth > 0
      ? clamp01(node.queueDepth / node.maxQueueDepth)
      : 0;
  const targetQueueHeight = Math.max(0.05, queueRatio * 0.88);
  const targetY = node.position[1] + token.elevationOffsetY;

  React.useEffect(() => {
    return () => {
      if (isHoveredRef.current && typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, []);

  useFrame((_state, delta) => {
    const lerpAlpha = reducedMotion ? 1 : Math.min(1, delta * 10);

    if (rootGroupRef.current) {
      const currentY = rootGroupRef.current.position.y;
      rootGroupRef.current.position.y =
        currentY + (targetY - currentY) * lerpAlpha;
    }

    if (utilBarRef.current) {
      const curScaleY = utilBarRef.current.scale.y;
      const nextScaleY =
        curScaleY + (targetUtilHeight - curScaleY) * lerpAlpha;
      utilBarRef.current.scale.y = nextScaleY;
      utilBarRef.current.position.y = 0.14 + nextScaleY * 0.5;
    }

    if (queueBarRef.current) {
      const curScaleY = queueBarRef.current.scale.y;
      const nextScaleY =
        curScaleY + (targetQueueHeight - curScaleY) * lerpAlpha;
      queueBarRef.current.scale.y = nextScaleY;
      queueBarRef.current.position.y = 0.14 + nextScaleY * 0.5;
    }
  });

  const handleClick = React.useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      onSelectWithEvent?.(node.id, event.shiftKey || event.metaKey || event.ctrlKey);
      onSelect?.(node.id);
    },
    [node.id, onSelect, onSelectWithEvent],
  );

  const handlePointerDown = React.useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (onPointerDownNode) {
        event.stopPropagation();
        onPointerDownNode(node.id, event);
      }
    },
    [node.id, onPointerDownNode],
  );

  const handlePointerOver = React.useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      isHoveredRef.current = true;
      if (typeof document !== "undefined") {
        document.body.style.cursor = "pointer";
      }
      onHoverChange?.(node.id);
    },
    [node.id, onHoverChange],
  );

  const handlePointerOut = React.useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      isHoveredRef.current = false;
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
      onHoverChange?.(null);
    },
    [onHoverChange],
  );

  const utilColor =
    node.utilization >= 0.85
      ? "#ef4444"
      : node.utilization >= 0.6
        ? "#f59e0b"
        : "#10b981";
  const queueColor = node.isBackpressured ? "#f59e0b" : "#38bdf8";

  return (
    <group
      ref={rootGroupRef}
      position={[node.position[0], targetY, node.position[2]]}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Pedestal base */}
      <mesh
        geometry={resources.basePedestalGeo}
        material={resources.darkChassisMat}
        position={[0, 0.07, 0]}
        castShadow
        receiveShadow
      />

      {/* Thin top accent collar on pedestal */}
      <mesh
        geometry={resources.boxGeo}
        position={[0, 0.145, 0]}
        scale={[1.28, 0.018, 1.28]}
      >
        <meshStandardMaterial
          color={resolvedAccent}
          emissive={resolvedAccent}
          emissiveIntensity={node.visualState === "offline" ? 0.12 : 0.42}
          roughness={0.35}
          metalness={0.45}
        />
      </mesh>

      {/* Utilization meter bar (back-left corner of pedestal) */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.darkChassisMat}
        position={[-0.56, 0.58, -0.56]}
        scale={[0.09, 0.88, 0.09]}
      />
      <mesh
        ref={utilBarRef}
        geometry={resources.boxGeo}
        position={[-0.56, 0.14 + targetUtilHeight * 0.5, -0.56]}
        scale={[0.065, targetUtilHeight, 0.065]}
      >
        <meshStandardMaterial
          color={utilColor}
          emissive={utilColor}
          emissiveIntensity={0.65}
          roughness={0.3}
        />
      </mesh>

      {/* Queue depth meter bar (back-right corner of pedestal) */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.darkChassisMat}
        position={[0.56, 0.58, -0.56]}
        scale={[0.09, 0.88, 0.09]}
      />
      <mesh
        ref={queueBarRef}
        geometry={resources.boxGeo}
        position={[0.56, 0.14 + targetQueueHeight * 0.5, -0.56]}
        scale={[0.065, targetQueueHeight, 0.065]}
      >
        <meshStandardMaterial
          color={queueColor}
          emissive={queueColor}
          emissiveIntensity={0.6}
          roughness={0.3}
        />
      </mesh>

      {/* Specialized infrastructure silhouette */}
      <group position={[0, 0.15, 0]}>{children}</group>

      {/* Accessible status ring, 3D indicator, and non-color glyph */}
      <NodeStatusIndicator
        visualState={node.visualState}
        resources={resources}
        reducedMotion={reducedMotion}
        positionY={chassisHeight + 0.34}
      />

      {/* Selection / Hover / Connected brackets */}
      <SelectionOutline
        isSelected={node.isSelected}
        isHovered={node.isHovered}
        isConnected={node.isConnectedToSelected}
        resources={resources}
        accentHex={resolvedAccent}
        reducedMotion={reducedMotion}
      />

      {/* Floating accessible telemetry label */}
      <NodeLabel node={node} positionY={chassisHeight + 0.68} />
    </group>
  );
}
