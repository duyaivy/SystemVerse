import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flame, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import {
  CHAOS_SCENARIOS,
  type ChaosScenarioFixture,
} from "@/content/fixtures/curriculum";

export const metadata: Metadata = {
  title: "Chaos Fault Drills",
  description:
    "Inject network partitions, latency spikes, and cache flushes to test system resilience.",
};

function getSeverityBadge(
  severity: ChaosScenarioFixture["severity"],
): { readonly variant: "warning" | "danger"; readonly label: string } {
  switch (severity) {
    case "critical":
      return { variant: "danger", label: "Critical Severity" };
    case "high":
      return { variant: "warning", label: "High Severity" };
    case "medium":
      return { variant: "warning", label: "Medium Severity" };
    default: {
      const exhaustive: never = severity;
      return { variant: "warning", label: exhaustive };
    }
  }
}

export default function ChaosPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Chaos Engineering Scenarios</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Deterministic fault-injection templates designed to expose cascading failures and
          split-brain risks.
        </p>
      </div>

      <FeatureStatusBanner
        status="planned"
        title="Deterministic Fault-Schedule Runner (Phase 03 / Phase 05)"
        description="Automated timeline fault injection and recovery metrics arrive with the discrete-event worker runner in Phases 03–05."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {CHAOS_SCENARIOS.map((scenario) => {
          const severityMeta = getSeverityBadge(scenario.severity);
          return (
            <Card key={scenario.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={severityMeta.variant}>{severityMeta.label}</Badge>
                  <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {scenario.faultType}
                  </span>
                </div>
                <CardTitle className="flex items-start gap-2 text-sm">
                  <Flame
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>{scenario.title}</span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {scenario.description}
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                    <span className="font-mono-tabular">Target: {scenario.targetLabSlug}</span>
                  </div>

                  <Link
                    href={`/labs/${scenario.targetLabSlug}`}
                    className="inline-flex h-8 w-full items-center justify-between rounded-md border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-hover"
                  >
                    <span>Inspect Target Topology</span>
                    <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
