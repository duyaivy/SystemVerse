import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, MessageSquareCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { INTERVIEW_PROMPTS } from "@/content/fixtures/curriculum";

export const metadata: Metadata = {
  title: "System Design Interview Prep",
  description:
    "Staff-to-Mid architecture prompts with focus areas and interactive sandbox access.",
};

export default function InterviewPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">System Design Interview Prep</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Practice capacity estimation, bottleneck analysis, and failure-mode tradeoffs with
          structured prompts.
        </p>
      </div>

      <FeatureStatusBanner
        status="planned"
        title="Interactive Architecture Rubric & Timed Sandbox (Phase 08)"
        description="Interactive rubric self-scoring, timed whiteboard sessions, and custom topology builders arrive in Phase 08."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {INTERVIEW_PROMPTS.map((item) => (
          <Card key={item.id} className="flex flex-col justify-between">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="accent">{item.level}</Badge>
                <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {item.durationMinutes} min
                </span>
              </div>
              <CardTitle className="flex items-start gap-2 text-sm">
                <MessageSquareCode
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>{item.title}</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-muted-foreground">{item.prompt}</p>

                <div className="flex flex-wrap gap-1.5">
                  {item.focusAreas.map((area) => (
                    <span
                      key={area}
                      className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                href="/playground"
                className="inline-flex h-8 w-full items-center justify-between rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
              >
                <span>Practice in Playground</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
