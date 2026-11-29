"use client";

import * as React from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

/**
 * Background Worker silhouette: industrial base housing topped by an
 * async turbine rotor whose spin reflects execution state.
 */
export function WorkerNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources, reducedMotion } = props;
  const accentHex = getNodeKindAccentColor("worker");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  const rotorRef = React.useRef<THREE.Group | null>(null);

  useFrame((_state, delta) => {
    if (!rotorRef.current || reducedMotion || isOffline) return;
    const speed = 0.8 + Math.max(0, Math.min(1, node.utilization)) * 3.0;
    rotorRef.current.rotation.y += delta * speed;
  });

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.08}>
      {/* Base processor block */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.baseBodyMat}
        position={[0, 0.28, 0]}
        scale={[0.84, 0.52, 0.84]}
        castShadow
        receiveShadow
      />

      {/* Spindle */}
      <mesh
        geometry={resources.cylinderGeo}
        material={resources.metalTrimMat}
        position={[0, 0.64, 0]}
        scale={[0.22, 0.24, 0.22]}
      />

      {/* Rotating turbine assembly */}
      <group ref={rotorRef} position={[0, 0.82, 0]}>
        <mesh
          geometry={resources.hexPrismGeo}
          scale={[0.42, 0.22, 0.42]}
          castShadow
        >
          <meshStandardMaterial
            color={accentHex}
            emissive={token.emissiveHex}
            emissiveIntensity={isOffline ? 0.1 : 0.78}
            roughness={0.28}
            metalness={0.4}
          />
        </mesh>
        <mesh
          geometry={resources.boxGeo}
          material={resources.metalTrimMat}
          scale={[0.98, 0.08, 0.14]}
        />
        <mesh
          geometry={resources.boxGeo}
          material={resources.metalTrimMat}
          scale={[0.14, 0.08, 0.98]}
        />
      </group>
    </BaseInfrastructureNode>
  );
}
