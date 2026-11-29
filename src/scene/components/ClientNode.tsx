"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

/**
 * Client / Edge Terminal silhouette: angled workstation display, stand,
 * and keyboard deck.
 */
export function ClientNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("client");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.05}>
      {/* Keyboard / input deck */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 0.04, 0.24]}
        scale={[0.78, 0.05, 0.34]}
        castShadow
      />

      {/* Monitor stand */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 0.24, -0.14]}
        scale={[0.16, 0.44, 0.14]}
        castShadow
      />

      {/* Monitor chassis */}
      <group position={[0, 0.58, -0.08]} rotation={[-0.14, 0, 0]}>
        <mesh
          geometry={resources.boxGeo}
          material={resources.baseBodyMat}
          scale={[0.88, 0.58, 0.09]}
          castShadow
        />
        {/* Glowing terminal screen */}
        <mesh
          geometry={resources.boxGeo}
          position={[0, 0, 0.048]}
          scale={[0.76, 0.46, 0.015]}
        >
          <meshStandardMaterial
            color={isOffline ? "#1e293b" : accentHex}
            emissive={isOffline ? "#0f172a" : token.primaryHex}
            emissiveIntensity={isOffline ? 0.1 : 0.72}
            roughness={0.22}
          />
        </mesh>
      </group>
    </BaseInfrastructureNode>
  );
}
