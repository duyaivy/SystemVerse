import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  FlaskConical,
  GitBranch,
  Layers,
  ShieldAlert,
  Terminal,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { LABS, TRACKS } from "@/content/fixtures/curriculum";

const FEATURES = [
  {
    icon: Cpu,
    title: "Deterministic Discrete-Event Engine",
    description:
      "Every topology, parameter change, and fault schedule runs with a seeded PRNG and virtual clock inside a Web Worker—reproducible to the millisecond.",
    phase: "Phase 03",
  },
  {
    icon: Layers,
    title: "3D Architecture Visualization",
    description:
      "Inspect live request flows, queue buildup, node saturation, and split-brain partitions in Three.js / React Three Fiber with zero renderer-owned truth.",
    phase: "Phase 04",
  },
  {
    icon: ShieldAlert,
    title: "Fault Injection & Chaos Drills",
    description:
      "Break systems deliberately with latency spikes, cache flushes, node crashes, and asymmetric network partitions—then verify your mitigations.",
    phase: "Phase 05+",
  },
  {
    icon: Activity,
    title: "Honest Telemetry & Limitations",
    description:
      "Observe p50/p95/p99 latency, throughput, and error rates alongside explicit documentation of every simulation model's assumptions and boundaries.",
    phase: "Always",
  },
] as const;

export default function LandingPage(): React.JSX.Element {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-6 w-6 items-center justify-center rounded border border-accent/40 bg-accent-muted text-accent">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm">SystemVerse</span>
            <Badge variant="accent" className="hidden sm:inline-flex">
              Phase 01 Preview
            </Badge>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-5 text-xs text-muted-foreground md:flex">
            <Link href="/learn" className="transition-colors hover:text-foreground">
              Curriculum
            </Link>
            <Link href="/labs" className="transition-colors hover:text-foreground">
              Labs
            </Link>
            <Link href="/playground" className="transition-colors hover:text-foreground">
              Playground
            </Link>
            <Link href="/chaos" className="transition-colors hover:text-foreground">
              Chaos
            </Link>
            <Link href="/interview" className="transition-colors hover:text-foreground">
              Interview
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              Open Platform
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="border-b border-border bg-tech-grid">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Badge variant="accent">Deterministic Systems Education</Badge>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    96 Planned Labs · 12 Real-World Case Studies
                  </span>
                </div>

                <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                  Learn Systems.
                  <br />
                  Build Systems.
                  <br />
                  <span className="text-accent">Break Systems.</span>
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  SystemVerse is an interactive 3D engineering platform for mastering Backend
                  Architecture, System Design, and Distributed Systems through deterministic
                  discrete-event simulations, fault injection, and hands-on architecture labs.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/labs/load-balancer-tail-latency"
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-4 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                  >
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    Launch Lab Preview
                  </Link>
                  <Link
                    href="/learn"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-4 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
                  >
                    Explore 8 Tracks
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    Zero real network traffic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    100% reproducible seeds
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    Explicit model limitations
                  </span>
                </div>
              </div>

              {/* Crisp Technical Telemetry Preview Card */}
              <div className="lg:col-span-5">
                <Card className="overflow-hidden border-border-strong bg-surface">
                  <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-3.5 py-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      <span className="font-mono-tabular text-[11px] font-medium text-foreground">
                        lab://load-balancer-tail-latency
                      </span>
                    </div>
                    <Badge variant="muted">Fixture Preview</Badge>
                  </div>
                  <CardContent className="space-y-3 p-4">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Throughput
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-foreground">
                          1,200 <span className="text-[10px] font-normal text-muted-foreground">rps</span>
                        </div>
                      </div>
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          p95 Latency
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-warning">
                          214 <span className="text-[10px] font-normal text-muted-foreground">ms</span>
                        </div>
                      </div>
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Error Rate
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-success">
                          0.20%
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 rounded border border-border bg-background p-3 font-mono-tabular text-[11px]">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>seed=4201</span>
                        <span>algo=round-robin</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-a</span>
                        <span className="text-success">healthy · 28ms · q=2</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-b</span>
                        <span className="text-warning">degraded · 214ms · q=48</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-c</span>
                        <span className="text-success">healthy · 31ms · q=3</span>
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Static fixture snapshot for Phase 01 UI verification. Live Web Worker DES
                      ticks and 3D Three.js visualization arrive in Phases 03–04.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Product Vision */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                Product Vision
              </div>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">
                Stop memorizing static diagrams. Interrogate live system behavior.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Every lab in SystemVerse follows the{" "}
                <span className="font-medium text-foreground">Learn → Build → Break → Verify</span>{" "}
                workflow so engineers build durable intuition for queues, backpressure, tail
                latency, caching, storage engines, and distributed consensus.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card key={feature.title} className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex h-7 w-7 items-center justify-center rounded border border-border bg-surface-elevated text-accent">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="font-mono-tabular text-[10px] text-muted-foreground">
                        {feature.phase}
                      </span>
                    </div>
                    <h3 className="text-xs font-semibold text-foreground">{feature.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Learning Roadmap (8 Tracks) */}
        <section className="border-b border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                  Curriculum Architecture
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  8 Engineering Tracks · 96 Target Interactive Labs
                </h2>
              </div>
              <Link
                href="/learn"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Browse full curriculum
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TRACKS.map((track) => (
                <Link
                  key={track.id}
                  href={`/learn/${track.slug}`}
                  className="group rounded-md border border-border bg-surface p-3.5 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold text-accent">
                      {track.code}
                    </span>
                    <DifficultyBadge difficulty={track.difficulty} />
                  </div>
                  <h3 className="text-xs font-semibold text-foreground group-hover:text-accent">
                    {track.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {track.description}
                  </p>
                  <div className="font-mono-tabular mt-3 flex items-center justify-between border-t border-border pt-2 text-[10px] text-muted-foreground">
                    <span>{track.targetLabCount} planned labs</span>
                    <span>{track.previewLessonsCount} preview</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Labs Preview */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                  Interactive Labs Preview
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  Inspect topologies, node health, and resizable lab controls
                </h2>
              </div>
              <Link
                href="/labs"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                View all preview labs
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {LABS.map((lab) => (
                <Link
                  key={lab.slug}
                  href={`/labs/${lab.slug}`}
                  className="group flex flex-col justify-between rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-accent">
                          {lab.trackCode}
                        </span>
                        <DifficultyBadge difficulty={lab.difficulty} />
                      </div>
                      <span className="font-mono-tabular text-[11px] text-muted-foreground">
                        {lab.nodes.length} nodes · seed {lab.defaultSeed}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-accent">
                      {lab.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {lab.summary}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                    <span className="font-mono-tabular text-muted-foreground">
                      ~{lab.estimatedMinutes} min · {lab.objectives.length} objectives
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-accent">
                      Open workspace
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section>
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <Card className="flex flex-col items-start justify-between gap-6 border-border-strong bg-surface p-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-accent">
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Workspace · No Sign-In Required in Phase 01</span>
                </div>
                <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
                  Ready to inspect the SystemVerse platform shell?
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Explore the dashboard, keyboard command palette (⌘K), resizable lab inspector, and
                  curriculum tracks.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/playground"
                  className="inline-flex h-9 items-center rounded-md border border-border bg-surface-elevated px-3.5 text-xs font-medium text-foreground hover:bg-surface-hover"
                >
                  Open Playground
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-accent-foreground hover:opacity-90"
                >
                  Enter Dashboard
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-[11px] text-muted-foreground sm:flex-row sm:px-6">
          <span>SystemVerse · Learn Systems. Build Systems. Break Systems.</span>
          <span className="font-mono-tabular">Phase 01 Foundation · English (vi planned)</span>
        </div>
      </footer>
    </div>
  );
}
