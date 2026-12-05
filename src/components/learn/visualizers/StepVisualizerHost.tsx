"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { VisualizationSpec } from "@/content/schemas/lesson";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

function VisualizerLoadingPlaceholder(): React.JSX.Element {
  return (
    <div className="flex min-h-[320px] items-center justify-center rounded-md border border-border bg-surface p-6 text-xs text-muted-foreground">
      <span className="animate-pulse">Loading visualizer module...</span>
    </div>
  );
}

const ProtocolTimelineVisualizer = dynamic(
  () =>
    import("./ProtocolTimelineVisualizer").then(
      (m) => m.ProtocolTimelineVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const ConsistentHashRingVisualizer = dynamic(
  () =>
    import("./ConsistentHashRingVisualizer").then(
      (m) => m.ConsistentHashRingVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const StorageIndexVisualizer = dynamic(
  () =>
    import("./StorageIndexVisualizer").then((m) => m.StorageIndexVisualizer),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const TransactionConcurrencyVisualizer = dynamic(
  () =>
    import("./TransactionConcurrencyVisualizer").then(
      (m) => m.TransactionConcurrencyVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const MessagingStreamingVisualizer = dynamic(
  () =>
    import("./MessagingStreamingVisualizer").then(
      (m) => m.MessagingStreamingVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const DistributedDataVisualizer = dynamic(
  () =>
    import("./DistributedDataVisualizer").then(
      (m) => m.DistributedDataVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const MicroservicesPatternVisualizer = dynamic(
  () =>
    import("./MicroservicesPatternVisualizer").then(
      (m) => m.MicroservicesPatternVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const DistributedAlgorithmsStorageVisualizer = dynamic(
  () =>
    import("./DistributedAlgorithmsStorageVisualizer").then(
      (m) => m.DistributedAlgorithmsStorageVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const SecurityArchitectureVisualizer = dynamic(
  () =>
    import("./SecurityArchitectureVisualizer").then(
      (m) => m.SecurityArchitectureVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const ObservabilityInfraVisualizer = dynamic(
  () =>
    import("./ObservabilityInfraVisualizer").then(
      (m) => m.ObservabilityInfraVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);
const LargeScaleArchitectureVisualizer = dynamic(
  () =>
    import("./LargeScaleArchitectureVisualizer").then(
      (m) => m.LargeScaleArchitectureVisualizer,
    ),
  { ssr: true, loading: VisualizerLoadingPlaceholder },
);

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
  const locale = useLocale();

  const renderVisualizer = (): React.JSX.Element => {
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
      default: {
        const exhaustiveType: never = spec.visualizerType;
        return (
          <div className="rounded-md border border-border bg-surface p-4 text-xs">
            <h3 className="font-semibold text-foreground">
              {tBi(
                locale,
                "Trình trực quan chưa được hỗ trợ",
                "Unsupported Step Visualizer",
              )}
            </h3>
            <p className="mt-1 text-muted-foreground">
              {tBi(
                locale,
                `Loại trình trực quan "${String(exhaustiveType)}" chưa sẵn sàng trong phiên bản này.`,
                `Visualizer type "${String(exhaustiveType)}" is not available in this build.`,
              )}
            </p>
          </div>
        );
      }
    }
  };

  return (
    <section
      aria-label={tBi(
        locale,
        "Trình trực quan mô phỏng từng bước",
        "Step-by-step Simulation Visualizer",
      )}
    >
      {renderVisualizer()}
    </section>
  );
}
