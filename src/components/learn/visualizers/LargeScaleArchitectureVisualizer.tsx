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
            Global CDN &amp; Edge PoP Topology Simulator
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            Clock t={snap.nowSec}s · TTL={snap.ttlSec}s · Origin v{snap.originVersion}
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
            Origin Shield: {snap.originShieldEnabled ? "ON" : "OFF"}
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
            Toggle TTL ({snap.ttlSec === 60 ? "20s" : "60s"})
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
            Deploy Origin v{snap.originVersion + 1}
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
            Purge {selectedAsset}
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
            Reset
          </Button>
        </div>
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Edge Hit Ratio</div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {hitRatioPct}% ({snap.totalHits}/{totalRequests})
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Origin Requests</div>
          <div className="font-mono-tabular text-sm font-semibold text-warning">
            {snap.originRequests}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Shield Hits</div>
          <div className="font-mono-tabular text-sm font-semibold text-success">
            {snap.shieldHits}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Last Outcome</div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.lastOutcome ?? "—"}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Last Latency</div>
          <div className="font-mono-tabular text-sm font-semibold text-accent">
            {snap.lastLatencyMs} ms
          </div>
        </div>
      </div>

      {/* Asset Selector */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="text-muted-foreground font-medium">Target Asset Key:</span>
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
                  {isFresh ? `HIT v${entry!.version}` : isExpired ? "EXPIRED" : "COLD"}
                </Badge>
              </div>

              <div className="rounded border border-border/70 bg-surface px-2 py-1 font-mono-tabular text-[10px] text-muted-foreground">
                {entry ? (
                  <>
                    <div>{selectedAsset} · origin v{entry.version}</div>
                    <div>
                      expiresAt={entry.expiresAtSec}s ({Math.max(0, entry.expiresAtSec - snap.nowSec)}s left)
                    </div>
                  </>
                ) : (
                  <div>No cached copy of {selectedAsset}</div>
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
                  Fetch from {pop.regionId}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle="Challenge Complete: Edge Hit & Origin Shield Verified"
        pendingTitle="Challenge: Verify Edge Cache Hit + Origin Shield Collapse"
        description="1) Request an asset twice in any region to trigger an Edge Cache HIT. 2) Enable Origin Shield, warm one region (or purge first), then request from a second cold region to record at least 1 Shield HIT."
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
            Object Storage &amp; Multipart Upload Engine ({snap.bucketName})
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
            Initiate 4-Part Upload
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
            Reset
          </Button>
        </div>
      </div>

      {/* Architectural distinction callout */}
      <div className="rounded border border-info/30 bg-info-muted/10 px-3 py-2 text-[11px] text-foreground">
        <span className="font-semibold">Flat Namespace != POSIX Filesystem: </span>
        Keys such as <code className="font-mono-tabular">backups/dump-4gb.tar.zst</code> are flat string keys — not OS directories. Objects are immutable per version: partial in-place byte overwrites (<code className="font-mono-tabular">pwrite</code>) and atomic directory <code className="font-mono-tabular">rename()</code> syscalls do not exist.
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* Multipart Staging Area */}
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Staging Multipart Parts (Invisible to GET)
            </span>
            <input
              type="text"
              aria-label="Object key"
              value={uploadKey}
              onChange={(e) => setUploadKey(e.target.value)}
              className="h-6 w-48 rounded border border-border bg-surface px-2 font-mono-tabular text-[11px] text-foreground"
            />
          </div>

          {snap.parts.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-muted-foreground">
              Click <strong>Initiate 4-Part Upload</strong> to split a large payload into independently retryable chunks.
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
                      Part #{part.partNumber} ({part.sizeMb} MB)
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
                      {part.status}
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
                      Upload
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
                      Drop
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
            <span>Committed Readable Objects ({snap.objects.length})</span>
            <span>Read-After-Write Consistent</span>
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
                  Flat Key
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle="Challenge Complete: Fault-Tolerant Multipart Commit Observed"
        pendingTitle="Challenge: Recover from a Dropped Part & Atomically Commit"
        description="Initiate a multipart upload, simulate a network Drop on one part, retry uploading ONLY that failed part, then upload remaining parts and execute CompleteMultipartUpload."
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
            Inverted Index &amp; Sharded Scatter-Gather Search
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {snap.docs.length} docs · {snap.postingEntries.length} indexed terms · 2 shards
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
          Reset Corpus
        </Button>
      </div>

      {/* Index & Query Controls */}
      <div className="grid gap-2.5 md:grid-cols-2">
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            1. Write Pipeline: Tokenize &amp; Index Document
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              aria-label="Document title to index"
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
              Index Doc
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="text-muted-foreground">Corpus ({snap.docs.length}):</span>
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
              2. Read Pipeline: Scatter-Gather TF-IDF Query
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
              aria-label="Search query"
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
              Search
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
            <span>Coordinator Ranked Hits ({snap.lastHits.length})</span>
            <span className="font-mono-tabular">
              tokens=[{snap.lastQueryTokens.join(", ")}]
            </span>
          </div>
          {snap.lastHits.length === 0 ? (
            <p className="py-3 text-[11px] text-muted-foreground">
              Run a search above to intersect shard posting lists and rank by TF-IDF score.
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
                      {hit.docId} · {hit.shard} · matched: [{hit.matchedTerms.join(", ")}]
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
            Inverted Index Posting Lists (Term → Docs)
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
        passedTitle="Challenge Complete: Write Tokenization + AND/OR Scatter-Gather Verified"
        pendingTitle="Challenge: Index a New Document & Compare AND vs OR Recall"
        description="Index a document into the corpus, then execute both an AND query and an OR query to compare posting-list intersection precision vs union recall."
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
        title="Web Crawler URL Frontier & Politeness Scheduler"
        timeLabel={`Crawled ${snap.crawledCount}/${snap.maxCrawlBudget}`}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.skippedTraps > 0
            ? { label: "Trap Guard Active", tone: "healthy" }
            : { label: "Frontier Queued", tone: "degraded" }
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
            <div className="text-[10px] text-muted-foreground">Pages Crawled</div>
            <div className="font-mono-tabular text-sm font-semibold text-success">
              {snap.crawledCount} / {snap.maxCrawlBudget}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">Politeness Deferred</div>
            <div className="font-mono-tabular text-sm font-semibold text-warning">
              {snap.deferredPoliteness}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">Dedup Skipped</div>
            <div className="font-mono-tabular text-sm font-semibold text-foreground">
              {snap.skippedDuplicates}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">robots.txt Blocked</div>
            <div className="font-mono-tabular text-sm font-semibold text-warning">
              {snap.skippedRobots}
            </div>
          </div>
          <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">Traps Dropped</div>
            <div className="font-mono-tabular text-sm font-semibold text-danger">
              {snap.skippedTraps}
            </div>
          </div>
        </div>

        {/* Enqueue custom or trap URL */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            aria-label="URL to enqueue"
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
            Enqueue URL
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
            Inject Infinite Trap URL
          </Button>
        </div>

        {/* Frontier Queue Preview */}
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Active URL Frontier Queue ({snap.frontierLength} remaining)</span>
            <span>Politeness cooldown: 2 steps / host</span>
          </div>
          {snap.frontierPreview.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              Frontier empty. Reset or enqueue additional URLs.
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
          passedTitle="Challenge Complete: Politeness, Dedup, robots.txt & Trap Guard Verified"
          pendingTitle="Challenge: Step Through the Frontier to Observe All 4 Crawler Guards"
          description="Press Play or Step until the frontier exercises per-host politeness deferral, robots.txt disallow filtering, seen-URL deduplication, and crawler-trap rejection."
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
        title="Partitioned Event Stream & Consumer Group Lag"
        timeLabel={`Total Lag ${snap.totalLag}`}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.totalLag >= 4
            ? { label: `Lag Alert (${snap.totalLag})`, tone: "critical" }
            : snap.totalLag > 0
              ? { label: `Draining (${snap.totalLag})`, tone: "degraded" }
              : { label: "Caught Up", tone: "healthy" }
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
            <span className="text-[11px] font-medium text-muted-foreground">Consumers:</span>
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
                {cnt} Consumer{cnt > 1 ? "s" : ""}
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
              Produce Multi-Key Burst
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
              Produce Keyed (acct-101)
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
              {snap.slowPartitionIdx === 0 ? "Unstall Partition-0" : "Stall Consumer on P0"}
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
                    Owner: {p.assignedConsumerId}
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
                  <p className="py-2 text-center text-[10px] text-muted-foreground">Empty</p>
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
          passedTitle="Challenge Complete: Consumer Rebalance & Partition Lag Verified"
          pendingTitle="Challenge: Trigger Consumer Group Rebalance & Observe Consumer Lag"
          description="1) Rebalance the Consumer Group size (1, 2, or 3 consumers). 2) Produce a burst (or stall P0) so lag reaches >= 2 and inspect how per-key order holds only inside each partition."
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
            Multi-Region Replication, Geo-Routing &amp; Failover Map
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            Latest v{snap.latestVersion} · Primary: {snap.primaryRegion}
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
            Sync Async Replication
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
            Toggle Primary Outage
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
            Reset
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
                {reg.healthy ? `v${reg.dataVersion}` : "OUTAGE"}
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
                Write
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
                    Promote Failover
                  </Button>
                )}
            </div>
          </div>
        ))}
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle="Challenge Complete: Write-Write Conflict & Regional Failover Observed"
        pendingTitle="Challenge: Compare Active-Active Conflicts vs Active-Passive Failover"
        description="1) In Active-Active mode, send concurrent Writes from US-East and EU-West before syncing to trigger a Write-Write Conflict. 2) Switch to Active-Passive, toggle Primary Outage, and Promote EU-West Failover."
      />

      <SimulationEventLogPanel logs={snap.logs} />
    </div>
  );
}

// ============================================================================
// 7. Disaster Recovery, RPO & RTO Panel (Lesson 95)
// ============================================================================

function DisasterRecoveryPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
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
            Disaster Recovery Tier Planner (RPO Time Loss vs RTO Downtime vs Cost)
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
            Simulate Region Disaster Drill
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
            Reset
          </Button>
        </div>
      </div>

      {/* Business SLO Target Presets */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-medium text-muted-foreground">Business SLO Target:</span>
        {[
          { label: "Strict FinTech (RPO<=1m, RTO<=10m)", rpo: 1, rto: 10 },
          { label: "Standard SaaS (RPO<=5m, RTO<=15m)", rpo: 5, rto: 15 },
          { label: "Archive App (RPO<=60m, RTO<=240m)", rpo: 60, rto: 240 },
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
                <span className="text-xs font-semibold text-foreground">{tier.label}</span>
                <Badge variant="muted" className="font-mono-tabular text-[10px]">
                  {tier.relativeCostX}x Cost
                </Badge>
              </div>
              <div className="font-mono-tabular text-[10px] text-accent">
                RPO={tier.typicalRpoMin}m · RTO={tier.typicalRtoMin}m
              </div>
              <p className="text-[10px] text-muted-foreground">{tier.summary}</p>
            </button>
          );
        })}
      </div>

      {/* Last Drill Assessment */}
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Observed RPO (Data Loss Time)</div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.spec.typicalRpoMin} min{" "}
            <span className={snap.meetsRpo ? "text-success" : "text-danger"}>
              (Target &lt;= {snap.targetRpoMin}m)
            </span>
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Observed RTO (Restore Time)</div>
          <div className="font-mono-tabular text-sm font-semibold text-foreground">
            {snap.spec.typicalRtoMin} min{" "}
            <span className={snap.meetsRto ? "text-success" : "text-danger"}>
              (Target &lt;= {snap.targetRtoMin}m)
            </span>
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 px-2.5 py-1.5">
          <div className="text-[10px] text-muted-foreground">Infra Budget Multiplier</div>
          <div className="font-mono-tabular text-sm font-semibold text-warning">
            {snap.spec.relativeCostX}x baseline
          </div>
        </div>
      </div>

      <VisualizerChallengeBanner
        passed={challengePassed}
        passedTitle="Challenge Complete: SLA Breach vs Right-Sized DR Recovery Verified"
        pendingTitle="Challenge: Witness an SLA Breach, Then Meet Both RPO & RTO Targets"
        description="1) Keep Standard SaaS (RPO<=5m, RTO<=15m) and run a Disaster Drill on Backup & Restore to observe the SLA breach. 2) Upgrade to Warm Standby or Active-Active and run another Disaster Drill."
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
            Multi-Tenant Data Isolation, Authorization &amp; Noisy-Neighbor Simulator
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
          Reset
        </Button>
      </div>

      {/* Controls Grid */}
      <div className="grid gap-2 md:grid-cols-2">
        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            1. Data Isolation Architecture &amp; Authorization Boundary
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "pool_rls", label: "Pool (Shared Tables)" },
                { id: "bridge_schema", label: "Bridge (Schema/Tenant)" },
                { id: "silo_db", label: "Silo (Dedicated DB)" },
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
              DB Row-Level Security (RLS): {snap.rlsBoundaryEnabled ? "ON" : "OFF"}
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
              Test Cross-Tenant BOLA Read
            </Button>
          </div>
        </div>

        <div className="rounded border border-border bg-background/70 p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-foreground">
            2. Compute / Connection Pool Contention (Noisy Neighbor)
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
              Tenant A: 40 RPS (Normal)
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
              Tenant A: 250 RPS (Noisy Spike!)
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
              Per-Tenant Quota + Bulkhead: {snap.noisyNeighborMitigated ? "ON" : "OFF"}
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
              <div className="text-[10px] text-muted-foreground">Tenant B Err</div>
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
        passedTitle="Challenge Complete: Cross-Tenant Authorization & Noisy-Neighbor Isolation Verified"
        pendingTitle="Challenge: Reproduce BOLA Leak + Noisy-Neighbor Degradation, Then Isolate Both"
        description="1) Test Cross-Tenant BOLA Read with RLS OFF to catch a data leak, and trigger Tenant A 250 RPS with Bulkhead OFF to degrade Tenant B. 2) Enable RLS + Per-Tenant Quota/Bulkhead (or Silo DB) while Tenant A stays at 250 RPS and verify Tenant B recovers cleanly."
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
          Large-scale architecture visualizer scenario <code className="font-mono-tabular">{scenarioKey}</code> is not registered yet.
        </div>
      );
  }
}
