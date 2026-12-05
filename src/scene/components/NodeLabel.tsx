"use client";

import * as React from "react";
import * as THREE from "three";
import { getNodeVisualToken } from "../lib/visualSemantics";
import type { SceneNodeViewModel } from "../types";

export interface NodeLabelProps {
  readonly node: SceneNodeViewModel;
  readonly positionY?: number;
}

/**
 * Pure WebGL billboard sprite label using an in-memory CanvasTexture.
 * Avoids DOM portal unmount races and external font network fetches.
 */
export function NodeLabel({
  node,
  positionY = 1.72,
}: NodeLabelProps): React.JSX.Element {
  const token = getNodeVisualToken(node.visualState);
  const showDetails = node.isHovered || node.isSelected;
  const utilizationPct = Math.round(
    Math.max(0, Math.min(1, node.utilization)) * 100,
  );

  const replicaText =
    node.replicas !== undefined && node.replicas > 1 ? ` x${node.replicas}` : "";
  const titleLine = `${token.glyph} ${node.label}${replicaText}`;
  const detailLine = showDetails
    ? `Util ${utilizationPct}%  ·  Q ${node.queueDepth}/${node.maxQueueDepth}`
    : "";

  const borderColor = node.isSelected
    ? "#22d3ee"
    : node.isHovered
      ? token.primaryHex
      : "#334155";

  // Allocate a single persistent 2D canvas and Three.js CanvasTexture per node instance.
  const canvasResources = React.useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);

  const lastDrawKeyRef = React.useRef<string>("");
  const lastDrawWallMsRef = React.useRef<number>(0);

  React.useEffect(() => {
    const drawKey = `${titleLine}|${detailLine}|${borderColor}|${node.isSelected ? 1 : 0}|${token.primaryHex}`;
    if (lastDrawKeyRef.current === drawKey) {
      return;
    }

    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    // Throttle pure telemetry updates (when node is already initialized and border/title unchanged)
    // to <= 4 Hz while always flushing structural/selection state immediately.
    const structuralKey = `${titleLine}|${borderColor}|${node.isSelected ? 1 : 0}|${detailLine.length > 0 ? 1 : 0}`;
    const prevStructuralKey = lastDrawKeyRef.current.split("::")[0];
    const isStructuralChange = prevStructuralKey !== structuralKey;
    if (!isStructuralChange && nowMs - lastDrawWallMsRef.current < 250) {
      return;
    }

    lastDrawKeyRef.current = `${structuralKey}::${drawKey}`;
    lastDrawWallMsRef.current = nowMs;

    const { canvas, texture } = canvasResources;
    const targetHeight = detailLine ? 128 : 76;
    if (canvas.height !== targetHeight) {
      canvas.height = targetHeight;
    }

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.font = "600 26px ui-sans-serif, system-ui, -apple-system, sans-serif";
      const titleWidth = ctx.measureText(titleLine).width;
      let detailWidth = 0;
      if (detailLine) {
        ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
        detailWidth = ctx.measureText(detailLine).width;
      }

      const boxWidth = Math.min(496, Math.max(titleWidth, detailWidth) + 44);
      const boxHeight = detailLine ? 104 : 60;
      const x = (canvas.width - boxWidth) / 2;
      const y = (canvas.height - boxHeight) / 2;

      ctx.fillStyle = node.isSelected
        ? "rgba(15, 23, 42, 0.96)"
        : "rgba(11, 18, 32, 0.90)";
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.roundRect(x, y, boxWidth, boxHeight, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 26px ui-sans-serif, system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(titleLine, canvas.width / 2, detailLine ? y + 34 : canvas.height / 2);

      if (detailLine) {
        ctx.font = "500 21px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = token.primaryHex;
        ctx.fillText(detailLine, canvas.width / 2, y + 74);
      }
    }

    texture.needsUpdate = true;
  }, [canvasResources, titleLine, detailLine, borderColor, node.isSelected, token.primaryHex]);

  React.useEffect(() => {
    return () => {
      canvasResources.texture.dispose();
    };
  }, [canvasResources]);

  const texture = canvasResources.texture;

  const spriteHeight = detailLine ? 0.68 : 0.42;
  const spriteWidth = detailLine ? 2.72 : 2.8;

  return (
    <sprite position={[0, positionY, 0]} scale={[spriteWidth, spriteHeight, 1]}>
      <spriteMaterial
        map={texture}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </sprite>
  );
}
