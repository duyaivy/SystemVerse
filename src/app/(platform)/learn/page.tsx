import { TrackNavigation } from "@/components/shared/TrackNavigation";
import { CurriculumCatalogClient } from "@/components/learn/CurriculumCatalogClient";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";
import { TRACKS } from "@/content/fixtures/curriculum";

export default function LearnPage(): React.JSX.Element {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          Curriculum &amp; Fundamental Systems Labs
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Interactive backend engineering &amp; distributed systems curriculum backed by Zod-validated
          schemas, deterministic DES simulations, and specialized protocol explorers.
        </p>
      </div>

      <CurriculumCatalogClient
        tracks={FUNDAMENTAL_TRACKS}
        lessons={PUBLISHED_FUNDAMENTAL_LESSONS}
      />

      <section className="space-y-3 border-t border-border pt-6">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Master 8-Track Platform Roadmap (Target: 96 Labs)
          </h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Additional flagship previews &amp; upcoming advanced distributed tracks.
          </p>
        </div>
        <TrackNavigation tracks={TRACKS} orientation="horizontal" />
      </section>
    </div>
  );
}
