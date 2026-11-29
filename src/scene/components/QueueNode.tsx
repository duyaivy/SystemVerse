"use client";

import * as React from "react";
import { getNodeKindAccentColor, getNodeVisualToken } from "../lib/visualSemantics";
import {
  BaseInfrastructureNode,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";

const SLOT_POSITIONS_X: ReadonlyArray<number> = [-0.33, -0.11, 0.11, 0.33];

/**
 * Message Queue silhouette: horizontal pipeline trough housing 4 discrete
 * buffer cells that visibly populate as queue depth increases.
 */
export function QueueNode(props: InfrastructureNodeProps): React.JSX.Element {
  const { node, resources } = props;
  const accentHex = getNodeKindAccentColor("message_queue");
  const token = getNodeVisualToken(node.visualState);
  const isOffline = node.visualState === "offline";

  const queueRatio =
    node.maxQueueDepth > 0
      ? Math.max(0, Math.min(1, node.queueDepth / node.maxQueueDepth))
      : 0;
  const activeSlots = Math.round(queueRatio * SLOT_POSITIONS_X.length);

  return (
    <BaseInfrastructureNode {...props} accentHex={accentHex} chassisHeight={0.94}>
      {/* Horizontal conduit housing */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.baseBodyMat}
        position={[0, 0.22, 0]}
        scale={[1.06, 0.32, 0.56]}
        castShadow
        receiveShadow
      />

      {/* Guide rails */}
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 0.44, -0.22]}
        scale={[1.02, 0.14, 0.08]}
      />
      <mesh
        geometry={resources.boxGeo}
        material={resources.metalTrimMat}
        position={[0, 0.44, 0.22]}
        scale={[1.02, 0.14, 0.08]}
      />

      {/* Discrete buffer slots */}
      {SLOT_POSITIONS_X.map((x, index) => {
        const isFilled = index < activeSlots;
        return (
          <mesh
            key={index}
            geometry={resources.boxGeo}
            position={[x, 0.48, 0]}
            scale={[0.16, isFilled ? 0.34 : 0.14, 0.32]}
            castShadow
          >
            <meshStandardMaterial
              color={isFilled ? accentHex : "#1e293b"}
              emissive={
                isOffline ? "#0f172a" : isFilled ? token.emissiveHex : "#0f172a"
              }
              emissiveIntensity={isOffline ? 0.1 : isFilled ? 0.85 : 0.15}
              roughness={0.3}
            />
          </mesh>
        );
      })}
    </BaseInfrastructureNode>
  );
}
