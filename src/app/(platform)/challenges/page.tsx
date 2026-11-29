import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, Target, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { CHALLENGES } from "@/content/fixtures/curriculum";

export const metadata: Metadata = {
  title: "Architecture Challenges",
  description:
    "SLA-constrained architecture drills and real-world traffic engineering challenges.",
};

export default function ChallengesPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">System Design Challenges</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Hold strict latency, error-rate, and consistency SLAs under synthetic traffic bursts and
          node degradation.
        </p>
      </div>

      <FeatureStatusBanner
        status="planned"
        title="Automated SLA Grading Engine (Phase 03 / Phase 06)"
        description="Deterministic pass/fail SLA grading, leaderboard scoring, and timed attempts arrive once the discrete-event engine ships in Phase 03–06."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {CHALLENGES.map((challenge) => {
          const isPreview = challenge.status === "preview";
          return (
            <Card key={challenge.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <DifficultyBadge difficulty={challenge.difficulty} />
                  {isPreview ? (
                    <Badge variant="accent">Preview</Badge>
                  ) : (
                    <Badge variant="muted" className="gap-1">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Phase 03
                    </Badge>
                  )}
                </div>
                <CardTitle className="flex items-start gap-2 text-sm">
                  <Trophy
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{challenge.title}</span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Domain</span>
                    <span className="font-medium text-foreground">{challenge.category}</span>
                  </div>
                  <div className="rounded border border-border bg-background p-2.5">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Target className="h-3 w-3 text-accent" aria-hidden="true" />
                      SLA Target
                    </div>
                    <div className="font-mono-tabular text-xs font-medium text-foreground">
                      {challenge.slaTarget}
                    </div>
                  </div>
                </div>

                <Link
                  href={`/labs/${challenge.labSlug}`}
                  className="inline-flex h-8 w-full items-center justify-between rounded-md border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <span>
                    {isPreview ? "Open Preview Topology" : "Inspect Underlying Topology"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
