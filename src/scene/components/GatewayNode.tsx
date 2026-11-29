"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

/**
 * API Gateway silhouette: security archway portal with twin side pylons,
 * top lintel beam, and central inspection prism.
 */
export function GatewayNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("api_gateway");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.18}>
      {/* Left and right gateway pylons */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.baseBodyMat}
        position={[-0.36, 0.48, 0]}
        scale={[0.2, 0.96, 0.44]}
        castShadow
      />
      <mesh
        geometry={resources.boxGeo}
        material={resources.baseBodyMat}
        position={[0.36, 0.48, 0]}
        scale={[0.2, 0.96, 0.44]}
        castShadow
      />

      {/* Top portal lintel */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 1.0, 0]}
        scale={[0.98, 0.16, 0.48]}
        castShadow
      />

      {/* Top security trim bar */}
      <mesh
        geometry={resources.boxGeo}
        position={[0, 1.09, 0]}
        scale={[0.88, 0.035, 0.22]}
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.12 : 0.85}
          roughness={0.28}
        />
      </mesh>

      {/* Central inspection prism */}
      <mesh
        geometry={resources.octahedronGeo}
        position={[0, 0.48, 0]}
        scale={[0.28, 0.36, 0.28]}
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.12 : 0.95}
          roughness={0.22}
          metalness={0.35}
        />
      </mesh>
    </BaseInfrastructureNode>
  );
}
