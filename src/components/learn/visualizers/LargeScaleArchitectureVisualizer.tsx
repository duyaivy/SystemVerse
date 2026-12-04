"use client";

import * as React from "react";
import {
  Activity,
  Clock,
  Database,
  FileSearch,
  Globe2,
  HardDriveUpload,
  Layers,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  CdnEdgeCacheModel,
  DR_TIERS,
  DisasterRecoveryModel,
  InvertedIndexSearchModel,
  MultiRegionArchitectureModel,
  MultiTenancyIsolationModel,
  ObjectStorageModel,
  RealtimeStreamingModel,
  WebCrawlerModel,
  type DrTierId,
  type EdgeRegionId,
  type RegionNodeId,
  type TenancyDataModel,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  SharedSimulationControls,
  SimulationEventLogPanel,
  VisualizerChallengeBanner,
  type VisualizerSpeed,
} from "./SharedSimulationControls";

export interface LargeScaleArchitectureVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

// Note: lucide-react uses Bug or Globe/Radar if Spider isn't exported in older versions;
// avoid risky icon names and stick to verified lucide icons below.
const REGION_IDS: ReadonlyArray<EdgeRegionId> = ["us-east", "eu-west", "ap-southeast"];

// ============================================================================
// 1. CDN & Edge Caching Panel (Lesson 89)
// ============================================================================

function CdnEdgeCachingPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<CdnEdgeCacheModel | null>(null);
  if (!modelRef.current) modelRef.current = new CdnEdgeCacheModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [selectedAsset, setSelectedAsset] = React.useState("/hero.webp");

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (!challengePassed && next.totalHits >= 1 && next.shieldHits >= 1) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  const totalRequests = snap.totalHits + snap.totalMisses;
  const hitRatioPct = totalRequests > 0 ? Math.round((snap.totalHits / totalRequests) * 100) : 0;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Mô phỏng Topo CDN Toàn cầu & Edge PoP",
              "Global CDN & Edge PoP Topology Simulator",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {tBi(
              locale,
              `Đồng hồ t=${snap.nowSec}s · TTL=${snap.ttlSec}s · Origin v${snap.originVersion}`,
              `Clock t=${snap.nowSec}s · TTL=${snap.ttlSec}s · Origin v${snap.originVersion}`,
            )}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.originShieldEnabled ? "default" : "outline"}
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.setConfig({ originShieldEnabled: !snap.originShieldEnabled });
              sync();
            }}
          >
            <Shield className="h-3 w-3" />
            {tBi(
              locale,
              `Origin Shield: ${snap.originShieldEnabled ? "BẬT" : "TẮT"}`,
              `Origin Shield: ${snap.originShieldEnabled ? "ON" : "OFF"}`,
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.setConfig({ ttlSec: snap.ttlSec === 60 ? 20 : 60 });
              sync();
            }}
          >
            {tBi(
              locale,
              `Đổi TTL (${snap.ttlSec === 60 ? "20s" : "60s"})`,
              `Toggle TTL (${snap.ttlSec === 60 ? "20s" : "60s"})`,
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.advanceTimeSec(35);
              sync();
            }}
          >
            <Clock className="h-3 w-3" />
            +35s
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.publishNewOriginVersion();
              sync();
            }}
          >
            {tBi(
              locale,
              `Triển khai Origin v${snap.originVersion + 1}`,
              `Deploy Origin v${snap.originVersion + 1}`,
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.purgeAsset(selectedAsset);
              sync();
            }}
          >
            <Trash2 className="h-3 w-3" />
            {tBi(locale, `Xóa cache ${selectedAsset}`, `Purge ${selectedAsset}`)}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tỷ lệ Hit tại Edge", "Edge Hit Ratio")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {hitRatioPct}% ({snap.totalHits}/{totalRequests})
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Request về Origin", "Origin Requests")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-warning">
            {snap.originRequests}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Lượt Hit tại Shield", "Shield Hits")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-success">
            {snap.shieldHits}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Kết quả gần nhất", "Last Outcome")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.lastOutcome ?? "—"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Độ trễ gần nhất", "Last Latency")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-accent">
            {snap.lastLatencyMs} ms
          </div>
        </div>
      </div>

      {/* Asset Selector */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="text-muted-foreground font-medium">
          {tBi(locale, "Asset Key mục tiêu:", "Target Asset Key:")}
        </span>
        {["/hero.webp", "/app.v1.js"].map((asset) => (
          <button
            key={asset}
            type="button"
            onClick={() => setSelectedAsset(asset)}
            className={cn(
              "rounded border px-2 py-0.5 font-mono-tabular",
              selectedAsset === asset
                ? "border-accent bg-accent/15 text-foreground font-semibold"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {asset}
          </button>
        ))}
      </div>

      {/* Regional PoP Cards */}
      <div className="grid gap-2 sm:grid-cols-3">
        {REGION_IDS.map((regionId) => {
          const pop = snap.pops.find((p) => p.regionId === regionId);
          if (!pop) return null;
          const entry = pop.cachedAssets[selectedAsset];
          const isFresh = Boolean(entry && snap.nowSec < entry.expiresAtSec);
          const isExpired = Boolean(entry && snap.nowSec >= entry.expiresAtSec);
          return (
            <div
              key={pop.regionId}
              className="flex flex-col justify-between rounded-md border border-border bg-background/70 p-2.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-foreground">{pop.label}</div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    User RTT {pop.rttToUserMs}ms · Origin RTT {pop.rttToOriginMs}ms
                  </div>
                </div>
                <Badge
                  variant={isFresh ? "success" : isExpired ? "warning" : "muted"}
                  className="text-[10px]"
                >
                  {isFresh
                    ? `HIT v${entry!.version}`
                    : isExpired
                      ? tBi(locale, "HẾT HẠN", "EXPIRED")
                      : tBi(locale, "LẠNH (COLD)", "COLD")}
                </Badge>
              </div>

              <div className="rounded border border-border/70 bg-surface px-2 py-1 font-mono-tabular text-[10px] text-muted-foreground">
                {entry ? (
                  <>
                    <div>{selectedAsset} · origin v{entry.version}</div>
                    <div>
                      {tBi(
                        locale,
                        `hết hạn=${entry.expiresAtSec}s (còn ${Math.max(0, entry.expiresAtSec - snap.nowSec)}s)`,
                        `expiresAt=${entry.expiresAtSec}s (${Math.max(0, entry.expiresAtSec - snap.nowSec)}s left)`,
                      )}
                    </div>
                  </>
                ) : (
                  <div>
                    {tBi(
                      locale,
                      `Chưa có bản sao cache của ${selectedAsset}`,
                      `No cached copy of ${selectedAsset}`,
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[10px] text-muted-foreground">
                  Hits {pop.hits} / Misses {pop.misses}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => {
                    modelRef.current!.requestAsset(pop.regionId, selectedAsset);
                    sync();
                  }}
                >
                  {tBi(locale, `Tải từ ${pop.regionId}`, `Fetch from ${pop.regionId}`)}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã xác minh Edge Hit & Origin Shield",
          "Challenge Complete: Edge Hit & Origin Shield Verified",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Xác minh Edge Cache Hit + Cơ chế gom request của Origin Shield",
          "Challenge: Verify Edge Cache Hit + Origin Shield Collapse",
        )}
        description={tBi(
          locale,
          "1) Yêu cầu một asset hai lần ở bất kỳ vùng nào để kích hoạt Edge Cache HIT. 2) Bật Origin Shield, làm nóng một vùng (hoặc purge trước), sau đó gửi request từ một vùng lạnh thứ hai để ghi nhận ít nhất 1 Shield HIT.",
          "1) Request an asset twice in any region to trigger an Edge Cache HIT. 2) Enable Origin Shield, warm one region (or purge first), then request from a second cold region to record at least 1 Shield HIT.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 2. Object Storage & Multipart Upload Panel (Lesson 90)
// ============================================================================

function ObjectStorageMultipartPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<ObjectStorageModel | null>(null);
  if (!modelRef.current) modelRef.current = new ObjectStorageModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [uploadKey, setUploadKey] = React.useState("backups/dump-4gb.tar.zst");

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (!challengePassed && next.retriedPartObserved && next.completedUploadObserved) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  const allPartsUploaded =
    snap.parts.length > 0 && snap.parts.every((part) => part.status === "uploaded");

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <HardDriveUpload className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              `S3 / Object Storage & Cơ chế Multipart Upload (${snap.bucketName})`,
              `S3 / Object Storage & Multipart Upload Engine (${snap.bucketName})`,
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="default"
            className="h-7 px-2.5 text-[11px]"
            onClick={() => {
              modelRef.current!.initiateMultipartUpload(uploadKey, 4);
              sync();
            }}
          >
            {tBi(locale, "Khởi tạo Upload 4 phần", "Initiate 4-Part Upload")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={allPartsUploaded ? "secondary" : "outline"}
            disabled={!snap.activeUploadKey}
            className="h-7 px-2.5 text-[11px]"
            onClick={() => {
              modelRef.current!.completeMultipartUpload();
              sync();
            }}
          >
            CompleteMultipartUpload
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      {/* Architectural distinction callout */}
      <div className="rounded border border-info/30 bg-info-muted/10 px-3 py-2 text-[11px] text-foreground">
        <span className="font-semibold">
          {tBi(
            locale,
            "Namespace phẳng != Hệ thống tệp POSIX: ",
            "Flat Namespace != POSIX Filesystem: ",
          )}
        </span>
        {tBi(locale, "Các key như ", "Keys such as ")}
        <code className="font-mono-tabular">backups/dump-4gb.tar.zst</code>
        {tBi(
          locale,
          " là chuỗi key phẳng — không phải thư mục OS. Object là bất biến theo từng phiên bản: không có syscall ghi đè từng byte tại chỗ (",
          " are flat string keys — not OS directories. Objects are immutable per version: partial in-place byte overwrites (",
        )}
        <code className="font-mono-tabular">pwrite</code>
        {tBi(locale, ") hay đổi tên thư mục nguyên tử (", ") and atomic directory ")}
        <code className="font-mono-tabular">rename()</code>
        {tBi(locale, ").", ") syscalls do not exist.")}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* Multipart Staging Area */}
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tBi(
                locale,
                "Các phần Multipart đang chờ (Ẩn với GET)",
                "Staging Multipart Parts (Invisible to GET)",
              )}
            </span>
            <input
              type="text"
              aria-label={tBi(locale, "Tên key Object", "Object key")}
              value={uploadKey}
              onChange={(e) => setUploadKey(e.target.value)}
              className="h-6 w-48 rounded border border-border bg-surface px-2 font-mono-tabular text-[11px] text-foreground"
            />
          </div>

          {snap.parts.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Nhấn Khởi tạo Upload 4 phần để chia payload lớn thành các phần có thể thử lại độc lập.",
                "Click Initiate 4-Part Upload to split a large payload into independently retryable chunks.",
              )}
            </p>
          ) : (
            <div className="space-y-1.5">
              {snap.parts.map((part) => (
                <div
                  key={part.partNumber}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-foreground">
                      {tBi(
                        locale,
                        `Phần #${part.partNumber} (${part.sizeMb} MB)`,
                        `Part #${part.partNumber} (${part.sizeMb} MB)`,
                      )}
                    </span>
                    <Badge
                      variant={
                        part.status === "uploaded"
                          ? "success"
                          : part.status === "failed"
                            ? "danger"
                            : "muted"
                      }
                      className="text-[10px]"
                    >
                      {part.status === "uploaded"
                        ? tBi(locale, "đã tải lên", "uploaded")
                        : part.status === "failed"
                          ? tBi(locale, "thất bại", "failed")
                          : tBi(locale, "đang chờ", "pending")}
                    </Badge>
                    {part.etag && (
                      <span className="font-mono-tabular text-[10px] text-muted-foreground">
                        ETag: {part.etag}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[10px]"
                      onClick={() => {
                        modelRef.current!.uploadPart(part.partNumber, false);
                        sync();
                      }}
                    >
                      {tBi(locale, "Tải lên", "Upload")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      className="h-6 px-2 text-[10px]"
                      onClick={() => {
                        modelRef.current!.uploadPart(part.partNumber, true);
                        sync();
                      }}
                    >
                      {tBi(locale, "Làm rớt", "Drop")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Committed Bucket Objects */}
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>
              {tBi(
                locale,
                `Object đã commit có thể đọc (${snap.objects.length})`,
                `Committed Readable Objects (${snap.objects.length})`,
              )}
            </span>
            <span>
              {tBi(locale, "Nhất quán Đọc-sau-Ghi", "Read-After-Write Consistent")}
            </span>
          </div>
          <div className="space-y-1.5">
            {snap.objects.map((obj) => (
              <div
                key={obj.key}
                className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1.5"
              >
                <div>
                  <div className="font-mono-tabular text-xs font-medium text-foreground">
                    {obj.key}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    {obj.sizeMb} MB · v{obj.version} · ETag={obj.etag}
                  </div>
                </div>
                <Badge variant="muted" className="text-[10px]">
                  {tBi(locale, "Key phẳng", "Flat Key")}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã quan sát Commit Multipart chịu lỗi",
          "Challenge Complete: Fault-Tolerant Multipart Commit Observed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Khôi phục từ một phần bị rớt & Commit nguyên tử",
          "Challenge: Recover from a Dropped Part & Atomically Commit",
        )}
        description={tBi(
          locale,
          "Khởi tạo multipart upload, mô phỏng Làm rớt mạng trên một phần, thử tải lại CHỈ phần bị lỗi đó, sau đó tải nốt các phần còn lại và thực thi CompleteMultipartUpload.",
          "Initiate a multipart upload, simulate a network Drop on one part, retry uploading ONLY that failed part, then upload remaining parts and execute CompleteMultipartUpload.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 3. Search Engines & Inverted Index Panel (Lesson 91)
// ============================================================================

function InvertedIndexSearchPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<InvertedIndexSearchModel | null>(null);
  if (!modelRef.current) modelRef.current = new InvertedIndexSearchModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [newTitle, setNewTitle] = React.useState("Consistent Hashing and Raft Replication");
  const [queryText, setQueryText] = React.useState("distributed raft");
  const [operator, setOperator] = React.useState<"AND" | "OR">("AND");
  const [indexedCustom, setIndexedCustom] = React.useState(false);
  const [sawAnd, setSawAnd] = React.useState(false);
  const [sawOr, setSawOr] = React.useState(false);

  const checkChallenge = React.useCallback(
    (customDone: boolean, andDone: boolean, orDone: boolean) => {
      if (!challengePassed && customDone && andDone && orDone) {
        onChallengePassed();
      }
    },
    [challengePassed, onChallengePassed],
  );

  const runSearch = (nextQuery: string, nextOp: "AND" | "OR") => {
    modelRef.current!.search(nextQuery, nextOp);
    const nextSnap = modelRef.current!.getSnapshot();
    setSnap(nextSnap);
    const nextAnd = sawAnd || nextOp === "AND";
    const nextOr = sawOr || nextOp === "OR";
    setSawAnd(nextAnd);
    setSawOr(nextOr);
    checkChallenge(indexedCustom, nextAnd, nextOr);
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Chỉ mục đảo (Inverted Index) & Tìm kiếm Scatter-Gather phân mảnh",
              "Inverted Index & Sharded Scatter-Gather Search",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {tBi(
              locale,
              `${snap.docs.length} tài liệu · ${snap.postingEntries.length} từ khóa · 2 shard`,
              `${snap.docs.length} docs · ${snap.postingEntries.length} indexed terms · 2 shards`,
            )}
          </Badge>
        </div>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-[11px]"
          onClick={() => {
            modelRef.current!.reset();
            setSnap(modelRef.current!.getSnapshot());
            setIndexedCustom(false);
            setSawAnd(false);
            setSawOr(false);
          }}
        >
          {tBi(locale, "Đặt lại kho tài liệu", "Reset Corpus")}
        </Button>
      </div>

      {/* Index & Query Controls */}
      <div className="grid gap-2.5 md:grid-cols-2">
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            {tBi(
              locale,
              "1. Luồng ghi: Tách từ (Tokenize) & Đánh chỉ mục tài liệu",
              "1. Write Pipeline: Tokenize & Index Document",
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              aria-label={tBi(locale, "Tiêu đề tài liệu cần đánh chỉ mục", "Document title to index")}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="h-7 flex-1 rounded border border-border bg-surface px-2 text-xs text-foreground"
            />
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-[11px]"
              onClick={() => {
                if (!newTitle.trim()) return;
                const docId = `doc-${snap.docs.length + 1}`;
                modelRef.current!.indexDocument(docId, newTitle.trim());
                setSnap(modelRef.current!.getSnapshot());
                setIndexedCustom(true);
                checkChallenge(true, sawAnd, sawOr);
              }}
            >
              {tBi(locale, "Đánh chỉ mục", "Index Doc")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="text-muted-foreground">
              {tBi(locale, `Kho tài liệu (${snap.docs.length}):`, `Corpus (${snap.docs.length}):`)}
            </span>
            {snap.docs.map((d) => (
              <Badge key={d.docId} variant="muted" className="font-mono-tabular text-[10px]">
                {d.docId} ({d.shard})
              </Badge>
            ))}
          </div>
        </div>

        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-foreground">
              {tBi(
                locale,
                "2. Luồng đọc: Truy vấn TF-IDF Scatter-Gather",
                "2. Read Pipeline: Scatter-Gather TF-IDF Query",
              )}
            </span>
            <div className="flex items-center gap-1">
              {(["AND", "OR"] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => {
                    setOperator(op);
                    runSearch(queryText, op);
                  }}
                  className={cn(
                    "rounded border px-2 py-0.5 font-mono-tabular text-[10px]",
                    operator === op
                      ? "border-accent bg-accent/15 text-foreground font-semibold"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {op}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              aria-label={tBi(locale, "Truy vấn tìm kiếm", "Search query")}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="h-7 flex-1 rounded border border-border bg-surface px-2 text-xs text-foreground"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 gap-1 px-2.5 text-[11px]"
              onClick={() => runSearch(queryText, operator)}
            >
              <Search className="h-3 w-3" />
              {tBi(locale, "Tìm kiếm", "Search")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-1 text-[10px]">
            {["distributed raft", "bloom compaction", "raft metrics"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setQueryText(preset);
                  runSearch(preset, operator);
                }}
                className="rounded border border-border px-1.5 py-0.5 text-muted-foreground hover:text-foreground"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results & Inverted Index side-by-side */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>
              {tBi(
                locale,
                `Kết quả xếp hạng từ Coordinator (${snap.lastHits.length})`,
                `Coordinator Ranked Hits (${snap.lastHits.length})`,
              )}
            </span>
            <span className="font-mono-tabular">
              tokens=[{snap.lastQueryTokens.join(", ")}]
            </span>
          </div>
          {snap.lastHits.length === 0 ? (
            <p className="py-3 text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Chạy tìm kiếm phía trên để giao các danh sách posting từ các shard và xếp hạng theo điểm TF-IDF.",
                "Run a search above to intersect shard posting lists and rank by TF-IDF score.",
              )}
            </p>
          ) : (
            <div className="space-y-1.5">
              {snap.lastHits.map((hit, idx) => (
                <div
                  key={hit.docId}
                  className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1.5"
                >
                  <div>
                    <div className="text-xs font-medium text-foreground">
                      #{idx + 1} {hit.title}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-muted-foreground">
                      {hit.docId} · {hit.shard} · {tBi(locale, "khớp:", "matched:")} [{hit.matchedTerms.join(", ")}]
                    </div>
                  </div>
                  <Badge variant="success" className="font-mono-tabular text-[10px]">
                    TF-IDF {hit.score}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded border border-border bg-background/70 p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {tBi(
              locale,
              "Danh sách Posting của Inverted Index (Từ khóa → Tài liệu)",
              "Inverted Index Posting Lists (Term → Docs)",
            )}
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
            {snap.postingEntries.map((entry) => {
              const highlighted = snap.lastQueryTokens.includes(entry.term);
              return (
                <div
                  key={entry.term}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded border px-2 py-1 font-mono-tabular text-[10px]",
                    highlighted
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  <span className="font-semibold text-foreground">{entry.term}</span>
                  <span>
                    {entry.postings
                      .map((p) => `${p.docId}(tf=${p.tf},${p.shard})`)
                      .join(" · ")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã xác minh Tách từ khi ghi + Scatter-Gather AND/OR",
          "Challenge Complete: Write Tokenization + AND/OR Scatter-Gather Verified",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Đánh chỉ mục một tài liệu mới & So sánh độ phủ AND vs OR",
          "Challenge: Index a New Document & Compare AND vs OR Recall",
        )}
        description={tBi(
          locale,
          "Đánh chỉ mục một tài liệu mới vào kho dữ liệu, sau đó thực thi cả truy vấn AND lẫn truy vấn OR để so sánh độ chính xác phép giao (intersection) với độ phủ phép hợp (union) trên posting list.",
          "Index a document into the corpus, then execute both an AND query and an OR query to compare posting-list intersection precision vs union recall.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 4. Web Crawling Architecture Panel (Lesson 92)
// ============================================================================

function WebCrawlerPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<WebCrawlerModel | null>(null);
  if (!modelRef.current) modelRef.current = new WebCrawlerModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<VisualizerSpeed>(1);
  const [customUrl, setCustomUrl] = React.useState("https://engineering.example.com/raft");

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (
      !challengePassed &&
      next.skippedDuplicates >= 1 &&
      next.skippedRobots >= 1 &&
      next.skippedTraps >= 1 &&
      next.deferredPoliteness >= 1
    ) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  const step = React.useCallback(() => {
    modelRef.current!.stepCrawl();
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.frontierLength === 0 || next.crawledCount >= next.maxCrawlBudget) {
      setPlaying(false);
    }
    if (
      !challengePassed &&
      next.skippedDuplicates >= 1 &&
      next.skippedRobots >= 1 &&
      next.skippedTraps >= 1 &&
      next.deferredPoliteness >= 1
    ) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  React.useEffect(() => {
    if (!playing) return;
    const delayMs = Math.max(180, Math.round(700 / speed));
    const id = window.setInterval(() => {
      step();
    }, delayMs);
    return () => window.clearInterval(id);
  }, [playing, speed, step]);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface overflow-hidden">
      <SharedSimulationControls
        title={tBi(
          locale,
          "Hàng đợi URL Frontier & Bộ lập lịch lịch sự (Politeness) cho Web Crawler",
          "Web Crawler URL Frontier & Politeness Scheduler",
        )}
        timeLabel={tBi(
          locale,
          `Đã thu thập ${snap.crawledCount}/${snap.maxCrawlBudget}`,
          `Crawled ${snap.crawledCount}/${snap.maxCrawlBudget}`,
        )}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.skippedTraps > 0
            ? { label: tBi(locale, "Đã kích hoạt Chặn Bẫy", "Trap Guard Active"), tone: "healthy" }
            : { label: tBi(locale, "Frontier đang chờ", "Frontier Queued"), tone: "degraded" }
        }
        onTogglePlay={() => setPlaying((p) => !p)}
        onStep={step}
        onReset={() => {
          setPlaying(false);
          modelRef.current!.reset();
          sync();
        }}
        onSpeedChange={setSpeed}
      />

      <div className="p-3 pt-0 space-y-3">
        {/* Metrics strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Trang đã thu thập", "Pages Crawled")}
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-success">
              {snap.crawledCount} / {snap.maxCrawlBudget}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Hoãn do Politeness", "Politeness Deferred")}
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-warning">
              {snap.deferredPoliteness}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Bỏ qua trùng lặp", "Dedup Skipped")}
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-foreground">
              {snap.skippedDuplicates}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Bị robots.txt chặn", "robots.txt Blocked")}
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-warning">
              {snap.skippedRobots}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Bẫy vô hạn đã loại", "Traps Dropped")}
            </div>
            <div className="font-mono-tabular text-sm font-semibold text-danger">
              {snap.skippedTraps}
            </div>
          </div>
        </div>

        {/* Enqueue custom or trap URL */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            aria-label={tBi(locale, "URL cần đưa vào hàng đợi", "URL to enqueue")}
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            className="h-7 min-w-[240px] flex-1 rounded border border-border bg-background px-2 font-mono-tabular text-xs text-foreground"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.enqueueUrl(customUrl, false);
              sync();
            }}
          >
            <RefreshCw className="h-3 w-3" />
            {tBi(locale, "Đưa URL vào hàng đợi", "Enqueue URL")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.enqueueUrl(
                `https://shop.example.com/calendar?y=2100&d=${snap.frontierLength + 1}`,
                true,
              );
              sync();
            }}
          >
            {tBi(locale, "Chèn URL bẫy vô hạn", "Inject Infinite Trap URL")}
          </Button>
        </div>

        {/* Frontier Queue Preview */}
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>
              {tBi(
                locale,
                `Hàng đợi URL Frontier đang hoạt động (còn ${snap.frontierLength})`,
                `Active URL Frontier Queue (${snap.frontierLength} remaining)`,
              )}
            </span>
            <span>
              {tBi(
                locale,
                "Thời gian nghỉ Politeness: 2 bước / host",
                "Politeness cooldown: 2 steps / host",
              )}
            </span>
          </div>
          {snap.frontierPreview.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Frontier đang trống. Đặt lại hoặc thêm URL mới.",
                "Frontier empty. Reset or enqueue additional URLs.",
              )}
            </p>
          ) : (
            <div className="space-y-1">
              {snap.frontierPreview.map((task, i) => (
                <div
                  key={`${task.url}-${i}`}
                  className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1 text-[11px]"
                >
                  <span className="truncate font-mono-tabular text-foreground">{task.url}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant="muted" className="font-mono-tabular text-[10px]">
                      P{task.priority} · {task.host}
                    </Badge>
                    {task.isTrap && (
                      <Badge variant="danger" className="text-[10px]">
                        trap-pattern
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Hoàn thành thử thách: Đã xác minh Politeness, Khử trùng, robots.txt & Chặn Bẫy",
            "Challenge Complete: Politeness, Dedup, robots.txt & Trap Guard Verified",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Chạy từng bước Frontier để quan sát đủ 4 lớp bảo vệ của Crawler",
            "Challenge: Step Through the Frontier to Observe All 4 Crawler Guards",
          )}
          description={tBi(
            locale,
            "Nhấn Chạy hoặc Bước cho tới khi frontier đi qua đủ: hoãn theo politeness mỗi host, lọc chặn bởi robots.txt, khử trùng URL đã thấy, và loại bỏ URL bẫy vô hạn.",
            "Press Play or Step until the frontier exercises per-host politeness deferral, robots.txt disallow filtering, seen-URL deduplication, and crawler-trap rejection.",
          )}
        />

        <SimulationEventLogPanel logs={snap.logs} />
      </div>
    </div>
  );
}

// ============================================================================
// 5. Real-time Data Streaming Panel (Lesson 93)
// ============================================================================

function RealtimeStreamingPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<RealtimeStreamingModel | null>(null);
  if (!modelRef.current) modelRef.current = new RealtimeStreamingModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<VisualizerSpeed>(1);
  const [sawLagSpike, setSawLagSpike] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    const hitLag = sawLagSpike || next.totalLag >= 2;
    if (hitLag && !sawLagSpike) setSawLagSpike(true);
    if (!challengePassed && hitLag && next.rebalanceCount >= 1) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed, sawLagSpike]);

  const step = React.useCallback(() => {
    modelRef.current!.consumeTick();
    sync();
  }, [sync]);

  React.useEffect(() => {
    if (!playing) return;
    const delayMs = Math.max(220, Math.round(750 / speed));
    const id = window.setInterval(() => {
      step();
    }, delayMs);
    return () => window.clearInterval(id);
  }, [playing, speed, step]);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface overflow-hidden">
      <SharedSimulationControls
        title={tBi(
          locale,
          "Luồng sự kiện phân mảnh (Partitioned Stream) & Độ trễ Consumer Group",
          "Partitioned Event Stream & Consumer Group Lag",
        )}
        timeLabel={tBi(locale, `Tổng Lag ${snap.totalLag}`, `Total Lag ${snap.totalLag}`)}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.totalLag >= 4
            ? {
                label: tBi(locale, `Cảnh báo Lag (${snap.totalLag})`, `Lag Alert (${snap.totalLag})`),
                tone: "critical",
              }
            : snap.totalLag > 0
              ? {
                  label: tBi(locale, `Đang xả (${snap.totalLag})`, `Draining (${snap.totalLag})`),
                  tone: "degraded",
                }
              : { label: tBi(locale, "Đã bắt kịp", "Caught Up"), tone: "healthy" }
        }
        onTogglePlay={() => setPlaying((p) => !p)}
        onStep={step}
        onReset={() => {
          setPlaying(false);
          modelRef.current!.reset();
          setSawLagSpike(false);
          setSnap(modelRef.current!.getSnapshot());
        }}
        onSpeedChange={setSpeed}
      />

      <div className="p-3 pt-0 space-y-3">
        {/* Controls strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              {tBi(locale, "Số Consumer:", "Consumers:")}
            </span>
            {([1, 2, 3] as const).map((cnt) => (
              <Button
                key={cnt}
                type="button"
                size="sm"
                variant={snap.consumerCount === cnt ? "default" : "outline"}
                className="h-7 px-2 text-[11px]"
                onClick={() => {
                  modelRef.current!.setConsumerCount(cnt);
                  sync();
                }}
              >
                {tBi(locale, `${cnt} Consumer`, `${cnt} Consumer${cnt > 1 ? "s" : ""}`)}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={() => {
                modelRef.current!.produceBurst(true);
                sync();
              }}
            >
              <Activity className="h-3 w-3" />
              {tBi(locale, "Phát burst đa khóa", "Produce Multi-Key Burst")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              onClick={() => {
                modelRef.current!.produceBurst(false);
                sync();
              }}
            >
              {tBi(locale, "Phát theo khóa (acct-101)", "Produce Keyed (acct-101)")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={snap.slowPartitionIdx === 0 ? "danger" : "outline"}
              className="h-7 px-2 text-[11px]"
              onClick={() => {
                modelRef.current!.setSlowPartition(snap.slowPartitionIdx === 0 ? null : 0);
                sync();
              }}
            >
              {snap.slowPartitionIdx === 0
                ? tBi(locale, "Gỡ nghẽn Partition-0", "Unstall Partition-0")
                : tBi(locale, "Làm nghẽn Consumer trên P0", "Stall Consumer on P0")}
            </Button>
          </div>
        </div>

        {/* 3 Partition Logs */}
        <div className="grid gap-2 md:grid-cols-3">
          {snap.partitions.map((p) => (
            <div
              key={p.partitionId}
              className="rounded-md border border-border bg-background/70 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Partition-{p.partitionId}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    {tBi(locale, "Phụ trách:", "Owner:")} {p.assignedConsumerId}
                  </div>
                </div>
                <Badge
                  variant={p.lag >= 3 ? "danger" : p.lag > 0 ? "warning" : "success"}
                  className="font-mono-tabular text-[10px]"
                >
                  Lag {p.lag}
                </Badge>
              </div>

              <div className="flex items-center justify-between rounded border border-border/70 bg-surface px-2 py-1 font-mono-tabular text-[10px]">
                <span>Committed: {p.committedOffset}</span>
                <span>HWM: {p.highWatermark}</span>
              </div>

              <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                {p.records.length === 0 ? (
                  <p className="py-2 text-center text-[10px] text-muted-foreground">
                    {tBi(locale, "Trống", "Empty")}
                  </p>
                ) : (
                  p.records.map((rec) => {
                    const consumed = rec.offset < p.committedOffset;
                    return (
                      <div
                        key={rec.offset}
                        className={cn(
                          "flex items-center justify-between rounded border px-1.5 py-0.5 font-mono-tabular text-[10px]",
                          consumed
                            ? "border-success/30 bg-success-muted/10 text-muted-foreground"
                            : "border-warning/35 bg-warning-muted/10 text-foreground font-medium",
                        )}
                      >
                        <span>
                          #{rec.offset} [{rec.key}]
                        </span>
                        <span>{rec.payload}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Hoàn thành thử thách: Đã xác minh Rebalance Consumer & Lag theo Partition",
            "Challenge Complete: Consumer Rebalance & Partition Lag Verified",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Kích hoạt Rebalance Consumer Group & Quan sát Consumer Lag",
            "Challenge: Trigger Consumer Group Rebalance & Observe Consumer Lag",
          )}
          description={tBi(
            locale,
            "1) Thay đổi kích thước Consumer Group (1, 2 hoặc 3 consumer) để kích hoạt rebalance. 2) Phát một burst (hoặc làm nghẽn P0) để tổng lag >= 2 và kiểm tra thứ tự theo khóa chỉ được đảm bảo bên trong từng partition.",
            "1) Rebalance the Consumer Group size (1, 2, or 3 consumers). 2) Produce a burst (or stall P0) so lag reaches >= 2 and inspect how per-key order holds only inside each partition.",
          )}
        />

        <SimulationEventLogPanel logs={snap.logs} />
      </div>
    </div>
  );
}

// ============================================================================
// 6. Multi-Region Architecture Panel (Lesson 94)
// ============================================================================

function MultiRegionPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<MultiRegionArchitectureModel | null>(null);
  if (!modelRef.current) modelRef.current = new MultiRegionArchitectureModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (!challengePassed && next.conflictDetected && next.failoverPerformed) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Bản đồ Nhân bản Đa vùng, Định tuyến Geo & Chuyển đổi dự phòng (Failover)",
              "Multi-Region Replication, Geo-Routing & Failover Map",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {tBi(
              locale,
              `Mới nhất v${snap.latestVersion} · Chính: ${snap.primaryRegion}`,
              `Latest v${snap.latestVersion} · Primary: ${snap.primaryRegion}`,
            )}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["active_passive", "active_active"] as const).map((topo) => (
            <Button
              key={topo}
              type="button"
              size="sm"
              variant={snap.topology === topo ? "default" : "outline"}
              className="h-7 px-2 text-[11px]"
              onClick={() => {
                modelRef.current!.setTopology(topo);
                sync();
              }}
            >
              {topo === "active_passive" ? "Active-Passive" : "Active-Active"}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.syncReplication();
              sync();
            }}
          >
            {tBi(locale, "Đồng bộ hóa nhân bản bất đồng bộ", "Sync Async Replication")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.togglePrimaryOutage();
              sync();
            }}
          >
            {tBi(locale, "Bật/Tắt sập vùng chính", "Toggle Primary Outage")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      {/* Regional Cards */}
      <div className="grid gap-2 md:grid-cols-3">
        {snap.regions.map((reg) => (
          <div
            key={reg.regionId}
            className={cn(
              "rounded-md border p-2.5 space-y-2",
              reg.healthy
                ? "border-border bg-background/70"
                : "border-danger/50 bg-danger-muted/15",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-foreground">{reg.label}</div>
                <div className="font-mono-tabular text-[10px] text-muted-foreground">
                  {reg.role.toUpperCase()} · {reg.writeOriginTag} · Lag {reg.replicationLagMs}ms
                </div>
              </div>
              <Badge variant={reg.healthy ? "success" : "danger"} className="text-[10px]">
                {reg.healthy ? `v${reg.dataVersion}` : tBi(locale, "SẬP KẾT NỐI", "OUTAGE")}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[10px]"
                onClick={() => {
                  modelRef.current!.routeGeoRead(reg.regionId as RegionNodeId);
                  sync();
                }}
              >
                Geo-Read
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!reg.healthy}
                className="h-6 px-2 text-[10px]"
                onClick={() => {
                  modelRef.current!.writeFromRegion(reg.regionId as RegionNodeId);
                  sync();
                }}
              >
                {tBi(locale, "Ghi (Write)", "Write")}
              </Button>
              {snap.topology === "active_passive" &&
                reg.regionId !== snap.primaryRegion &&
                reg.healthy && (
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    className="h-6 px-2 text-[10px]"
                    onClick={() => {
                      modelRef.current!.failoverPromote(reg.regionId as RegionNodeId);
                      sync();
                    }}
                  >
                    {tBi(locale, "Thăng cấp Failover", "Promote Failover")}
                  </Button>
                )}
            </div>
          </div>
        ))}
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã quan sát Xung đột Ghi-Ghi & Failover Đa vùng",
          "Challenge Complete: Write-Write Conflict & Regional Failover Observed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: So sánh Xung đột Active-Active vs Failover Active-Passive",
          "Challenge: Compare Active-Active Conflicts vs Active-Passive Failover",
        )}
        description={tBi(
          locale,
          "1) Ở chế độ Active-Active, gửi lệnh Ghi đồng thời từ US-East và EU-West trước khi đồng bộ để tạo Xung đột Ghi-Ghi. 2) Chuyển sang Active-Passive, bật Sập vùng chính và Thăng cấp Failover cho EU-West.",
          "1) In Active-Active mode, send concurrent Writes from US-East and EU-West before syncing to trigger a Write-Write Conflict. 2) Switch to Active-Passive, toggle Primary Outage, and Promote EU-West Failover.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 7. Disaster Recovery, RPO & RTO Panel (Lesson 95)
// ============================================================================

function getLocalizedDrTierCopy(
  tierId: DrTierId,
  locale: "vi" | "en",
): { readonly label: string; readonly summary: string } {
  switch (tierId) {
    case "backup_restore":
      return {
        label: "Backup & Restore",
        summary: tBi(
          locale,
          "Snapshot định kỳ sang object storage liên vùng; khởi tạo lạnh khi có sự cố.",
          "Periodic snapshots to cross-region object storage; cold spin-up after outage.",
        ),
      };
    case "pilot_light":
      return {
        label: "Pilot Light",
        summary: tBi(
          locale,
          "DB lõi nhân bản liên tục; lớp compute phi trạng thái chỉ scale lên khi có thảm họa.",
          "Core DB replicates continuously; stateless compute scales up only during disaster.",
        ),
      };
    case "warm_standby":
      return {
        label: "Warm Standby",
        summary: tBi(
          locale,
          "Bản ứng dụng thu nhỏ chạy sẵn + replica liên tục sẵn sàng scale và chuyển DNS nhanh.",
          "Scaled-down live app + continuous replica ready to scale up & flip DNS fast.",
        ),
      };
    case "active_active":
      return {
        label: tBi(locale, "Đa điểm Active-Active", "Multi-Site Active-Active"),
        summary: tBi(
          locale,
          "Mọi vùng đều chủ động phục vụ tải production đồng bộ / gần đồng bộ.",
          "All regions actively serve production load synchronously/near-sync.",
        ),
      };
  }
}

function DisasterRecoveryPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<DisasterRecoveryModel | null>(null);
  if (!modelRef.current) modelRef.current = new DisasterRecoveryModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [sawBreach, setSawBreach] = React.useState(false);

  const sync = React.useCallback(
    (drillRan = false) => {
      const next = modelRef.current!.getSnapshot();
      setSnap(next);
      let breach = sawBreach;
      if (drillRan && (!next.meetsRpo || !next.meetsRto)) {
        breach = true;
        setSawBreach(true);
      }
      if (!challengePassed && breach && next.recoveredWithinBudget) {
        onChallengePassed();
      }
    },
    [challengePassed, onChallengePassed, sawBreach],
  );

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Bộ hoạch định Cấp độ Phục hồi Thảm họa (RPO Mất dữ liệu vs RTO Thời gian ngừng vs Chi phí)",
              "Disaster Recovery Tier Planner (RPO Time Loss vs RTO Downtime vs Cost)",
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="danger"
            className="h-7 px-2.5 text-[11px]"
            onClick={() => {
              modelRef.current!.runDisasterDrill();
              sync(true);
            }}
          >
            {tBi(locale, "Diễn tập thảm họa sập vùng", "Simulate Region Disaster Drill")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              modelRef.current!.reset();
              setSawBreach(false);
              setSnap(modelRef.current!.getSnapshot());
            }}
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      {/* Business SLO Target Presets */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-medium text-muted-foreground">
          {tBi(locale, "Mục tiêu SLO nghiệp vụ:", "Business SLO Target:")}
        </span>
        {[
          {
            label: tBi(
              locale,
              "FinTech nghiêm ngặt (RPO<=1m, RTO<=10m)",
              "Strict FinTech (RPO<=1m, RTO<=10m)",
            ),
            rpo: 1,
            rto: 10,
          },
          {
            label: tBi(
              locale,
              "SaaS tiêu chuẩn (RPO<=5m, RTO<=15m)",
              "Standard SaaS (RPO<=5m, RTO<=15m)",
            ),
            rpo: 5,
            rto: 15,
          },
          {
            label: tBi(
              locale,
              "Ứng dụng lưu trữ (RPO<=60m, RTO<=240m)",
              "Archive App (RPO<=60m, RTO<=240m)",
            ),
            rpo: 60,
            rto: 240,
          },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              modelRef.current!.setTargets(preset.rpo, preset.rto);
              sync();
            }}
            className={cn(
              "rounded border px-2 py-0.5 font-mono-tabular",
              snap.targetRpoMin === preset.rpo && snap.targetRtoMin === preset.rto
                ? "border-accent bg-accent/15 text-foreground font-semibold"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* 4 DR Tiers */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(DR_TIERS) as DrTierId[]).map((tierId) => {
          const tier = DR_TIERS[tierId];
          const localized = getLocalizedDrTierCopy(tierId, locale);
          const selected = snap.selectedTier === tierId;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => {
                modelRef.current!.setTier(tier.id);
                sync();
              }}
              className={cn(
                "rounded-md border p-2.5 text-left transition-colors space-y-1",
                selected
                  ? "border-accent bg-accent/10"
                  : "border-border bg-background/70 hover:bg-surface-elevated",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">{localized.label}</span>
                <Badge variant="muted" className="font-mono-tabular text-[10px]">
                  {tBi(locale, `Chi phí ${tier.relativeCostX}x`, `${tier.relativeCostX}x Cost`)}
                </Badge>
              </div>
              <div className="font-mono-tabular text-[10px] text-accent">
                RPO={tier.typicalRpoMin}m · RTO={tier.typicalRtoMin}m
              </div>
              <p className="text-[10px] text-muted-foreground">{localized.summary}</p>
            </button>
          );
        })}
      </div>

      {/* Last Drill Assessment */}
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "RPO quan sát (Thời gian mất dữ liệu)", "Observed RPO (Data Loss Time)")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.spec.typicalRpoMin} {tBi(locale, "phút", "min")}{" "}
            <span className={snap.meetsRpo ? "text-success" : "text-danger"}>
              {tBi(locale, `(Mục tiêu <= ${snap.targetRpoMin}m)`, `(Target <= ${snap.targetRpoMin}m)`)}
            </span>
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "RTO quan sát (Thời gian khôi phục)", "Observed RTO (Restore Time)")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.spec.typicalRtoMin} {tBi(locale, "phút", "min")}{" "}
            <span className={snap.meetsRto ? "text-success" : "text-danger"}>
              {tBi(locale, `(Mục tiêu <= ${snap.targetRtoMin}m)`, `(Target <= ${snap.targetRtoMin}m)`)}
            </span>
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Hệ số ngân sách hạ tầng", "Infra Budget Multiplier")}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-warning">
            {tBi(locale, `${snap.spec.relativeCostX}x mức nền`, `${snap.spec.relativeCostX}x baseline`)}
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã xác minh Vi phạm SLA vs Chọn cấp độ DR phù hợp",
          "Challenge Complete: SLA Breach vs Right-Sized DR Recovery Verified",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Chứng kiến vi phạm SLA, sau đó đạt cả hai mục tiêu RPO & RTO",
          "Challenge: Witness an SLA Breach, Then Meet Both RPO & RTO Targets",
        )}
        description={tBi(
          locale,
          "1) Giữ mức SaaS tiêu chuẩn (RPO<=5m, RTO<=15m) và chạy Diễn tập thảm họa trên Backup & Restore để quan sát vi phạm SLA. 2) Nâng cấp lên Warm Standby hoặc Active-Active rồi chạy lại diễn tập.",
          "1) Keep Standard SaaS (RPO<=5m, RTO<=15m) and run a Disaster Drill on Backup & Restore to observe the SLA breach. 2) Upgrade to Warm Standby or Active-Active and run another Disaster Drill.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 8. Multi-Tenancy & Tenant Isolation Panel (Lesson 96)
// ============================================================================

function MultiTenancyPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<MultiTenancyIsolationModel | null>(null);
  if (!modelRef.current) modelRef.current = new MultiTenancyIsolationModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (
      !challengePassed &&
      next.crossTenantLeakObserved &&
      next.noisyNeighborObserved &&
      next.mitigationVerified
    ) {
      onChallengePassed();
    }
  }, [challengePassed, onChallengePassed]);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Mô phỏng Cô lập Dữ liệu Đa người thuê (Multi-Tenant), Phân quyền & Noisy-Neighbor",
              "Multi-Tenant Data Isolation, Authorization & Noisy-Neighbor Simulator",
            )}
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-[11px]"
          onClick={() => {
            modelRef.current!.reset();
            setSnap(modelRef.current!.getSnapshot());
          }}
        >
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      {/* Controls Grid */}
      <div className="grid gap-2 md:grid-cols-2">
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            {tBi(
              locale,
              "1. Kiến trúc cô lập dữ liệu & Ranh giới phân quyền",
              "1. Data Isolation Architecture & Authorization Boundary",
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "pool_rls", label: tBi(locale, "Pool (Dùng chung bảng)", "Pool (Shared Tables)") },
                {
                  id: "bridge_schema",
                  label: tBi(locale, "Bridge (Schema theo Tenant)", "Bridge (Schema/Tenant)"),
                },
                { id: "silo_db", label: tBi(locale, "Silo (DB riêng biệt)", "Silo (Dedicated DB)") },
              ] as ReadonlyArray<{ id: TenancyDataModel; label: string }>
            ).map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={snap.dataModel === opt.id ? "default" : "outline"}
                className="h-7 px-2 text-[10px]"
                onClick={() => {
                  modelRef.current!.configure({ dataModel: opt.id });
                  sync();
                }}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={snap.rlsBoundaryEnabled ? "default" : "outline"}
              className="h-7 px-2 text-[10px]"
              onClick={() => {
                modelRef.current!.configure({
                  rlsBoundaryEnabled: !snap.rlsBoundaryEnabled,
                });
                sync();
              }}
            >
              {tBi(
                locale,
                `Bảo mật cấp dòng DB (RLS): ${snap.rlsBoundaryEnabled ? "BẬT" : "TẮT"}`,
                `DB Row-Level Security (RLS): ${snap.rlsBoundaryEnabled ? "ON" : "OFF"}`,
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              className="h-7 px-2 text-[10px]"
              onClick={() => {
                modelRef.current!.attemptCrossTenantQuery();
                sync();
              }}
            >
              {tBi(locale, "Kiểm tra đọc chéo Tenant (BOLA)", "Test Cross-Tenant BOLA Read")}
            </Button>
          </div>
        </div>

        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            {tBi(
              locale,
              "2. Tranh chấp Compute / Connection Pool (Noisy Neighbor)",
              "2. Compute / Connection Pool Contention (Noisy Neighbor)",
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={snap.tenantARps <= 50 ? "default" : "outline"}
              className="h-7 px-2 text-[10px]"
              onClick={() => {
                modelRef.current!.configure({ tenantARps: 40 });
                sync();
              }}
            >
              {tBi(locale, "Tenant A: 40 RPS (Bình thường)", "Tenant A: 40 RPS (Normal)")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={snap.tenantARps >= 200 ? "danger" : "outline"}
              className="h-7 px-2 text-[10px]"
              onClick={() => {
                modelRef.current!.configure({ tenantARps: 250 });
                sync();
              }}
            >
              {tBi(
                locale,
                "Tenant A: 250 RPS (Tăng đột biến!)",
                "Tenant A: 250 RPS (Noisy Spike!)",
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={snap.noisyNeighborMitigated ? "default" : "outline"}
              className="h-7 px-2 text-[10px]"
              onClick={() => {
                modelRef.current!.configure({
                  noisyNeighborMitigated: !snap.noisyNeighborMitigated,
                });
                sync();
              }}
            >
              {tBi(
                locale,
                `Quota theo Tenant + Bulkhead: ${snap.noisyNeighborMitigated ? "BẬT" : "TẮT"}`,
                `Per-Tenant Quota + Bulkhead: ${snap.noisyNeighborMitigated ? "ON" : "OFF"}`,
              )}
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 font-mono-tabular text-[11px]">
            <div className="rounded border border-border bg-surface px-2 py-1">
              <div className="text-[10px] text-muted-foreground">Tenant A</div>
              <div className="font-semibold text-foreground">{snap.tenantARps} RPS</div>
            </div>
            <div className="rounded border border-border bg-surface px-2 py-1">
              <div className="text-[10px] text-muted-foreground">Tenant B p99</div>
              <div
                className={cn(
                  "font-semibold",
                  snap.tenantBP99Ms > 100 ? "text-danger" : "text-success",
                )}
              >
                {snap.tenantBP99Ms} ms
              </div>
            </div>
            <div className="rounded border border-border bg-surface px-2 py-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Lỗi Tenant B", "Tenant B Err")}
              </div>
              <div
                className={cn(
                  "font-semibold",
                  snap.tenantBErrorPct > 0 ? "text-danger" : "text-success",
                )}
              >
                {snap.tenantBErrorPct}%
              </div>
            </div>
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle={tBi(
          locale,
          "Hoàn thành thử thách: Đã xác minh phân quyền chéo Tenant & cô lập Noisy-Neighbor",
          "Challenge Complete: Cross-Tenant Authorization & Noisy-Neighbor Isolation Verified",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Tái hiện rò rỉ BOLA + Suy giảm Noisy-Neighbor, sau đó cô lập cả hai",
          "Challenge: Reproduce BOLA Leak + Noisy-Neighbor Degradation, Then Isolate Both",
        )}
        description={tBi(
          locale,
          "1) Nhấn 'Kiểm tra đọc chéo Tenant (BOLA)' khi RLS TẮT để phát hiện rò rỉ dữ liệu, và kích hoạt Tenant A: 250 RPS khi Bulkhead TẮT làm suy giảm Tenant B. 2) Bật RLS + Quota theo Tenant + Bulkhead (hoặc Silo DB) trong khi Tenant A vẫn ở 250 RPS và xác minh Tenant B phục hồi hoàn toàn.",
          "1) Test Cross-Tenant BOLA Read with RLS OFF to catch a data leak, and trigger Tenant A 250 RPS with Bulkhead OFF to degrade Tenant B. 2) Enable RLS + Per-Tenant Quota/Bulkhead (or Silo DB) while Tenant A stays at 250 RPS and verify Tenant B recovers cleanly.",
        )}
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

export function LargeScaleArchitectureVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: LargeScaleArchitectureVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  switch (scenarioKey) {
    case "cdn-edge-caching":
      return (
        <CdnEdgeCachingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "object-storage-multipart":
      return (
        <ObjectStorageMultipartPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "search-inverted-index":
      return (
        <InvertedIndexSearchPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "web-crawling":
      return (
        <WebCrawlerPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "realtime-data-streaming":
      return (
        <RealtimeStreamingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "multi-region-architecture":
      return (
        <MultiRegionPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "disaster-recovery-rpo-rto":
      return (
        <DisasterRecoveryPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "multi-tenancy-isolation":
      return (
        <MultiTenancyPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface p-4 text-xs text-muted-foreground">
          <Database className="h-4 w-4 text-accent" />
          {tBi(
            locale,
            "Chưa đăng ký scenario kiến trúc quy mô lớn ",
            "Large-scale architecture visualizer scenario ",
          )}
          <code className="font-mono-tabular">{scenarioKey}</code>
          {tBi(locale, ".", " is not registered yet.")}
        </div>
      );
  }
}
