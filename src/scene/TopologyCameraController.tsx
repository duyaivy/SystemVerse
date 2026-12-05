"use client";

import * as React from "react";
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { CameraPreset, SceneBounds } from "./types";

type OrbitControlsInstance = React.ComponentRef<typeof OrbitControls>;

export interface TopologyCameraControllerProps {
  readonly preset: CameraPreset;
  readonly resetNonce: number;
  readonly bounds: SceneBounds;
  readonly reducedMotion: boolean;
  readonly controlsEnabled?: boolean;
}

function computePresetGoal(
  preset: CameraPreset,
  bounds: SceneBounds,
): { readonly position: THREE.Vector3; readonly target: THREE.Vector3 } {
  const [cx, cy, cz] = bounds.center;
  const dist = Math.max(9.5, bounds.radius * 1.45);
  const target = new THREE.Vector3(cx, cy, cz);

  switch (preset) {
    case "top_down":
      return {
        position: new THREE.Vector3(cx, dist * 1.15, cz + 0.01),
        target,
      };
    case "fit":
      return {
        position: new THREE.Vector3(cx + dist * 0.72, dist * 0.72, cz + dist * 0.88),
        target,
      };
    case "isometric":
    default:
      return {
        position: new THREE.Vector3(cx + dist * 0.68, dist * 0.66, cz + dist * 0.78),
        target,
      };
  }
}

/**
 * OrbitControls wrapper supporting Isometric, Top-Down, Fit-to-Scene,
 * and Reset presets with smooth transitions respecting reduced-motion.
 */
export function TopologyCameraController({
  preset,
  resetNonce,
  bounds,
  reducedMotion,
  controlsEnabled = true,
}: TopologyCameraControllerProps): React.JSX.Element {
  const controlsRef = React.useRef<OrbitControlsInstance | null>(null);
  const { camera } = useThree();

  const animatingRef = React.useRef(false);
  const goalPosRef = React.useRef(new THREE.Vector3(8, 8, 9));
  const goalTargetRef = React.useRef(new THREE.Vector3(0, 0, 0));
  const boundsRef = React.useRef(bounds);
  boundsRef.current = bounds;
  const lastTriggerRef = React.useRef<{
    readonly preset: CameraPreset;
    readonly resetNonce: number;
  } | null>(null);

  React.useEffect(() => {
    const prev = lastTriggerRef.current;
    const triggeredByUserOrMount =
      prev === null || prev.preset !== preset || prev.resetNonce !== resetNonce;
    if (!triggeredByUserOrMount) {
      return;
    }
    lastTriggerRef.current = { preset, resetNonce };

    const goal = computePresetGoal(preset, boundsRef.current);
    goalPosRef.current.copy(goal.position);
    goalTargetRef.current.copy(goal.target);

    if (reducedMotion) {
      camera.position.copy(goal.position);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goal.target);
        controlsRef.current.update();
      } else {
        camera.lookAt(goal.target);
      }
      animatingRef.current = false;
      return;
    }

    animatingRef.current = true;
  }, [preset, resetNonce, reducedMotion, camera]);

  useFrame((_state, delta) => {
    if (!animatingRef.current) return;
    const step = Math.min(1, delta * 7.5);
    camera.position.lerp(goalPosRef.current, step);

    if (controlsRef.current) {
      controlsRef.current.target.lerp(goalTargetRef.current, step);
      controlsRef.current.update();
    } else {
      camera.lookAt(goalTargetRef.current);
    }

    if (camera.position.distanceTo(goalPosRef.current) < 0.04) {
      camera.position.copy(goalPosRef.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(goalTargetRef.current);
        controlsRef.current.update();
      }
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={controlsEnabled}
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      enablePan
      enableZoom
      enableRotate
      minDistance={4}
      maxDistance={34}
      maxPolarAngle={Math.PI * 0.48}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}
