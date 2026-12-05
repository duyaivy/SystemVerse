"use client";

import * as React from "react";
import { Line } from "@react-three/drei";
import type { SharedSceneResources } from "../lib/resourcePool";
import type { SceneEdgeViewModel } from "../types";

export interface NetworkEdgeProps {
  readonly edge: SceneEdgeViewModel;
  readonly resources?: SharedSceneResources;
  readonly reducedMotion?: boolean;
  readonly onSelectEdge?: (edgeId: string) => void;
}

const CONDUIT_Y = 0.22;

/**
 * Renders an elevated network conduit line between two topology nodes with
 * distinct visual styling for highlighted, degraded, and partitioned/disabled links.
 */
export function NetworkEdge({
  edge,
  resources,
  onSelectEdge,
}: NetworkEdgeProps): React.JSX.Element {
  const isPartitionedOrDisabled = edge.isPartitioned || !edge.enabled;

  const points = React.useMemo<[number, number, number][]>(
    () => [
      [edge.from[0], edge.from[1] + CONDUIT_Y, edge.from[2]],
      [edge.to[0], edge.to[1] + CONDUIT_Y, edge.to[2]],
    ],
    [edge.from, edge.to],
  );

  const midpoint = React.useMemo<readonly [number, number, number]>(() => {
    const start = points[0];
    const end = points[1];
    if (!start || !end) return [0, CONDUIT_Y + 0.02, 0];
    return [
      (start[0] + end[0]) * 0.5,
      (start[1] + end[1]) * 0.5 + 0.02,
      (start[2] + end[2]) * 0.5,
    ];
  }, [points]);

  const directionYaw = React.useMemo(() => {
    const dx = edge.to[0] - edge.from[0];
    const dz = edge.to[2] - edge.from[2];
    return Math.atan2(dx, dz);
  }, [edge.from, edge.to]);

  const isSelectedOrTrace = Boolean(edge.isSelected || edge.isTraceHighlighted);

  const color = edge.isTraceHighlighted
    ? "#a855f7"
    : edge.isSelected
      ? "#38bdf8"
      : isPartitionedOrDisabled
        ? "#ef4444"
        : edge.isDegraded
          ? "#f59e0b"
          : edge.isHighlighted
            ? "#22d3ee"
            : edge.inFlightCount > 0
              ? "#38bdf8"
              : "#334155";

  const lineWidth = isSelectedOrTrace
    ? 3.8
    : edge.isHighlighted
      ? 3.1
      : isPartitionedOrDisabled || edge.isDegraded
        ? 2.0
        : edge.inFlightCount > 0
          ? 2.0
          : 1.35;

  const isDashed = isPartitionedOrDisabled || edge.isDegraded;
  const opacity = isSelectedOrTrace || edge.isHighlighted
    ? 0.96
    : isPartitionedOrDisabled
      ? 0.78
      : edge.isDegraded
        ? 0.88
        : edge.inFlightCount > 0
          ? 0.78
          : 0.48;

  return (
    <group
      onClick={(e) => {
        if (onSelectEdge) {
          e.stopPropagation();
          onSelectEdge(edge.id);
        }
      }}
    >
      <Line
        points={points}
        color={color}
        lineWidth={lineWidth}
        dashed={isDashed}
        dashScale={1}
        dashSize={isPartitionedOrDisabled ? 0.28 : 0.22}
        gapSize={isPartitionedOrDisabled ? 0.18 : 0.14}
        transparent
        opacity={opacity}
      />

      {isPartitionedOrDisabled ? (
        <group position={midpoint}>
          <mesh
            geometry={resources?.boxGeo}
            rotation={[0, Math.PI / 4, 0]}
            scale={resources ? [0.38, 0.045, 0.075] : [1, 1, 1]}
          >
            {!resources && <boxGeometry args={[0.38, 0.045, 0.075]} />}
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
          <mesh
            geometry={resources?.boxGeo}
            rotation={[0, -Math.PI / 4, 0]}
            scale={resources ? [0.38, 0.045, 0.075] : [1, 1, 1]}
          >
            {!resources && <boxGeometry args={[0.38, 0.045, 0.075]} />}
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
        </group>
      ) : (
        <mesh
          geometry={resources?.edgeConeGeo}
          position={midpoint}
          rotation={[Math.PI / 2, 0, -directionYaw]}
        >
          {!resources && <coneGeometry args={[0.08, 0.18, 3]} />}
          <meshBasicMaterial
            color={color}
            transparent
            opacity={opacity}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
