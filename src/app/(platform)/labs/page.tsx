import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LabsFilterClient } from "@/components/shared/CatalogFilterClient";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { LABS } from "@/content/fixtures/curriculum";
import { PUBLISHED_FUNDAMENTAL_LESSONS } from "@/content/learning/registry";

export const metadata: Metadata = {
  title: "Interactive Labs",
  description:
    "Explore interactive backend and distributed systems topology labs backed by deterministic simulation.",
};

export default function LabsPage(): React.JSX.Element {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Interactive Topology Labs</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Launch flagship 3D topology workspaces or jump directly into any of the{" "}
          {PUBLISHED_FUNDAMENTAL_LESSONS.length} Interactive Systems Labs.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Flagship Topology Workspaces
        </h2>
        <LabsFilterClient labs={LABS} />
      </section>

      {PUBLISHED_FUNDAMENTAL_LESSONS.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fundamental Learning Labs ({PUBLISHED_FUNDAMENTAL_LESSONS.length})
            </h2>
            <Link href="/learn" className="text-xs font-medium text-accent hover:underline">
              Filter in Curriculum
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {PUBLISHED_FUNDAMENTAL_LESSONS.map((lesson) => (
              <Link
                key={lesson.id}
                href={`/labs/${lesson.slug}`}
                className="group flex flex-col justify-between rounded-md border border-border bg-surface p-3.5 transition-colors hover:border-border-strong hover:bg-surface-hover"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[10px] font-semibold text-accent">
                      #{String(lesson.number).padStart(2, "0")} ·{" "}
                      {lesson.visualization.kind === "des_topology" ? "DES 3D" : "Step Explorer"}
                    </span>
                    <DifficultyBadge difficulty={lesson.difficulty} />
                  </div>
                  <div className="text-xs font-semibold text-foreground group-hover:text-accent">
                    {lesson.title}
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2">{lesson.summary}</p>
                </div>
                <div className="mt-3 flex items-center justify-end text-[11px] font-medium text-accent">
                  Launch Lab <ArrowRight className="ml-1 h-3 w-3" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
