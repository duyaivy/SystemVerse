"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

/**
 * Cache Node silhouette: hexagonal fast-memory core flanked by twin
 * heatsink blades and a glowing energy collar.
 */
export function CacheNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("cache");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.06}>
      {/* Hexagonal memory core */}
      <mesh
        geometry={resources.hexPrismGeo}
        material={resources.baseBodyMat}
        position={[0, 0.45, 0]}
        scale={[0.78, 0.92, 0.78]}
        castShadow
        receiveShadow
      />

      {/* Twin heat-spreader blades */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[-0.46, 0.48, 0]}
        scale={[0.09, 0.82, 0.48]}
        castShadow
      />
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0.46, 0.48, 0]}
        scale={[0.09, 0.82, 0.48]}
        castShadow
      />

      {/* Glowing top energy ring */}
      <mesh
        geometry={resources.torusRingGeo}
        position={[0, 0.88, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[0.42, 0.42, 0.75]}
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.12 : 0.95}
          roughness={0.25}
        />
      </mesh>
    </BaseInfrastructureNode>
  );
}
