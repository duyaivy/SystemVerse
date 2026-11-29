import type { Metadata } from "next";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { LabsFilterClient } from "@/components/shared/CatalogFilterClient";
import { LABS } from "@/content/fixtures/curriculum";

export const metadata: Metadata = {
  title: "Interactive Labs",
  description:
    "Explore interactive backend and distributed systems topology labs backed by deterministic simulation fixtures.",
};

export default function LabsPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Interactive Topology Labs</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Inspect multi-tier architectures, toggle node health states, and review explicit model
          assumptions.
        </p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title="Phase 01 Interactive Lab Previews"
        description="Showing 4 representative lab topologies with local state controls. Web Worker DES ticks (Phase 03) and 3D R3F viewports (Phase 04) are upcoming."
      />

      <LabsFilterClient labs={LABS} />
    </div>
  );
}
