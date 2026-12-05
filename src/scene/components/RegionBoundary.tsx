"use client";

import * as React from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import type { SharedSceneResources } from "../lib/resourcePool";
import type { SceneRegionViewModel } from "../types";

export interface RegionBoundaryProps {
  readonly region: SceneRegionViewModel;
  readonly resources?: SharedSceneResources;
}

/**
 * Renders a subtle technical architecture zone boundary on the ground plane
 * with a dashed perimeter loop and a pure WebGL canvas badge label.
 */
export function RegionBoundary({
  region,
  resources,
}: RegionBoundaryProps): React.JSX.Element {
  const [cx, cy, cz] = region.center;
  const [width, depth] = region.size;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  const perimeterPoints = React.useMemo<[number, number, number][]>(
    () => [
      [cx - halfW, cy + 0.02, cz - halfD],
      [cx + halfW, cy + 0.02, cz - halfD],
      [cx + halfW, cy + 0.02, cz + halfD],
      [cx - halfW, cy + 0.02, cz + halfD],
      [cx - halfW, cy + 0.02, cz - halfD],
    ],
    [cx, cy, cz, halfW, halfD],
  );

  const labelTexture = React.useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      const text = `${region.tierCode} · ${region.label}`;
      ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      const w = Math.min(496, ctx.measureText(text).width + 36);
      const x = (canvas.width - w) / 2;
      const y = 8;
      const h = 48;

      ctx.fillStyle = "rgba(11, 18, 32, 0.88)";
      ctx.strokeStyle = region.accentHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#cbd5e1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [region.tierCode, region.label, region.accentHex]);

  React.useEffect(() => {
    return () => {
      labelTexture.dispose();
    };
  }, [labelTexture]);

  return (
    <group>
      {/* Subtle translucent ground zone plane */}
      <mesh
        geometry={resources?.unitPlaneGeo}
        position={[cx, cy + 0.004, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={resources ? [width, depth, 1] : [1, 1, 1]}
        receiveShadow
      >
        {!resources && <planeGeometry args={[width, depth]} />}
        <meshBasicMaterial
          color={region.accentHex}
          transparent
          opacity={0.05}
          depthWrite={false}
        />
      </mesh>

      {/* Dashed wireframe perimeter */}
      <Line
        points={perimeterPoints}
        color={region.accentHex}
        lineWidth={1.35}
        dashed
        dashScale={1}
        dashSize={0.42}
        gapSize={0.26}
        transparent
        opacity={0.5}
      />

      {/* Corner tier & zone sprite label */}
      <sprite
        position={[cx, cy + 0.14, cz - halfD + 0.35]}
        scale={[2.6, 0.34, 1]}
      >
        <spriteMaterial map={labelTexture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
