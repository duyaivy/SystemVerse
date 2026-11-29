"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

const DISK_PLATTERS_Y: ReadonlyArray<number> = [0.2, 0.54, 0.88];
const RING_BANDS_Y: ReadonlyArray<number> = [0.37, 0.71];

/**
 * Database silhouette: three stacked cylindrical storage platters separated
 * by glowing telemetry rings.
 */
export function DatabaseNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("database");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.16}>
      {/* Stacked storage platters */}
      {DISK_PLATTERS_Y.map((y, index) => (
        <mesh
          key={index}
          geometry={resources.cylinderGeo}
          material={resources.baseBodyMat}
          position={[0, y, 0]}
          scale={[0.88, 0.28, 0.88]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Glowing platter separator bands */}
      {RING_BANDS_Y.map((y, index) => (
        <mesh
          key={index}
          geometry={resources.cylinderGeo}
          position={[0, y, 0]}
          scale={[0.82, 0.055, 0.82]}
        >
          <meshStandardMaterial
            color={accentHex}
            emissive={token.emissiveHex}
            emissiveIntensity={isOffline ? 0.12 : 0.85}
            roughness={0.28}
          />
        </mesh>
      ))}

      {/* Top metallic cap */}
      <mesh
        geometry={resources.cylinderGeo}
        material={resources.metalTrimMat}
        position={[0, 1.04, 0]}
        scale={[0.72, 0.04, 0.72]}
      />
    </BaseInfrastructureNode>
  );
}
