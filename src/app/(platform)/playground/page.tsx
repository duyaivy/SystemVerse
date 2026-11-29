import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { EmptyState } from "@/components/shared/EmptyState";
import { LabWorkspaceClient } from "@/components/lab/LabWorkspaceClient";
import { LABS } from "@/content/fixtures/curriculum";

export const metadata: Metadata = {
  title: "Architecture Playground",
  description:
    "Experiment with system topology presets in the interactive workspace preview.",
};

export default function PlaygroundPage(): React.JSX.Element {
  const defaultLab = LABS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Architecture Playground</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Interactive sandbox preview loaded with a baseline topology. Switch between presets or
            inspect node limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Layers className="h-3 w-3" aria-hidden="true" />
            Presets:
          </span>
          {LABS.map((preset) => (
            <Link
              key={preset.slug}
              href={`/labs/${preset.slug}`}
              className="inline-flex h-7 items-center gap-1 rounded border border-border bg-surface px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-elevated"
            >
              <span className="font-mono-tabular text-accent">{preset.trackCode}</span>
              <span className="max-w-[140px] truncate">{preset.title}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      <FeatureStatusBanner
        status="preview"
        title="Sandbox Preset Preview"
        description="Free-form custom topology editing, drag-and-drop node wiring, and shareable snapshot exports arrive in Phase 08."
      />

      {defaultLab ? (
        <LabWorkspaceClient
          lab={defaultLab}
          className="min-h-[560px] lg:h-[calc(100vh-15rem)]"
        />
      ) : (
        <EmptyState
          title="No preset topology available"
          description="Unable to load a default lab fixture for the playground preview."
        />
      )}
    </div>
  );
}
