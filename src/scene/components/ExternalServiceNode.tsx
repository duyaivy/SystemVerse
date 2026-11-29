"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

/**
 * External Third-Party Service silhouette: relay dish base supporting a
 * federated cloud-cluster dome.
 */
export function ExternalServiceNode(
  props: InfrastructureNodeProps,
): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("external_service");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.06}>
      {/* Relay dish pedestal */}
      <mesh
        geometry={resources.cylinderGeo}
        material={resources.metalTrimMat}
        position={[0, 0.14, 0]}
        scale={[0.84, 0.22, 0.84]}
        castShadow
      />

      {/* Federated cloud-dome spheres */}
      <mesh
        geometry={resources.sphereGeo}
        material={resources.baseBodyMat}
        position={[-0.26, 0.52, 0]}
        scale={[0.62, 0.62, 0.62]}
        castShadow
      />
      <mesh
        geometry={resources.sphereGeo}
        material={resources.baseBodyMat}
        position={[0.26, 0.5, 0]}
        scale={[0.56, 0.56, 0.56]}
        castShadow
      />
      <mesh
        geometry={resources.sphereGeo}
        position={[0, 0.66, 0]}
        scale={[0.78, 0.78, 0.78]}
        castShadow
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.1 : 0.45}
          roughness={0.35}
          metalness={0.3}
        />
      </mesh>
    </BaseInfrastructureNode>
  );
}
