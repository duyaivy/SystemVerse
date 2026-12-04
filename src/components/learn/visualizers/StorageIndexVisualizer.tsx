"use client";

import * as React from "react";
import { Database, Search, ShieldCheck, AlertTriangle } from "lucide-react";
import {
  estimateIndexLookupCost,
  type IndexStrategy,
  type QueryShape,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface StorageIndexVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

function getLocalizedEstimateSummary(
  strategy: IndexStrategy,
  queryType: QueryShape,
  rowCount: number,
  pagesScanned: number,
  defaultSummary: string,
  locale: Locale,
): string {
  if (locale === "en") return defaultSummary;

  const rows = Math.max(100, rowCount);
  const totalHeapPages = Math.ceil(rows / 100);
  if (strategy === "full_scan") {
    return `Đọc tuần tự toàn bộ ${totalHeapPages.toLocaleString()} trang heap (O(N)).`;
  }
  if (strategy === "hash") {
    if (queryType === "range") {
      return "Hash Index không giữ thứ tự khóa; truy vấn phải dự phòng quét tuần tự toàn bảng (O(N)).";
    }
    return "Tra cứu bucket Hash O(1) + đọc 1 trang heap bất kể kích thước bảng.";
  }
  const treeDepth = Math.max(2, Math.ceil(Math.log(rows) / Math.log(200)));
  const heapFetchPages = strategy === "btree_covering" ? 0 : queryType === "range" ? 25 : 1;
  if (strategy === "btree_covering") {
    return `Quét chỉ mục thuần (Index-only scan) duyệt qua ${treeDepth} tầng B-Tree với 0 lần đọc trang heap (tổng ${pagesScanned} trang).`;
  }
  const queryLabel = queryType === "range" ? "truy vấn khoảng" : "truy vấn bằng";
  return `Duyệt ${treeDepth} tầng B-Tree (${queryLabel}) + ${heapFetchPages} lần đọc trang heap.`;
}

export function StorageIndexVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: StorageIndexVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  const [rowCount, setRowCount] = React.useState<number>(1_000_000);
  const [queryType, setQueryType] = React.useState<QueryShape>(
    scenarioKey === "btree-vs-hash" ? "range" : "equality",
  );
  const [strategy, setStrategy] = React.useState<IndexStrategy>(
    scenarioKey === "btree-vs-hash" ? "hash" : "full_scan",
  );
  const [dataModel, setDataModel] = React.useState<"relational" | "document">("relational");
  const [workloadAccess, setWorkloadAccess] = React.useState<"joins_acid" | "key_blob_scale">(
    "joins_acid",
  );

  const estimate = React.useMemo(
    () => estimateIndexLookupCost({ rowCount, queryType, strategy }),
    [rowCount, queryType, strategy],
  );

  const fullScanBaseline = React.useMemo(
    () => estimateIndexLookupCost({ rowCount, queryType, strategy: "full_scan" }),
    [rowCount, queryType],
  );

  const challengeMetNow = React.useMemo(() => {
    if (scenarioKey === "relational-vs-nosql") {
      return dataModel === "document" && workloadAccess === "key_blob_scale";
    }
    if (scenarioKey === "database-indexing") {
      return rowCount >= 1_000_000 && (strategy === "btree" || strategy === "btree_covering");
    }
    return queryType === "range" && (strategy === "btree" || strategy === "btree_covering");
  }, [scenarioKey, dataModel, workloadAccess, rowCount, strategy, queryType]);

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  if (scenarioKey === "relational-vs-nosql") {
    const matched =
      (workloadAccess === "joins_acid" && dataModel === "relational") ||
      (workloadAccess === "key_blob_scale" && dataModel === "document");
    return (
      <div className="rounded-md border border-border bg-surface p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <Badge variant="accent">
            {tBi(locale, "So sánh mô hình Schema & Phân vùng", "Schema & Partition Model Comparator")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(
              locale,
              "Join chuẩn hóa vs Aggregate nhúng trực tiếp",
              "Normalized Joins vs Embedded Aggregates",
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {tBi(locale, "Hình thái Workload:", "Workload Shape:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={workloadAccess === "joins_acid" ? "default" : "outline"}
            onClick={() => setWorkloadAccess("joins_acid")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(
              locale,
              "Đơn hàng tài chính (Join đa bảng + ACID)",
              "Financial Orders (Multi-Table Joins + ACID)",
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={workloadAccess === "key_blob_scale" ? "default" : "outline"}
            onClick={() => setWorkloadAccess("key_blob_scale")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(
              locale,
              "Telemetry ghi cao / Hồ sơ người dùng (Shard theo Key)",
              "High-Write Telemetry / User Profiles (Sharded by Key)",
            )}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {tBi(locale, "Lựa chọn Database Engine:", "Database Engine Choice:")}
          </span>
          <Button
            type="button"
            size="sm"
            variant={dataModel === "relational" ? "secondary" : "outline"}
            onClick={() => setDataModel("relational")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(
              locale,
              "Quan hệ (PostgreSQL · Chuẩn hóa)",
              "Relational (PostgreSQL · Normalized)",
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={dataModel === "document" ? "secondary" : "outline"}
            onClick={() => setDataModel("document")}
            className="h-6 px-2.5 text-[11px]"
          >
            {tBi(
              locale,
              "NoSQL Document/KV (Aggregate theo Shard)",
              "NoSQL Document/KV (Sharded Aggregate)",
            )}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded border border-border bg-background/70 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {tBi(locale, "Bố cục dữ liệu & Đường truy cập", "Data Layout & Access Path")}
              </span>
              <Badge variant={matched ? "success" : "warning"}>
                {matched
                  ? tBi(locale, "Phù hợp tối ưu", "Optimal Fit")
                  : tBi(locale, "Chưa tối ưu / Đánh đổi", "Friction / Trade-off")}
              </Badge>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {dataModel === "relational"
                ? tBi(
                    locale,
                    "Khóa ngoại chuẩn hóa loại bỏ bất thường cập nhật giữa Orders, LineItems và Accounts, thực thi bất biến ACID gọn gàng nhưng tốn chi phí join xuyên shard ở quy mô cực lớn.",
                    "Normalized foreign keys eliminate update anomalies across Orders, LineItems, and Accounts, enforcing ACID invariants cleanly at the cost of cross-shard joins at extreme scale.",
                  )
                : tBi(
                    locale,
                    "Document phi chuẩn hóa theo từng key đặt các trường liên quan trên cùng một shard nên đọc đơn khóa xong trong 1 hop — còn join chéo cần fan-out ở tầng ứng dụng.",
                    "Denormalized per-key documents co-locate related fields on one shard so single-key reads finish in 1 hop—while ad-hoc cross-document joins require application fan-out.",
                  )}
            </p>
          </div>
          <div className="rounded border border-border bg-background/70 p-3 space-y-1.5 font-mono-tabular text-[11px]">
            <div>
              <span className="text-muted-foreground">{tBi(locale, "Hỗ trợ Join: ", "Join Support: ")}</span>
              <span className="font-semibold text-accent">
                {dataModel === "relational"
                  ? tBi(locale, "SQL Planner bản địa", "Native SQL Planner")
                  : tBi(locale, "Thủ công / Pre-materialized", "Manual / Pre-materialized")}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">
                {tBi(locale, "Sharding ngang: ", "Horizontal Sharding: ")}
              </span>
              <span className="font-semibold text-foreground">
                {dataModel === "relational"
                  ? tBi(locale, "Khó hơn qua nhiều FK", "Harder across FKs")
                  : tBi(locale, "Tích hợp theo Partition Key", "Built-in by Partition Key")}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">
                {tBi(locale, "Tiến hóa Schema: ", "Schema Evolution: ")}
              </span>
              <span className="font-semibold text-foreground">
                {dataModel === "relational"
                  ? tBi(locale, "Ràng buộc DDL chặt chẽ", "Strict DDL Constraints")
                  : tBi(locale, "Linh hoạt / Kiểm tra ở App", "Flexible / App-enforced")}
              </span>
            </div>
          </div>
        </div>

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
                ? tBi(locale, "Đã vượt qua thử thách mô hình hóa dữ liệu", "Data Modeling Challenge Passed")
                : tBi(locale, "Thử thách: Ghép Workload ghi cao với phân vùng theo Key", "Challenge: Match High-Write Key Partitioning")}
            </div>
            <p className="text-[11px]">
              {tBi(
                locale,
                "Chọn workload Telemetry ghi cao và ghép với engine NoSQL Document/KV để đánh giá khả năng truy xuất aggregate cục bộ theo shard.",
                "Select the High-Write Telemetry workload and align it with the NoSQL Document/KV engine to evaluate shard-local aggregate lookups.",
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const speedup = Math.max(1, Math.round(fullScanBaseline.pagesScanned / Math.max(1, estimate.pagesScanned)));
  const localizedSummary = getLocalizedEstimateSummary(
    strategy,
    queryType,
    rowCount,
    estimate.pagesScanned,
    estimate.summary,
    locale,
  );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(locale, "Trình phân tích chi phí tra cứu Index & B-Tree", "Index Lookup & B-Tree Cost Explorer")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {rowCount.toLocaleString()} {tBi(locale, "dòng (~100 dòng / trang 8KB)", "rows (~100 rows / 8KB page)")}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">{tBi(locale, "Số dòng:", "Rows:")}</span>
          {[10_000, 1_000_000, 10_000_000].map((rows) => (
            <Button
              key={rows}
              type="button"
              size="sm"
              variant={rowCount === rows ? "secondary" : "outline"}
              onClick={() => setRowCount(rows)}
              className="h-6 px-2 font-mono-tabular text-[11px]"
            >
              {rows >= 1_000_000 ? `${rows / 1_000_000}M` : "10k"}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">{tBi(locale, "Truy vấn:", "Query:")}</span>
          {(["equality", "range"] as const).map((shape) => (
            <Button
              key={shape}
              type="button"
              size="sm"
              variant={queryType === shape ? "default" : "outline"}
              onClick={() => setQueryType(shape)}
              className="h-6 px-2 text-[11px]"
            >
              {shape === "equality" ? "WHERE id = 42" : "WHERE created_at BETWEEN"}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">Index:</span>
          {(["full_scan", "btree", "btree_covering", "hash"] as const).map((idxType) => (
            <Button
              key={idxType}
              type="button"
              size="sm"
              variant={strategy === idxType ? "default" : "outline"}
              onClick={() => setStrategy(idxType)}
              className="h-6 px-2 text-[11px]"
            >
              {idxType === "full_scan"
                ? tBi(locale, "Không (Quét tuần tự)", "None (Seq Scan)")
                : idxType === "btree"
                  ? "B-Tree"
                  : idxType === "btree_covering"
                    ? "Covering B-Tree"
                    : "Hash Index"}
            </Button>
          ))}
        </div>
      </div>

      {/* Output metrics */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Số trang 8KB đã đọc", "8KB Pages Read")}
          </div>
          <div className={cn("text-sm font-semibold", estimate.indexSupported && strategy !== "full_scan" ? "text-success" : "text-danger")}>
            {estimate.pagesScanned.toLocaleString()}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Thời gian tra cứu ước tính", "Est. Lookup Time")}
          </div>
          <div className="text-sm font-semibold text-foreground">
            {estimate.estimatedLatencyMs.toFixed(2)} ms
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tăng tốc vs Quét toàn bảng", "vs Full Scan Speedup")}
          </div>
          <div className="text-sm font-semibold text-accent">{speedup.toLocaleString()}x</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Dùng được Index?", "Index Usable?")}
          </div>
          <div className={cn("text-sm font-semibold", estimate.indexSupported ? "text-success" : "text-danger")}>
            {estimate.indexSupported
              ? tBi(locale, "CÓ", "YES")
              : tBi(locale, "KHÔNG (Dự phòng quét tuần tự)", "NO (Fallback)")}
          </div>
        </div>
      </div>

      {/* Execution path visualization */}
      <div className="rounded border border-border bg-background/70 p-3 flex items-start gap-3">
        <div className="rounded bg-surface-elevated p-2 text-accent">
          {strategy === "full_scan" ? (
            <Database className="h-4 w-4" />
          ) : (
            <Search className="h-4 w-4" />
          )}
        </div>
        <div className="text-xs space-y-1">
          <div className="font-semibold text-foreground">
            {tBi(locale, "Phán quyết của Query Planner", "Query Planner Verdict")}
          </div>
          <p className="text-muted-foreground leading-relaxed">{localizedSummary}</p>
        </div>
      </div>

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
              ? tBi(locale, "Đã vượt qua thử thách chọn Index", "Index Selection Challenge Passed")
              : tBi(locale, "Thử thách: Loại bỏ quét toàn bảng (Full Table Scan)", "Challenge: Eliminate Full Table Scan")}
          </div>
          <p className="text-[11px]">
            {scenarioKey === "database-indexing"
              ? tBi(
                  locale,
                  "Tăng số dòng lên từ 1M trở lên và bật B-Tree hoặc Covering B-Tree để giảm số trang đọc từ 10.000+ xuống còn dưới 30.",
                  "Scale rows to 1M+ and enable a B-Tree or Covering B-Tree index to drop scanned pages from 10,000+ down to < 30.",
                )
              : tBi(
                  locale,
                  "Thử chạy truy vấn khoảng BETWEEN trên Hash Index (quan sát fallback quét tuần tự!), rồi chuyển sang B-Tree để khôi phục duyệt lá có thứ tự.",
                  "Test a Range BETWEEN query on a Hash Index (notice fallback!), then switch to B-Tree to restore sorted leaf range traversal.",
                )}
          </p>
        </div>
      </div>
    </div>
  );
}
