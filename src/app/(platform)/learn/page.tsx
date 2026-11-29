import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { TrackNavigation } from "@/components/shared/TrackNavigation";
import { LessonsFilterClient } from "@/components/shared/CatalogFilterClient";
import { LESSONS, TRACKS } from "@/content/fixtures/curriculum";

export default function LearnPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Curriculum & Learning Tracks</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          8 structured backend & distributed systems tracks scaling to 96 interactive labs.
        </p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title="Phase 01 Curriculum Catalog Preview"
        description="Showing 8 tracks and 11 representative lessons backed by typed fixtures. Full lesson authoring & server-saved progress arrive in Phases 02–09."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tracks ({TRACKS.length})
          </h2>
          <TrackNavigation tracks={TRACKS} orientation="vertical" />
        </aside>

        <section className="space-y-3 lg:col-span-8">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Preview Lessons ({LESSONS.length})
          </h2>
          <LessonsFilterClient lessons={LESSONS} />
        </section>
      </div>
    </div>
  );
}
