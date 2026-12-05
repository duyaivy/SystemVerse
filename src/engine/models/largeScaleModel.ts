/**
 * Pure TypeScript deterministic models for Large-Scale Data Delivery & Indexing:
 * - CDN & Edge Caching (Regional PoPs, Hits/Misses, TTL Expiration, Invalidation, Origin Shield)
 * - Object Storage & Multipart Upload (Flat Namespace != POSIX FS, Parallel Parts, Part Retry, Atomic Complete)
 * - Search Engines & Inverted Indexes (Tokenization, Posting Lists, TF-IDF Scoring, Shard Scatter-Gather)
 * - Web Crawling Architecture (URL Frontier Politeness, Deduplication, robots.txt, Crawl Budget & Trap Defense)
 *
 * Strictly framework-independent: zero React, Next.js, Three.js, DOM, Math.random, or Date.now.
 */

import type { SimEventEntry } from "./distributedAlgorithmsModel";

const MAX_LOG_ENTRIES = 60;

function appendLog(
  logs: SimEventEntry[],
  nextId: number,
  timeMs: number,
  severity: SimEventEntry["severity"],
  summary: string,
  causeAndEffect: string,
): number {
  logs.push({ id: nextId, timeMs, severity, summary, causeAndEffect });
  if (logs.length > MAX_LOG_ENTRIES) {
    logs.splice(0, logs.length - MAX_LOG_ENTRIES);
  }
  return nextId + 1;
}

// ============================================================================
// 1. CDN & Edge Caching Model (Lesson 89)
// ============================================================================

export type EdgeRegionId = "us-east" | "eu-west" | "ap-southeast";

export interface EdgePopState {
  readonly regionId: EdgeRegionId;
  readonly label: string;
  readonly rttToUserMs: number;
  readonly rttToOriginMs: number;
  readonly cachedAssets: Readonly<Record<string, { readonly version: number; readonly expiresAtSec: number }>>;
  readonly hits: number;
  readonly misses: number;
}

export class CdnEdgeCacheModel {
  private nowSec = 0;
  private ttlSec = 60;
  private originVersion = 1;
  private originShieldEnabled = false;
  private originRequests = 0;
  private shieldHits = 0;
  private shieldCache: Record<string, { version: number; expiresAtSec: number }> = {};
  private pops: Record<EdgeRegionId, EdgePopState> = {
    "us-east": { regionId: "us-east", label: "US-East (IAD)", rttToUserMs: 12, rttToOriginMs: 35, cachedAssets: {}, hits: 0, misses: 0 },
    "eu-west": { regionId: "eu-west", label: "EU-West (FRA)", rttToUserMs: 15, rttToOriginMs: 110, cachedAssets: {}, hits: 0, misses: 0 },
    "ap-southeast": { regionId: "ap-southeast", label: "AP-SE (SIN)", rttToUserMs: 18, rttToOriginMs: 195, cachedAssets: {}, hits: 0, misses: 0 },
  };
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private lastLatencyMs = 0;
  private lastOutcome: "HIT" | "MISS" | "SHIELD_HIT" | "EXPIRED_MISS" | null = null;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.nowSec = 0;
    this.ttlSec = 60;
    this.originVersion = 1;
    this.originRequests = 0;
    this.shieldHits = 0;
    this.shieldCache = {};
    this.lastLatencyMs = 0;
    this.lastOutcome = null;
    this.pops = {
      "us-east": { regionId: "us-east", label: "US-East (IAD)", rttToUserMs: 12, rttToOriginMs: 35, cachedAssets: {}, hits: 0, misses: 0 },
      "eu-west": { regionId: "eu-west", label: "EU-West (FRA)", rttToUserMs: 15, rttToOriginMs: 110, cachedAssets: {}, hits: 0, misses: 0 },
      "ap-southeast": { regionId: "ap-southeast", label: "AP-SE (SIN)", rttToUserMs: 18, rttToOriginMs: 195, cachedAssets: {}, hits: 0, misses: 0 },
    };
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Global CDN initialized (3 regional Edge PoPs, TTL=60s, Origin v1)",
      "Edge PoPs serve nearby users in ~12–18 ms on cache HITs instead of traversing 110–195 ms back to Origin.",
    );
  }

  public setConfig(patch: Partial<{ readonly ttlSec: number; readonly originShieldEnabled: boolean }>): void {
    if (patch.ttlSec !== undefined) this.ttlSec = Math.max(10, patch.ttlSec);
    if (patch.originShieldEnabled !== undefined) this.originShieldEnabled = patch.originShieldEnabled;
  }

  public advanceTimeSec(deltaSec: number): void {
    this.nowSec += deltaSec;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "info",
      `Clock advanced +${deltaSec}s (now=${this.nowSec}s)`,
      "Entries whose expiresAtSec <= nowSec become stale and trigger revalidation/origin fetch on next request.",
    );
  }

  public publishNewOriginVersion(): void {
    this.originVersion += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "warn",
      `Origin published asset v${this.originVersion} — Edge PoPs still serve v${this.originVersion - 1} until TTL or Purge!`,
      "Use versioned filenames (app.a8f2.js) or explicit Cache Purge invalidation to avoid serving stale assets.",
    );
  }

  public purgeAsset(assetKey = "/hero.webp"): void {
    for (const r of Object.keys(this.pops) as EdgeRegionId[]) {
      const copy = { ...this.pops[r].cachedAssets };
      delete copy[assetKey];
      this.pops[r] = { ...this.pops[r], cachedAssets: copy };
    }
    delete this.shieldCache[assetKey];
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "success",
      `Global Purge invalidated "${assetKey}" across all Edge PoPs`,
      "Next request per region misses edge cache and pulls fresh Origin v" + this.originVersion + "—note global purge storms can spike origin load!",
    );
  }

  public requestAsset(regionId: EdgeRegionId, assetKey = "/hero.webp"): { readonly outcome: string; readonly latencyMs: number } {
    const pop = this.pops[regionId];
    const cached = pop.cachedAssets[assetKey];
    if (cached && this.nowSec < cached.expiresAtSec) {
      this.pops[regionId] = { ...pop, hits: pop.hits + 1 };
      this.lastLatencyMs = pop.rttToUserMs;
      this.lastOutcome = "HIT";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "success",
        `${pop.label} Cache HIT (${assetKey} v${cached.version}) in ${pop.rttToUserMs} ms (0 origin requests)`,
        "Edge served user directly without touching origin bandwidth or compute.",
      );
      return { outcome: "HIT", latencyMs: pop.rttToUserMs };
    }

    const wasExpired = Boolean(cached && this.nowSec >= cached.expiresAtSec);
    // Check Origin Shield if enabled
    const shieldEntry = this.originShieldEnabled ? this.shieldCache[assetKey] : undefined;
    if (this.originShieldEnabled && shieldEntry && this.nowSec < shieldEntry.expiresAtSec) {
      this.shieldHits += 1;
      const lat = pop.rttToUserMs + Math.round(pop.rttToOriginMs * 0.5);
      this.pops[regionId] = {
        ...pop,
        misses: pop.misses + 1,
        cachedAssets: { ...pop.cachedAssets, [assetKey]: { ...shieldEntry } },
      };
      this.lastLatencyMs = lat;
      this.lastOutcome = "SHIELD_HIT";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "info",
        `${pop.label} Miss -> Origin Shield HIT (v${shieldEntry.version}) in ${lat} ms (Origin shielded!)`,
        "Origin Shield collapsed regional edge misses so Origin didn't serve duplicate fetches.",
      );
      return { outcome: "SHIELD_HIT", latencyMs: lat };
    }

    // Fetch from Origin
    this.originRequests += 1;
    const newEntry = { version: this.originVersion, expiresAtSec: this.nowSec + this.ttlSec };
    if (this.originShieldEnabled) {
      this.shieldCache[assetKey] = newEntry;
    }
    const lat = pop.rttToUserMs + pop.rttToOriginMs;
    this.pops[regionId] = {
      ...pop,
      misses: pop.misses + 1,
      cachedAssets: { ...pop.cachedAssets, [assetKey]: newEntry },
    };
    this.lastLatencyMs = lat;
    this.lastOutcome = wasExpired ? "EXPIRED_MISS" : "MISS";
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "warn",
      `${pop.label} ${wasExpired ? "TTL Expired -> " : ""}Cache MISS -> Origin fetch (v${this.originVersion}) in ${lat} ms`,
      `Populated ${pop.label} cache for ${this.ttlSec}s.`,
    );
    return { outcome: this.lastOutcome, latencyMs: lat };
  }

  public getSnapshot() {
    const popList = Object.values(this.pops);
    const totalHits = popList.reduce((s, p) => s + p.hits, 0);
    const totalMisses = popList.reduce((s, p) => s + p.misses, 0);
    return {
      nowSec: this.nowSec,
      ttlSec: this.ttlSec,
      originVersion: this.originVersion,
      originShieldEnabled: this.originShieldEnabled,
      originRequests: this.originRequests,
      shieldHits: this.shieldHits,
      totalHits,
      totalMisses,
      lastLatencyMs: this.lastLatencyMs,
      lastOutcome: this.lastOutcome,
      pops: popList,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 2. Object Storage & Multipart Upload Model (Lesson 90)
// ============================================================================

export interface MultipartPartState {
  readonly partNumber: number;
  readonly sizeMb: number;
  readonly status: "pending" | "uploaded" | "failed";
  readonly etag: string | null;
}

export interface StoredObjectEntry {
  readonly key: string;
  readonly sizeMb: number;
  readonly version: number;
  readonly etag: string;
  readonly isPosixFile: false;
}

export class ObjectStorageModel {
  private bucketName = "media-prod";
  private objects = new Map<string, StoredObjectEntry>();
  private activeUploadKey: string | null = null;
  private parts: MultipartPartState[] = [];
  private versionSeq = 1;
  private retriedPartObserved = false;
  private completedUploadObserved = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.objects.clear();
    this.objects.set("videos/intro.mp4", {
      key: "videos/intro.mp4",
      sizeMb: 40,
      version: 1,
      etag: "etag-v1-a91c",
      isPosixFile: false,
    });
    this.activeUploadKey = null;
    this.parts = [];
    this.versionSeq = 2;
    this.retriedPartObserved = false;
    this.completedUploadObserved = false;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Object Storage bucket 'media-prod' ready (Flat Key-Value Namespace, NOT POSIX FS)",
      "Slashes like 'videos/intro.mp4' are just characters in a flat key—there are no real directories or random byte-offset in-place writes.",
    );
  }

  public initiateMultipartUpload(key = "backups/dump-4gb.tar.zst", partCount = 4): void {
    this.seq += 1;
    this.activeUploadKey = key;
    this.parts = Array.from({ length: partCount }, (_, idx) => ({
      partNumber: idx + 1,
      sizeMb: 256,
      status: "pending",
      etag: null,
    }));
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `Initiated Multipart Upload for "${key}" (${partCount} × 256MB parts)`,
      "Object remains invisible to GET readers until CompleteMultipartUpload atomically commits all part ETags.",
    );
  }

  public uploadPart(partNumber: number, simulateDrop = false): void {
    this.seq += 1;
    this.parts = this.parts.map((p) => {
      if (p.partNumber !== partNumber) return p;
      if (simulateDrop) {
        return { ...p, status: "failed", etag: null };
      }
      if (p.status === "failed") {
        this.retriedPartObserved = true;
      }
      return {
        ...p,
        status: "uploaded",
        etag: `pt${partNumber}-${this.seq}f`,
      };
    });
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      simulateDrop ? "error" : "info",
      simulateDrop
        ? `Part #${partNumber} FAILED network upload — retry ONLY Part #${partNumber} without re-uploading other parts!`
        : `Part #${partNumber} uploaded independently (ETag assigned)`,
      simulateDrop
        ? "Multipart isolation prevents restarting a multi-GB upload from byte 0 on transient packet loss."
        : "Uploaded parts stage privately until CompleteMultipartUpload.",
    );
  }

  public completeMultipartUpload(): boolean {
    this.seq += 1;
    if (!this.activeUploadKey || this.parts.length === 0) return false;
    const allUploaded = this.parts.every((p) => p.status === "uploaded");
    if (!allUploaded) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "warn",
        "CompleteMultipartUpload REJECTED: all parts must be uploaded first!",
        "Failed or pending parts must finish before atomic object publication.",
      );
      return false;
    }

    const totalMb = this.parts.reduce((s, p) => s + p.sizeMb, 0);
    const v = this.versionSeq++;
    this.objects.set(this.activeUploadKey, {
      key: this.activeUploadKey,
      sizeMb: totalMb,
      version: v,
      etag: `mp-${this.parts.length}-v${v}`,
      isPosixFile: false,
    });
    this.completedUploadObserved = true;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      `CompleteMultipartUpload ATOMIC COMMIT: "${this.activeUploadKey}" (${totalMb} MB) immediately readable (strong read-after-write)!`,
      "No partial object was ever exposed during parallel uploads; new object is immutable until overwritten as a new version.",
    );
    this.activeUploadKey = null;
    this.parts = [];
    return true;
  }

  public getSnapshot() {
    return {
      bucketName: this.bucketName,
      objects: Array.from(this.objects.values()),
      activeUploadKey: this.activeUploadKey,
      parts: [...this.parts],
      retriedPartObserved: this.retriedPartObserved,
      completedUploadObserved: this.completedUploadObserved,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 3. Search Engines & Inverted Index Model (Lesson 91)
// ============================================================================

export interface SearchDocumentRecord {
  readonly docId: string;
  readonly shard: "shard-0" | "shard-1";
  readonly title: string;
  readonly tokens: ReadonlyArray<string>;
}

export interface SearchHitResult {
  readonly docId: string;
  readonly shard: "shard-0" | "shard-1";
  readonly title: string;
  readonly score: number;
  readonly matchedTerms: ReadonlyArray<string>;
}

const STOP_WORDS = new Set(["the", "and", "or", "for", "of", "in", "to", "a", "is", "with"]);

export function tokenizeSearchText(text: string): ReadonlyArray<string> {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export class InvertedIndexSearchModel {
  private docs: SearchDocumentRecord[] = [];
  private invertedIndex = new Map<string, Array<{ docId: string; shard: "shard-0" | "shard-1"; tf: number }>>();
  private lastHits: SearchHitResult[] = [];
  private lastQueryTokens: ReadonlyArray<string> = [];
  private queryOperator: "AND" | "OR" = "AND";
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.docs = [];
    this.invertedIndex.clear();
    this.lastHits = [];
    this.lastQueryTokens = [];
    this.queryOperator = "AND";
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.indexDocument("doc-1", "Distributed Consensus with Raft Logs");
    this.indexDocument("doc-2", "LSM Trees Compaction and Bloom Filters");
    this.indexDocument("doc-3", "Distributed Tracing and Raft Metrics");
    this.indexDocument("doc-4", "Object Storage Multipart Upload Architecture");
  }

  public indexDocument(docId: string, title: string): void {
    const tokens = tokenizeSearchText(title);
    const shard: "shard-0" | "shard-1" = this.docs.length % 2 === 0 ? "shard-0" : "shard-1";
    this.docs.push({ docId, shard, title, tokens });

    const counts = new Map<string, number>();
    for (const tok of tokens) {
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
    for (const [term, tf] of counts.entries()) {
      const list = this.invertedIndex.get(term) ?? [];
      list.push({ docId, shard, tf });
      this.invertedIndex.set(term, list);
    }
    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      "info",
      `Indexed ${docId} (${shard}): tokens=[${tokens.join(", ")}]`,
      "Tokenization lowercases, strips stop-words, and inserts postings into term -> [docId, tf] lists.",
    );
  }

  public search(rawQuery: string, operator: "AND" | "OR" = this.queryOperator): ReadonlyArray<SearchHitResult> {
    this.queryOperator = operator;
    const qTokens = Array.from(new Set(tokenizeSearchText(rawQuery)));
    this.lastQueryTokens = qTokens;
    this.seq += 1;

    if (qTokens.length === 0) {
      this.lastHits = [];
      return [];
    }

    const totalDocs = Math.max(1, this.docs.length);
    const docScores = new Map<string, { score: number; matched: string[] }>();

    for (const term of qTokens) {
      const postings = this.invertedIndex.get(term) ?? [];
      const idf = Math.log(1 + totalDocs / (1 + postings.length));
      for (const p of postings) {
        const prev = docScores.get(p.docId) ?? { score: 0, matched: [] };
        prev.score += p.tf * idf;
        prev.matched.push(term);
        docScores.set(p.docId, prev);
      }
    }

    const hits: SearchHitResult[] = [];
    for (const [docId, info] of docScores.entries()) {
      if (operator === "AND" && info.matched.length < qTokens.length) continue;
      const doc = this.docs.find((d) => d.docId === docId);
      if (!doc) continue;
      hits.push({
        docId,
        shard: doc.shard,
        title: doc.title,
        score: Number(info.score.toFixed(3)),
        matchedTerms: info.matched,
      });
    }
    hits.sort((a, b) => b.score - a.score);
    this.lastHits = hits;

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      "success",
      `Scatter-Gather Search [${qTokens.join(` ${operator} `)}] across 2 shards -> ${hits.length} hit(s)`,
      "Coordinator merges TF-IDF scored posting intersections from shard-0 and shard-1.",
    );
    return hits;
  }

  public getSnapshot() {
    const postingEntries = Array.from(this.invertedIndex.entries())
      .map(([term, postings]) => ({ term, postings }))
      .sort((a, b) => (a.term < b.term ? -1 : a.term > b.term ? 1 : 0));
    return {
      docs: [...this.docs],
      postingEntries,
      lastQueryTokens: this.lastQueryTokens,
      queryOperator: this.queryOperator,
      lastHits: this.lastHits,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 4. Web Crawling Architecture Model (Lesson 92)
// ============================================================================

export interface CrawlUrlTask {
  readonly url: string;
  readonly host: string;
  readonly priority: number;
  readonly isTrap: boolean;
}

export class WebCrawlerModel {
  private frontier: CrawlUrlTask[] = [];
  private seenUrls = new Set<string>();
  private blockedRobotsHosts = new Set<string>(["private.example.org"]);
  private hostLastCrawledStep = new Map<string, number>();
  private politenessCooldownSteps = 2;
  private maxCrawlBudget = 6;
  private crawledCount = 0;
  private skippedDuplicates = 0;
  private skippedRobots = 0;
  private skippedTraps = 0;
  private deferredPoliteness = 0;
  private stepCount = 0;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.frontier = [
      { url: "https://docs.example.com/intro", host: "docs.example.com", priority: 10, isTrap: false },
      { url: "https://docs.example.com/api", host: "docs.example.com", priority: 9, isTrap: false },
      { url: "https://private.example.org/admin", host: "private.example.org", priority: 8, isTrap: false },
      { url: "https://blog.example.net/post-1", host: "blog.example.net", priority: 7, isTrap: false },
      { url: "https://docs.example.com/intro", host: "docs.example.com", priority: 6, isTrap: false }, // duplicate URL!
      { url: "https://shop.example.com/calendar?y=2099&m=99&d=99", host: "shop.example.com", priority: 5, isTrap: true },
    ];
    this.seenUrls.clear();
    this.hostLastCrawledStep.clear();
    this.crawledCount = 0;
    this.skippedDuplicates = 0;
    this.skippedRobots = 0;
    this.skippedTraps = 0;
    this.deferredPoliteness = 0;
    this.stepCount = 0;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Crawler URL Frontier initialized (Budget=6 pages, Politeness=2 steps/host, robots.txt active)",
      "Frontier balances priority, per-host politeness spacing, URL deduplication, robots.txt rules, and infinite trap detection.",
    );
  }

  public stepCrawl(): void {
    if (this.crawledCount >= this.maxCrawlBudget) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "warn",
        `Crawl Budget (${this.maxCrawlBudget}) exhausted — halting frontier`,
        "Bounding crawl budget protects storage/bandwidth and avoids wasting work on low-value deep URLs.",
      );
      return;
    }

    const nextTask = this.frontier.shift();
    if (!nextTask) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "info",
        "URL Frontier empty — crawl cycle complete",
        "All reachable allowed URLs have been processed.",
      );
      return;
    }
    this.stepCount += 1;

    // 1. robots.txt compliance check
    if (this.blockedRobotsHosts.has(nextTask.host)) {
      this.skippedRobots += 1;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "warn",
        `robots.txt Disallow skipped ${nextTask.url}`,
        "Respecting robots.txt prevents scraping disallowed private/admin routes.",
      );
      return;
    }

    // 2. URL Deduplication (Bloom / hash index)
    if (this.seenUrls.has(nextTask.url)) {
      this.skippedDuplicates += 1;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "info",
        `Deduplicator skipped already-seen URL: ${nextTask.url}`,
        "Bloom/hash URL sets prevent infinite re-fetching of cyclic backlinks.",
      );
      return;
    }

    // 3. Crawler Trap Detection
    if (nextTask.isTrap) {
      this.skippedTraps += 1;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "error",
        `Crawler Trap blocked: ${nextTask.url}`,
        "Infinite dynamic calendar/query permutations are dropped via URL pattern depth/param limits.",
      );
      return;
    }

    // 4. Politeness check (host cooldown)
    const lastStep = this.hostLastCrawledStep.get(nextTask.host);
    if (lastStep !== undefined && this.stepCount - lastStep < this.politenessCooldownSteps) {
      this.deferredPoliteness += 1;
      this.frontier.push(nextTask);
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.stepCount * 20,
        "warn",
        `Politeness deferred ${nextTask.url} (host ${nextTask.host} in cooldown)`,
        "Per-host back-queues avoid overwhelming a single domain with concurrent crawler bursts.",
      );
      return;
    }

    // Fetch & record
    this.seenUrls.add(nextTask.url);
    this.hostLastCrawledStep.set(nextTask.host, this.stepCount);
    this.crawledCount += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepCount * 20,
      "success",
      `Crawled #${this.crawledCount}: ${nextTask.url}`,
      `Added to seen-URL set and updated politeness timer for ${nextTask.host}.`,
    );
  }

  public enqueueUrl(url: string, isTrap = false): void {
    const clean = url.trim();
    if (!clean) return;
    const hostMatch = /^https?:\/\/([^/]+)/i.exec(clean);
    const host = hostMatch?.[1] ?? "unknown.example";
    this.frontier.push({ url: clean, host, priority: 5, isTrap });
  }

  public getSnapshot() {
    return {
      frontierLength: this.frontier.length,
      frontierPreview: [...this.frontier],
      crawledCount: this.crawledCount,
      maxCrawlBudget: this.maxCrawlBudget,
      skippedDuplicates: this.skippedDuplicates,
      skippedRobots: this.skippedRobots,
      skippedTraps: this.skippedTraps,
      deferredPoliteness: this.deferredPoliteness,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 5. Real-time Data Streaming Model (Lesson 93)
// ============================================================================

export interface StreamRecordEntry {
  readonly offset: number;
  readonly key: string;
  readonly payload: string;
}

export interface StreamPartitionState {
  readonly partitionId: number;
  readonly assignedConsumerId: string;
  readonly records: ReadonlyArray<StreamRecordEntry>;
  readonly highWatermark: number;
  readonly committedOffset: number;
  readonly lag: number;
}

export class RealtimeStreamingModel {
  private consumerCount: 1 | 2 | 3 = 2;
  private partitionRecords: Array<StreamRecordEntry[]> = [[], [], []];
  private committedOffsets: [number, number, number] = [0, 0, 0];
  private slowPartitionIdx: number | null = null;
  private globalOrderBrokenObserved = false;
  private rebalanceCount = 0;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.consumerCount = 2;
    this.partitionRecords = [[], [], []];
    this.committedOffsets = [0, 0, 0];
    this.slowPartitionIdx = null;
    this.globalOrderBrokenObserved = false;
    this.rebalanceCount = 0;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.produceEvent("acct-101", "OrderCreated");
    this.produceEvent("acct-205", "OrderCreated");
    this.produceEvent("acct-101", "OrderPaid");
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Streaming Topic 'orders.events' ready (3 Partitions, Consumer Group size=2)",
      "Ordering is strictly guaranteed ONLY within a single partition; partition keys pin related events to the same partition.",
    );
  }

  private hashKeyToPartition(key: string): number {
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
      hash = (hash * 31 + key.charCodeAt(i)) | 0;
    }
    return Math.abs(hash) % 3;
  }

  private getAssignedConsumer(partitionId: number): string {
    const idx = partitionId % this.consumerCount;
    return `consumer-${idx + 1}`;
  }

  public setConsumerCount(count: 1 | 2 | 3): void {
    if (this.consumerCount === count) return;
    this.consumerCount = count;
    this.rebalanceCount += 1;
    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `Consumer Group Rebalance #${this.rebalanceCount}: ${count} consumer(s) now own 3 partitions`,
      count === 3
        ? "1:1 consumer-to-partition mapping gives peak parallelism; adding a 4th consumer would leave it idle!"
        : count === 1
          ? "1 consumer owns all 3 partitions—max sequential bottleneck if traffic surges."
          : "2 consumers share 3 partitions (consumer-1 owns P0 & P2, consumer-2 owns P1).",
    );
  }

  public setSlowPartition(partitionIdx: number | null): void {
    this.slowPartitionIdx = partitionIdx;
  }

  public produceEvent(key: string, payload: string): number {
    this.seq += 1;
    const pIdx = this.hashKeyToPartition(key);
    const list = this.partitionRecords[pIdx]!;
    const offset = list.length;
    list.push({ offset, key, payload });

    const nonEmptyCount = this.partitionRecords.filter((p) => p.length > 0).length;
    if (nonEmptyCount >= 2) {
      this.globalOrderBrokenObserved = true;
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `Produced key="${key}" (${payload}) -> Partition-${pIdx} @ offset ${offset}`,
      `Same key "${key}" hashes deterministically to Partition-${pIdx}, preserving per-key order; cross-partition global order is NOT enforced.`,
    );
    return pIdx;
  }

  public produceBurst(useDistinctKeys = true): void {
    const keys = useDistinctKeys
      ? ["acct-101", "acct-205", "acct-309", "acct-412"]
      : ["acct-101", "acct-101", "acct-101", "acct-101"];
    for (let i = 0; i < keys.length; i += 1) {
      this.produceEvent(keys[i]!, `Event#${this.seq + i}`);
    }
  }

  public consumeTick(): void {
    this.seq += 1;
    let processed = 0;
    for (let p = 0; p < 3; p += 1) {
      const hwm = this.partitionRecords[p]!.length;
      const cur = this.committedOffsets[p] ?? 0;
      if (cur < hwm) {
        if (this.slowPartitionIdx === p) {
          // Slow partition only advances 1 out of every 3 ticks or stalls
          continue;
        }
        const batch = Math.min(2, hwm - cur);
        this.committedOffsets[p] = cur + batch;
        processed += batch;
      }
    }
    const maxLag = Math.max(
      ...([0, 1, 2].map((p) => this.partitionRecords[p]!.length - (this.committedOffsets[p] ?? 0))),
    );
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      maxLag > 2 ? "warn" : "success",
      `Consumer Group poll committed +${processed} record(s) (max partition lag=${maxLag})`,
      this.slowPartitionIdx !== null
        ? `Slow/stalled consumer on Partition-${this.slowPartitionIdx} increases lag there while healthy partitions keep draining!`
        : "Each consumer independently advances and commits its partition offset checkpoint.",
    );
  }

  public getSnapshot() {
    const partitions: StreamPartitionState[] = [0, 1, 2].map((pIdx) => {
      const records = this.partitionRecords[pIdx]!;
      const hwm = records.length;
      const committed = this.committedOffsets[pIdx] ?? 0;
      return {
        partitionId: pIdx,
        assignedConsumerId: this.getAssignedConsumer(pIdx),
        records: [...records],
        highWatermark: hwm,
        committedOffset: committed,
        lag: hwm - committed,
      };
    });
    const totalLag = partitions.reduce((s, p) => s + p.lag, 0);
    return {
      consumerCount: this.consumerCount,
      slowPartitionIdx: this.slowPartitionIdx,
      rebalanceCount: this.rebalanceCount,
      globalOrderBrokenObserved: this.globalOrderBrokenObserved,
      totalLag,
      partitions,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 6. Multi-Region Architecture Model (Lesson 94)
// ============================================================================

export type RegionNodeId = "us-east" | "eu-west" | "ap-southeast";

export interface RegionReplicaState {
  readonly regionId: RegionNodeId;
  readonly label: string;
  readonly role: "primary" | "replica" | "co_primary";
  readonly healthy: boolean;
  readonly dataVersion: number;
  readonly replicationLagMs: number;
  readonly writeOriginTag: string;
}

export class MultiRegionArchitectureModel {
  private topology: "active_passive" | "active_active" = "active_passive";
  private primaryRegion: RegionNodeId = "us-east";
  private replicationLagMs = 120;
  private versionSeq = 1;
  private conflictDetected = false;
  private failoverPerformed = false;
  private regionHealthy: Record<RegionNodeId, boolean> = {
    "us-east": true,
    "eu-west": true,
    "ap-southeast": true,
  };
  private regionVersions: Record<RegionNodeId, number> = {
    "us-east": 1,
    "eu-west": 1,
    "ap-southeast": 1,
  };
  private pendingWriteRegion: RegionNodeId | null = null;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.topology = "active_passive";
    this.primaryRegion = "us-east";
    this.replicationLagMs = 120;
    this.versionSeq = 1;
    this.conflictDetected = false;
    this.failoverPerformed = false;
    this.regionHealthy = { "us-east": true, "eu-west": true, "ap-southeast": true };
    this.regionVersions = { "us-east": 1, "eu-west": 1, "ap-southeast": 1 };
    this.pendingWriteRegion = null;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Multi-Region Topology ready (Active-Passive, Primary=US-East, async lag=120 ms)",
      "Local reads route geographically to the nearest healthy region; Active-Passive centralizes writes in 1 primary to avoid multi-master write conflicts.",
    );
  }

  public setTopology(topology: "active_passive" | "active_active"): void {
    this.topology = topology;
    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "info",
      `Switched topology to ${topology === "active_passive" ? "Active-Passive" : "Active-Active Multi-Primary"}`,
      topology === "active_active"
        ? "Every healthy region can now accept low-latency local writes, introducing async write-conflict risk!"
        : "Writes forward back to single primary; zero write-write conflicts at the cost of cross-region write RTT.",
    );
  }

  public routeGeoRead(userRegion: RegionNodeId): { readonly servedBy: RegionNodeId; readonly version: number; readonly stale: boolean; readonly latencyMs: number } {
    this.seq += 1;
    const healthyOrder: RegionNodeId[] = [userRegion, "us-east", "eu-west", "ap-southeast"];
    const servedBy = healthyOrder.find((r) => this.regionHealthy[r]) ?? userRegion;
    const localMatch = servedBy === userRegion;
    const latencyMs = localMatch ? 16 : 115;
    const servedVer = this.regionVersions[servedBy];
    const stale = servedVer < this.versionSeq;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      stale ? "warn" : "success",
      `Geo-Read from ${userRegion} -> routed to ${servedBy} (${latencyMs} ms, v${servedVer}${stale ? " STALE vs Primary v" + this.versionSeq : " FRESH"})`,
      stale
        ? "Async replication lag caused replica read to lag behind latest Primary commit (eventual consistency)."
        : localMatch
          ? "Geo-routing served fresh read locally at low edge latency."
          : "Local region down—Geo-DNS failed over read cleanly to healthy peer region.",
    );
    return { servedBy, version: servedVer, stale, latencyMs };
  }

  public writeFromRegion(userRegion: RegionNodeId): void {
    this.seq += 1;
    if (this.topology === "active_passive") {
      if (!this.regionHealthy[this.primaryRegion]) {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.seq * 20,
          "error",
          `WRITE FAILED: Primary ${this.primaryRegion} is DOWN! Trigger Regional Failover first.`,
          "Active-Passive rejects writes until a healthy standby replica is promoted to Primary.",
        );
        return;
      }
      this.versionSeq += 1;
      this.regionVersions[this.primaryRegion] = this.versionSeq;
      const rtt = userRegion === this.primaryRegion ? 18 : 135;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "info",
        `Write from ${userRegion} forwarded -> Primary ${this.primaryRegion} (v${this.versionSeq}, ${rtt} ms; replicas still v${this.regionVersions["eu-west"]})`,
        "Standby regions remain 1+ versions behind until async replication catches up.",
      );
      return;
    }

    // Active-Active local write
    if (!this.regionHealthy[userRegion]) return;
    if (this.pendingWriteRegion && this.pendingWriteRegion !== userRegion) {
      this.conflictDetected = true;
    }
    this.pendingWriteRegion = userRegion;
    this.versionSeq += 1;
    this.regionVersions[userRegion] = this.versionSeq;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      this.conflictDetected ? "error" : "warn",
      `Active-Active Local Write in ${userRegion} (v${this.versionSeq}, 18 ms)${this.conflictDetected ? " — WRITE-WRITE CONFLICT with un-replicated peer write!" : ""}`,
      "Concurrent local writes across regions during replication lag require CRDTs, LWW timestamps, or vector-clock conflict resolution.",
    );
  }

  public syncReplication(): void {
    this.seq += 1;
    for (const r of ["us-east", "eu-west", "ap-southeast"] as const) {
      if (this.regionHealthy[r]) {
        this.regionVersions[r] = this.versionSeq;
      }
    }
    this.pendingWriteRegion = null;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      `Async Replication synchronized all healthy regions to v${this.versionSeq} (after ${this.replicationLagMs} ms lag)`,
      "Replicas converge once async WAL replication stream drains across regions.",
    );
  }

  public togglePrimaryOutage(): void {
    this.seq += 1;
    const nextState = !this.regionHealthy[this.primaryRegion];
    this.regionHealthy[this.primaryRegion] = nextState;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      nextState ? "success" : "error",
      nextState
        ? `${this.primaryRegion} recovered healthy.`
        : `OUTAGE: Primary Region ${this.primaryRegion} became UNREACHABLE!`,
      nextState
        ? "Recovered region can catch up via WAL catch-up."
        : "Un-replicated Primary writes risk loss under async failover unless synchronous quorum was used.",
    );
  }

  public failoverPromote(newPrimary: RegionNodeId): void {
    this.seq += 1;
    if (!this.regionHealthy[newPrimary]) return;
    this.primaryRegion = newPrimary;
    this.failoverPerformed = true;
    const staleGap = this.versionSeq - this.regionVersions[newPrimary];
    this.regionVersions[newPrimary] = this.versionSeq;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      staleGap > 0 ? "warn" : "success",
      `Regional Failover promoted ${newPrimary} as new Primary (${staleGap} async version(s) reconciled/lost)`,
      "Geo-DNS health checks shift write traffic to the newly promoted Primary.",
    );
  }

  public getSnapshot() {
    const regions: RegionReplicaState[] = [
      { regionId: "us-east", label: "US-East (IAD)" },
      { regionId: "eu-west", label: "EU-West (FRA)" },
      { regionId: "ap-southeast", label: "AP-SE (SIN)" },
    ].map(({ regionId, label }) => {
      const r = regionId as RegionNodeId;
      return {
        regionId: r,
        label,
        role:
          this.topology === "active_active"
            ? "co_primary"
            : r === this.primaryRegion
              ? "primary"
              : "replica",
        healthy: this.regionHealthy[r],
        dataVersion: this.regionVersions[r],
        replicationLagMs: r === this.primaryRegion ? 0 : this.replicationLagMs,
        writeOriginTag: this.topology === "active_active" || r === this.primaryRegion ? "RW" : "RO",
      };
    });

    return {
      topology: this.topology,
      primaryRegion: this.primaryRegion,
      latestVersion: this.versionSeq,
      conflictDetected: this.conflictDetected,
      failoverPerformed: this.failoverPerformed,
      regions,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 7. Disaster Recovery, RPO & RTO Model (Lesson 95)
// ============================================================================

export type DrTierId = "backup_restore" | "pilot_light" | "warm_standby" | "active_active";

export interface DrTierSpec {
  readonly id: DrTierId;
  readonly label: string;
  readonly typicalRpoMin: number;
  readonly typicalRtoMin: number;
  readonly relativeCostX: number;
  readonly summary: string;
}

export const DR_TIERS: Readonly<Record<DrTierId, DrTierSpec>> = {
  backup_restore: {
    id: "backup_restore",
    label: "Backup & Restore",
    typicalRpoMin: 60,
    typicalRtoMin: 240,
    relativeCostX: 1,
    summary: "Periodic snapshots to cross-region object storage; cold spin-up after outage.",
  },
  pilot_light: {
    id: "pilot_light",
    label: "Pilot Light",
    typicalRpoMin: 5,
    typicalRtoMin: 45,
    relativeCostX: 2.5,
    summary: "Core DB replicates continuously; stateless compute scales up only during disaster.",
  },
  warm_standby: {
    id: "warm_standby",
    label: "Warm Standby",
    typicalRpoMin: 1,
    typicalRtoMin: 10,
    relativeCostX: 5,
    summary: "Scaled-down live app + continuous replica ready to scale up & flip DNS fast.",
  },
  active_active: {
    id: "active_active",
    label: "Multi-Site Active-Active",
    typicalRpoMin: 0,
    typicalRtoMin: 0.5,
    relativeCostX: 10,
    summary: "All regions actively serve production load synchronously/near-sync.",
  },
};

export class DisasterRecoveryModel {
  private selectedTier: DrTierId = "backup_restore";
  private targetRpoMin = 5;
  private targetRtoMin = 15;
  private disasterSimulated = false;
  private observedDataLossMin = 0;
  private observedRecoveryTimeMin = 0;
  private recoveredWithinBudget = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.selectedTier = "backup_restore";
    this.targetRpoMin = 5;
    this.targetRtoMin = 15;
    this.disasterSimulated = false;
    this.observedDataLossMin = 0;
    this.observedRecoveryTimeMin = 0;
    this.recoveredWithinBudget = false;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "DR Drill Planner ready (Business Target: RPO <= 5 min data loss, RTO <= 15 min downtime)",
      "RPO measures acceptable data loss in TIME; RTO measures target service restoration duration.",
    );
  }

  public setTier(tier: DrTierId): void {
    this.selectedTier = tier;
  }

  public setTargets(targetRpoMin: number, targetRtoMin: number): void {
    this.targetRpoMin = Math.max(0, targetRpoMin);
    this.targetRtoMin = Math.max(1, targetRtoMin);
  }

  public runDisasterDrill(): { readonly meetsRpo: boolean; readonly meetsRto: boolean } {
    this.seq += 1;
    const spec = DR_TIERS[this.selectedTier];
    this.disasterSimulated = true;
    this.observedDataLossMin = spec.typicalRpoMin;
    this.observedRecoveryTimeMin = spec.typicalRtoMin;
    const meetsRpo = this.observedDataLossMin <= this.targetRpoMin;
    const meetsRto = this.observedRecoveryTimeMin <= this.targetRtoMin;
    if (meetsRpo && meetsRto) {
      this.recoveredWithinBudget = true;
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      meetsRpo && meetsRto ? "success" : "error",
      `${spec.label} Drill: Lost ${this.observedDataLossMin} min of transactions (RPO) · Restored in ${this.observedRecoveryTimeMin} min (RTO) · Cost ${spec.relativeCostX}x`,
      meetsRpo && meetsRto
        ? `Met business SLO (RPO <= ${this.targetRpoMin}m, RTO <= ${this.targetRtoMin}m) at ${spec.relativeCostX}x infrastructure multiplier.`
        : `SLA BREACHED under ${spec.label}: upgrade DR tier or relax RPO/RTO target to fit cost budget.`,
    );
    return { meetsRpo, meetsRto };
  }

  public getSnapshot() {
    const spec = DR_TIERS[this.selectedTier];
    return {
      selectedTier: this.selectedTier,
      spec,
      targetRpoMin: this.targetRpoMin,
      targetRtoMin: this.targetRtoMin,
      disasterSimulated: this.disasterSimulated,
      observedDataLossMin: this.observedDataLossMin,
      observedRecoveryTimeMin: this.observedRecoveryTimeMin,
      meetsRpo: spec.typicalRpoMin <= this.targetRpoMin,
      meetsRto: spec.typicalRtoMin <= this.targetRtoMin,
      recoveredWithinBudget: this.recoveredWithinBudget,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 8. Multi-Tenancy & Tenant Isolation Model (Lesson 96)
// ============================================================================

export type TenancyDataModel = "pool_rls" | "bridge_schema" | "silo_db";

export class MultiTenancyIsolationModel {
  private dataModel: TenancyDataModel = "pool_rls";
  private rlsBoundaryEnabled = false;
  private noisyNeighborMitigated = false;
  private tenantARps = 40;
  private tenantBRps = 35;
  private tenantBP99Ms = 24;
  private tenantBErrorPct = 0;
  private crossTenantLeakObserved = false;
  private noisyNeighborObserved = false;
  private mitigationVerified = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.dataModel = "pool_rls";
    this.rlsBoundaryEnabled = false;
    this.noisyNeighborMitigated = false;
    this.tenantARps = 40;
    this.tenantBRps = 35;
    this.recomputeContention();
    this.crossTenantLeakObserved = false;
    this.noisyNeighborObserved = false;
    this.mitigationVerified = false;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Multi-Tenant SaaS Cluster initialized (Pool RLS mode, total shared DB connections = 100)",
      "Multi-tenancy requires three separate boundaries: data partitioning, authorization scoping, and noisy-neighbor compute/queue quotas.",
    );
  }

  private recomputeContention(): void {
    // Pool shares 100 capacity units; Silo gives dedicated capacity per tenant; Mitigation enforces per-tenant cap (50%)
    if (this.dataModel === "silo_db" || this.noisyNeighborMitigated) {
      this.tenantBP99Ms = 24 + Math.round(this.tenantBRps * 0.2);
      this.tenantBErrorPct = 0;
      return;
    }
    const combinedLoad = this.tenantARps + this.tenantBRps;
    if (combinedLoad <= 90) {
      this.tenantBP99Ms = 28;
      this.tenantBErrorPct = 0;
    } else {
      const overload = combinedLoad - 90;
      this.tenantBP99Ms = Math.min(2500, 45 + overload * 6);
      this.tenantBErrorPct = Math.min(45, Math.round(overload * 0.14));
      this.noisyNeighborObserved = true;
    }
  }

  public configure(
    patch: Partial<{
      readonly dataModel: TenancyDataModel;
      readonly rlsBoundaryEnabled: boolean;
      readonly noisyNeighborMitigated: boolean;
      readonly tenantARps: number;
    }>,
  ): void {
    if (patch.dataModel !== undefined) this.dataModel = patch.dataModel;
    if (patch.rlsBoundaryEnabled !== undefined) this.rlsBoundaryEnabled = patch.rlsBoundaryEnabled;
    if (patch.noisyNeighborMitigated !== undefined) this.noisyNeighborMitigated = patch.noisyNeighborMitigated;
    if (patch.tenantARps !== undefined) this.tenantARps = patch.tenantARps;
    this.recomputeContention();

    if (
      this.noisyNeighborObserved &&
      (this.rlsBoundaryEnabled || this.dataModel === "silo_db") &&
      this.tenantBErrorPct === 0 &&
      this.tenantARps >= 200
    ) {
      this.mitigationVerified = true;
    }

    this.seq += 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      this.tenantBErrorPct > 0 ? "error" : "info",
      `Tenant A=${this.tenantARps} RPS · Model=${this.dataModel} · Quota/Bulkhead=${this.noisyNeighborMitigated ? "ON" : "OFF"} -> Tenant B p99=${this.tenantBP99Ms}ms (${this.tenantBErrorPct}% err)`,
      this.tenantBErrorPct > 0
        ? "NOISY NEIGHBOR: Tenant A burst starved shared DB pool/workers, degrading innocent Tenant B!"
        : "Tenant B SLA stays protected under dedicated quotas/silos.",
    );
  }

  public attemptCrossTenantQuery(): { readonly leakedRows: number; readonly blocked: boolean } {
    this.seq += 1;
    // Silo DB physically cannot share tables across tenants; Pool/Bridge require strict RLS / schema scoping
    const enforced = this.dataModel === "silo_db" || this.rlsBoundaryEnabled;
    if (!enforced) {
      this.crossTenantLeakObserved = true;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "error",
        "BOLA / CROSS-TENANT LEAK: Query from Tenant A lacking WHERE tenant_id / RLS returned 12 Tenant B invoice rows!",
        "Never trust client-supplied `tenant_id` headers or app WHERE clauses alone; enforce DB Row-Level Security (RLS).",
      );
      return { leakedRows: 12, blocked: false };
    }

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      `Authorization & Data Boundary BLOCKED cross-tenant read (${this.dataModel === "silo_db" ? "physical DB Silo" : "PostgreSQL RLS policy"})`,
      "Tenant A receives 0 rows for Tenant B records even if an application query omits a manual filter.",
    );
    if (this.noisyNeighborObserved && this.tenantBErrorPct === 0 && this.tenantARps >= 200) {
      this.mitigationVerified = true;
    }
    return { leakedRows: 0, blocked: true };
  }

  public getSnapshot() {
    return {
      dataModel: this.dataModel,
      rlsBoundaryEnabled: this.rlsBoundaryEnabled,
      noisyNeighborMitigated: this.noisyNeighborMitigated,
      tenantARps: this.tenantARps,
      tenantBRps: this.tenantBRps,
      tenantBP99Ms: this.tenantBP99Ms,
      tenantBErrorPct: this.tenantBErrorPct,
      crossTenantLeakObserved: this.crossTenantLeakObserved,
      noisyNeighborObserved: this.noisyNeighborObserved,
      mitigationVerified: this.mitigationVerified,
      logs: this.logs,
    };
  }
}
