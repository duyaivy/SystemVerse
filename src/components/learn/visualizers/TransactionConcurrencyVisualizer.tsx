"use client";

import * as React from "react";
import { ShieldCheck, AlertTriangle, RotateCcw } from "lucide-react";
import {
  evaluateIsolationAnomaly,
  type ConcurrencyAnomaly,
  type SqlIsolationLevel,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TransactionConcurrencyVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

function localizeIsolationOverhead(
  level: "minimal" | "moderate" | "high" | "strict",
  locale: Locale,
): string {
  if (locale === "en") return level.toUpperCase();
  switch (level) {
    case "minimal":
      return "TỐI THIỂU";
    case "moderate":
      return "TRUNG BÌNH";
    case "high":
      return "CAO";
    case "strict":
      return "NGHIÊM NGẶT";
  }
}

function localizeAnomalyLabel(anomaly: ConcurrencyAnomaly, locale: Locale): string {
  if (locale === "en") {
    return anomaly.replace(/_/g, " ");
  }
  switch (anomaly) {
    case "dirty_read":
      return "Dirty Read (Đọc bẩn)";
    case "non_repeatable_read":
      return "Non-Repeatable Read";
    case "phantom_read":
      return "Phantom Read";
    case "lost_update":
      return "Lost Update (Mất cập nhật)";
  }
}

function localizeIsolationExplanation(
  isolation: SqlIsolationLevel,
  anomaly: ConcurrencyAnomaly,
  anomalyOccurs: boolean,
  defaultExplanation: string,
  locale: Locale,
): string {
  if (locale === "en") return defaultExplanation;

  const isoLabel = isolation.toUpperCase().replace(/_/g, " ");
  if (anomaly === "dirty_read") {
    return anomalyOccurs
      ? "READ UNCOMMITTED cho phép Tx B đọc các thay đổi chưa commit từ Tx A trước khi A thực hiện rollback."
      : `${isoLabel} ngăn chặn Dirty Read bằng cách chỉ cho phép đọc các phiên bản dữ liệu đã commit.`;
  }
  if (anomaly === "non_repeatable_read") {
    return anomalyOccurs
      ? "Snapshot ở mức câu lệnh đọc lại các bản cập nhật mới vừa commit giữa hai lần SELECT trong cùng một transaction."
      : "Snapshot phạm vi transaction (REPEATABLE READ trở lên) đóng băng trạng thái đọc tại thời điểm bắt đầu transaction.";
  }
  if (anomaly === "phantom_read") {
    if (isolation === "serializable") {
      return "SERIALIZABLE ngăn chặn hoàn toàn Phantom Read thông qua theo dõi predicate / SIREAD lock.";
    }
    if (isolation === "repeatable_read") {
      return "Với REPEATABLE READ dựa trên snapshot (như MVCC của PostgreSQL), Phantom Read bị chặn bởi snapshot của transaction, nhưng write skew vẫn cần SERIALIZABLE.";
    }
    return "Các lệnh INSERT đã commit từ transaction đồng thời xuất hiện trong các truy vấn điều kiện khoảng lặp lại.";
  }
  // lost_update
  if (anomalyOccurs) {
    return "Nếu thiếu phát hiện xung đột snapshot hoặc SELECT FOR UPDATE, hai transaction đọc-sửa-ghi đồng thời sẽ ghi đè mất dữ liệu của nhau.";
  }
  return isolation === "repeatable_read"
    ? "Quy tắc First-committer-wins hủy bỏ giao dịch cập nhật đồng thời vào cùng một dòng, buộc caller phải thử lại."
    : "SERIALIZABLE phát hiện và hủy bỏ gọn gàng các chu trình phụ thuộc đọc-ghi xung đột.";
}

export function TransactionConcurrencyVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: TransactionConcurrencyVisualizerProps): React.JSX.Element {
  const locale = useLocale();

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

  const localizedIsolationExplanation = localizeIsolationExplanation(
    isolation,
    anomaly,
    isolationResult.anomalyOccurs,
    isolationResult.explanation,
    locale,
  );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      {scenarioKey === "acid-transactions" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">
              {tBi(locale, "Chuyển khoản ACID & Khôi phục sự cố WAL", "ACID Transfer & WAL Crash Recovery")}
            </Badge>
            <span className="font-mono-tabular text-[11px] text-muted-foreground">
              {tBi(locale, "Bất biến: Tài khoản A + Tài khoản B = $1,000", "Invariant: Account A + Account B = $1,000")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              {tBi(locale, "Giả lập sự cố mất điện:", "Inject Power Crash:")}
            </span>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "none" ? "default" : "outline"}
              onClick={() => setCrashPoint("none")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "Commit bình thường", "Normal Commit")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "mid_transfer" ? "danger" : "outline"}
              onClick={() => setCrashPoint("mid_transfer")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "Sập trước COMMIT (Chỉ mới trừ tiền)", "Crash Before COMMIT (Debit Only)")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={crashPoint === "post_commit" ? "secondary" : "outline"}
              onClick={() => setCrashPoint("post_commit")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "Sập sau WAL fsync + COMMIT", "Crash After WAL fsync + COMMIT")}
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 font-mono-tabular text-xs">
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Trạng thái bản ghi WAL", "WAL Record State")}
              </div>
              <div className="font-semibold text-foreground">
                {crashPoint === "mid_transfer"
                  ? tBi(locale, "TX-77: DEBIT A -$200 (CHƯA CÓ BẢN GHI COMMIT)", "TX-77: DEBIT A -$200 (NO COMMIT RECORD)")
                  : "TX-77: DEBIT A -$200 · CREDIT B +$200 · COMMIT"}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Hành động khôi phục", "Recovery Engine Action")}
              </div>
              <div className={cn("font-semibold", crashPoint === "mid_transfer" ? "text-warning" : "text-success")}>
                {crashPoint === "mid_transfer"
                  ? tBi(locale, "ARIES UNDO Rollback", "ARIES UNDO Rollback")
                  : crashPoint === "post_commit"
                    ? tBi(locale, "ARIES REDO phát lại vào Heap", "ARIES REDO Replay to Heap")
                    : tBi(locale, "Commit sạch sẽ", "Clean Commit")}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-3 space-y-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Số dư cuối (A / B)", "Final Balances (A / B)")}
              </div>
              <div className="font-semibold text-accent">
                {crashPoint === "mid_transfer"
                  ? tBi(locale, "$500 / $500 (Tổng $1,000)", "$500 / $500 (Sum $1,000)")
                  : tBi(locale, "$300 / $700 (Tổng $1,000)", "$300 / $700 (Sum $1,000)")}
              </div>
            </div>
          </div>
        </>
      )}

      {scenarioKey === "isolation-levels" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">
              {tBi(locale, "Ma trận cô lập SQL & Bất thường đồng thời", "SQL Isolation & Anomaly Interleaving Matrix")}
            </Badge>
            <Badge variant={isolationResult.anomalyOccurs ? "danger" : "success"}>
              {isolationResult.anomalyOccurs
                ? tBi(locale, "Xảy ra bất thường!", "Anomaly Occurs!")
                : tBi(locale, "Đã ngăn bất thường", "Anomaly Prevented")}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              {tBi(locale, "Mức cô lập:", "Isolation Level:")}
            </span>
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
            <span className="text-muted-foreground">
              {tBi(locale, "Kiểm thử bất thường đồng thời:", "Concurrent Anomaly Probe:")}
            </span>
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
                  {localizeAnomalyLabel(prob, locale)}
                </Button>
              ),
            )}
          </div>

          <div className="rounded border border-border bg-background/70 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {tBi(locale, "Kết quả dưới mức", "Outcome under")}{" "}
                {isolation.toUpperCase().replace(/_/g, " ")}
              </span>
              <span className="font-mono-tabular text-[11px] text-muted-foreground">
                {tBi(locale, "Chi phí điều phối:", "Coordination Overhead:")}{" "}
                {localizeIsolationOverhead(isolationResult.lockOverheadLevel, locale)}
              </span>
            </div>
            <p className="text-muted-foreground leading-relaxed">{localizedIsolationExplanation}</p>
          </div>
        </>
      )}

      {scenarioKey === "optimistic-vs-pessimistic" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <Badge variant="accent">
              {tBi(
                locale,
                "Cập nhật tồn kho đồng thời: Optimistic CAS vs Khóa 2PL",
                "Concurrent Inventory Update: Optimistic CAS vs 2PL Lock",
              )}
            </Badge>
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
              {tBi(locale, "Đặt lại", "Reset")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              {tBi(locale, "Chiến lược khóa:", "Lock Strategy:")}
            </span>
            <Button
              type="button"
              size="sm"
              variant={lockMode === "optimistic" ? "default" : "outline"}
              onClick={() => setLockMode("optimistic")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "Optimistic (CAS theo version)", "Optimistic (version CAS)")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={lockMode === "pessimistic" ? "default" : "outline"}
              onClick={() => setLockMode("pessimistic")}
              className="h-6 px-2.5 text-[11px]"
            >
              {tBi(locale, "Pessimistic (SELECT ... FOR UPDATE)", "Pessimistic (SELECT ... FOR UPDATE)")}
            </Button>

            <span className="ml-2 text-muted-foreground">
              {tBi(locale, "Tranh chấp dòng nóng:", "Hot-Row Contention:")}
            </span>
            {(["low", "high"] as const).map((lvl) => (
              <Button
                key={lvl}
                type="button"
                size="sm"
                variant={contentionLevel === lvl ? "secondary" : "outline"}
                onClick={() => setContentionLevel(lvl)}
                className="h-6 px-2 text-[11px] capitalize"
              >
                {lvl === "low" ? tBi(locale, "Thấp", "low") : tBi(locale, "Cao", "high")}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-xs">
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Tỷ lệ xung đột / hủy", "Conflict / Abort Rate")}
              </div>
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
                    ? tBi(locale, "68% CAS Retry (Nghẽn vòng lặp)", "68% CAS Retries (Thrash)")
                    : tBi(locale, "2% Retry", "2% Retries")
                  : tBi(locale, "0% (Hàng đợi khóa tuần tự)", "0% (Serialized Lock Queue)")}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Chặn luồng đọc", "Reader Blocking")}
              </div>
              <div className="text-sm font-semibold text-foreground">
                {lockMode === "optimistic"
                  ? tBi(locale, "Không (Đọc không khóa)", "None (Lock-Free Read)")
                  : tBi(locale, "Chờ khóa dòng (Row Lock)", "Row Lock Wait")}
              </div>
            </div>
            <div className="rounded border border-border bg-background/70 p-2.5">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Đánh giá thông lượng", "Throughput Verdict")}
              </div>
              <div className="text-sm font-semibold text-accent">
                {(lockMode === "optimistic" && contentionLevel === "low") ||
                (lockMode === "pessimistic" && contentionLevel === "high")
                  ? tBi(locale, "Lựa chọn tối ưu", "Optimal Match")
                  : tBi(locale, "Chiến lược kém tối ưu", "Suboptimal Strategy")}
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
            {challengePassed
              ? tBi(locale, "Đã vượt qua thử thách đồng thời", "Concurrency Challenge Passed")
              : tBi(locale, "Mục tiêu thử thách tương tác", "Interactive Challenge Goal")}
          </div>
          <p className="text-[11px]">
            {scenarioKey === "acid-transactions"
              ? tBi(
                  locale,
                  "Giả lập sự cố sập SAU KHI WAL fsync + COMMIT để xác minh tính bền vững REDO vẫn bảo toàn tổng $1,000 đã commit.",
                  "Simulate a crash AFTER WAL fsync + COMMIT to verify REDO durability preserves the committed $1,000 total.",
                )
              : scenarioKey === "isolation-levels"
                ? tBi(
                    locale,
                    "Chọn kiểm thử Non-Repeatable Read và nâng mức cô lập lên REPEATABLE READ hoặc SERIALIZABLE để chặn bất thường này.",
                    "Select Non-Repeatable Read probe and raise isolation to REPEATABLE READ or SERIALIZABLE to block the anomaly.",
                  )
                : tBi(
                    locale,
                    "Dưới mức tranh chấp dòng nóng Cao, chuyển sang khóa Pessimistic FOR UPDATE để chấm dứt vòng lặp retry CAS của Optimistic.",
                    "Under High hot-row contention, switch to Pessimistic FOR UPDATE locking to stop Optimistic CAS retry thrashing.",
                  )}
          </p>
        </div>
      </div>
    </div>
  );
}
