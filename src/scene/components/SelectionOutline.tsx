"use client";

import * as React from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { SharedSceneResources } from "../lib/resourcePool";

export interface SelectionOutlineProps {
  readonly isSelected: boolean;
  readonly isHovered: boolean;
  readonly isConnected: boolean;
  readonly resources: SharedSceneResources;
  readonly accentHex?: string;
  readonly reducedMotion?: boolean;
  readonly scale?: number;
}

const CORNER_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-0.82, -0.82],
  [0.82, -0.82],
  [0.82, 0.82],
  [-0.82, 0.82],
];

function SelectionOutlineActive({
  isSelected,
  isHovered,
  resources,
  accentHex = "#22d3ee",
  reducedMotion = false,
  scale = 1,
}: SelectionOutlineProps): React.JSX.Element {
  const groupRef = React.useRef<THREE.Group | null>(null);
  const ringMatRef = React.useRef<THREE.MeshBasicMaterial | null>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    if (reducedMotion || !isSelected) {
      groupRef.current.scale.setScalar(scale);
      if (ringMatRef.current) {
        ringMatRef.current.opacity = isSelected ? 0.92 : isHovered ? 0.65 : 0.34;
      }
      return;
    }

    const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.6) * 0.025;
    groupRef.current.scale.setScalar(scale * pulse);
    if (ringMatRef.current) {
      ringMatRef.current.opacity =
        0.78 + Math.sin(state.clock.elapsedTime * 3.6) * 0.14;
    }
  });

  const color = isSelected
    ? "#22d3ee"
    : isHovered
      ? accentHex
      : "#0ea5e9";

  const ringRadiusScale = isSelected ? 1.08 : isHovered ? 1.04 : 1.0;

  return (
    <group ref={groupRef} position={[0, 0.03, 0]} scale={scale}>
      <mesh
        geometry={resources.torusRingGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[ringRadiusScale, ringRadiusScale, 0.55]}
      >
        <meshBasicMaterial
          ref={ringMatRef}
          color={color}
          transparent
          opacity={isSelected ? 0.92 : isHovered ? 0.65 : 0.34}
          toneMapped={false}
        />
      </mesh>

      {(isSelected || isHovered) &&
        CORNER_OFFSETS.map(([cx, cz], index) => {
          const dirX = cx > 0 ? -1 : 1;
          const dirZ = cz > 0 ? -1 : 1;
          return (
            <group key={index} position={[cx, 0.02, cz]}>
              <mesh
                geometry={resources.boxGeo}
                position={[dirX * 0.11, 0, 0]}
                scale={[0.26, 0.035, 0.05]}
              >
                <meshBasicMaterial
                  color={color}
                  transparent
                  opacity={isSelected ? 0.95 : 0.7}
                  toneMapped={false}
                />
              </mesh>
              <mesh
                geometry={resources.boxGeo}
                position={[0, 0, dirZ * 0.11]}
                scale={[0.05, 0.035, 0.26]}
              >
                <meshBasicMaterial
                  color={color}
                  transparent
                  opacity={isSelected ? 0.95 : 0.7}
                  toneMapped={false}
                />
              </mesh>
            </group>
          );
        })}
    </group>
  );
}

/**
 * Renders non-intrusive isometric selection, hover, and neighbor-connection
 * brackets/halos around a node pedestal using shared pooled geometries.
 * Only mounts the useFrame hook when the node is active.
 */
export function SelectionOutline(
  props: SelectionOutlineProps,
): React.JSX.Element | null {
  if (!props.isSelected && !props.isHovered && !props.isConnected) {
    return null;
  }
  return <SelectionOutlineActive {...props} />;
}
