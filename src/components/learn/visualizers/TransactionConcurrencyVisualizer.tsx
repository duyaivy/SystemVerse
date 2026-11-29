"use client";

import * as React from "react";
import { ShieldCheck, AlertTriangle, RotateCcw } from "lucide-react";
import {
  evaluateIsolationAnomaly,
  type ConcurrencyAnomaly,
  type SqlIsolationLevel,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TransactionConcurrencyVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

export function TransactionConcurrencyVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: TransactionConcurrencyVisualizerProps): React.JSX.Element {
  // ACID WAL state
  const [crashPoint, setCrashPoint] = React.useState<"none" | "mid_transfer" | "post_commit">(
    "mid_transfer",
  );
  // Isolation level state
  const [isolation, setIsolation] = React.useState<SqlIsolationLevel>("read_committed");
  const [anomaly, setAnomaly] = React.useState<ConcurrencyAnomaly>("non_repeatable_read");
  // Optimistic vs Pessimistic state
  const [lockMode, setLockMode] = React.useState<"pessimistic" | "optimistic">("optimistic");
  const [contentionLevel, setContentionLevel] = React.useState<"low" | "high">("high");

  const isolationResult = React.useMemo(
    () => evaluateIsolationAnomaly(isolation, anomaly),
    [isolation, anomaly],
  );

  const challengeMetNow = React.useMemo(() => {
    if (scenarioKey === "acid-transactions") {
      return crashPoint === "post_commit";
    }
    if (scenarioKey === "isolation-levels") {
      return (
        anomaly === "non_repeatable_read" &&
        (isolation === "repeatable_read" || isolation === "serializable")
      );
    }
    // optimistic-vs-pessimistic
    return contentionLevel === "high" && lockMode === "pessimistic";
  }, [scenarioKey, crashPoint, anomaly, isolation, contentionLevel, lockMode]);

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      {scenarioKey === "acid-transactions" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">ACID Transfer & WAL Crash Recovery</Badge>
            <span className="font-mono-tabular text-[11px] text-muted-foreground">
              Invariant: Account A + Account B = $1,000
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Inject Power Crash:</span>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "none" ? "default" : "outline"}
              onClick={() => setCrashPoint("none")}
              className="h-6 px-2.5 text-[11px]"
            >
              Normal Commit
            </Button>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "mid_transfer" ? "danger" : "outline"}
              onClick={() => setCrashPoint("mid_transfer")}
              className="h-6 px-2.5 text-[11px]"
            >
              Crash Before COMMIT (Debit Only)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "post_commit" ? "secondary" : "outline"}
              onClick={() => setCrashPoint("post_commit")}
              className="h-6 px-2.5 text-[11px]"
            >
              Crash After WAL fsync + COMMIT
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 font-mono-tabular text-xs">
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">WAL Record State</div>
              <div className="font-semibold text-foreground">
                {crashPoint === "mid_transfer"
                  ? "TX-77: DEBIT A -$200 (NO COMMIT RECORD)"
                  : "TX-77: DEBIT A -$200 · CREDIT B +$200 · COMMIT"}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">Recovery Engine Action</div>
              <div className={cn("font-semibold", crashPoint === "mid_transfer" ? "text-warning" : "text-success")}>
                {crashPoint === "mid_transfer"
                  ? "ARIES UNDO Rollback"
                  : crashPoint === "post_commit"
                    ? "ARIES REDO Replay to Heap"
                    : "Clean Commit"}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">Final Balances (A / B)</div>
              <div className="font-semibold text-accent">
                {crashPoint === "mid_transfer" ? "$500 / $500 (Sum $1,000)" : "$300 / $700 (Sum $1,000)"}
              </div>
            </div>
          </div>
        </>
      )}

      {scenarioKey === "isolation-levels" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">SQL Isolation & Anomaly Interleaving Matrix</Badge>
            <Badge variant={isolationResult.anomalyOccurs ? "danger" : "success"}>
              {isolationResult.anomalyOccurs ? "Anomaly Occurs!" : "Anomaly Prevented"}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Isolation Level:</span>
            {(["read_uncommitted", "read_committed", "repeatable_read", "serializable"] as const).map(
              (lvl) => (
                <Button
                  key={lvl}
                  type="button"
                  size="sm"
                  variant={isolation === lvl ? "default" : "outline"}
                  onClick={() => setIsolation(lvl)}
                  className="h-6 px-2 text-[11px] uppercase"
                >
                  {lvl.replace("_", " ")}
                </Button>
              ),
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Concurrent Anomaly Probe:</span>
            {(["dirty_read", "non_repeatable_read", "phantom_read", "lost_update"] as const).map(
              (prob) => (
                <Button
                  key={prob}
                  type="button"
                  size="sm"
                  variant={anomaly === prob ? "secondary" : "outline"}
                  onClick={() => setAnomaly(prob)}
                  className="h-6 px-2 text-[11px] capitalize"
                >
                  {prob.replace(/_/g, " ")}
                </Button>
              ),
            )}
          </div>

          <div className="rounded border border-border bg-background/70 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                Outcome under {isolation.toUpperCase().replace(/_/g, " ")}
              </span>
              <span className="font-mono-tabular text-[11px] text-muted-foreground">
                Coordination Overhead: {isolationResult.lockOverheadLevel.toUpperCase()}
              </span>
            </div>
            <p className="text-muted-foreground leading-relaxed">{isolationResult.explanation}</p>
          </div>
        </>
      )}

      {scenarioKey === "optimistic-vs-pessimistic" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">Concurrent Inventory Update: Optimistic CAS vs 2PL Lock</Badge>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setLockMode("optimistic");
                setContentionLevel("high");
              }}
              className="h-6 gap-1 px-2 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Lock Strategy:</span>
            <Button
              type="button"
              size="sm"
              variant={lockMode === "optimistic" ? "default" : "outline"}
              onClick={() => setLockMode("optimistic")}
              className="h-6 px-2.5 text-[11px]"
            >
              Optimistic (version CAS)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={lockMode === "pessimistic" ? "default" : "outline"}
              onClick={() => setLockMode("pessimistic")}
              className="h-6 px-2.5 text-[11px]"
            >
              Pessimistic (SELECT ... FOR UPDATE)
            </Button>

            <span className="ml-2 text-muted-foreground">Hot-Row Contention:</span>
            {(["low", "high"] as const).map((lvl) => (
              <Button
                key={lvl}
                type="button"
                size="sm"
                variant={contentionLevel === lvl ? "secondary" : "outline"}
                onClick={() => setContentionLevel(lvl)}
                className="h-6 px-2 text-[11px] capitalize"
              >
                {lvl}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">Conflict / Abort Rate</div>
              <div
                className={cn(
                  "text-sm font-semibold",
                  lockMode === "optimistic" && contentionLevel === "high"
                    ? "text-danger"
                    : "text-success",
                )}
              >
                {lockMode === "optimistic"
                  ? contentionLevel === "high"
                    ? "68% CAS Retries (Thrash)"
                    : "2% Retries"
                  : "0% (Serialized Lock Queue)"}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">Reader Blocking</div>
              <div className="text-sm font-semibold text-foreground">
                {lockMode === "optimistic" ? "None (Lock-Free Read)" : "Row Lock Wait"}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">Throughput Verdict</div>
              <div className="text-sm font-semibold text-accent">
                {(lockMode === "optimistic" && contentionLevel === "low") ||
                (lockMode === "pessimistic" && contentionLevel === "high")
                  ? "Optimal Match"
                  : "Suboptimal Strategy"}
              </div>
            </div>
          </div>
        </>
      )}

      <div
        className={cn(
          "flex items-start gap-2 rounded border px-3 py-2 text-xs",
          challengePassed
            ? "border-success/40 bg-success-muted/15 text-foreground"
            : "border-border bg-background/60 text-muted-foreground",
        )}
      >
        {challengePassed ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        )}
        <div>
          <div className="font-medium text-foreground">
            {challengePassed ? "Concurrency Challenge Passed" : "Interactive Challenge Goal"}
          </div>
          <p className="text-[11px]">
            {scenarioKey === "acid-transactions"
              ? "Simulate a crash AFTER WAL fsync + COMMIT to verify REDO durability preserves the committed $1,000 total."
              : scenarioKey === "isolation-levels"
                ? "Select Non-Repeatable Read probe and raise isolation to REPEATABLE READ or SERIALIZABLE to block the anomaly."
                : "Under High hot-row contention, switch to Pessimistic FOR UPDATE locking to stop Optimistic CAS retry thrashing."}
          </p>
        </div>
      </div>
    </div>
  );
}
