"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LabWorkspaceClient } from "@/components/lab/LabWorkspaceClient";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import type { LabFixture } from "@/content/fixtures/curriculum";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface FlagshipLabHeaderClientProps {
  readonly labVi: LabFixture;
  readonly labEn: LabFixture;
}

export function FlagshipLabHeaderClient({
  labVi,
  labEn,
}: FlagshipLabHeaderClientProps): React.JSX.Element {
  const locale = useLocale();
  const lab = locale === "vi" ? labVi : labEn;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/labs"
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Quay lại Phòng Lab", "Back to Labs")}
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
