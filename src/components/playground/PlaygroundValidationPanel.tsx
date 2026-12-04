"use client";

import * as React from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Crosshair,
  Lightbulb,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { tBi } from "@/lib/i18n";
import type {
  ArchitectureValidationReport,
  ValidationIssue,
} from "@/lib/playground/validator";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface PlaygroundValidationPanelProps {
  readonly report: ArchitectureValidationReport;
  readonly onFocusIssue: (
    nodeIds: ReadonlyArray<string>,
    edgeIds: ReadonlyArray<string>,
  ) => void;
}

export function PlaygroundValidationPanel({
  report,
  onFocusIssue,
}: PlaygroundValidationPanelProps): React.JSX.Element {
  const locale = useLocale();
  const { validForSimulation, errors, suggestions } = report;

  const renderIssueCard = (
    issue: ValidationIssue,
    variant: "error" | "suggestion",
  ): React.JSX.Element => {
    const isError = variant === "error";
    const hasFocusTarget = issue.nodeIds.length > 0 || issue.edgeIds.length > 0;

    return (
      <button
        key={issue.id}
        type="button"
        onClick={() => onFocusIssue(issue.nodeIds, issue.edgeIds)}
        className={cn(
          "group w-full rounded-md border p-2.5 text-left transition-colors cursor-pointer",
          isError
            ? "border-danger/40 bg-danger-muted/40 hover:border-danger hover:bg-danger-muted/70"
            : "border-warning/35 bg-warning-muted/30 hover:border-accent/60 hover:bg-surface-elevated",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            {isError ? (
              <AlertOctagon
                className="h-3.5 w-3.5 shrink-0 text-danger"
                aria-hidden="true"
              />
            ) : (
              <Lightbulb
                className="h-3.5 w-3.5 shrink-0 text-warning"
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-semibold text-foreground">
              {tBi(locale, issue.titleVi, issue.titleEn)}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Badge
              variant={isError ? "danger" : "warning"}
              className="font-mono-tabular text-[10px]"
            >
              {isError
                ? tBi(locale, "Chặn mô phỏng", "Blocking")
                : tBi(locale, "Gợi ý", "Suggestion")}
            </Badge>
          </div>
        </div>

        <p className="mt-1.5 text-[11px] leading-relaxed text-foreground/85">
          {tBi(locale, issue.messageVi, issue.messageEn)}
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="muted" className="font-mono-tabular text-[10px]">
              {issue.code}
            </Badge>
            {issue.nodeIds.length > 0 && (
              <Badge variant="default" className="font-mono-tabular text-[10px]">
                {issue.nodeIds.length}{" "}
                {tBi(locale, "node", issue.nodeIds.length === 1 ? "node" : "nodes")}
              </Badge>
            )}
            {issue.edgeIds.length > 0 && (
              <Badge variant="accent" className="font-mono-tabular text-[10px]">
                {issue.edgeIds.length}{" "}
                {tBi(locale, "kết nối", issue.edgeIds.length === 1 ? "edge" : "edges")}
              </Badge>
            )}
          </div>

          {hasFocusTarget && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-accent opacity-80 group-hover:opacity-100">
              <Crosshair className="h-3 w-3" aria-hidden="true" />
              {tBi(locale, "Tiêu điểm", "Focus")}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Status Banner */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2",
          validForSimulation
            ? "border-success/35 bg-success-muted/40"
            : "border-danger/40 bg-danger-muted/50",
        )}
      >
        <div className="flex items-center gap-2">
          {validForSimulation ? (
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-success"
              aria-hidden="true"
            />
          ) : (
            <AlertOctagon
              className="h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
          )}
          <div>
            <div className="text-xs font-semibold text-foreground">
              {validForSimulation
                ? tBi(
                    locale,
                    "Kiến trúc hợp lệ để mô phỏng",
                    "Architecture Ready to Simulate",
                  )
                : tBi(
                    locale,
                    "Mô phỏng đang bị chặn bởi lỗi cấu trúc",
                    "Simulation Blocked by Topology Errors",
                  )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {validForSimulation
                ? tBi(
                    locale,
                    "Không có lỗi chặn; các gợi ý kiến trúc bên dưới không ngăn chạy DES.",
                    "Zero blocking errors; educational suggestions below are non-blocking.",
                  )
                : tBi(
                    locale,
                    "Hãy khắc phục tất cả lỗi màu đỏ bên dưới trước khi nhấn Chạy.",
                    "Resolve all red blocking errors below before starting the simulation.",
                  )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge variant={errors.length > 0 ? "danger" : "success"}>
            {errors.length} {tBi(locale, "lỗi chặn", "errors")}
          </Badge>
          <Badge variant={suggestions.length > 0 ? "warning" : "accent"}>
            {suggestions.length} {tBi(locale, "gợi ý", "suggestions")}
          </Badge>
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {/* Section 1: Blocking Errors */}
        <section aria-labelledby="validation-blocking-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4
              id="validation-blocking-heading"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <AlertOctagon
                className="h-3.5 w-3.5 text-danger"
                aria-hidden="true"
              />
              <span>
                {tBi(
                  locale,
                  "Lỗi Chặn Mô phỏng (Blocking Errors)",
                  "Blocking Errors",
                )}
              </span>
            </h4>
            <Badge variant={errors.length > 0 ? "danger" : "muted"}>
              {errors.length}
            </Badge>
          </div>

          {errors.length === 0 ? (
            <div className="flex items-center gap-2 rounded-md border border-border bg-background/70 px-3 py-2 text-[11px] text-muted-foreground">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-success"
                aria-hidden="true"
              />
              <span>
                {tBi(
                  locale,
                  "Không phát hiện lỗi chặn nào.",
                  "No blocking topology or resource errors detected.",
                )}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {errors.map((issue) => renderIssueCard(issue, "error"))}
            </div>
          )}
        </section>

        {/* Section 2: Educational Suggestions */}
        <section aria-labelledby="validation-suggestions-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4
              id="validation-suggestions-heading"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <Lightbulb
                className="h-3.5 w-3.5 text-warning"
                aria-hidden="true"
              />
              <span>
                {tBi(
                  locale,
                  "Gợi ý Kiến trúc (Không chặn)",
                  "Educational Suggestions (Non-blocking)",
                )}
              </span>
            </h4>
            <Badge variant={suggestions.length > 0 ? "accent" : "muted"}>
              {suggestions.length}
            </Badge>
          </div>

          {suggestions.length === 0 ? (
            <div className="flex items-center gap-2 rounded-md border border-border bg-background/70 px-3 py-2 text-[11px] text-muted-foreground">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span>
                {tBi(
                  locale,
                  "Tuyệt vời — chưa có cảnh báo thiết kế hay rủi ro SPOF nào.",
                  "Looks clean — no anti-patterns, SPOF, or saturation hints flagged.",
                )}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {suggestions.map((issue) => renderIssueCard(issue, "suggestion"))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
