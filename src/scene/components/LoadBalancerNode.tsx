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
 * Load Balancer silhouette: central octahedron routing core suspended inside
 * a gimbal ring with lateral intake/distribution manifolds.
 */
export function LoadBalancerNode(
  props: InfrastructureNodeProps,
): React.JSX.Element {
  const { node, resources, reducedMotion } = props;
  const accentHex = getNodeKindAccentColor("load_balancer");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  const coreRef = React.useRef<THREE.Mesh | null>(null);
  const gimbalRef = React.useRef<THREE.Mesh | null>(null);

  useFrame((_state, delta) => {
    if (reducedMotion || isOffline) return;
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 1.1;
    }
    if (gimbalRef.current) {
      gimbalRef.current.rotation.z += delta * 0.65;
    }
  });

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={1.18}>
      {/* Base manifold */}
      <mesh
        geometry={resources.cylinderGeo}
        material={resources.baseBodyMat}
        position={[0, 0.14, 0]}
        scale={[0.78, 0.24, 0.78]}
        castShadow
      />

      {/* Lateral distributor fins */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[-0.42, 0.48, 0]}
        scale={[0.12, 0.56, 0.36]}
        castShadow
      />
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0.42, 0.48, 0]}
        scale={[0.12, 0.56, 0.36]}
        castShadow
      />

      {/* Gimbal torus */}
      <mesh
        ref={gimbalRef}
        geometry={resources.torusRingGeo}
        material={resources.metalTrimMat}
        position={[0, 0.64, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.46, 0.46, 0.7]}
      />

      {/* Central routing prism core */}
      <mesh
        ref={coreRef}
        geometry={resources.octahedronGeo}
        position={[0, 0.64, 0]}
        scale={[0.44, 0.54, 0.44]}
        castShadow
      >
        <meshStandardMaterial
          color={accentHex}
          emissive={token.emissiveHex}
          emissiveIntensity={isOffline ? 0.12 : 0.9}
          roughness={0.22}
          metalness={0.45}
        />
      </mesh>
    </BaseInfrastructureNode>
  );
}
