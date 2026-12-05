"use client";

import * as React from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Grid } from "@react-three/drei";
import { createSharedSceneResources } from "./lib/resourcePool";
import { getQualitySettings } from "./lib/visualSemantics";
import {
  DataPacket,
  NetworkEdge,
  RegionBoundary,
  SceneInfrastructureNode,
} from "./components";
import { TopologyCameraController } from "./TopologyCameraController";
import type {
  CameraPreset,
  GraphicsQuality,
  PacketPoolFrame,
  SceneBounds,
  SceneEdgeViewModel,
  SceneNodeViewModel,
  SceneRegionViewModel,
} from "./types";

export interface InfrastructureSceneCanvasProps {
  readonly nodes: ReadonlyArray<SceneNodeViewModel>;
  readonly edges: ReadonlyArray<SceneEdgeViewModel>;
  readonly regions: ReadonlyArray<SceneRegionViewModel>;
  readonly packetFrame: PacketPoolFrame;
  readonly bounds: SceneBounds;
  readonly cameraPreset: CameraPreset;
  readonly cameraResetNonce: number;
  readonly quality: GraphicsQuality;
  readonly reducedMotion: boolean;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onHoverNode: (nodeId: string | null) => void;
  readonly onContextLost?: () => void;
}

function WebGLContextLostGuard({
  onContextLost,
}: {
  readonly onContextLost?: () => void;
}): null {
  const gl = useThree((s) => s.gl);
  React.useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event): void => {
      event.preventDefault();
      onContextLost?.();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost, false);
    };
  }, [gl, onContextLost]);
  return null;
}

export function InfrastructureSceneCanvas({
  nodes,
  edges,
  regions,
  packetFrame,
  bounds,
  cameraPreset,
  cameraResetNonce,
  quality,
  reducedMotion,
  onSelectNode,
  onHoverNode,
  onContextLost,
}: InfrastructureSceneCanvasProps): React.JSX.Element {
  const resources = React.useMemo(() => createSharedSceneResources(), []);
  const qualitySettings = React.useMemo(() => getQualitySettings(quality), [quality]);

  React.useEffect(() => {
    return () => {
      resources.dispose();
    };
  }, [resources]);

  return (
    <Canvas
      dpr={[1, qualitySettings.maxDpr]}
      shadows={qualitySettings.shadows}
      gl={{
        antialias: qualitySettings.antialias,
        powerPreference: "high-performance",
        alpha: false,
      }}
      camera={{ position: [9, 8.5, 10], fov: 42, near: 0.1, far: 120 }}
      onPointerMissed={() => onHoverNode(null)}
      className="h-full w-full"
    >
      <WebGLContextLostGuard onContextLost={onContextLost} />
      <color attach="background" args={["#060a14"]} />
      <fog attach="fog" args={["#060a14", 22, 48]} />

      <AdaptiveDpr pixelated />

      {/* Soft Technical Infrastructure Lighting */}
      <ambientLight intensity={0.7} color="#cbd5e1" />
      <directionalLight
        position={[10, 16, 10]}
        intensity={1.25}
        color="#f8fafc"
        castShadow={qualitySettings.shadows}
      />
      <directionalLight position={[-10, 8, -8]} intensity={0.45} color="#22d3ee" />

      {/* Dark Technical Reference Grid */}
      <Grid
        position={[0, -0.09, 0]}
        args={[36, 36]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#132038"
        sectionSize={4}
        sectionThickness={0.9}
        sectionColor="#1e3a5f"
        fadeDistance={30}
        fadeStrength={1.2}
      />

      <TopologyCameraController
        preset={cameraPreset}
        resetNonce={cameraResetNonce}
        bounds={bounds}
        reducedMotion={reducedMotion}
      />

      {/* Region / Tier Boundaries */}
      {regions.map((region) => (
        <RegionBoundary key={region.id} region={region} resources={resources} />
      ))}

      {/* Network Conduits */}
      {edges.map((edge) => (
        <NetworkEdge
          key={edge.id}
          edge={edge}
          resources={resources}
          reducedMotion={reducedMotion}
        />
      ))}

      {/* Infrastructure Nodes */}
      {nodes.map((node) => (
        <SceneInfrastructureNode
          key={node.id}
          node={node}
          resources={resources}
          reducedMotion={reducedMotion}
          onSelect={onSelectNode}
          onHoverChange={onHoverNode}
        />
      ))}

      {/* Instanced Pooled Data Packets */}
      <DataPacket
        packets={packetFrame.descriptors}
        maxInstances={qualitySettings.maxVisualPackets}
        resources={resources}
        reducedMotion={reducedMotion}
      />
    </Canvas>
  );
}
