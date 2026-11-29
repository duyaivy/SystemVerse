"use client";

import * as React from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getPacketVisualToken } from "../lib/visualSemantics";
import type { SharedSceneResources } from "../lib/resourcePool";
import type { PooledPacketDescriptor } from "../types";

export interface DataPacketProps {
  readonly packets: ReadonlyArray<PooledPacketDescriptor>;
  readonly maxInstances: number;
  readonly resources: SharedSceneResources;
  readonly reducedMotion: boolean;
}

const CONDUIT_ELEVATION_Y = 0.22;

function writePacketInstances(
  mesh: THREE.InstancedMesh,
  packets: ReadonlyArray<PooledPacketDescriptor>,
  maxInstances: number,
  scratchObject: THREE.Object3D,
  scratchColor: THREE.Color,
  elapsedTime: number,
  reducedMotion: boolean,
): void {
  const count = Math.min(packets.length, maxInstances);
  mesh.count = count;

  for (let i = 0; i < count; i += 1) {
    const packet = packets[i];
    if (!packet) continue;

    const t = Math.max(0, Math.min(1, packet.progress));
    const x = packet.from[0] + (packet.to[0] - packet.from[0]) * t;
    const baseY = packet.from[1] + (packet.to[1] - packet.from[1]) * t;
    const z = packet.from[2] + (packet.to[2] - packet.from[2]) * t;

    const arcLift = Math.sin(t * Math.PI) * 0.06;
    const hoverPulse = reducedMotion
      ? 0
      : Math.sin(elapsedTime * 5.2 + i * 0.7) * 0.015;

    const token = getPacketVisualToken(packet.kind);
    const pulseScale = reducedMotion
      ? 1
      : 1 + Math.sin(elapsedTime * 6.0 + i * 0.9) * 0.08;
    const finalScale = packet.scale * token.scaleMultiplier * pulseScale;

    scratchObject.position.set(
      x,
      baseY + CONDUIT_ELEVATION_Y + arcLift + hoverPulse,
      z,
    );
    scratchObject.scale.setScalar(finalScale);
    scratchObject.updateMatrix();

    mesh.setMatrixAt(i, scratchObject.matrix);
    scratchColor.set(token.colorHex);
    mesh.setColorAt(i, scratchColor);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
}

/**
 * High-performance pooled instanced packet renderer. Updates all active
 * packet transforms and colors via a single InstancedMesh ref with zero
 * React state updates or per-frame allocations inside useFrame.
 */
export function DataPacket({
  packets,
  maxInstances,
  resources,
  reducedMotion,
}: DataPacketProps): React.JSX.Element {
  const packetRef = React.useRef<THREE.InstancedMesh | null>(null);
  const packetsRef = React.useRef(packets);
  packetsRef.current = packets;

  const scratchObject = React.useMemo(() => new THREE.Object3D(), []);
  const scratchColor = React.useMemo(() => new THREE.Color(), []);

  React.useEffect(() => {
    const mesh = packetRef.current;
    if (!mesh) return;
    writePacketInstances(
      mesh,
      packets,
      maxInstances,
      scratchObject,
      scratchColor,
      0,
      reducedMotion,
    );
  }, [packets, maxInstances, scratchObject, scratchColor, reducedMotion]);

  useFrame((state) => {
    const mesh = packetRef.current;
    if (!mesh) return;
    writePacketInstances(
      mesh,
      packetsRef.current,
      maxInstances,
      scratchObject,
      scratchColor,
      state.clock.elapsedTime,
      reducedMotion,
    );
  });

  return (
    <instancedMesh
      ref={packetRef}
      args={[resources.packetSphereGeo, undefined, maxInstances]}
      frustumCulled={false}
    >
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
