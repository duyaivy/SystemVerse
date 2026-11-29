"use client";

import * as React from "react";
import type { VisualizationSpec } from "@/content/schemas/lesson";
import { ProtocolTimelineVisualizer } from "./ProtocolTimelineVisualizer";
import { ConsistentHashRingVisualizer } from "./ConsistentHashRingVisualizer";
import { StorageIndexVisualizer } from "./StorageIndexVisualizer";
import { TransactionConcurrencyVisualizer } from "./TransactionConcurrencyVisualizer";
import { MessagingStreamingVisualizer } from "./MessagingStreamingVisualizer";
import { DistributedDataVisualizer } from "./DistributedDataVisualizer";
import { MicroservicesPatternVisualizer } from "./MicroservicesPatternVisualizer";
import { DistributedAlgorithmsStorageVisualizer } from "./DistributedAlgorithmsStorageVisualizer";
import { SecurityArchitectureVisualizer } from "./SecurityArchitectureVisualizer";
import { ObservabilityInfraVisualizer } from "./ObservabilityInfraVisualizer";
import { LargeScaleArchitectureVisualizer } from "./LargeScaleArchitectureVisualizer";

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
    case "messaging_streaming":
      return (
        <MessagingStreamingVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "distributed_data":
      return (
        <DistributedDataVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "microservices_pattern":
      return (
        <MicroservicesPatternVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "distributed_algorithms_storage":
      return (
        <DistributedAlgorithmsStorageVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "security_architecture":
      return (
        <SecurityArchitectureVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "observability_infra":
      return (
        <ObservabilityInfraVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "large_scale_architecture":
      return (
        <LargeScaleArchitectureVisualizer
          scenarioKey={spec.scenarioKey}
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
  }
}
