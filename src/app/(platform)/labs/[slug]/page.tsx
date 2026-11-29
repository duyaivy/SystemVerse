import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { LabWorkspaceClient } from "@/components/lab/LabWorkspaceClient";
import { LABS, getLabBySlug } from "@/content/fixtures/curriculum";

export function generateStaticParams(): { slug: string }[] {
  return LABS.map((lab) => ({ slug: lab.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lab = getLabBySlug(slug);

  if (!lab) {
    return {
      title: "Lab Not Found",
    };
  }

  return {
    title: `${lab.title} (${lab.trackCode})`,
    description: lab.summary,
  };
}

export default async function LabWorkspacePage({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const lab = getLabBySlug(slug);

  if (!lab) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/labs"
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Labs
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular rounded border border-accent/30 bg-accent-muted px-1.5 py-0.5 text-[11px] font-semibold text-accent">
              {lab.trackCode}
            </span>
            <DifficultyBadge difficulty={lab.difficulty} />
            <h1 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {lab.title}
            </h1>
          </div>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            {lab.summary}
          </p>
        </div>
      </div>

      <LabWorkspaceClient
        lab={lab}
        className="min-h-[560px] lg:h-[calc(100vh-13rem)]"
      />
    </div>
  );
}
