"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

const BLADE_OFFSETS_Y: ReadonlyArray<number> = [0.22, 0.48, 0.74, 1.0];

/**
 * Application Server silhouette: dark vertical rack chassis with metallic
 * horizontal server blades and vertical health LED strip.
 */
export function ServerNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("app_server");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.22}>
      {/* Main rack enclosure */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.baseBodyMat}
        position={[0, 0.6, 0]}
        scale={[0.78, 1.18, 0.78]}
        castShadow
        receiveShadow
      />

      {/* Horizontal rack blades */}
      {BLADE_OFFSETS_Y.map((y, index) => (
        <mesh
          key={index}
          geometry={resources.boxGeo}
          material={resources.metalTrimMat}
          position={[0, y, 0.03]}
          scale={[0.72, 0.06, 0.76]}
        />
      ))}

      {/* Vertical status LED bar */}
      <mesh
        geometry={resources.boxGeo}
        position={[0.28, 0.6, 0.4]}
        scale={[0.06, 0.96, 0.025]}
      >
        <meshStandardMaterial
          color={token.primaryHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.15 : 1.05}
          roughness={0.25}
        />
      </mesh>

      {/* Top accent cap */}
      <mesh
        geometry={resources.boxGeo}
        position={[0, 1.21, 0]}
        scale={[0.64, 0.04, 0.64]}
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={accentHex}
          emissiveIntensity={isOffline ? 0.1 : 0.45}
          roughness={0.35}
        />
      </mesh>
    </BaseInfrastructureNode>
  );
}
