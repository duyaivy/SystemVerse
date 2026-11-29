"use client";

import * as React from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getNodeVisualToken } from "../lib/visualSemantics";
import type { SharedSceneResources } from "../lib/resourcePool";
import type { SceneVisualState } from "../types";

export interface NodeStatusIndicatorProps {
  readonly visualState: SceneVisualState;
  readonly resources: SharedSceneResources;
  readonly reducedMotion: boolean;
  readonly positionY?: number;
}

const SPLIT_ARC_ANGLES: ReadonlyArray<number> = [
  0,
  Math.PI * 0.5,
  Math.PI,
  Math.PI * 1.5,
];

const DASH_SEGMENT_ANGLES: ReadonlyArray<number> = [
  0,
  Math.PI * 0.25,
  Math.PI * 0.5,
  Math.PI * 0.75,
  Math.PI,
  Math.PI * 1.25,
  Math.PI * 1.5,
  Math.PI * 1.75,
];

/**
 * Accessible dual-channel node status indicator combining distinct 3D geometry
 * (solid ring, elevated warning beacon, offline cross arms, rotating split-arc)
 * with a crisp non-color glyph badge.
 */
export function NodeStatusIndicator({
  visualState,
  resources,
  reducedMotion,
  positionY = 1.45,
}: NodeStatusIndicatorProps): React.JSX.Element {
  const token = getNodeVisualToken(visualState);
  const beaconRef = React.useRef<THREE.Mesh | null>(null);
  const splitArcRef = React.useRef<THREE.Group | null>(null);

  const badgeTexture = React.useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      ctx.beginPath();
      ctx.arc(48, 48, 40, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(11, 18, 32, 0.94)";
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = token.primaryHex;
      ctx.stroke();

      ctx.font = "700 48px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = token.primaryHex;
      ctx.fillText(token.glyph, 48, 50);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [token.glyph, token.primaryHex]);

  React.useEffect(() => {
    return () => {
      badgeTexture.dispose();
    };
  }, [badgeTexture]);

  useFrame((state, delta) => {
    if (reducedMotion) {
      if (beaconRef.current) {
        beaconRef.current.position.y = positionY;
        beaconRef.current.rotation.y = 0;
      }
      return;
    }

    const elapsed = state.clock.elapsedTime;
    if (beaconRef.current && token.indicatorShape === "pyramid") {
      beaconRef.current.position.y = positionY + Math.sin(elapsed * 4.2) * 0.06;
      beaconRef.current.rotation.y += delta * 1.8;
    }

    if (splitArcRef.current && token.indicatorShape === "split_arc") {
      splitArcRef.current.rotation.y += delta * 1.6;
    }
  });

  return (
    <group>
      {/* Base status ring: solid when healthy, segmented/dashed when degraded/offline/overloaded */}
      {!token.dashedRing ? (
        <mesh
          geometry={resources.torusRingGeo}
          position={[0, 0.09, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.92, 0.92, 0.65]}
        >
          <meshBasicMaterial
            color={token.ringHex}
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>
      ) : (
        <group
          ref={token.indicatorShape === "split_arc" ? splitArcRef : undefined}
          position={[0, 0.09, 0]}
        >
          {(token.indicatorShape === "split_arc"
            ? SPLIT_ARC_ANGLES
            : DASH_SEGMENT_ANGLES
          ).map((angle, idx) => {
            const radius = 0.82;
            const segLength =
              token.indicatorShape === "split_arc" ? 0.56 : 0.24;
            return (
              <mesh
                key={idx}
                geometry={resources.boxGeo}
                position={[
                  Math.cos(angle) * radius,
                  0,
                  Math.sin(angle) * radius,
                ]}
                rotation={[0, -angle + Math.PI / 2, 0]}
                scale={[segLength, 0.04, 0.055]}
              >
                <meshBasicMaterial
                  color={token.ringHex}
                  transparent
                  opacity={0.85}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Overloaded: elevated amber octahedron/pyramid warning beacon */}
      {token.indicatorShape === "pyramid" && (
        <mesh
          ref={beaconRef}
          geometry={resources.octahedronGeo}
          position={[0, positionY, 0]}
          scale={[0.24, 0.32, 0.24]}
        >
          <meshStandardMaterial
            color={token.primaryHex}
            emissive={token.emissiveHex}
            emissiveIntensity={1.15}
            roughness={0.25}
            metalness={0.2}
          />
        </mesh>
      )}

      {/* Offline: crossed red fault bars above recessed chassis */}
      {token.indicatorShape === "cross" && (
        <group position={[0, positionY * 0.72, 0]}>
          <mesh
            geometry={resources.boxGeo}
            rotation={[0, Math.PI / 4, 0]}
            scale={[0.92, 0.06, 0.11]}
          >
            <meshStandardMaterial
              color={token.primaryHex}
              emissive={token.emissiveHex}
              emissiveIntensity={0.9}
              roughness={0.3}
            />
          </mesh>
          <mesh
            geometry={resources.boxGeo}
            rotation={[0, -Math.PI / 4, 0]}
            scale={[0.92, 0.06, 0.11]}
          >
            <meshStandardMaterial
              color={token.primaryHex}
              emissive={token.emissiveHex}
              emissiveIntensity={0.9}
              roughness={0.3}
            />
          </mesh>
        </group>
      )}

      {/* Recovering: elevated rotating split-arc indicator */}
      {token.indicatorShape === "split_arc" && (
        <mesh
          geometry={resources.sphereGeo}
          position={[0, positionY * 0.92, 0]}
          scale={[0.22, 0.22, 0.22]}
        >
          <meshStandardMaterial
            color={token.primaryHex}
            emissive={token.emissiveHex}
            emissiveIntensity={0.95}
            roughness={0.25}
          />
        </mesh>
      )}

      {/* Crisp WebGL sprite glyph badge offset cleanly from the main label */}
      <sprite position={[0.72, 0.34, 0.72]} scale={[0.38, 0.38, 1]}>
        <spriteMaterial map={badgeTexture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
