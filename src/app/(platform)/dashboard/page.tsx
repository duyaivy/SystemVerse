import Link from "next/link";
import { ArrowRight, FlaskConical, ShieldAlert, Terminal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { MetricsCard } from "@/components/shared/MetricsCard";
import { LessonCard } from "@/components/shared/LessonCard";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { LABS, LESSONS, TRACKS } from "@/content/fixtures/curriculum";

export default function DashboardPage(): React.JSX.Element {
  const recentLessons = LESSONS.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Engineering Dashboard</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Track curriculum progress, resume interactive topology labs, and launch fault drills.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/playground"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Playground
          </Link>
          <Link
            href="/labs/load-balancer-tail-latency"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Resume Lab Preview
          </Link>
        </div>
      </div>

      <FeatureStatusBanner
        status="fixture"
        title="Typed Fixture Metrics (Phase 01)"
        description="Authentication and PostgreSQL progress persistence are scheduled for Phase 02. Progress numbers below are static fixture values."
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricsCard
          label="Curriculum Tracks"
          value={TRACKS.length}
          delta="96 target labs"
          tone="accent"
          sublabel="8 core backend & distributed tracks"
        />
        <MetricsCard
          label="Preview Labs Ready"
          value={LABS.length}
          delta="Phase 01"
          tone="success"
          sublabel="Interactive 2D schematic & inspector"
        />
        <MetricsCard
          label="Preview Lessons"
          value={LESSONS.length}
          delta="en active"
          sublabel="Structured concept guides + limitations"
        />
        <MetricsCard
          label="Persistence Status"
          value="Local"
          delta="Phase 02"
          tone="warning"
          sublabel="Auth.js + Prisma not yet enabled"
        />
      </div>

      {/* Track Progress + Flagship Labs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Track Roadmap (Fixture Progress)</CardTitle>
            <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
              All Tracks
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {TRACKS.slice(0, 6).map((track) => (
              <Link
                key={track.id}
                href={`/learn/${track.slug}`}
                className="block rounded border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-accent">
                      {track.code}
                    </span>
                    <span className="text-xs font-medium text-foreground">{track.title}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {track.progressPct}%
                  </span>
                </div>
                <Progress value={track.progressPct} label={`${track.title} progress`} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Flagship Lab Previews</CardTitle>
            <Link href="/labs" className="text-xs font-medium text-accent hover:underline">
              All Labs
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {LABS.map((lab) => (
              <Link
                key={lab.slug}
                href={`/labs/${lab.slug}`}
                className="group flex items-start justify-between gap-3 rounded border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface-elevated"
              >
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-mono-tabular text-[10px] font-semibold text-accent">
                      {lab.trackCode}
                    </span>
                    <DifficultyBadge difficulty={lab.difficulty} />
                  </div>
                  <div className="truncate text-xs font-medium text-foreground group-hover:text-accent">
                    {lab.title}
                  </div>
                  <div className="font-mono-tabular mt-1 text-[10px] text-muted-foreground">
                    {lab.nodes.length} nodes · seed {lab.defaultSeed}
                  </div>
                </div>
                <ArrowRight
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </Link>
            ))}

            <Link
              href="/chaos"
              className="flex items-center justify-between rounded border border-warning/30 bg-warning-muted/20 p-3 text-xs text-foreground transition-colors hover:bg-warning-muted/30"
            >
              <span className="flex items-center gap-2 font-medium">
                <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                Explore Chaos Fault Scenarios
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recommended Lessons */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">Featured Lessons</h2>
          <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
            Explore catalog
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {recentLessons.map((lesson) => (
            <LessonCard key={`${lesson.trackSlug}-${lesson.slug}`} lesson={lesson} />
          ))}
        </div>
      </section>
    </div>
  );
}
