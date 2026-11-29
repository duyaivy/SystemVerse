"use client";

import * as React from "react";
import type { VisualizationSpec } from "@/content/schemas/lesson";
import { ProtocolTimelineVisualizer } from "./ProtocolTimelineVisualizer";
import { ConsistentHashRingVisualizer } from "./ConsistentHashRingVisualizer";
import { StorageIndexVisualizer } from "./StorageIndexVisualizer";
import { TransactionConcurrencyVisualizer } from "./TransactionConcurrencyVisualizer";

export interface StepVisualizerHostProps {
  readonly spec: Extract<VisualizationSpec, { readonly kind: "step_visualizer" }>;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

export function StepVisualizerHost({
  spec,
  challengePassed,
  onChallengePassed,
}: StepVisualizerHostProps): React.JSX.Element {
  switch (spec.visualizerType) {
    case "protocol_timeline":
      return (
        <ProtocolTimelineVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "consistent_hash_ring":
      return (
        <ConsistentHashRingVisualizer
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "storage_index":
      return (
        <StorageIndexVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "transaction_concurrency":
      return (
        <TransactionConcurrencyVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
  }
}
