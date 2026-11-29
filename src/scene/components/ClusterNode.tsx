"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

const CLUSTER_TOWER_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-0.24, -0.24],
  [0.24, -0.24],
  [-0.24, 0.24],
  [0.24, 0.24],
];

/**
 * Multi-Node Cluster silhouette: 2x2 array of interconnected micro-rack
 * nodes mounted on a shared backplane plate.
 */
export function ClusterNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("cluster");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  const activeTowers = Math.max(
    1,
    Math.min(CLUSTER_TOWER_OFFSETS.length, node.replicas ?? 4),
  );

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.18}>
      {/* Shared interconnect backplane */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 0.09, 0]}
        scale={[0.98, 0.14, 0.98]}
        castShadow
      />

      {/* Micro-rack tower array */}
      {CLUSTER_TOWER_OFFSETS.map(([x, z], index) => {
        const isActive = index < activeTowers;
        const height = isActive ? 0.86 : 0.34;
        return (
          <group key={index} position={[x, 0.16 + height * 0.5, z]}>
            <mesh
              geometry={resources.boxGeo}
              material={resources.baseBodyMat}
              scale={[0.32, height, 0.32]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={resources.boxGeo}
              position={[0, height * 0.5 + 0.02, 0]}
              scale={[0.24, 0.04, 0.24]}
            >
              <meshStandardMaterial
                color={isActive ? accentHex : "#334155"}
                emissive={
                  isOffline ? "#0f172a" : isActive ? token.emissiveHex : "#0f172a"
                }
                emissiveIntensity={isOffline ? 0.1 : isActive ? 0.85 : 0.15}
                roughness={0.28}
              />
            </mesh>
          </group>
        );
      })}
    </BaseInfrastructureNode>
  );
}
