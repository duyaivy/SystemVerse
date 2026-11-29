import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_12_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 89. CDN and Edge Caching
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-89-cdn-and-edge-caching",
    slug: "cdn-and-edge-caching",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 89,
    order: 1,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t1-02-dns-resolution", "t3-22-ttl-and-cache-invalidation", "t3-24-cache-stampede-and-penetration"],
    tags: ["cdn", "edge-caching", "ttl", "invalidation", "origin-shield", "http-caching"],
    title: "CDN and Edge Caching",
    subtitle: "Anycast PoPs, cache hits vs misses, TTL expiration, purge invalidation, and Origin Shield collapse",
    summary:
      "Serve global users from nearby Edge PoPs in ~12–18 ms, diagnose TTL expiration and stale asset deployments, and collapse multi-region origin misses through an Origin Shield tier.",
    learningObjectives: [
      "Distinguish CDN cache hits, cold misses, TTL-expired misses, and Origin Shield hits along with their latency and origin-load profiles.",
      "Explain why HTTP `Cache-Control` TTL creates a freshness vs origin-offload trade-off, and compare active purge invalidation against content-hashed filenames.",
      "Analyze how a tiered Origin Shield prevents a global thundering herd of edge misses from saturating the origin server.",
    ],
    theorySections: [
      {
        id: "cdn-edge-pop-lifecycle",
        heading: "How Regional Edge PoPs Serve Hits, Handle Misses & Honor TTL",
        summary:
          "Moving static and cacheable responses closer to users turns cross-ocean RTTs (110–200 ms) into ~15 ms local hits while shedding 90%+ of origin bandwidth.",
        body: "When a browser resolves a CDN-fronted domain via **Anycast BGP** or Geo-DNS, it connects to the nearest **Edge Point of Presence (PoP)**. On a **Cache HIT** where `now < expiresAtSec`, the PoP responds immediately in `rttToUserMs` (~12–18 ms) with **zero origin traffic**. On a cold **Cache MISS** or after **TTL Expiration** (`now >= expiresAtSec`), the Edge PoP fetches from Origin (`rttToUser + rttToOrigin`), caches the response for `TTL` seconds, and returns it. Long TTLs (`max-age=31536000, immutable`) maximize hit ratio, while short TTLs (`max-age=30`) keep mutable content fresher at the cost of higher origin revalidation load.",
        keyPoints: [
          "Cache-Control directives: `public`, `max-age` (browser + shared TTL), `s-maxage` (CDN override), and `stale-while-revalidate`.",
          "Versioned immutable filenames (`app.9d2c1.js`) allow 1-year TTLs with instant updates by updating the HTML reference.",
          "Without cache versioning, publishing Origin v2 leaves Edge PoPs serving stale v1 until TTL expiry or explicit Cache Purge.",
        ],
      },
      {
        id: "cdn-invalidation-and-origin-shield",
        heading: "Cache Purge Storms, Stampedes & Tiered Origin Shield",
        summary:
          "Global invalidation clears stale edge entries across dozens of PoPs—and Origin Shield collapses those simultaneous misses into a single origin fetch.",
        body: "Suppose your CDN operates 200 global PoPs and you trigger an emergency **Cache Purge** or deploy an asset with short TTL. Every PoP that receives its next request becomes a simultaneous **MISS**—potentially sending 200 concurrent heavyweight requests straight to your origin database or bucket! Adding an **Origin Shield** (a designated mid-tier cache PoP sitting near your origin) intercepts misses from all regional PoPs. The first region (`us-east`) misses both Edge and Shield and hits Origin once; subsequent misses from `eu-west` and `ap-southeast` hit the Origin Shield cache (**Shield HIT**) without ever touching Origin.",
        keyPoints: [
          "Purge invalidation takes propagation time across hundreds of edge PoPs and immediately resets regional hit ratios to 0%.",
          "Always pair Origin Shield + request collapsing (singleflight) when caching expensive dynamic SSR fragments or large media chunks.",
          "In interviews, explain how `Vary` headers (e.g., `Vary: Accept-Encoding`) fragment cache keys and why high-cardinality `Vary: User-Agent` destroys hit ratios.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "cdn-edge-caching",
      stepLabels: [
        "Trigger regional MISS then local Edge HIT",
        "Advance clock past TTL and observe EXPIRED_MISS",
        "Deploy Origin v2 and run explicit Purge",
        "Compare Origin Requests with Origin Shield ON",
      ],
      challengeTargetSummary:
        "Record at least 1 Edge Cache HIT AND enable Origin Shield to observe at least 1 Shield HIT across regions.",
      challengeValidationKey: "cdn-hit-and-shield",
    },
    guidedSteps: [
      {
        id: "cdn-step-1",
        title: "Compare Cold Miss vs Warm Edge Hit",
        instruction:
          "Click `Fetch from us-east` twice on `/hero.webp` with Origin Shield OFF.",
        recommendedAction: "Click `Fetch from us-east` twice.",
        observationPrompt:
          "Request #1 is a `MISS` (Origin fetch, ~47 ms); Request #2 is a `HIT` (12 ms, `Origin Requests` stays at 1).",
      },
      {
        id: "cdn-step-2",
        title: "Observe Stale Origin Deploy & Global Purge",
        instruction:
          "Click `Deploy Origin v2`, fetch from `us-east`, then click `Purge /hero.webp` and fetch again.",
        recommendedAction: "Click `Deploy Origin v2`, fetch `us-east`, then `Purge /hero.webp`.",
        observationPrompt:
          "Before purge, `us-east` keeps serving cached `v1`. After purge, all PoPs become `COLD` and the next fetch pulls `v2`.",
      },
      {
        id: "cdn-step-3",
        title: "Collapse Multi-Region Misses with Origin Shield",
        instruction:
          "Toggle `Origin Shield: ON`, fetch `/app.v1.js` from `us-east`, then fetch the same asset from `eu-west` and `ap-southeast`.",
        recommendedAction: "Enable `Origin Shield`, select `/app.v1.js`, fetch `us-east`, then `eu-west`.",
        observationPrompt:
          "`eu-west` records `SHIELD_HIT`—saving Origin from duplicate cold fetches!",
      },
    ],
    experiments: [
      {
        id: "cdn-exp-ttl-expiration",
        title: "TTL Expiration Cycle",
        hypothesis:
          "Setting TTL to `20s` and clicking `+35s` marks cached PoP entries `EXPIRED`, forcing an `EXPIRED_MISS` on the next user request.",
        controlsToAdjust: ["Toggle TTL (20s)", "Fetch from eu-west", "+35s", "Fetch from eu-west"],
        expectedObservation:
          "PoP badge transitions `HIT v1` -> `EXPIRED`, and next fetch triggers an Origin re-fetch.",
        takeaway:
          "TTL determines the upper bound on how long stale unversioned content can linger at the edge.",
      },
      {
        id: "cdn-exp-shield-off-vs-on",
        title: "Origin Load Without vs With Origin Shield",
        hypothesis:
          "Fetching a cold asset from all 3 regions causes 3 Origin requests when Shield is OFF, vs only 1 Origin request + 2 Shield hits when Shield is ON.",
        controlsToAdjust: ["Purge asset", "Compare Shield OFF vs Shield ON across all 3 PoPs"],
        expectedObservation:
          "Origin Shield cuts cross-region cold-miss origin traffic by 66% in a 3-PoP topology (and >95% at 100+ PoPs).",
        takeaway:
          "Mid-tier Origin Shielding absorbs global cold starts and post-purge storms cleanly.",
      },
    ],
    failureScenarios: [
      {
        id: "cdn-fail-purge-stampede",
        title: "Post-Purge Origin Meltdown (Cache Stampede)",
        trigger: "Team runs a wildcard purge `/*` during peak traffic with Origin Shield and request collapsing disabled.",
        impact: "All 200 Edge PoPs simultaneously miss cache and flood Origin with unthrottled requests, cascading into Origin 502/504 outages.",
        mitigation: "Prefer immutable versioned URLs over wildcard purges, enable Origin Shield + singleflight collapsing, and honor `stale-while-revalidate`.",
      },
      {
        id: "cdn-fail-personalized-cache-leak",
        title: "Accidental Public Caching of Private User Responses",
        trigger: "Origin sets `Cache-Control: public, max-age=300` on `/api/me` without excluding `Cookie` or partitioning the cache key.",
        impact: "Edge PoP serves User A's private account response as a Cache HIT to User B (cross-user data breach).",
        mitigation: "Always return `Cache-Control: private, no-store` on authenticated/user-specific endpoints and strip `Set-Cookie` on public CDN assets.",
      },
    ],
    challenge: {
      id: "cdn-challenge",
      title: "Prove Edge Offload and Origin Shield Collapse",
      prompt:
        "Serve at least 1 local Edge Cache HIT, then turn ON Origin Shield and record at least 1 Shield HIT from another region.",
      hints: [
        "1) Fetch any asset twice from the same region to increment `Edge Hit Ratio` (`totalHits >= 1`).",
        "2) Toggle `Origin Shield: ON`, warm one region on a fresh or purged asset, then fetch from a second cold region.",
      ],
      successMessage:
        "Verified! Regional Edge HITs serve users locally while Origin Shield prevents duplicate cross-region Origin fetches.",
    },
    nodeExplanations: [
      {
        nodeId: "edge-pop",
        label: "Regional Edge PoP",
        role: "Terminates TLS near users and caches HTTP responses locally by cache key + TTL.",
        healthyBehavior: "Absorbs repeat traffic in ~12–18 ms with zero origin requests.",
        failureMode: "Cold cache after purge or high-cardinality `Vary` keys drop hit ratio and spike tail latency.",
        tuningTip: "Maximize hit ratio using content-hashed static filenames and `max-age=31536000, immutable`.",
      },
      {
        nodeId: "origin-shield",
        label: "Origin Shield Tier",
        role: "Mid-tier centralized cache positioned close to Origin to consolidate global PoP misses.",
        healthyBehavior: "Collapses N regional PoP cold misses into 1 origin fetch.",
        failureMode: "When disabled, global cache purges hit Origin once per edge location.",
        tuningTip: "Place the Origin Shield in the cloud region nearest your primary Origin bucket or cluster.",
      },
    ],
    quiz: [
      {
        id: "cdn-q1",
        conceptTag: "cache-hit-vs-miss",
        question: "Why does an Edge PoP still serve v1 after Origin deploys a brand-new `hero.webp` v2 at the exact same URL?",
        options: [
          {
            id: "a",
            text: "The Edge PoP does not poll Origin before its local TTL expires (`now < expiresAtSec`), so it serves cached v1 until TTL expiration or explicit Cache Purge.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "DNS caches image bytes inside A records.",
            whyWrong: "DNS resolves hostnames to IPs, not HTTP image bodies.",
          },
          {
            id: "c",
            text: "HTTPS forbids updating cached images.",
            whyWrong: "HTTPS encrypts transport; caching freshness follows `Cache-Control` and purges.",
          },
          {
            id: "d",
            text: "Anycast routes v2 packets into a black hole.",
            whyWrong: "Anycast routes to the nearest PoP, which checks its local cache.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Edge caches obey `Cache-Control` TTLs rather than checking Origin on every read; use versioned URLs (`hero.v2.webp`) or explicit purge APIs.",
      },
      {
        id: "cdn-q2",
        conceptTag: "origin-shield",
        question: "What problem does a CDN Origin Shield primarily solve?",
        options: [
          {
            id: "a",
            text: "Collapses concurrent cache misses across dozens of regional Edge PoPs into a single fetch against Origin.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Replaces PostgreSQL ACID transactions.",
            whyWrong: "CDNs are read caches, not transactional OLTP engines.",
          },
          {
            id: "c",
            text: "Compiles JavaScript bundles inside BGP routers.",
            whyWrong: "BGP handles IP routing, not JS compilation.",
          },
          {
            id: "d",
            text: "Eliminates TLS certificates on the browser side.",
            whyWrong: "TLS still terminates at the Edge PoP.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Origin Shield adds a shared mid-tier cache layer so only the first regional miss hits Origin while other PoPs get Shield HITs.",
      },
      {
        id: "cdn-q3",
        conceptTag: "versioned-urls",
        question: "What is the safest way to ship an instant JS/CSS update globally without triggering a global wildcard purge storm?",
        options: [
          {
            id: "a",
            text: "Emit content-hashed filenames (`bundle.8f3a2.js`) with a long `immutable` TTL and deploy HTML with short/revalidated caching.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Set `Cache-Control: no-store` on all images, CSS, and JS files permanently.",
            whyWrong: "Disabling caching eliminates CDN bandwidth and latency benefits.",
          },
          {
            id: "c",
            text: "Ask every user to clear browser cookies.",
            whyWrong: "Browser cookies do not invalidate shared Edge PoPs.",
          },
          {
            id: "d",
            text: "Purge `/*` every 5 seconds.",
            whyWrong: "Frequent wildcard purges hammer Origin continuously.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Content-addressed asset URLs give instant cache-busted cutovers on new deploys while keeping 99%+ edge hit ratios on old and new hashes.",
      },
      {
        id: "cdn-q4",
        conceptTag: "private-data-safety",
        question: "Which `Cache-Control` header MUST authenticated user profile API responses (`/api/me`) return when behind a CDN?",
        options: [
          {
            id: "a",
            text: "`Cache-Control: private, no-store` (or `private`) so shared Edge PoPs never cache one user's data for another user.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`Cache-Control: public, max-age=86400`.",
            whyWrong: "`public` authorizes shared Edge caches to serve one user's response to everyone else!",
          },
          {
            id: "c",
            text: "`Cache-Control: immutable` only.",
            whyWrong: "Without `private, no-store`, shared proxies may cache and leak user data.",
          },
          {
            id: "d",
            text: "Omit all headers and rely on query parameter randomization.",
            whyWrong: "Explicit `private, no-store` is required by HTTP caching specs for sensitive data.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 9111 specifies `private` (single user's browser only) and `no-store` (do not store anywhere) to protect personalized payloads from shared-cache leaks.",
      },
      {
        id: "cdn-q5",
        conceptTag: "stale-while-revalidate",
        question: "How does `Cache-Control: max-age=60, stale-while-revalidate=300` improve user tail latency?",
        options: [
          {
            id: "a",
            text: "For 300s after TTL expiry, the CDN immediately serves the stale cached copy to the user while refreshing from Origin asynchronously in the background.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It permanently freezes the response for 300 days.",
            whyWrong: "Values are in seconds and refresh asynchronously on first stale read.",
          },
          {
            id: "c",
            text: "It forces Origin to push diffs over WebSockets.",
            whyWrong: "Revalidation uses asynchronous HTTP origin fetches.",
          },
          {
            id: "d",
            text: "It disables TCP congestion control.",
            whyWrong: "Unrelated to transport layer congestion control.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Stale-while-revalidate hides Origin fetch latency from users during routine TTL expirations.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloudflare / CloudFront / Fastly Global Delivery",
        scenario:
          "Serves static Next.js build chunks (`/_next/static/*`) from 300+ Anycast PoPs with `immutable` long TTLs backed by regional Origin Shield caches.",
        whyItFits:
          "Slashes global asset TTFB to tens of milliseconds and shields S3/origin egress budgets.",
      },
      {
        system: "HLS/DASH Video Streaming Segments",
        scenario:
          "Live video chunks (`.ts`/`.m4s`) flow through tiered Edge PoPs -> Origin Shield -> Origin Packager so 1M concurrent viewers don't overload packagers.",
        whyItFits:
          "Video segments are immutable once written and benefit massively from Origin Shield collapsing.",
      },
    ],
    tradeOffs: {
      pros: [
        "Dramatically reduces user latency via geographic proximity and offloads 85–99% of origin bandwidth/compute.",
        "Absorbs DDoS floods and viral traffic spikes at the network perimeter before reaching backend origin clusters.",
      ],
      cons: [
        "Cache invalidation propagation lags across global PoPs unless content-hashed URLs are used.",
        "Misconfigured `Cache-Control` or cookie cache keys risk cross-user data leaks or hit-ratio collapse.",
      ],
      useWhen:
        "Serving static assets, media segments, public catalog pages, or safely cacheable public API responses to geographically distributed users.",
      avoidWhen:
        "Never share-cache unpartitioned private/user-specific data or responses requiring instant transactional consistency.",
    },
    commonMisconceptions: [
      {
        misconception: "Purging a CDN cache is zero-cost and instantaneous at all times.",
        reality: "Large purges trigger simultaneous cold misses across global PoPs (origin stampedes) unless mitigated by Origin Shield or request collapsing.",
      },
      {
        misconception: "A CDN automatically speeds up uncacheable personalized `POST` writes and private API mutations.",
        reality: "Uncacheable requests must still traverse to Origin; CDNs only help those slightly via persistent edge-to-origin TLS pooling.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates 3 deterministic Edge PoPs (`us-east`, `eu-west`, `ap-southeast`) with fixed user/origin RTT values and discrete clock advances.",
        "Assumes single-key lookup and optional 1-hop Origin Shield cache.",
      ],
      limitations: [
        "Does not model BGP Anycast route flaps, `Vary` header key explosion, byte-range video caching, or async `stale-while-revalidate` background workers.",
        "Latency numbers are fixed illustrative millisecond totals, not real packet measurements.",
      ],
      disclaimer:
        "Deterministic educational CDN simulator modeled on RFC 9111 caching semantics.",
    },
    keyTakeaways: [
      "Edge HITs avoid Origin completely; MISSes and expired TTLs fall back to Origin (or Origin Shield if configured).",
      "Content-hashed immutable URLs beat manual global purges for code deployments.",
      "Always pair `private, no-store` with user-specific data so shared PoPs never leak cross-user responses.",
    ],
    glossaryTermIds: ["cdn-edge-cache", "cache-hit-ratio", "cache-stampede"],
    references: [
      {
        id: "ref-rfc-9111",
        title: "RFC 9111: HTTP Caching",
        source: "IETF",
        url: "https://datatracker.ietf.org/doc/html/rfc9111",
        kind: "rfc",
        note: "Authoritative standard defining `Cache-Control`, freshness lifetime, validation, and shared vs private caches.",
      },
      {
        id: "ref-cloudflare-origin-shield",
        title: "Cloudflare Cache Architecture: Tiered Cache & Origin Shield",
        source: "Cloudflare Docs",
        url: "https://developers.cloudflare.com/cache/how-to/tiered-cache/",
        kind: "documentation",
        note: "Explains how upper-tier shielding reduces origin connections on edge misses.",
      },
    ],
  },

  // =========================================================================
  // 90. Object Storage and Multipart Upload
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-90-object-storage-and-multipart-upload",
    slug: "object-storage-and-multipart-upload",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 90,
    order: 2,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t1-05-http-request-lifecycle", "t8-63-idempotency"],
    tags: ["object-storage", "s3", "multipart-upload", "flat-namespace", "immutability"],
    title: "Object Storage and Multipart Upload",
    subtitle: "Why flat key-value object stores are NOT POSIX filesystems, parallel chunks, and atomic commit",
    summary:
      "Distinguish flat immutable HTTP object stores from POSIX filesystems, stage parallel multipart parts safely across transient drops, and atomically commit multi-GB uploads via ETag manifests.",
    learningObjectives: [
      "Explain why Object Storage (S3, GCS, R2) is a flat key-value namespace with immutable versions rather than a hierarchical POSIX filesystem.",
      "Trace the 3-phase Multipart Upload protocol (`Initiate`, parallel `UploadPart` with isolated retries, atomic `CompleteMultipartUpload`) and why readers never see partial objects.",
      "Contrast pre-signed direct-to-bucket uploads against proxying gigabytes of binary bytes through application servers.",
    ],
    theorySections: [
      {
        id: "obj-flat-not-posix",
        heading: "Object Storage Is NOT a POSIX Filesystem",
        summary:
          "Keys like `videos/2026/intro.mp4` are flat strings, not folders—and you cannot open, seek, append, or atomically `mv` 10,000 files like local disk.",
        body: "Beginners often mistake an S3 bucket for a giant mounted hard drive. In reality, **Object Storage** exposes HTTP `GET`/`PUT`/`DELETE` APIs over a **flat key-value namespace** (`bucket + full_key -> opaque bytes + metadata`). When you inspect `videos/intro.mp4`, the `/` is just a UTF-8 character in the key used by UI consoles to *simulate* folders. Crucially, objects are **immutable**: you cannot `open()` an object, `lseek()` to byte 50MB, and overwrite 4KB in place—any edit replaces the whole object (creating a new version if versioning is enabled). Likewise, renaming a prefix of 50,000 objects requires 50,000 copy+delete operations rather than an O(1) POSIX `rename()` pointer swap.",
        keyPoints: [
          "POSIX filesystems support low-latency random byte writes, locks, and O(1) directory renames (`mv`).",
          "Object storage optimizes massive horizontal capacity, 11-nines durability via erasure coding/multi-AZ replication, and high aggregate HTTP throughput.",
          "Modern Amazon S3 provides strong read-after-write consistency for both new PUTs and overwrites/DELETEs.",
        ],
      },
      {
        id: "obj-multipart-protocol",
        heading: "Multipart Upload & Direct Pre-Signed Client Transfers",
        summary:
          "Splitting multi-GB payloads into 5MB–5GB parts enables parallel bandwidth, isolated single-part retries, and atomic visibility on completion.",
        body: "Sending a 10 GB backup over a single monolithic HTTP `PUT` request is fragile: a Wi-Fi hiccup at 98% wastes 9.8 GB and forces a full restart from byte 0. **Multipart Upload** solves this in 3 steps: (1) **CreateMultipartUpload** returns an `UploadId`; readers calling `GET` still see nothing (or the previous version). (2) Client uploads parts (`PartNumber=1..N`) concurrently in parallel—often directly using time-limited **Pre-Signed URLs** so API servers never bottleneck on bytes. If Part #3 fails, **only Part #3 is retried**. (3) **CompleteMultipartUpload** submits the ordered list of `(PartNumber, ETag)` and atomically stitches them into a visible immutable object. Uncompleted aborted uploads leave hidden billable parts unless cleaned up via lifecycle rules!",
        keyPoints: [
          "Part numbers can upload out of order and in parallel, saturating client uplink bandwidth.",
          "Always configure Bucket Lifecycle rules (`AbortIncompleteMultipartUpload` after 7 days) so abandoned failed uploads don't quietly accumulate storage bills.",
          "Never stream gigabyte user uploads through your Next.js/Express pod RAM—issue short-lived Pre-Signed Upload URLs.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "object-storage-multipart",
      stepLabels: [
        "Initiate 4-part Multipart Upload",
        "Simulate network Drop on Part #2",
        "Retry ONLY Part #2 & finish remaining parts",
        "Commit atomically via CompleteMultipartUpload",
      ],
      challengeTargetSummary:
        "Simulate dropping at least 1 multipart part, retry only the failed part, and atomically commit the upload with CompleteMultipartUpload.",
      challengeValidationKey: "obj-multipart-recovery",
    },
    guidedSteps: [
      {
        id: "obj-step-1",
        title: "Stage Parallel Parts (Invisible to GET Readers)",
        instruction:
          "Click `Initiate 4-Part Upload` and upload Part #1 cleanly.",
        recommendedAction: "Click `Initiate 4-Part Upload`, then `Upload` on Part #1.",
        observationPrompt:
          "Notice `Committed Readable Objects` on the right still does NOT show `backups/dump-4gb.tar.zst`.",
      },
      {
        id: "obj-step-2",
        title: "Simulate Network Failure on a Single Part",
        instruction:
          "Click `Drop` on Part #2, then retry `CompleteMultipartUpload` early.",
        recommendedAction: "Click `Drop` on Part #2, then click `CompleteMultipartUpload`.",
        observationPrompt:
          "Commit is cleanly rejected while Part #1's upload stays intact—no need to re-upload Part #1!",
      },
      {
        id: "obj-step-3",
        title: "Retry Failed Part & Commit Atomically",
        instruction:
          "Click `Upload` on Part #2, upload Parts #3 and #4, then click `CompleteMultipartUpload`.",
        recommendedAction: "Upload Part #2, #3, #4, then click `CompleteMultipartUpload`.",
        observationPrompt:
          "The full 1024 MB object appears atomically in `Committed Readable Objects` with strong read-after-write availability.",
      },
    ],
    experiments: [
      {
        id: "obj-exp-incomplete-rejection",
        title: "Atomicity Guard Prevents Corrupt Partial Objects",
        hypothesis:
          "Calling `CompleteMultipartUpload` when any part is `pending` or `failed` fails safely without exposing half-written bytes.",
        controlsToAdjust: ["Initiate upload", "Upload Part #1 only", "Click CompleteMultipartUpload"],
        expectedObservation:
          "Bucket readers never observe corrupted 256 MB truncated objects.",
        takeaway:
          "Explicit manifest completion enforces all-or-nothing object visibility.",
      },
      {
        id: "obj-exp-overwrite-version",
        title: "Immutability Under Same-Key Overwrite",
        hypothesis:
          "Uploading `videos/intro.mp4` again through multipart commit replaces it with a brand-new immutable version (`v2`) and distinct `etag` rather than mutating bytes in place.",
        controlsToAdjust: ["Change object key input to `videos/intro.mp4`", "Initiate, upload all 4 parts, Complete"],
        expectedObservation:
          "Object moves atomically from `v1` (40 MB) to `v2` (1024 MB) without partial intermediate reads.",
        takeaway:
          "Whole-object version swaps avoid partial-write torn-read anomalies.",
      },
    ],
    failureScenarios: [
      {
        id: "obj-fail-orphaned-parts",
        title: "Silent Storage Bill Explosion from Abandoned Multipart Parts",
        trigger: "Mobile/web clients crash mid-upload after uploading 4 GB of parts without calling `AbortMultipartUpload`.",
        impact: "Hidden uncompleted parts remain stored invisibly in the bucket indefinitely, silently costing terabytes of monthly storage.",
        mitigation: "Set a mandatory bucket Lifecycle Policy (`AbortIncompleteMultipartUpload` after 1–7 days).",
      },
      {
        id: "obj-fail-posix-mount-anti-pattern",
        title: "Running SQLite or Git Append Workloads Directly on FUSE-Mounted S3",
        trigger: "Team mounts an S3 bucket via FUSE and runs random-write databases expecting POSIX `flock()` and in-place 4KB page edits.",
        impact: "Every 4KB write triggers full-object re-upload, throughput collapses, and missing cross-node file locks corrupt data.",
        mitigation: "Use block storage (EBS/NVMe) or managed databases for random writes; reserve Object Storage for immutable blobs, backups, and Parquet lakehouse files.",
      },
    ],
    challenge: {
      id: "obj-challenge",
      title: "Recover a Failed Part Without Restarting From Byte 0",
      prompt:
        "Initiate a multipart upload, simulate dropping one part, re-upload that dropped part individually, upload all other parts, and commit.",
      hints: [
        "1) Click `Initiate 4-Part Upload`.",
        "2) Click `Drop` on any part (e.g. Part #2), then click `Upload` on that same part.",
        "3) Upload the remaining parts and click `CompleteMultipartUpload`.",
      ],
      successMessage:
        "Multipart recovery complete! Transient failures only retried the affected chunk and readers saw the object atomically upon commit.",
    },
    nodeExplanations: [
      {
        nodeId: "multipart-staging",
        label: "Multipart Staging Buffer",
        role: "Holds individual uploaded parts indexed by `(UploadId, PartNumber, ETag)` prior to commit.",
        healthyBehavior: "Allows independent parallel uploads and single-part retries without exposing incomplete data.",
        failureMode: "Orphaned unfinished uploads incur storage charges until aborted by lifecycle expiration.",
        tuningTip: "Use part sizes of 16–64 MB with 4–8 concurrent streams on fast uplinks.",
      },
      {
        nodeId: "object-bucket",
        label: "Flat Key-Value Bucket",
        role: "Stores committed immutable objects durably across availability zones with strong read-after-write consistency.",
        healthyBehavior: "Committed objects become immediately readable at any key without filesystem directory lock contention.",
        failureMode: "Treating the bucket like POSIX disk (frequent random byte mutations or millions of prefix renames) degrades badly.",
        tuningTip: "Design immutable write-once keys and serve downloads via CDN or Pre-Signed GET URLs.",
      },
    ],
    quiz: [
      {
        id: "obj-q1",
        conceptTag: "not-posix",
        question: "Why can you NOT mount Amazon S3 as a drop-in replacement for a PostgreSQL data directory needing 4 KB random in-place page writes?",
        options: [
          {
            id: "a",
            text: "Object storage stores immutable HTTP blobs in a flat key-value namespace without byte-offset in-place overwrites or OS POSIX file locks.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Object storage only accepts files smaller than 1 MB.",
            whyWrong: "Single S3 objects scale up to 5 TB.",
          },
          {
            id: "c",
            text: "Slashes in object keys are forbidden by HTTP.",
            whyWrong: "Slashes are valid literal characters in flat object keys.",
          },
          {
            id: "d",
            text: "Object storage cannot preserve bytes across server reboots.",
            whyWrong: "Object stores typically guarantee 99.999999999% (11 nines) durability.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Immutable whole-object replacement and HTTP-level latency make object storage unsuitable for low-latency POSIX random-write database storage.",
      },
      {
        id: "obj-q2",
        conceptTag: "multipart-retry",
        question: "During a 4-part upload of a 1 GB video, Part #3 drops due to a cellular handoff after Parts #1 and #2 finished. What must the client re-upload?",
        options: [
          {
            id: "a",
            text: "Only Part #3 (plus unfinished Part #4), preserving Parts #1 and #2 already staged on the object store.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The entire 1 GB file from Part #1 again.",
            whyWrong: "Isolated chunk retries are the core reason multipart uploads exist.",
          },
          {
            id: "c",
            text: "Nothing—call `CompleteMultipartUpload` with missing Part #3.",
            whyWrong: "Every part listed in `CompleteMultipartUpload` must exist and match its ETag.",
          },
          {
            id: "d",
            text: "Rewrite the bucket's `/etc/fstab`.",
            whyWrong: "Object buckets have no `/etc/fstab`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Each part is uploaded independently against `UploadId`, so transient drops only cost retrying that individual chunk.",
      },
      {
        id: "obj-q3",
        conceptTag: "atomicity",
        question: "Before `CompleteMultipartUpload` runs, what does another service calling `GET backups/dump-4gb.tar.zst` receive?",
        options: [
          {
            id: "a",
            text: "404 Not Found (or the older previously committed version), never a half-uploaded corrupted object.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Whichever parts happened to arrive so far concatenated with zero-bytes.",
            whyWrong: "Parts remain unexposed until atomic manifest commit.",
          },
          {
            id: "c",
            text: "It blocks forever inside the client's browser.",
            whyWrong: "Reads do not block waiting on concurrent multipart staging.",
          },
          {
            id: "d",
            text: "It receives Part #1 renamed as a folder.",
            whyWrong: "No folder exists; the object is invisible until completion.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`CompleteMultipartUpload` atomically publishes the stitched object manifest, giving clean all-or-nothing isolation.",
      },
      {
        id: "obj-q4",
        conceptTag: "presigned-urls",
        question: "Why should a scalable backend issue Pre-Signed S3 URLs rather than streaming 2 GB user video uploads through its Node.js/Go API servers?",
        options: [
          {
            id: "a",
            text: "Clients upload directly to the object store edge, eliminating double bandwidth billing and API server memory/socket exhaustion.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Pre-signed URLs bypass TLS encryption.",
            whyWrong: "Pre-signed URLs still enforce HTTPS TLS.",
          },
          {
            id: "c",
            text: "Node.js cannot send HTTP requests to S3.",
            whyWrong: "Node can talk to S3, but proxying bulk bytes wastes API pod bandwidth and concurrency.",
          },
          {
            id: "d",
            text: "Pre-signed URLs disable ETag verification.",
            whyWrong: "Clients still receive and submit part ETags normally.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Offloading bulk data plane transfers to direct pre-signed URLs keeps your stateless API tier lightweight and scalable.",
      },
      {
        id: "obj-q5",
        conceptTag: "lifecycle",
        question: "Which hidden operational cost occurs if clients abandon failed Multipart Uploads without cleanup?",
        options: [
          {
            id: "a",
            text: "Staged incomplete parts sit invisibly in the bucket and accrue monthly GB storage charges until expired by a Lifecycle rule.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The bucket deletes all previously committed objects automatically.",
            whyWrong: "Committed objects stay safe; orphaned parts simply waste paid storage.",
          },
          {
            id: "c",
            text: "DNS stops resolving the bucket endpoint.",
            whyWrong: "Unfinished uploads do not affect DNS.",
          },
          {
            id: "d",
            text: "Multipart uploads cap total bucket keys at 100.",
            whyWrong: "Buckets hold billions of objects.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always attach `AbortIncompleteMultipartUpload` lifecycle policies to reap abandoned chunks automatically.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Media Pipelines (YouTube / Loom / S3 Ingestion)",
        scenario:
          "Browser/desktop clients request pre-signed multipart upload URLs for 50 MB chunks, retry dropped chunks independently, and trigger `CompleteMultipartUpload`.",
        whyItFits:
          "Resilient over flaky home Wi-Fi while scaling API servers to millions of concurrent uploads.",
      },
      {
        system: "Cloud Data Lakes (Iceberg / Delta Lake on Object Storage)",
        scenario:
          "Analytics engines write immutable Parquet files and atomic metadata manifests rather than mutating rows in place.",
        whyItFits:
          "Aligns completely with object storage immutability and high sequential read throughput.",
      },
    ],
    tradeOffs: {
      pros: [
        "Virtually unlimited elastic capacity, 11-nines durability, and resilient parallel chunked uploads.",
        "Strong read-after-write consistency and atomic multipart publication prevent torn partial reads.",
      ],
      cons: [
        "Not POSIX-compliant: lacks random-byte append/in-place mutation, advisory byte locks, and O(1) prefix renames.",
        "Higher first-byte HTTP latency (~20–100 ms) than local NVMe SSDs (~0.1 ms).",
      ],
      useWhen:
        "Storing media assets, database backups, logs, static artifacts, or immutable analytics datasets.",
      avoidWhen:
        "Hosting hot transactional OLTP database pages requiring random 4 KB in-place writes and sub-millisecond locks.",
    },
    commonMisconceptions: [
      {
        misconception: "Creating `reports/2026/q1.pdf` creates nested `reports` and `2026` OS directories.",
        reality: "Buckets are flat key-value maps; `/` is merely a string delimiter used by prefix queries and UI consoles.",
      },
      {
        misconception: "Renaming a folder of 100,000 objects in S3 is instant like `mv` on Linux.",
        reality: "Object stores must copy and delete all 100,000 objects one by one.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models 4 fixed 256 MB parts, deterministic ETag generation, and explicit `CompleteMultipartUpload` validation.",
        "Bucket provides strong read-after-write consistency upon commit.",
      ],
      limitations: [
        "Does not enforce S3's 5 MB minimum non-final part size limit, pre-signed URL HMAC expiry, or cross-AZ erasure coding.",
        "All parts and objects live solely in browser memory.",
      ],
      disclaimer:
        "Educational object-store protocol model illustrating non-POSIX immutability and multipart recovery.",
    },
    keyTakeaways: [
      "Object Storage = flat immutable HTTP key-value blobs, never POSIX random-write disks.",
      "Multipart uploads enable parallel throughput, isolated per-part retries, and atomic visibility on commit.",
      "Use pre-signed direct URLs plus `AbortIncompleteMultipartUpload` lifecycle rules in production.",
    ],
    glossaryTermIds: ["object-storage", "idempotency"],
    references: [
      {
        id: "ref-s3-multipart",
        title: "Amazon S3 User Guide: Uploading and Copying Objects Using Multipart Upload",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html",
        kind: "documentation",
        note: "Covers Initiate, UploadPart, CompleteMultipartUpload, and lifecycle cleanup of incomplete uploads.",
      },
      {
        id: "ref-s3-consistency",
        title: "Amazon S3 Strong Consistency Model",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel",
        kind: "documentation",
        note: "Documents strong read-after-write consistency for PUT, overwrite, and DELETE operations.",
      },
    ],
  },

  // =========================================================================
  // 91. Search Engines and Inverted Indexes
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-91-search-engines-and-inverted-indexes",
    slug: "search-engines-and-inverted-indexes",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 91,
    order: 3,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t4-26-database-indexing", "t6-42-database-sharding"],
    tags: ["search-engine", "inverted-index", "tf-idf", "tokenization", "scatter-gather"],
    title: "Search Engines and Inverted Indexes",
    subtitle: "Tokenization, term posting lists, TF-IDF relevance ranking, and sharded scatter-gather execution",
    summary:
      "Inspect how full-text engines break documents into normalized tokens, maintain sorted `term -> posting list` structures instead of `O(N)` table scans, and scatter-gather ranked queries across index shards.",
    learningObjectives: [
      "Trace the text analysis pipeline (lowercasing, punctuation removal, stop-word filtering, tokenization) applied symmetrically at index time and query time.",
      "Explain why an Inverted Index (`term -> [(docId, tf), ...]`) makes multi-term full-text lookup orders of magnitude faster than SQL `LIKE '%term%'`.",
      "Compute and interpret TF-IDF scoring plus `AND` intersection vs `OR` union behavior across partitioned search shards.",
    ],
    theorySections: [
      {
        id: "search-inverted-index-structure",
        heading: "Why Forward Scans Fail & How Inverted Indexes Work",
        summary:
          "Reversing the mapping from `docId -> words` into `normalized_term -> sorted [docId, tf]` turns full-corpus scans into fast posting-list intersections.",
        body: "Relational B-Tree indexes accelerate prefix lookups (`WHERE title LIKE 'raft%'`) but fail on arbitrary substring/keyword queries (`LIKE '%raft%'` triggers a full table scan) and have no notion of relevance ranking. A search engine builds an **Inverted Index**: during write ingestion, the analyzer splits text into normalized tokens (`Distributed Consensus with Raft` -> `[distributed, consensus, raft]`), dropping stop-words like `with`, and appends each document ID and term frequency (`tf`) to each term's **Posting List**. At query time, searching `distributed raft` looks up the two posting lists in O(1)/O(log V) dictionary lookup and intersects them (`doc-1`, `doc-3`) without reading unrelated documents.",
        keyPoints: [
          "Forward index: `Doc -> Terms` (good for returning document snippets); Inverted index: `Term -> Docs` (essential for fast search).",
          "In real engines like Apache Lucene/Elasticsearch, postings are immutable compressed segments merged in the background (similar to LSM compaction).",
          "Stop-word removal, stemming (`running -> run`), and synonym rules must match between index and query pipelines.",
        ],
      },
      {
        id: "search-scoring-and-sharding",
        heading: "TF-IDF / BM25 Relevance Ranking & Scatter-Gather Sharding",
        summary:
          "Rare matching terms score higher than ubiquitous terms, while large indexes shard documents across nodes and merge top-K shard hits.",
        body: "How does a search engine decide `doc-1` ranks above `doc-9`? Classical **TF-IDF** (and modern **BM25**, which adds term-frequency saturation and document-length normalization) combines two signals: **TF (Term Frequency)** rewards documents mentioning a query term often, while **IDF (Inverse Document Frequency)** upweights rare, informative terms (`consensus`) over common corpus words (`system`). When billions of documents outgrow one server, the index splits into **Shards** (`shard-0`, `shard-1`, ...). A coordinator runs **Scatter-Gather**: it broadcasts the query to all shards in parallel, each shard returns its local top-K hits, and the coordinator merges and sorts them globally.",
        keyPoints: [
          "`AND` queries require every query token to appear in the document (high precision, fewer results); `OR` queries match any token (high recall).",
          "In distributed scatter-gather, global IDF statistics can diverge slightly across small shards unless shard document routing is balanced.",
          "Deep pagination (`OFFSET 50000`) forces every shard to return 50,020 docs to the coordinator (`search_after` cursors fix this).",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "search-inverted-index",
      stepLabels: [
        "Inspect pre-indexed tokens & shard postings",
        "Index a new custom document",
        "Execute AND intersection query",
        "Compare OR union recall & TF-IDF scores",
      ],
      challengeTargetSummary:
        "Index at least 1 new document into the sharded corpus and execute both an AND query and an OR query.",
      challengeValidationKey: "search-index-and-or",
    },
    guidedSteps: [
      {
        id: "search-step-1",
        title: "Inspect Posting Lists & Highlighted Terms",
        instruction:
          "Click the quick query chip `distributed raft` with `AND` selected.",
        recommendedAction: "Click `distributed raft` under Read Pipeline.",
        observationPrompt:
          "`distributed` and `raft` highlight in the Inverted Index panel; only documents appearing in BOTH posting lists (`doc-1`, `doc-3`) match under `AND`.",
      },
      {
        id: "search-step-2",
        title: "Tokenize & Index a New Document",
        instruction:
          "Click `Index Doc` with `" + "Consistent Hashing and Raft Replication" + "` (or enter your own engineering title).",
        recommendedAction: "Click `Index Doc`.",
        observationPrompt:
          "Stop-word `and` is stripped, remaining tokens enter `shard-0`/`shard-1` posting lists, and logs show exact tokenization.",
      },
      {
        id: "search-step-3",
        title: "Compare AND Precision vs OR Recall",
        instruction:
          "Switch the operator toggle from `AND` to `OR` for `distributed raft`.",
        recommendedAction: "Click the `OR` toggle button.",
        observationPrompt:
          "Union recall widens results to any doc containing either token, with docs matching BOTH terms ranking highest via summed TF-IDF.",
      },
    ],
    experiments: [
      {
        id: "search-exp-rare-term-idf",
        title: "IDF Boosts Rare Discriminating Keywords",
        hypothesis:
          "Under `OR`, a rare term occurring in only 1 document yields a higher TF-IDF contribution than a common term appearing in almost every document.",
        controlsToAdjust: ["Select OR", "Query `compaction raft`"],
        expectedObservation:
          "Rare `compaction` contributes more IDF per match than ubiquitous `raft`.",
        takeaway:
          "Inverse document frequency prevents common boilerplate words from dominating search relevance.",
      },
      {
        id: "search-exp-stopword-stripping",
        title: "Stop-Words Disappear From Posting Lists",
        hypothesis:
          "Indexing a title containing `the`, `and`, `with`, `for` excludes those words from the inverted index.",
        controlsToAdjust: ["Index a title containing `for` and `with`", "Inspect Posting Lists"],
        expectedObservation:
          "Neither `for` nor `with` allocates posting-list entries, saving memory and index size.",
        takeaway:
          "Careful text analysis keeps posting lists lean (just don't drop meaningful words in phrase/code searches!).",
      },
    ],
    failureScenarios: [
      {
        id: "search-fail-deep-pagination",
        title: "Scatter-Gather Memory OOM on Deep Offset Pagination",
        trigger: "Client requests `?page=5000&size=20` (`from=100000`) across a 10-shard Elasticsearch cluster.",
        impact: "Every one of the 10 shards must sort and ship 100,020 hits (1M+ docs total) to the coordinator just to slice 20 results.",
        mitigation: "Cap max offset (`max_result_window=10000`) and use cursor pagination (`search_after`) for deep scrolling.",
      },
      {
        id: "search-fail-analyzer-mismatch",
        title: "Zero Search Hits Due to Index/Query Analyzer Mismatch",
        trigger: "Index pipeline lowercases + stems tokens (`indexing -> index`), while query pipeline searches raw unstemmed/uppercase terms.",
        impact: "Exact string dictionary lookup finds no matching posting list and silently returns 0 results.",
        mitigation: "Lock symmetric analyzers at index and query time (unless intentionally enriching only synonyms/stemming safely).",
      },
    ],
    challenge: {
      id: "search-challenge",
      title: "Exercise Both Write Tokenization and Read Scatter-Gather Modes",
      prompt:
        "Index at least 1 new document into the corpus, then compare posting-list intersection (`AND`) vs union (`OR`) queries.",
      hints: [
        "1) Click `Index Doc` to tokenize and shard a new document.",
        "2) Run one `AND` search and toggle to `OR` to compare hit sets and scores.",
      ],
      successMessage:
        "Verified! Inverted index posting lists avoid full corpus scans and support fast sharded TF-IDF ranking.",
    },
    nodeExplanations: [
      {
        nodeId: "inverted-index",
        label: "Inverted Index Dictionary & Posting Lists",
        role: "Maps each normalized token to the list of `(docId, shard, tf)` entries containing it.",
        healthyBehavior: "Resolves keyword intersections in sub-millisecond memory/disk seeks.",
        failureMode: "Massive cardinality fields (UUIDs/unbounded n-grams) or unmerged tiny segments bloat FST dictionary memory.",
        tuningTip: "Use `keyword` non-analyzed fields for exact filters/aggregations and `text` fields for full-text search.",
      },
      {
        nodeId: "search-coordinator",
        label: "Scatter-Gather Query Coordinator",
        role: "Broadcasts parsed query tokens across index shards and globally ranks merged shard hits.",
        healthyBehavior: "Parallelizes CPU work across all shards so index latency stays near single-shard scan time.",
        failureMode: "Deep pagination or wildcard prefix queries (`*foo`) exhaust shard CPU and coordinator heap.",
        tuningTip: "Use `search_after` cursors and route multi-tenant queries to specific shards when possible.",
      },
    ],
    quiz: [
      {
        id: "search-q1",
        conceptTag: "inverted-index-purpose",
        question: "Why does an inverted index answer keyword queries dramatically faster than scanning a relational table with `LIKE '%raft%'`?",
        options: [
          {
            id: "a",
            text: "It maps each normalized term directly to a precomputed posting list of matching document IDs, avoiding reading non-matching documents.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It stores every document inside HTTP response cookies.",
            whyWrong: "Search indexes reside in Lucene segments on search nodes, not browser cookies.",
          },
          {
            id: "c",
            text: "It disables ACID durability everywhere.",
            whyWrong: "Speed comes from `term -> docId` indexing, not merely skipping durability.",
          },
          {
            id: "d",
            text: "It sorts rows chronologically by `created_at` only.",
            whyWrong: "Time-sorted scans still read non-matching text.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Instead of scanning N documents sequentially for a substring, the dictionary jumps directly to the matching posting lists.",
      },
      {
        id: "search-q2",
        conceptTag: "tfidf",
        question: "In TF-IDF ranking, why does IDF (Inverse Document Frequency) downweight a word like `system` if it appears in 95% of indexed documents?",
        options: [
          {
            id: "a",
            text: "Ubiquitous words carry weak signal for distinguishing which specific documents are most relevant to the user's intent.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "IDF removes capitalized nouns permanently from disk.",
            whyWrong: "Case normalization happens in tokenization, not IDF weighting.",
          },
          {
            id: "c",
            text: "IDF prevents TCP packet fragmentation.",
            whyWrong: "IDF is a statistical information-retrieval formula.",
          },
          {
            id: "d",
            text: "High-frequency words must be encrypted twice.",
            whyWrong: "Scoring weights relevance, not cryptography.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Rare query terms that match a document carry far stronger discriminating power, raising `idf = log(...)` and total score.",
      },
      {
        id: "search-q3",
        conceptTag: "scatter-gather",
        question: "How does a coordinator execute a search query over an index split across 8 shards (`shard-0..shard-7`)?",
        options: [
          {
            id: "a",
            text: "Scatter-Gather: fan the query out to all 8 shards in parallel, collect each shard's top-K scored hits, and merge-sort globally.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Query only `shard-0` and ignore shards 1–7.",
            whyWrong: "Without document-level routing keys, docs can reside on any shard.",
          },
          {
            id: "c",
            text: "Copy all 8 shards into coordinator RAM on every query.",
            whyWrong: "Copying entire indexes per query destroys cluster network and RAM.",
          },
          {
            id: "d",
            text: "Execute shards strictly one per hour.",
            whyWrong: "Scatter-gather issues parallel RPCs.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Parallel scatter-gather across shards keeps query latency low while scaling index size horizontally.",
      },
      {
        id: "search-q4",
        conceptTag: "deep-pagination",
        question: "Why do production search systems warn against deep pagination (`from=100000, size=20`) across multi-shard indexes?",
        options: [
          {
            id: "a",
            text: "Every shard must produce and transmit 100,020 candidate hits to the coordinator to merge-sort and discard the top 100,000.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "JSON arrays are limited to 1,000 bytes in browsers.",
            whyWrong: "The bottleneck is server/coordinator sorting and memory amplification.",
          },
          {
            id: "c",
            text: "Inverted indexes lose stop-words after page 50.",
            whyWrong: "Tokenization does not vary by page number.",
          },
          {
            id: "d",
            text: "Shards merge into one node after 100 results.",
            whyWrong: "Shards remain distributed.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Distributed sorting of offset+limit explodes as `O(shards * (from + size))`; use `search_after` cursor keys instead.",
      },
      {
        id: "search-q5",
        conceptTag: "and-vs-or",
        question: "How does switching a 2-word search (`distributed raft`) from `AND` to `OR` change precision and recall?",
        options: [
          {
            id: "a",
            text: "`AND` enforces posting-list intersection (higher precision, fewer hits); `OR` performs union (higher recall, more hits, ranked by overlap).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`OR` always returns fewer results than `AND`.",
            whyWrong: "A union is always a superset (>= hits) of an intersection.",
          },
          {
            id: "c",
            text: "`AND` disables TF-IDF ranking.",
            whyWrong: "Matching documents under `AND` are still ranked by TF-IDF/BM25.",
          },
          {
            id: "d",
            text: "`OR` only queries `shard-0`.",
            whyWrong: "Both operators scatter-gather across shards.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Understanding precision vs recall trade-offs helps search teams design fallback or `minimum_should_match` queries.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Elasticsearch / OpenSearch Log & Product Catalog Search",
        scenario:
          "E-commerce storefronts shard product catalogs across nodes, analyze titles/descriptions into inverted indexes, and rank BM25 relevance in <20 ms.",
        whyItFits:
          "Supports fuzzy keywords, faceted filters (`doc_values`), and relevance tuning impossible in plain SQL `LIKE`.",
      },
      {
        system: "Documentation & Code Search (Sourcegraph / Algolia)",
        scenario:
          "Tokenizes docs/code identifiers cleanly at index time so interactive keystroke search intersects posting lists instantly.",
        whyItFits:
          "Sub-50ms typeahead UX requires pre-indexed term-to-document structures.",
      },
    ],
    tradeOffs: {
      pros: [
        "Millisecond multi-keyword full-text search and relevance scoring over massive corpora.",
        "Scales horizontally by sharding documents with parallel scatter-gather execution.",
      ],
      cons: [
        "Higher storage overhead and write-amplification due to tokenization, inverted postings, and segment merges.",
        "Near-real-time refresh lag (e.g., 1 second refresh interval) means search indexes are not immediate OLTP sources of truth.",
      ],
      useWhen:
        "Building full-text search, autocomplete, ranked catalog filtering, or semi-structured log/event exploration.",
      avoidWhen:
        "Never replace your primary ACID transactional database with a search index as the sole system of record.",
    },
    commonMisconceptions: [
      {
        misconception: "Search engines are great as primary transactional databases because they support JSON documents.",
        reality: "Lucene segment refreshes create near-real-time visibility delays and lack multi-document ACID isolation; pair Postgres as source-of-truth with CDC/outbox syncing into search.",
      },
      {
        misconception: "Removing stop-words is always beneficial for every search field.",
        reality: "Stripping `to`, `be`, `or`, `not` breaks exact-quote searches like `'to be or not to be'` or programming language keywords.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Uses a deterministic 2-shard round-robin placement (`shard-0`, `shard-1`) and simplified TF-IDF (`tf * log(1 + N/(1+df))`) scoring.",
        "Uses a compact lowercase alphanumeric tokenizer with a fixed English stop-word list.",
      ],
      limitations: [
        "Does not implement BM25 length normalization (`k1`, `b`), stemming (Porter/Snowball), immutable Lucene segment merging, or fuzzy Levenshtein automata.",
        "Intended as a clear structural simulation of inverted indexing and scatter-gather.",
      ],
      disclaimer:
        "Educational search-engine index model; production engines use BM25, FST term dictionaries, and compressed skip-lists.",
    },
    keyTakeaways: [
      "Inverted indexes reverse `doc -> words` into `term -> posting list [docId, tf]` for fast full-text intersections.",
      "Keep text analysis (lowercasing, tokenization, stop-words) consistent between ingestion and querying.",
      "Large search corpora partition into shards queried via parallel scatter-gather and cursor pagination.",
    ],
    glossaryTermIds: ["inverted-index", "sharding"],
    references: [
      {
        id: "ref-ir-book-inverted",
        title: "Introduction to Information Retrieval: Inverted Indexes & TF-IDF Scoring",
        source: "Stanford NLP / Manning, Raghavan, Schütze",
        url: "https://nlp.stanford.edu/IR-book/html/htmledition/a-first-take-at-building-an-inverted-index-1.html",
        kind: "paper",
        note: "Foundational textbook reference on dictionaries, posting lists, boolean intersection, and vector-space TF-IDF.",
      },
      {
        id: "ref-elastic-scatter-gather",
        title: "Elasticsearch Reference: Distributed Search Execution (Query Then Fetch)",
        source: "Elastic Documentation",
        url: "https://www.elastic.co/guide/en/elasticsearch/reference/current/search-your-data.html",
        kind: "documentation",
        note: "Describes inverted indexing, tokenization analyzers, and distributed shard scatter-gather coordination.",
      },
    ],
  },

  // =========================================================================
  // 92. Web Crawling Architecture
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-92-web-crawling-architecture",
    slug: "web-crawling-architecture",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 92,
    order: 4,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t1-02-dns-resolution", "t9-70-bloom-filters"],
    tags: ["web-crawler", "url-frontier", "politeness", "robots-txt", "crawl-budget"],
    title: "Web Crawling Architecture",
    subtitle: "URL frontier politeness queues, seen-URL deduplication, robots.txt compliance, crawl budgets, and trap defense",
    summary:
      "Design a polite, fault-tolerant web crawler: route URLs through priority and per-host politeness queues, filter `robots.txt` disallows and infinite traps, deduplicate links, and respect crawl budgets.",
    learningObjectives: [
      "Explain why a scalable URL Frontier splits into front priority queues and back per-host politeness queues.",
      "Demonstrate how `robots.txt` compliance (RFC 9309), URL deduplication sets/Bloom filters, and crawl-budget caps protect both target origins and crawler storage.",
      "Identify infinite crawler traps (dynamic calendars, unbounded query permutations, session IDs) and design pattern-based defenses.",
    ],
    theorySections: [
      {
        id: "crawler-frontier-politeness",
        heading: "URL Frontier Architecture: Balancing Priority With Politeness",
        summary:
          "Crawling a naive FIFO queue hammers a single domain with hundreds of parallel sockets; a two-stage URL Frontier separates crawl urgency from per-host cooldowns.",
        body: "At web scale, billions of discovered links enter the **URL Frontier**. A naive queue fails immediately on two fronts: important news homepages shouldn't sit behind low-priority deep links, and pulling 50 consecutive URLs from `docs.example.com` looks like a DDoS attack! Production crawlers (like Googlebot and Mercator) use a **two-stage Frontier**: **Front queues** classify URLs by priority/freshness, while **Back queues** maintain one FIFO queue per destination hostname (`docs.example.com`, `blog.example.net`) paired with a **Politeness Heap**. Only one worker touches a host at a time, enforcing a cooldown window between fetches to that host.",
        keyPoints: [
          "Politeness means spacing sequential requests per host (and respecting `Retry-After` / HTTP 429 backoff).",
          "DNS resolution is often cached locally inside crawler workers because synchronous OS DNS lookups choke throughput.",
          "Distributed crawlers partition the URL Frontier by `hash(hostname)` so politeness state for a given site lives on one shard.",
        ],
      },
      {
        id: "crawler-robots-dedup-traps",
        heading: "robots.txt, URL Deduplication, Crawl Budgets & Trap Defense",
        summary:
          "Without strict deduplication and trap filters, cyclic links and infinite `?year=2099&page=99` URLs exhaust crawl budgets and storage forever.",
        body: "Before sending any HTTP fetch, a responsible crawler passes each URL through four gates: (1) **`robots.txt` Gate (RFC 9309)**—cache `/robots.txt` per host and obey `Disallow` rules; note `robots.txt` is a voluntary crawling directive, **never** an authentication/security wall! (2) **URL Normalization & Deduplication**—canonicalize trailing slashes and check a **Bloom filter** or distributed hash index (`URL-Seen`) to skip already crawled links and cycles. (3) **Crawler Trap Detection**—block infinite dynamic spaces (endless calendars, faceted filter permutations, repeating path segments). (4) **Crawl Budget**—cap max pages/bandwidth spent per host or run so stale low-value pages don't starve high-value updates.",
        keyPoints: [
          "`robots.txt` stops compliant bots from indexing routes like `/admin`, NOT attackers—never treat it as authorization!",
          "Content-level deduplication (SimHash/MinHash fingerprints) also skips mirror pages hosting identical HTML under different URLs.",
          "URL canonicalization prevents wasting budget crawling `?utm_source=x` and `#section` variants as distinct pages.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "web-crawling",
      stepLabels: [
        "Fetch initial high-priority URL",
        "Trigger per-host Politeness deferral",
        "Enforce robots.txt Disallow & URL Dedup",
        "Block infinite Crawler Trap & respect Budget",
      ],
      challengeTargetSummary:
        "Step or play through the URL Frontier until you observe all 4 guards: politeness deferral, robots.txt disallow, duplicate URL skip, and crawler-trap block.",
      challengeValidationKey: "crawler-four-guards",
    },
    guidedSteps: [
      {
        id: "crawl-step-1",
        title: "Observe Priority Fetch & Immediate Politeness Deferral",
        instruction:
          "Click `Step` twice from the initial Frontier state.",
        recommendedAction: "Click `Step` two times.",
        observationPrompt:
          "Step 1 crawls `https://docs.example.com/intro`. Step 2 sees `docs.example.com/api` right after it and **defers** it (`deferredPoliteness=1`) to respect the 2-step host cooldown!",
      },
      {
        id: "crawl-step-2",
        title: "Watch robots.txt, Duplicate & Trap Defenses Fire",
        instruction:
          "Press `Play` (or keep clicking `Step`) until the Frontier completes or reaches budget.",
        recommendedAction: "Click `Play` to run through the Frontier.",
        observationPrompt:
          "`private.example.org/admin` is skipped by `robots.txt`, the second `docs.example.com/intro` is caught by Dedup, and the `calendar?y=2099` trap is blocked.",
      },
    ],
    experiments: [
      {
        id: "crawl-exp-trap-injection",
        title: "Dynamic Infinite Calendar Trap Defense",
        hypothesis:
          "Clicking `Inject Infinite Trap URL` and stepping through drops the trap without spending any crawl budget slots (`Pages Crawled`).",
        controlsToAdjust: ["Reset", "Inject Infinite Trap URL", "Play to finish"],
        expectedObservation:
          "`Traps Dropped` increments while `Pages Crawled` preserves budget for legitimate URLs.",
        takeaway:
          "Detecting infinite URL patterns protects crawl budget from endless calendar/filter spaces.",
      },
      {
        id: "crawl-exp-duplicate-injection",
        title: "Cyclic Link Deduplication",
        hypothesis:
          "Enqueueing `https://blog.example.net/post-1` again after it has already been crawled increments `Dedup Skipped` instead of re-downloading it.",
        controlsToAdjust: ["Run until blog post is crawled", "Enqueue `https://blog.example.net/post-1`", "Step"],
        expectedObservation:
          "URL Seen set drops the cyclic duplicate immediately with zero network fetch.",
        takeaway:
          "Graph cycles are universal on the web; `URL-Seen` tracking makes crawling terminate cleanly.",
      },
    ],
    failureScenarios: [
      {
        id: "crawl-fail-dos-target",
        title: "Inadvertent Crawler-Caused DDoS Against Target Sites",
        trigger: "Worker pool omits per-host politeness queues and spins up 500 concurrent requests against one small origin domain.",
        impact: "Target web server saturates, crashes, and permanently blacklists your crawler's ASN/IP range.",
        mitigation: "Shard frontier by hostname and enforce strict single-active-connection per host + polite cooldown delays and HTTP 429 exponential backoff.",
      },
      {
        id: "crawl-fail-robots-as-auth",
        title: "Exposing Sensitive Routes via `Disallow: /secret-backup` in robots.txt",
        trigger: "Developer puts internal admin paths in `robots.txt` assuming browsers and hackers cannot access them.",
        impact: "`robots.txt` is publicly readable! Attackers inspect `Disallow` lines first to find unauthenticated hidden endpoints.",
        mitigation: "Treat `robots.txt` strictly as crawler politeness guidance; enforce server-side authentication & RBAC on all sensitive routes.",
      },
    ],
    challenge: {
      id: "crawl-challenge",
      title: "Exercise Politeness, robots.txt, Dedup & Trap Guards",
      prompt:
        "Run the URL Frontier simulation until you observe at least 1 politeness deferral, 1 `robots.txt` skip, 1 duplicate URL skip, and 1 crawler-trap drop.",
      hints: [
        "Click `Play` (or click `Step` repeatedly) on the default frontier—it includes a same-host burst, a `robots.txt`-blocked host, a duplicate URL, and a calendar trap.",
      ],
      successMessage:
        "All 4 crawler safeguards verified! Politeness, `robots.txt`, URL deduplication, and trap detection keep web-scale crawls healthy.",
    },
    nodeExplanations: [
      {
        nodeId: "url-frontier",
        label: "URL Frontier & Politeness Scheduler",
        role: "Orders candidate URLs by priority while delaying rapid consecutive requests to the same hostname.",
        healthyBehavior: "Maximizes aggregate throughput across diverse hosts without flooding any single website.",
        failureMode: "Naive global FIFO queues create bursts against popular hosts when many links point inward.",
        tuningTip: "Route URLs to frontier partitions using `hash(hostname)` so politeness timers stay local and lock-free.",
      },
      {
        nodeId: "crawl-guards",
        label: "robots.txt + Dedup + Trap Filter",
        role: "Pre-fetch policy pipeline checking `robots.txt` rules, seen-URL membership, and infinite query patterns.",
        healthyBehavior: "Eliminates redundant fetches and prevents infinite URL loops from exhausting crawl budget.",
        failureMode: "Missing trap rules drain storage/bandwidth on endless calendar or search-sort permutations.",
        tuningTip: "Combine a memory-efficient Bloom filter for URL-Seen with SimHash for near-duplicate page content.",
      },
    ],
    quiz: [
      {
        id: "crawl-q1",
        conceptTag: "politeness-queues",
        question: "Why does the Mercator/production URL Frontier separate front priority queues from back per-host queues?",
        options: [
          {
            id: "a",
            text: "So high-priority pages run first globally while ensuring at most one polite rate-limited worker hits any single hostname at a time.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To store CSS stylesheets separately from HTML.",
            whyWrong: "Queues organize URL scheduling policies, not MIME asset types.",
          },
          {
            id: "c",
            text: "Because HTTP/1.1 forbids multiple DNS servers.",
            whyWrong: "DNS servers have nothing to do with frontier dual-queuing.",
          },
          {
            id: "d",
            text: "To replace `URL-Seen` deduplication.",
            whyWrong: "Deduplication runs before/inside frontier insertion.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Decoupling priority (front queues) from per-host politeness (back queues) solves both crawl freshness and origin protection simultaneously.",
      },
      {
        id: "crawl-q2",
        conceptTag: "robots-txt",
        question: "What is true about `robots.txt` (RFC 9309) in system security and crawling?",
        options: [
          {
            id: "a",
            text: "It guides compliant search crawlers away from disallowed paths, but provides ZERO authentication or security against malicious clients.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It encrypts disallowed routes using TLS client certificates.",
            whyWrong: "`robots.txt` is an unauthenticated plaintext file.",
          },
          {
            id: "c",
            text: "Browsers refuse to navigate to any URL listed under `Disallow:`.",
            whyWrong: "Browsers do not enforce `robots.txt`; search bots do.",
          },
          {
            id: "d",
            text: "It enforces network firewall rules at the ISP.",
            whyWrong: "`robots.txt` is strictly advisory metadata.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never hide confidential paths solely in `robots.txt`; attackers read `robots.txt` to discover interesting endpoints.",
      },
      {
        id: "crawl-q3",
        conceptTag: "crawler-trap",
        question: "Which URL pattern represents a classic infinite Crawler Trap that can exhaust a crawler's budget?",
        options: [
          {
            id: "a",
            text: "A dynamic calendar generating next-month links infinitely into `/calendar?y=2099&m=99&d=99` or unbounded filter sort combinations.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "A static `/pricing` marketing page.",
            whyWrong: "Static routes terminate cleanly via URL deduplication.",
          },
          {
            id: "c",
            text: "An XML `/sitemap.xml` listing 50 blog posts.",
            whyWrong: "Sitemaps help crawlers discover legitimate bounded pages cleanly.",
          },
          {
            id: "d",
            text: "A CDN-cached `/logo.svg` file.",
            whyWrong: "A single asset URL is easily deduplicated.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Infinite synthetic URL spaces fool simple `URL-Seen` checks because every generated URL string is technically unique.",
      },
      {
        id: "crawl-q4",
        conceptTag: "url-deduplication",
        question: "How do large-scale crawlers check whether a newly extracted link among 10 billion URLs has already been queued/crawled?",
        options: [
          {
            id: "a",
            text: "Canonicalize the URL and query a space-efficient Bloom filter / partitioned hash index (accepting rare false-positive skips to save RAM).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Fetch the page every time and delete the duplicate afterward.",
            whyWrong: "Downloading billions of cyclic duplicate pages wastes massive bandwidth and trips rate limits.",
          },
          {
            id: "c",
            text: "Disable outgoing link extraction completely.",
            whyWrong: "Without link extraction, discovery stops.",
          },
          {
            id: "d",
            text: "Store full HTML strings inside an unsorted array on one worker.",
            whyWrong: "O(N) scans across 10 billion HTML docs will never complete.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bloom filters paired with partitioned hash stores keep URL-Seen membership checks fast and bounded in RAM.",
      },
      {
        id: "crawl-q5",
        conceptTag: "crawl-budget",
        question: "Why does `crawl budget` matter for large e-commerce or user-generated content sites wanting SEO indexing?",
        options: [
          {
            id: "a",
            text: "Search bots allocate finite pages/requests per domain; wasting that budget on duplicate query parameters or soft-404s prevents fresh important pages from being crawled.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Crawl budget refers to the monthly AWS invoice for CSS files.",
            whyWrong: "It measures crawler attention/capacity allocated to a site.",
          },
          {
            id: "c",
            text: "Bots pay $1 per HTTP GET request.",
            whyWrong: "Search crawlers budget engineering/bandwidth resources rather than paying per request.",
          },
          {
            id: "d",
            text: "Crawl budget forces every URL into localStorage.",
            whyWrong: "Unrelated to browser localStorage.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Using `<link rel=\"canonical\">`, clean sitemaps, and blocking junk parameter combinations directs limited crawler budget to valuable content.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Search Engine Web Crawlers (Googlebot / Common Crawl)",
        scenario:
          "Continuously fetch tens of billions of pages across millions of origins while partitioning frontiers by host for politeness and checking SimHash/Bloom deduplication.",
        whyItFits:
          "Strict politeness, `robots.txt` honoring, and trap filtering prevent crashing origin sites or stalling on infinite URLs.",
      },
      {
        system: "RAG / AI Knowledge Ingestion Crawlers",
        scenario:
          "Crawl customer documentation portals respectfully within configured crawl budgets and URL allowlists before chunking into search/vector indexes.",
        whyItFits:
          "Prevents re-indexing identical pages or hammering customer docs origins.",
      },
    ],
    tradeOffs: {
      pros: [
        "Per-host back-queues, `robots.txt` gates, and trap filters allow safe web-scale discovery without overwhelming target hosts.",
        "Distributed URL deduplication prevents infinite graph loops across cyclic web hyperlinks.",
      ],
      cons: [
        "Politeness cooldowns limit how fast a single huge host can be crawled, requiring smart prioritization of high-value pages within crawl budget.",
        "Modern JS-heavy SPAs may require costly headless browser rendering for link discovery vs cheap raw HTML parsing.",
      ],
      useWhen:
        "Building web-scale search indexers, documentation aggregators, broken-link auditors, or archival crawlers.",
      avoidWhen:
        "Prefer structured RSS/Atom feeds, webhooks, or official APIs over HTML scraping whenever the source exposes them.",
    },
    commonMisconceptions: [
      {
        misconception: "Listing `/admin` inside `robots.txt` hides it securely from hackers.",
        reality: "`robots.txt` is public! Malicious bots specifically scan `Disallow` lines—always protect sensitive routes with server-side authentication.",
      },
      {
        misconception: "A web crawler just runs BFS on a queue and downloads links as fast as its network card allows.",
        reality: "Unmanaged concurrency triggers anti-bot bans and DDoS outages on target sites; politeness, DNS caching, dedup, and trap filtering dominate crawler architecture.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates a bounded frontier (`maxCrawlBudget=6`) with fixed 2-step per-host politeness cooldown and a pre-seeded `robots.txt` disallow host.",
        "Marks dynamic trap patterns explicitly via `isTrap` flag rather than heuristic regex analysis on real query permutations.",
      ],
      limitations: [
        "Does not model DNS worker caching, HTTP 301/302 redirect loops, `rel=\"canonical\"` HTML parsing, or distributed Bloom-filter sharding.",
        "All URLs are simulated in-memory names (`*.example.com`); zero real external network requests are ever made.",
      ],
      disclaimer:
        "Self-contained educational crawler simulator; issues zero real HTTP traffic.",
    },
    keyTakeaways: [
      "Separate crawl priority (front queues) from per-host politeness cooldowns (back queues).",
      "Honor `robots.txt` (RFC 9309), canonicalize & deduplicate URLs, and defend against infinite query traps.",
      "Never mistake `robots.txt` `Disallow` directives for access control or security.",
    ],
    glossaryTermIds: ["url-frontier", "crawl-budget", "bloom-filter"],
    references: [
      {
        id: "ref-rfc-9309",
        title: "RFC 9309: Robots Exclusion Protocol",
        source: "IETF",
        url: "https://datatracker.ietf.org/doc/html/rfc9309",
        kind: "rfc",
        note: "Standard specification for `robots.txt` crawling directives and explicit note that it is not an authorization mechanism.",
      },
      {
        id: "ref-stanford-ir-crawling",
        title: "Introduction to Information Retrieval, Ch. 20: Web Crawling and Indexes",
        source: "Stanford NLP",
        url: "https://nlp.stanford.edu/IR-book/html/htmledition/crawling-1.html",
        kind: "paper",
        note: "Covers Mercator two-stage URL Frontier (front priority queues + back per-host politeness queues), DNS caching, and trap prevention.",
      },
    ],
  },

  // =========================================================================
  // 93. Real-time Data Streaming
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-93-realtime-data-streaming",
    slug: "realtime-data-streaming",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 93,
    order: 5,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t5-37-kafka-partitions", "t5-38-consumer-groups-and-offsets", "t8-64-backpressure-and-load-shedding"],
    tags: ["streaming", "kafka", "partitions", "consumer-groups", "offsets", "consumer-lag"],
    title: "Real-time Data Streaming",
    subtitle: "Append-only partition logs, keyed ordering guarantees, consumer group rebalancing, and lag tracking",
    summary:
      "Operate partitioned append-only event logs: observe how partition keys preserve per-entity order (never global order), rebalance consumer groups cleanly, commit offsets, and isolate slow-partition consumer lag.",
    learningObjectives: [
      "Explain why streaming brokers guarantee strict message ordering ONLY within a single partition—never globally across partitions.",
      "Demonstrate how Consumer Groups scale parallelism up to 1 consumer per partition (`N <= P`) and track progress via committed offsets.",
      "Diagnose consumer lag (`highWatermark - committedOffset`) when slow consumers, hot partition keys, or group rebalances stall throughput.",
    ],
    theorySections: [
      {
        id: "stream-partitions-ordering",
        heading: "Append-Only Partition Logs & Scoped Ordering Guarantees",
        summary:
          "Splitting an event topic into `P` partitions scales throughput horizontally while confining strict ordering to events sharing the same partition key.",
        body: "Unlike classic transient message queues that pop and delete records on delivery, distributed streaming platforms (Apache Kafka, Redpanda, Pulsar) append immutable events into durable, ordered **Partitions** (`Partition-0..P-1`), assigning each event a monotonically increasing integer **Offset** (`0, 1, 2, ...`). When producers omit a key (round-robin), two events for the same account may land in different partitions and finish out of order. Passing a deterministic **Partition Key** (`acct-101`) hashes all events for that entity into the exact same partition—preserving strict per-account sequence (`OrderCreated -> OrderPaid`) while allowing `acct-205` to process concurrently on another partition!",
        keyPoints: [
          "Global total ordering across a high-throughput distributed stream essentially forces a single-partition bottleneck (`P = 1`).",
          "Keyed partitioning (`hash(accountId) % P`) unlocks horizontal write/read scale with per-entity ordering.",
          "Hot keys (e.g., partitioning by `country='US'` when 80% of traffic is US) create skewed partition overload that extra consumers cannot split.",
        ],
      },
      {
        id: "stream-consumer-groups-lag",
        heading: "Consumer Groups, Rebalancing & Consumer Lag Health",
        summary:
          "Every partition in a topic is assigned to strictly ONE consumer instance within a Consumer Group at a time.",
        body: "To scale stream reading horizontally without duplicate work, workers share a **Consumer Group**. The broker coordinator assigns each partition to one consumer in the group (`3 partitions, 2 consumers -> consumer-1 reads P0 & P2, consumer-2 reads P1`). Note the hard scaling ceiling: **you cannot exceed 1 active consumer per partition inside a single group**—a 4th consumer on a 3-partition topic sits idle! Meanwhile, **Consumer Lag** equals `HighWatermark - CommittedOffset` per partition: if Partition-0's consumer stalls on a slow downstream call or poison pill, lag climbs on P0 while P1 and P2 keep draining cleanly. Monitoring consumer lag is your primary SLI for real-time streaming freshness.",
        keyPoints: [
          "Multiple *different* Consumer Groups (`billing-svc`, `analytics-etl`) independently read the same immutable partition offsets without interfering.",
          "Membership changes (crashes, autoscaling pods) trigger a **Consumer Group Rebalance**; aggressive timeouts cause stop-the-world rebalance storms unless Cooperative Sticky Assignor is used.",
          "Committing offsets *before* finishing side-effects risks silent data loss on crash; committing *after* gives at-least-once semantics requiring idempotent consumers.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "realtime-data-streaming",
      stepLabels: [
        "Produce keyed burst across 3 partitions",
        "Rebalance Consumer Group (1, 2, or 3 consumers)",
        "Inject Slow Consumer lag spike on Partition-0",
        "Poll & commit offsets to drain lag",
      ],
      challengeTargetSummary:
        "Rebalance the Consumer Group size at least once AND build consumer lag >= 2 (via burst or P0 stall) to observe per-partition offset divergence.",
      challengeValidationKey: "stream-rebalance-and-lag",
    },
    guidedSteps: [
      {
        id: "stream-step-1",
        title: "Compare Keyed vs Multi-Key Partition Routing",
        instruction:
          "Click `Produce Keyed (acct-101)` twice, then click `Produce Multi-Key Burst`.",
        recommendedAction: "Click `Produce Keyed (acct-101)` then `Produce Multi-Key Burst`.",
        observationPrompt:
          "All `acct-101` events stay strictly ordered inside a single partition; other account keys fan out across `Partition-0..2`.",
      },
      {
        id: "stream-step-2",
        title: "Rebalance Consumer Group Capacity",
        instruction:
          "Switch Consumers from `2 Consumers` to `3 Consumers` (or `1 Consumer`).",
        recommendedAction: "Click `3 Consumers` to rebalance partitions 1:1.",
        observationPrompt:
          "Partition ownership updates across `consumer-1`, `consumer-2`, and `consumer-3` (`rebalanceCount` increments).",
      },
      {
        id: "stream-step-3",
        title: "Isolate Slow Consumer Lag on One Partition",
        instruction:
          "Click `Stall Consumer on P0`, produce a multi-key burst, and click `Step` (or `Play`) twice.",
        recommendedAction: "Stall P0, produce burst, then Step twice.",
        observationPrompt:
          "`Partition-1` and `Partition-2` advance committed offsets normally while `Partition-0` accumulates rising consumer lag.",
      },
    ],
    experiments: [
      {
        id: "stream-exp-key-ordering",
        title: "Single-Key Ordering Guarantees",
        hypothesis:
          "Producing bursts of identical key `acct-101` sends 100% of those records to the same partition offset sequence while leaving sibling partitions untouched.",
        controlsToAdjust: ["Reset", "Produce Keyed (acct-101) twice", "Inspect partition logs"],
        expectedObservation:
          "Only `acct-101`'s target partition grows monotonically in exact emission order.",
        takeaway:
          "Choose partition keys aligned with your strongest ordering boundary (`orderId`, `userId`, `tenantId`).",
      },
      {
        id: "stream-exp-unblocking-p0",
        title: "Unstalling Consumer Recovers Partition Lag",
        hypothesis:
          "Unstalling Partition-0 and running `Play`/`Step` drains P0's `HighWatermark - CommittedOffset` gap smoothly down to 0.",
        controlsToAdjust: ["Unstall Partition-0", "Step repeatedly until Caught Up"],
        expectedObservation:
          "Committed offset catches up to High Watermark without losing uncommitted messages waiting in the durable log.",
        takeaway:
          "Durable offset logs let lagging consumers resume cleanly without dropping queued events.",
      },
    ],
    failureScenarios: [
      {
        id: "stream-fail-hot-partition",
        title: "Skewed Partition Hot Key Starving Single Consumer",
        trigger: "95% of traffic hashes to `key='default'` or one giant whale tenant on Partition-0.",
        impact: "Partition-0 consumer hits 100% CPU with surging consumer lag while Consumers 1 and 2 sit 98% idle.",
        mitigation: "Avoid low-cardinality partition keys; add bounded key salting (`tenant#0..7`) if partial parallelism outweighs strict global per-tenant order.",
      },
      {
        id: "stream-fail-rebalance-storm",
        title: "Rebalance Storm From Long Synchronous Processing",
        trigger: "Consumer pauses inside a slow external API call exceeding `max.poll.interval.ms`.",
        impact: "Broker evicts slow consumer, triggers group rebalance, reassigns partitions to another pod which also times out—stalling the entire topic!",
        mitigation: "Decouple bounded async work queues, raise `max.poll.interval.ms` / tune `max.poll.records`, and use incremental cooperative rebalancing.",
      },
    ],
    challenge: {
      id: "stream-challenge",
      title: "Exercise Consumer Rebalance and Diagnose Partition Lag",
      prompt:
        "Change the Consumer Group size to trigger a rebalance, and generate consumer lag >= 2 across partitions via burst production or stalling Partition-0.",
      hints: [
        "1) Click `3 Consumers` (or `1 Consumer`) to trigger a Consumer Group rebalance.",
        "2) Click `Stall Consumer on P0` and `Produce Multi-Key Burst` (then `Step` if desired) so total lag reaches >= 2.",
      ],
      successMessage:
        "Streaming mechanics verified! Partition keys scope ordering while Consumer Groups parallelize consumption and offsets track lag.",
    },
    nodeExplanations: [
      {
        nodeId: "topic-partitions",
        label: "Topic Partitions (Append-Only Logs)",
        role: "Stores strictly ordered, immutable records keyed by offset inside each shard.",
        healthyBehavior: "Enables high-throughput sequential disk writes and deterministic replay from any historical offset.",
        failureMode: "Hot partition keys overload one shard even when sibling partitions have spare capacity.",
        tuningTip: "Pre-size partition count carefully based on peak parallel consumers and broker disk limits.",
      },
      {
        nodeId: "consumer-group",
        label: "Consumer Group & Offset Checkpoints",
        role: "Distributes partitions exclusively across group members and records committed progress.",
        healthyBehavior: "Drains records with low lag (`HWM - Committed ~= 0`) and isolates failures per partition.",
        failureMode: "Exceeding `consumers > partitions` wastes idle workers; slow handlers stall their assigned partitions.",
        tuningTip: "Commit offsets only *after* idempotent downstream writes succeed.",
      },
    ],
    quiz: [
      {
        id: "stream-q1",
        conceptTag: "partition-ordering",
        question: "A Kafka/streaming topic `orders` has 12 partitions. Which ordering guarantee actually holds?",
        options: [
          {
            id: "a",
            text: "Strict FIFO order is guaranteed ONLY among messages sharing the same partition (typically via identical partition key), NOT globally across all 12 partitions.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All consumers automatically receive every message across all 12 partitions in global timestamp order.",
            whyWrong: "Different partitions consume concurrently at independent speeds.",
          },
          {
            id: "c",
            text: "Adding partitions deletes older offsets within 1 millisecond.",
            whyWrong: "Retention policies keep logs for hours/days regardless of partition count.",
          },
          {
            id: "d",
            text: "Order holds only when consumerCount = 0.",
            whyWrong: "Broker appends enforce per-partition offset order cleanly at write time.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Streaming brokers guarantee intra-partition ordering; always set a partition key matching your entity consistency boundary (`orderId`).",
      },
      {
        id: "stream-q2",
        conceptTag: "consumer-scaling-limit",
        question: "Your team scales a Consumer Group to 10 Kubernetes pods to speed up reading a 4-partition topic. How many pods actually read partitions simultaneously?",
        options: [
          {
            id: "a",
            text: "At most 4 pods are active (1 per partition); the other 6 pods sit completely idle.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All 10 pods split Partition-0 concurrently within one group.",
            whyWrong: "Kafka/streaming consumer groups enforce exclusive partition ownership per consumer so offsets stay meaningful.",
          },
          {
            id: "c",
            text: "The broker crashes immediately if pods > partitions.",
            whyWrong: "Extra pods safely stay on standby as warm failover capacity without reading partitions.",
          },
          {
            id: "d",
            text: "All 10 pods receive duplicate copies of every event.",
            whyWrong: "Broadcast happens across *distinct* Consumer Groups, not inside one group.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Partition count bounds Consumer Group parallelism (`max_active_consumers = partition_count`).",
      },
      {
        id: "stream-q3",
        conceptTag: "consumer-lag",
        question: "What does `Consumer Lag = 25,000` on Partition-2 specifically measure?",
        options: [
          {
            id: "a",
            text: "Partition-2's consumer is 25,000 committed records behind the broker's latest produced High Watermark offset on Partition-2.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Network ping latency is 25 seconds.",
            whyWrong: "Consumer lag is measured in unconsumed offset records (and derived time lag), not ping RTT.",
          },
          {
            id: "c",
            text: "25,000 messages were permanently deleted before delivery.",
            whyWrong: "Lagging messages remain durably stored in the partition log until consumed (unless retention expires first).",
          },
          {
            id: "d",
            text: "Producers stopped sending events.",
            whyWrong: "Producers are ahead of consumers, often bursting faster than consumer drain rate.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Tracking `HighWatermark - CommittedOffset` warns before retention expiration wipes unprocessed backlog.",
      },
      {
        id: "stream-q4",
        conceptTag: "offset-commit-semantics",
        question: "If a consumer commits its offset immediately *upon polling* a batch—before writing to PostgreSQL—and then crashes mid-write, what happens?",
        options: [
          {
            id: "a",
            text: "Silent data loss (at-most-once): on restart the new consumer skips past the committed offset without retrying the lost DB writes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The broker rolls back Postgres automatically.",
            whyWrong: "Brokers do not wrap external DB commits unless transactional outbox/two-phase protocols are engineered.",
          },
          {
            id: "c",
            text: "The offset goes negative.",
            whyWrong: "Offsets remain >= 0.",
          },
          {
            id: "d",
            text: "Duplicates double automatically.",
            whyWrong: "Committing *before* work loses records; committing *after* work enables at-least-once retries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Disable blind `enable.auto.commit` when durability matters; process idempotently first, then commit offsets.",
      },
      {
        id: "stream-q5",
        conceptTag: "multiple-groups",
        question: "How do both the Real-time Fraud Engine AND the Data Lake Warehouse consume the exact same stream independently?",
        options: [
          {
            id: "a",
            text: "Assign them distinct Consumer Group IDs (`fraud-group` and `lake-etl-group`); each tracks its own independent committed offsets.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Put both services in the same Consumer Group ID.",
            whyWrong: "Sharing one Group ID splits partitions between them so neither gets all events.",
          },
          {
            id: "c",
            text: "Disable consumer offsets completely.",
            whyWrong: "Independent offset tracking per Group ID is how fan-out works cleanly.",
          },
          {
            id: "d",
            text: "Copy the cluster into S3 between every record.",
            whyWrong: "Multi-group fan-out reads directly off one retained log.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Distinct Consumer Groups give pub/sub fan-out combined with parallel consumption within each service.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Apache Kafka / Redpanda Event Backbone",
        scenario:
          "Routes payment, clickstream, and CDC outbox events partitioned by `tenantId`/`orderId`, driving real-time billing, search indexing, and analytics consumers independently.",
        whyItFits:
          "Durable offset-addressable logs permit replay after bug fixes and decouple fast producers from slower downstream batch consumers.",
      },
      {
        system: "Real-Time Fraud & Telemetry Pipelines (Flink / Kafka Streams)",
        scenario:
          "Partitioned stateful window operators compute rolling per-card anomaly counts locally per partition key.",
        whyItFits:
          "Partition affinity keeps all events for a given card co-located on one stateful operator shard.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scales horizontally by partitioning logs while preserving strict per-key ordering.",
        "Durable log retention lets multiple independent Consumer Groups replay or catch up after outages.",
      ],
      cons: [
        "Partition count acts as a ceiling on single-group parallelism, and hot partition keys skew load.",
        "Repartitioning a live topic changes `hash(key) % P`, temporarily breaking strict key affinity across old and new partitions.",
      ],
      useWhen:
        "High-throughput telemetry, event-driven microservices, CDC pipelines, and decoupled multi-consumer streaming.",
      avoidWhen:
        "Simple per-job priority task queues needing individual message acks/delays across arbitrary items (prefer dedicated work queues).",
    },
    commonMisconceptions: [
      {
        misconception: "Kafka delivers every message in a multi-partition topic in strict global chronological order.",
        reality: "Ordering holds strictly WITHIN a single partition only; events in P0 and P1 have no global cross-partition serialization guarantee.",
      },
      {
        misconception: "Adding 20 consumer pods to a 4-partition topic gives 20x faster consumption.",
        reality: "16 pods sit completely idle because each partition belongs to at most 1 consumer per Consumer Group.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates a 3-partition topic using deterministic key hashing and explicit manual consume ticks.",
        "Assumes 1:N modulo partition assignment without stop-the-world pause delays.",
      ],
      limitations: [
        "Does not model Kafka ISR (In-Sync Replicas) `acks=all`, transactional EOS producers, cooperative sticky rebalancing protocols, or time-based log compaction.",
        "All records remain bounded in browser memory.",
      ],
      disclaimer:
        "Educational streaming log model isolating partition ordering, consumer-group sizing, and consumer lag.",
    },
    keyTakeaways: [
      "Strict ordering guarantees hold ONLY per partition—pick partition keys aligned with consistency needs.",
      "Consumer Group parallelism caps at `1 active consumer per partition` (`N <= P`).",
      "Monitor `HighWatermark - CommittedOffset` consumer lag per partition to detect hot keys or stalled handlers early.",
    ],
    glossaryTermIds: ["partition-offset", "kafka-partition", "consumer-lag"],
    references: [
      {
        id: "ref-kafka-concepts",
        title: "Apache Kafka Documentation: Introduction, Topics, Logs & Consumer Groups",
        source: "Apache Software Foundation",
        url: "https://kafka.apache.org/documentation/#intro_concepts_and_terms",
        kind: "documentation",
        note: "Authoritative specification of partitions, offsets, per-partition ordering guarantees, and consumer group assignment.",
      },
      {
        id: "ref-kafka-consumers",
        title: "Apache Kafka Documentation: Consumer Groups & Offset Management",
        source: "Apache Software Foundation",
        url: "https://kafka.apache.org/documentation/#consumergroups",
        kind: "documentation",
        note: "Explains rebalancing semantics, lag behavior, and single-consumer-per-partition limits.",
      },
    ],
  },

  // =========================================================================
  // 94. Multi-region Architecture
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-94-multi-region-architecture",
    slug: "multi-region-architecture",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 94,
    order: 6,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t6-41-database-replication", "t6-44-cap-theorem", "t6-45-pacelc-theorem"],
    tags: ["multi-region", "replication", "failover", "geo-routing", "consistency"],
    title: "Multi-region Architecture",
    subtitle: "Geographic routing, Active-Passive vs Active-Active replication lag, conflicts, and regional failover",
    summary:
      "Design systems spanning continents: route readers to local replicas (~16 ms vs ~135 ms cross-ocean), compare Active-Passive write forwarding against Active-Active write-write conflicts, and execute primary regional failover.",
    learningObjectives: [
      "Explain how Geo-DNS/Anycast routing cuts read tail latency dramatically by serving nearby regional replicas—and how async replication lag causes stale read anomalies.",
      "Contrast Active-Passive (single primary, zero write conflicts, slower remote writes) with Active-Active (fast local writes everywhere, write-write conflict hazard).",
      "Analyze regional failover dynamics during primary outages, including un-replicated async commit loss vs synchronous quorum write latency.",
    ],
    theorySections: [
      {
        id: "multi-region-geo-consistency",
        heading: "Speed of Light Limits, Geo-Routing & Replication Latency",
        summary:
          "Fiber light speed locks cross-continent RTT to 60–200 ms; you cannot bypass physics—you must choose between cross-region sync latency or async eventual consistency.",
        body: "Even in a vacuum, a signal takes ~45 ms one-way across oceans, and real submarine fiber adds ~100–200 ms round-trip between US-East, EU-West, and Singapore. **Geographic Routing** (Geo-DNS or Anycast) keeps user reads fast (~16 ms) by hitting local regional stacks. However, **PACELC** reminds us: even when the network isn't partitioned (`E`), systems must trade **Latency (`L`) vs Consistency (`C`)**. In **Asynchronous Replication**, the Primary commits locally without waiting for distant regions—reads in EU-West return instantaneously, yet can see slightly **stale** data during the ~120 ms replication lag window (and break read-your-own-writes unless session-pinned to Primary).",
        keyPoints: [
          "Synchronous cross-region consensus (`Spanner`/`CockroachDB`) eliminates stale/lost committed writes at the cost of paying cross-region WAN RTT on every write.",
          "Asynchronous regional replicas deliver fast local writes + reads, sacrificing read-your-own-writes across regions and losing the last few milliseconds of writes on sudden Primary collapse.",
          "Never hide cross-region database dependencies inside chatty synchronous N+1 RPC loops.",
        ],
      },
      {
        id: "multi-region-active-passive-vs-active",
        heading: "Active-Passive vs Active-Active & Regional Failover Hazards",
        summary:
          "Active-Passive avoids write-write conflicts at the cost of failover coordination; Active-Active writes everywhere locally at the cost of conflict resolution.",
        body: "In **Active-Passive**, one region (`US-East`) owns all writes (`RW`) while standby regions (`EU-West`, `AP-SE`) serve local read replicas (`RO`). Writes from Europe forward across the Atlantic (~135 ms) to `US-East`, guaranteeing strict single-leader ordering. If `US-East` fails completely, an operator or automated health-checker triggers **Regional Failover**, promoting `EU-West` to Primary (while checking for any un-replicated WAL gap or split-brain fencing). In **Active-Active**, users in *every* region write locally in ~18 ms—but concurrent edits to the same record in `US-East` and `EU-West` during replication lag create **Write-Write Conflicts** requiring CRDTs, LWW timestamps (dangerous under clock skew!), or conflict-free domain partitioning (homing each EU user's shard strictly in EU!).",
        keyPoints: [
          "Partitioned Multi-Region (Home-Region Sharding) is a golden middle ground: EU users' home writes go to EU, US users' writes go to US, eliminating active-active conflicts cleanly.",
          "Failover scripts that rarely run in drills frequently fail in production due to stale DNS TTLs, expired standby permissions, or split-brain dual primaries.",
          "If a whole region goes dark, shifting 100% traffic to another region requires pre-provisioned headroom so failover doesn't cascade-melt the healthy region.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "multi-region-architecture",
      stepLabels: [
        "Compare Active-Passive write forwarding vs local Geo-Read",
        "Observe Active-Active concurrent Write-Write Conflict",
        "Sync async replication across regions",
        "Inject Primary Outage & execute Regional Failover",
      ],
      challengeTargetSummary:
        "Observe an Active-Active Write-Write Conflict AND execute a healthy Active-Passive Regional Failover during a Primary Outage.",
      challengeValidationKey: "multiregion-conflict-and-failover",
    },
    guidedSteps: [
      {
        id: "mr-step-1",
        title: "See Async Replication Lag on Local Geo-Reads",
        instruction:
          "Stay in `Active-Passive`, click `Write` on `US-East (IAD)`, then immediately click `Geo-Read` on `EU-West (FRA)` before syncing.",
        recommendedAction: "Write on US-East, then immediately Geo-Read on EU-West.",
        observationPrompt:
          "`EU-West` responds fast in 16 ms—yet returns `v1 STALE` compared to `US-East v2` until `Sync Async Replication` catches up.",
      },
      {
        id: "mr-step-2",
        title: "Trigger Concurrent Write-Write Conflict in Active-Active",
        instruction:
          "Switch topology to `Active-Active`, click `Write` on `US-East`, then immediately click `Write` on `EU-West` without syncing.",
        recommendedAction: "Toggle Active-Active, then Write US-East + Write EU-West.",
        observationPrompt:
          "Both regions committed locally in 18 ms (`v4`), causing an async **Write-Write Conflict** across continents!",
      },
      {
        id: "mr-step-3",
        title: "Survive a Primary Outage via Active-Passive Failover",
        instruction:
          "Switch back to `Active-Passive`, click `Toggle Primary Outage`, and click `Promote Failover` on `EU-West (FRA)`.",
        recommendedAction: "Select Active-Passive -> Toggle Primary Outage -> Promote Failover on EU-West.",
        observationPrompt:
          "Writes fail safely until `EU-West` is promoted to Primary (`RW`), restoring global writes.",
      },
    ],
    experiments: [
      {
        id: "mr-exp-geo-fallback",
        title: "Automatic Read Failover During Local Region Outage",
        hypothesis:
          "While `US-East` is down (`OUTAGE`), clicking `Geo-Read` on `US-East` automatically fails over to healthy `EU-West` (~115 ms).",
        controlsToAdjust: ["Ensure US-East is OUTAGE", "Click Geo-Read on US-East"],
        expectedObservation:
          "Health checks redirect US readers transparently to the nearest healthy peer stack.",
        takeaway:
          "Geo-DNS health checks preserve read availability during regional disruptions.",
      },
      {
        id: "mr-exp-sync-convergence",
        title: "Async Convergence After Lag Window",
        hypothesis:
          "Clicking `Sync Async Replication` converges all healthy regions to identical version `latestVersion`, eliminating stale read flags.",
        controlsToAdjust: ["Write to Primary", "Observe STALE read on replica", "Click Sync Async Replication", "Geo-Read again"],
        expectedObservation:
          "Replica transitions smoothly from `vN-1 STALE` to `vN FRESH`.",
        takeaway:
          "Async replicas converge eventually once WAL replication streams catch up.",
      },
    ],
    failureScenarios: [
      {
        id: "mr-fail-lww-clock-skew",
        title: "Silent Data Corruption from LWW Active-Active Conflict Resolution",
        trigger: "Two regions accept simultaneous Active-Active balance updates and resolve conflicts using wall-clock Last-Write-Wins (`updated_at`).",
        impact: "Server clock drift (+500 ms NTP skew) silently lets an older write overwrite a newer withdrawal/edit permanently.",
        mitigation: "Prefer Home-Region partitioning (`tenant/user -> homeRegion`), CRDTs for mergeable sets/counters, or TrueTime/Raft quorum for strict money ledgers.",
      },
      {
        id: "mr-fail-split-brain-promotion",
        title: "Split-Brain Dual Primary on Premature Failover",
        trigger: "Network flap disconnects EU standby from US primary; automated failover promotes EU before fencing old US primary.",
        impact: "Both US and EU accept divergent writes as primaries concurrently; reconciling diverged B-tree pages later requires painful manual surgery.",
        mitigation: "Fence old primary (revoke write lease / quorum witness / drain gateway routes) before promoting standby.",
      },
    ],
    challenge: {
      id: "mr-challenge",
      title: "Prove Active-Active Conflict Trade-Offs & Execute Regional Failover",
      prompt:
        "Trigger a Write-Write Conflict in `Active-Active` mode, then switch to `Active-Passive`, simulate Primary Outage, and promote `EU-West` (or `AP-SE`) as Primary.",
      hints: [
        "1) Switch to `Active-Active` and click `Write` on two different regions back-to-back without syncing.",
        "2) Switch to `Active-Passive`, click `Toggle Primary Outage`, and click `Promote Failover` on a healthy replica.",
      ],
      successMessage:
        "Multi-region trade-offs verified! You observed both active-active conflicts and controlled active-passive regional failover.",
    },
    nodeExplanations: [
      {
        nodeId: "region-primary",
        label: "Primary Write Region",
        role: "Serializes authoritative writes and streams WAL updates to remote regions.",
        healthyBehavior: "Guarantees conflict-free single-leader history while shipping async updates outward.",
        failureMode: "Sudden crash leaves async un-replicated transactions behind if failover must run without waiting.",
        tuningTip: "Pin user sessions briefly to Primary right after a mutation to preserve read-your-own-writes.",
      },
      {
        nodeId: "region-replica",
        label: "Regional Standby / Co-Primary",
        role: "Serves low-latency geographic reads locally and stands ready for disaster failover promotion.",
        healthyBehavior: "Absorbs regional read surges in ~16 ms across continents.",
        failureMode: "Async lag causes temporarily stale reads; Active-Active writes risk divergent conflicts.",
        tuningTip: "Provision spare compute capacity in standby regions (or test GameDay scale-up) so failover survives full traffic.",
      },
    ],
    quiz: [
      {
        id: "mr-q1",
        conceptTag: "speed-of-light-pacelc",
        question: "Why can an Active-Passive database never simultaneously achieve 10 ms global cross-continent writes AND zero-lag synchronous global read consistency?",
        options: [
          {
            id: "a",
            text: "Speed-of-light WAN propagation between continents (~80–200 ms RTT) forces a trade-off between cross-region commit latency and eventual consistency (PACELC).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "TCP ports forbid international traffic above 1 Gbps.",
            whyWrong: "Bandwidth isn't the fundamental barrier; propagation speed-of-light RTT is.",
          },
          {
            id: "c",
            text: "JSON serializers run 100x slower in Europe.",
            whyWrong: "Compute serialization takes microseconds, while ocean fiber RTT takes tens of milliseconds.",
          },
          {
            id: "d",
            text: "DNS records expire every 10 ms.",
            whyWrong: "DNS TTLs do not cause replication propagation physics.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Physical fiber distance sets a hard lower bound on cross-region round-trip consensus latency.",
      },
      {
        id: "mr-q2",
        conceptTag: "active-active-conflict",
        question: "What fundamental hazard arises when two regions in an async Active-Active setup accept concurrent writes to the exact same key?",
        options: [
          {
            id: "a",
            text: "Write-write conflicts occur during the replication lag window, risking lost updates under naive Last-Write-Wins or requiring CRDTs/conflict resolution.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All read replicas shut down automatically.",
            whyWrong: "Reads continue locally; the hard problem is reconciling concurrent writes.",
          },
          {
            id: "c",
            text: "HTTP POST stops supporting JSON bodies.",
            whyWrong: "Transport encoding is unaffected.",
          },
          {
            id: "d",
            text: "Database primary keys turn into floats.",
            whyWrong: "Schema types remain intact.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Multi-primary writes maximize availability and local write speed at the cost of explicit conflict detection/merging complexity.",
      },
      {
        id: "mr-q3",
        conceptTag: "home-region-sharding",
        question: "How do many global SaaS apps keep local low-latency reads AND writes without suffering Active-Active write-write conflicts?",
        options: [
          {
            id: "a",
            text: "Home-Region Partitioning (Geo-Sharding): bind each customer/workspace to one primary region near them while routing requests to their home shard.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Turn off database durability completely.",
            whyWrong: "Durability is still required per home region.",
          },
          {
            id: "c",
            text: "Put all users worldwide in US-East with zero replicas.",
            whyWrong: "Leaves distant continents with slow 150–250 ms round trips.",
          },
          {
            id: "d",
            text: "Use `robots.txt` across regions.",
            whyWrong: "`robots.txt` is for web crawlers, not databases.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Regional user homing also simplifies GDPR/data-residency compliance cleanly.",
      },
      {
        id: "mr-q4",
        conceptTag: "stale-replica-read",
        question: "A user updates their avatar in Tokyo (forwarded to US-East Primary), reloads the page immediately, and reads the old avatar from the Tokyo replica. Why?",
        options: [
          {
            id: "a",
            text: "Async replication lag left the local Tokyo replica temporarily behind Primary (breaking Read-Your-Own-Writes consistency).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Tokyo's CPU inverted the RGB pixels.",
            whyWrong: "It's stale version lag, not image corruption.",
          },
          {
            id: "c",
            text: "HTTPS strips POST bodies internationally.",
            whyWrong: "The write succeeded on Primary; the read hit an un-converged replica.",
          },
          {
            id: "d",
            text: "Active-Passive forbids local reads.",
            whyWrong: "Active-Passive encourages local replica reads, which is why read-your-own-writes pinning matters.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Fix this UX bug by routing recent writers (`last_write_ts` cookie or LSN watermark) to Primary briefly.",
      },
      {
        id: "mr-q5",
        conceptTag: "failover-risk",
        question: "Why should engineering teams regularly run automated Multi-Region Failover GameDays instead of trusting untested Disaster Runbooks?",
        options: [
          {
            id: "a",
            text: "Untested failovers routinely break on hidden cross-region IAM gaps, stale DNS TTLs, overloaded cold standbys, or split-brain risks during real outages.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "GameDays reduce fiber speed-of-light latency to 0 ms.",
            whyWrong: "Speed of light is fixed; GameDays validate operational readiness.",
          },
          {
            id: "c",
            text: "Failover drills delete production logs cleanly.",
            whyWrong: "Drills validate resilience without destroying data.",
          },
          {
            id: "d",
            text: "DNS resolves without TTLs during drills.",
            whyWrong: "Drills reveal whether real DNS TTL propagation delays slow down RTO.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "If failover isn't continuously exercised (e.g., Netflix Chaos Kong), you don't truly know if your standby survives production load.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Global Read-Heavy Platforms (Shopify / Netflix / GitHub)",
        scenario:
          "Serve Geo-routed reads from local regional caches and read replicas while coordinating primary writes and regional failover orchestration.",
        whyItFits:
          "Sub-20ms read UX globally with predictable single-leader correctness on mutations.",
      },
      {
        system: "Globally Distributed SQL (CockroachDB / Cloud Spanner)",
        scenario:
          "Partition data ranges across Raft consensus groups with quorum-replicated durability across zones/regions.",
        whyItFits:
          "Provides linearizable multi-region writes without ad-hoc active-active conflict resolution when correctness outweighs 100 ms WAN commit RTT.",
      },
    ],
    tradeOffs: {
      pros: [
        "Survives full cloud-region outages and slashes geographic user read latency across continents.",
        "Supports data residency rules when partitioned cleanly by home region.",
      ],
      cons: [
        "Cross-region data egress charges, doubled/tripled infra cost, and complex failover/split-brain engineering.",
        "Async topologies introduce stale reads or active-active write conflicts; sync topologies add cross-ocean write latency.",
      ],
      useWhen:
        "Global low-latency user base, strict regional availability SLAs (`>= 99.99%`), or regulatory data residency.",
      avoidWhen:
        "Early-stage products serving one region well within a Multi-AZ single-region deployment (start Multi-AZ before Multi-Region!).",
    },
    commonMisconceptions: [
      {
        misconception: "Turning on Active-Active automatically solves availability with zero extra app complexity.",
        reality: "Multi-master async replication forces your application and data model to handle concurrent write conflicts, clock skew, and duplicate processing.",
      },
      {
        misconception: "Multi-AZ (Availability Zones in 1 region) and Multi-Region are the same thing.",
        reality: "Multi-AZ guards against single-datacenter power/rack failures at ~1–2 ms fiber distance; Multi-Region survives whole-region cloud control-plane or geographic outages at ~80–200 ms WAN distance.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models 3 discrete cloud regions (`us-east`, `eu-west`, `ap-southeast`) with single-scalar integer versions and manual async replication sync.",
        "Assumes Geo-DNS redirects reads instantaneously on region outage flags.",
      ],
      limitations: [
        "Does not simulate CRDT lattices, TrueTime/HLC timestamps, partial DNS TTL caching delays, or Multi-AZ vs Multi-Region quorum splits.",
        "All states remain deterministic in-memory simulations.",
      ],
      disclaimer:
        "Educational multi-region topology simulator emphasizing replication lag, conflicts, and failover.",
    },
    keyTakeaways: [
      "Physics sets cross-ocean RTT (~80–200 ms); choose between sync commit latency vs async eventual consistency/conflicts.",
      "Active-Passive eliminates multi-primary write conflicts; Active-Active requires conflict resolution or Home-Region sharding.",
      "Always fence old primaries and drill regional failovers under realistic traffic.",
    ],
    glossaryTermIds: ["multi-region-failover", "eventual-consistency", "pacelc-theorem"],
    references: [
      {
        id: "ref-gcp-multi-region",
        title: "Google Cloud Architecture Framework: Multi-Region Reliability Design",
        source: "Google Cloud",
        url: "https://cloud.google.com/architecture/framework/reliability/multi-region",
        kind: "documentation",
        note: "Explains multi-region availability vs latency trade-offs, failover, and consistency choices.",
      },
      {
        id: "ref-aws-multi-region",
        title: "AWS Multi-Region Fundamentals Whitepaper",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/whitepapers/latest/aws-multi-region-fundamentals/aws-multi-region-fundamentals.html",
        kind: "documentation",
        note: "Compares Active-Passive, Active-Active, replication patterns, and DNS failover.",
      },
    ],
  },

  // =========================================================================
  // 95. Disaster Recovery, RPO and RTO
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-95-disaster-recovery-rpo-and-rto",
    slug: "disaster-recovery-rpo-and-rto",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 95,
    order: 7,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t9-72-write-ahead-logging", "t12-94-multi-region-architecture"],
    tags: ["disaster-recovery", "rpo", "rto", "backup", "pilot-light", "warm-standby"],
    title: "Disaster Recovery, RPO and RTO",
    subtitle: "Measuring RPO (acceptable data loss in time) vs RTO (restoration downtime) across DR tiers and budget",
    summary:
      "Translate business continuity targets into engineering architectures: compare Backup & Restore, Pilot Light, Warm Standby, and Active-Active across RPO (data loss in minutes), RTO (downtime duration), and infrastructure cost multipliers.",
    learningObjectives: [
      "Define RPO strictly as the maximum acceptable data loss measured in **time** (how old the recovered state may be), NOT in bytes/rows or downtime.",
      "Define RTO strictly as the target elapsed **time** to restore live service operation after a disaster.",
      "Evaluate cost-vs-resilience trade-offs across the 4 canonical DR architectures (Backup & Restore, Pilot Light, Warm Standby, Multi-Site Active-Active).",
    ],
    theorySections: [
      {
        id: "dr-rpo-vs-rto",
        heading: "RPO (Data Loss in Time) vs RTO (Downtime in Time)",
        summary:
          "RPO looks **backward** in time from the crash ('how many minutes of transactions can we lose?'); RTO looks **forward** ('how many minutes until customers are back online?').",
        body: "Imagine a primary region outage strikes at `14:00 UTC`. **RPO (Recovery Point Objective)** asks: *How far back in time may our recovered database lag?* If backups run hourly at `:00`, restoring from the `13:00` snapshot leaves **60 minutes of lost transactions** (`RPO = 60 min`, always measured in **time**). Adding continuous WAL/point-in-time archival cuts RPO to seconds or ~5 minutes. **RTO (Recovery Time Objective)** asks: *How long can the service stay unavailable while we restore databases, boot compute, and update DNS?* Restoring a 5 TB snapshot + provisioning VPCs might take `4 hours` (`RTO = 240 min`), whereas pre-running a Warm Standby recovers in `~10 min`.",
        keyPoints: [
          "RPO = Data Loss Tolerance measured in TIME (seconds/minutes/hours since last durable replicated/backed-up checkpoint).",
          "RTO = Service Restoration Tolerance measured in TIME (detection + infrastructure recovery + verification + DNS cutover).",
          "Zero RPO + Zero RTO costs ~10x infrastructure and demands Multi-Region consensus/active-active—overkill for internal admin dashboards!",
        ],
      },
      {
        id: "dr-four-tiers",
        heading: "Choosing Between the 4 Canonical DR Architectures",
        summary:
          "Match each microservice tier to its real business impact instead of blindly buying 10x Active-Active everywhere.",
        body: "Cloud architecture organizes Disaster Recovery along four tiers scaling from cheapest/slowest to fastest/costliest: (1) **Backup & Restore** (`1x` cost, RPO ~hours, RTO ~hours): cold cross-region snapshots & Infrastructure-as-Code templates rebuilt on disaster. (2) **Pilot Light** (`~2.5x`, RPO ~5m, RTO ~45m): stateful databases replicate continuously cross-region while app servers stay shut down until triggered. (3) **Warm Standby** (`~5x`, RPO ~1m, RTO ~10m): scaled-down live copy of the full app runs continuously and scales up rapidly on failover. (4) **Multi-Site Active-Active** (`~10x`, RPO ~0, RTO <1m): all regions serve live production load synchronously/near-synchronously.",
        keyPoints: [
          "Snapshots stored only inside the *same* cloud region or same IAM root fail against regional disasters or ransomware—use cross-region **immutable** (Object Lock / WORM) backups.",
          "An untested backup is NOT a backup—corrupted pg_dump archives discovered during an outage push real RTO to infinity.",
          "Automate failover runbooks with Terraform/IaC so humans aren't hand-clicking AWS console steps in panic at 03:00 AM.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "disaster-recovery-rpo-rto",
      stepLabels: [
        "Select Business RPO/RTO SLA Targets",
        "Run Disaster Drill on Backup & Restore (observe breach)",
        "Compare Pilot Light vs Warm Standby cost multipliers",
        "Verify passing RPO & RTO drill recovery",
      ],
      challengeTargetSummary:
        "Run a Disaster Drill that exposes an SLA breach (e.g. Backup & Restore against RPO<=5m), then upgrade to a tier meeting both RPO & RTO targets cleanly.",
      challengeValidationKey: "dr-rpo-rto-rightsize",
    },
    guidedSteps: [
      {
        id: "dr-step-1",
        title: "Test Backup & Restore Against Standard SaaS Targets",
        instruction:
          "Keep `Standard SaaS (RPO<=5m, RTO<=15m)` selected and click `Simulate Region Disaster Drill` on `Backup & Restore`.",
        recommendedAction: "Click `Simulate Region Disaster Drill` with `Backup & Restore` active.",
        observationPrompt:
          "Observed RPO = `60 min` (lost 1 hour of transactions) and RTO = `240 min` (4 hours downtime)—both breach Standard SaaS SLO targets!",
      },
      {
        id: "dr-step-2",
        title: "Compare Pilot Light vs Warm Standby",
        instruction:
          "Click `Pilot Light` (`RPO=5m, RTO=45m, 2.5x Cost`), notice RPO passes while RTO still breaches `<=15m`, then select `Warm Standby` and re-run the drill.",
        recommendedAction: "Select `Warm Standby` and click `Simulate Region Disaster Drill`.",
        observationPrompt:
          "`Warm Standby` achieves RPO=`1m` and RTO=`10m` within budget at `5x` cost (saving half the cost of `10x Active-Active`).",
      },
    ],
    experiments: [
      {
        id: "dr-exp-fintech-zero-loss",
        title: "Strict FinTech Zero-Loss Requirement",
        hypothesis:
          "Selecting `Strict FinTech (RPO<=1m, RTO<=10m)` rules out Backup & Restore and Pilot Light (`RTO=45m`), forcing Warm Standby (`5x`) or Active-Active (`10x`).",
        controlsToAdjust: ["Select Strict FinTech preset", "Compare Pilot Light vs Warm Standby vs Active-Active"],
        expectedObservation:
          "Only tiers with live pre-warmed compute + continuous WAL replication hit `<10 min` RTO.",
        takeaway:
          "Compute boot time + cold snapshot restore makes sub-15-minute RTO impossible without pre-provisioned standby capacity.",
      },
      {
        id: "dr-exp-archive-cost-save",
        title: "Right-Sizing Non-Critical Batch Apps",
        hypothesis:
          "Switching to `Archive App (RPO<=60m, RTO<=240m)` allows `Backup & Restore` (`1x` cost) to pass every target without overspending.",
        controlsToAdjust: ["Select Archive App preset", "Select Backup & Restore", "Simulate Drill"],
        expectedObservation:
          "Tier satisfies SLA cleanly at `1x` baseline budget—saving 80–90% over Warm Standby / Active-Active.",
        takeaway:
          "Align DR spend rigorously to actual business downtime cost rather than over-engineering every service.",
      },
    ],
    failureScenarios: [
      {
        id: "dr-fail-ransomware-backups",
        title: "Same-Account Compromised Credentials Wiping Backups & Primary Together",
        trigger: "Backups sit in a writable S3 bucket inside the same primary AWS/GCP account with shared admin IAM keys.",
        impact: "Attacker or buggy cleanup script deletes both live DB and backups simultaneously—actual RPO becomes infinite permanent loss.",
        mitigation: "Replicate backups into an isolated DR account protected by Object Lock (WORM immutability) and MFA/break-glass governance.",
      },
      {
        id: "dr-fail-untested-restore",
        title: "Cold Snapshot Restore Corrupts or Exceeds DNS/Capacity Quota Limits",
        trigger: "Team takes nightly snapshots for 2 years without ever running a restore drill into the DR region.",
        impact: "During an outage, DR region hits vCPU quota caps, missing encryption KMS keys, and broken schema migrations—multiplying RTO from 1 hour to 18 hours.",
        mitigation: "Run automated quarterly restore validation + periodic failover drills measuring real observed RTO.",
      },
    ],
    challenge: {
      id: "dr-challenge",
      title: "Prove DR Tier Selection & Meet RPO/RTO Targets",
      prompt:
        "Observe an RPO/RTO SLA breach in a Disaster Drill, then switch to an architecture tier that meets both business RPO and RTO targets.",
      hints: [
        "1) With `Standard SaaS (RPO<=5m, RTO<=15m)`, run a drill on `Backup & Restore` (triggers SLA breach).",
        "2) Select `Warm Standby` (or `Multi-Site Active-Active`) and click `Simulate Region Disaster Drill` again.",
      ],
      successMessage:
        "DR planning verified! You balanced data-loss tolerance (RPO), recovery downtime (RTO), and infrastructure cost multipliers.",
    },
    nodeExplanations: [
      {
        nodeId: "rpo-checkpoint",
        label: "RPO Recovery Checkpoint (Data Age)",
        role: "Determines how frequently durable state snapshots or continuous WAL streams leave the primary region.",
        healthyBehavior: "Cross-region WAL shipping shrinks lost data time from hours (snapshots) to seconds/minutes.",
        failureMode: "Relying only on nightly snapshots exposes up to 24 hours of unrecoverable business transactions.",
        tuningTip: "Store continuous WAL archives cross-region with immutable Object Lock retention.",
      },
      {
        nodeId: "rto-runbook",
        label: "RTO Restoration Pipeline",
        role: "Executes infra scale-up, replica promotion, DNS cutover, and smoke checks after disaster detection.",
        healthyBehavior: "Pre-warmed compute + automated IaC shrinks restoration time reliably under SLA limits.",
        failureMode: "Manual ticket approvals, un-cached container pulls, and missing regional quotas blow past RTO budgets.",
        tuningTip: "Pre-verify DR region service quotas and automate traffic shifting end-to-end.",
      },
    ],
    quiz: [
      {
        id: "dr-q1",
        conceptTag: "rpo-definition",
        question: "What does an RPO (Recovery Point Objective) of **5 minutes** literally mean?",
        options: [
          {
            id: "a",
            text: "After a disaster, the business can tolerate losing at most 5 minutes' worth of recent committed transactions measured backward in time.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The team promises to boot replacement servers within 5 minutes.",
            whyWrong: "Service restoration downtime is **RTO**, not RPO!",
          },
          {
            id: "c",
            text: "Every disk snapshot must stay smaller than 5 MB.",
            whyWrong: "RPO is always measured in time, never file size.",
          },
          {
            id: "d",
            text: "Requests take 5 milliseconds.",
            whyWrong: "Latency is unrelated to disaster RPO.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Memorize the clean mnemonic: R**P**O = **P**ast data loss allowed (in time); R**T**O = **T**ime until service returns.",
      },
      {
        id: "dr-q2",
        conceptTag: "rto-definition",
        question: "Which outage duration metric measures the maximum elapsed time allowed between disaster onset and live service restoration?",
        options: [
          {
            id: "a",
            text: "RTO (Recovery Time Objective).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "RPO (Recovery Point Objective).",
            whyWrong: "RPO measures acceptable data loss in time.",
          },
          {
            id: "c",
            text: "TTL (Time To Live).",
            whyWrong: "TTL governs DNS/cache freshness lifetimes.",
          },
          {
            id: "d",
            text: "MTBF (Mean Time Between Failures).",
            whyWrong: "MTBF tracks average interval between failures, not recovery deadline.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RTO tracks total recovery duration: detection + DB promotion/restore + compute spin-up + DNS cutover.",
      },
      {
        id: "dr-q3",
        conceptTag: "pilot-light-vs-warm-standby",
        question: "How does **Pilot Light** differ primarily from **Warm Standby**?",
        options: [
          {
            id: "a",
            text: "Pilot Light keeps core stateful databases replicating continuously while compute stays powered off/cold; Warm Standby keeps a scaled-down live app stack running continuously.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Pilot Light disables database backups completely.",
            whyWrong: "Continuous data replication is the defining feature of Pilot Light.",
          },
          {
            id: "c",
            text: "Warm Standby serves 100% of global write traffic concurrently.",
            whyWrong: "Serving live multi-region production load simultaneously describes Active-Active.",
          },
          {
            id: "d",
            text: "Pilot Light is always 5x more expensive than Active-Active.",
            whyWrong: "Pilot Light (~2.5x) sits far cheaper than Active-Active (~10x).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keeping compute scaled-down & live in Warm Standby slashes RTO from ~45m to ~10m at ~2x Pilot Light's compute cost.",
      },
      {
        id: "dr-q4",
        conceptTag: "immutable-backups",
        question: "Why should critical database backups replicate to a separate cloud account with Object Lock (WORM immutability)?",
        options: [
          {
            id: "a",
            text: "So compromised admin keys, accidental automation deletes, or ransomware in the primary account cannot wipe backups alongside live databases.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To reduce PostgreSQL row serialization size by 90%.",
            whyWrong: "WORM isolation protects integrity against deletion, not compression.",
          },
          {
            id: "c",
            text: "To enable Active-Active multi-master writes.",
            whyWrong: "Backups are cold recovery artifacts, not live write replicas.",
          },
          {
            id: "d",
            text: "Because S3 forbids storing backups in any US region.",
            whyWrong: "Any region supports S3 Object Lock.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Blast-radius isolation across accounts + immutable retention saves companies from catastrophic account compromise.",
      },
      {
        id: "dr-q5",
        conceptTag: "cost-tradeoff",
        question: "An internal weekly expense reporting tool costs $500/hr in downtime. Should you architect it as 10x Multi-Region Active-Active just to hit RTO < 30s?",
        options: [
          {
            id: "a",
            text: "No—Active-Active cost far exceeds downtime impact; Backup & Restore (or Pilot Light) aligns DR spend with actual business risk.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—every internal microservice legally requires RTO = 0.",
            whyWrong: "Engineering teams classify tiers (`Tier-0..Tier-3`) by true business cost of downtime and data loss.",
          },
          {
            id: "c",
            text: "Only if you disable automated tests.",
            whyWrong: "Unrelated to testing.",
          },
          {
            id: "d",
            text: "Yes—because Backup & Restore never persists SQL rows.",
            whyWrong: "Snapshots persist full DB state cleanly at the snapshot interval.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Great system design balances DR guarantees (`RPO/RTO`) directly against capital cost and operational complexity.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Tier-0 Payment & Auth Core (Warm Standby / Active-Active)",
        scenario:
          "Core ledger & login stacks justify 5x–10x multi-region synchronous/warm standby footprints to hold RPO near 0 and RTO under minutes.",
        whyItFits:
          "Every minute of auth/checkout outage costs massive revenue and violates strict enterprise SLAs.",
      },
      {
        system: "Tier-2 Analytics Dashboards & Internal Portals (Backup & Restore / Pilot Light)",
        scenario:
          "Use cross-region immutable object backups + continuous DB snapshots with automated Terraform spin-up runbooks.",
        whyItFits:
          "Achieves solid disaster survivability at 1x–2.5x cost without burning engineering time on multi-region conflict logic.",
      },
    ],
    tradeOffs: {
      pros: [
        "Explicit numeric RPO & RTO contracts turn vague 'high availability' goals into verifiable budgets and drill criteria.",
        "Tiered DR lets organizations spend 10x resilience budget strictly on Tier-0 revenue-critical systems.",
      ],
      cons: [
        "Tighter RPO (`-> 0`) requires synchronous or near-synchronous replication overhead, increasing commit latency and infra bills.",
        "Tighter RTO (`-> 0`) requires keeping idle/live standby compute warm 24/7.",
      ],
      useWhen:
        "Defining business continuity SLAs, cloud disaster architecture plans, and quarterly resilience drill criteria.",
      avoidWhen:
        "Do not confuse local High Availability (Multi-AZ load-balanced pods) with full Disaster Recovery (surviving region loss/corruption).",
    },
    commonMisconceptions: [
      {
        misconception: "RPO stands for how long it takes servers to boot up after a crash.",
        reality: "No—that's RTO (Recovery Time Objective). RPO is acceptable **data loss** measured in time backward from the failure.",
      },
      {
        misconception: "Syncing live deletes to a cross-region read replica replaces offline backups.",
        reality: "An accidental `DROP TABLE` or malicious `DELETE` replicates faithfully in milliseconds to all live replicas; you STILL need point-in-time / immutable backups!",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Uses stylized canonical RPO/RTO/cost profiles (`1x`, `2.5x`, `5x`, `10x`) across the 4 AWS/GCP DR tiers.",
        "Assumes drill execution validates whether the selected tier fits both selected RPO and RTO thresholds.",
      ],
      limitations: [
        "Does not simulate variable snapshot restore times by TB dataset size, DNS TTL propagation variance, or partial degraded-mode degradation.",
        "Designed to cement RPO vs RTO definitions and cost-tradeoff intuition.",
      ],
      disclaimer:
        "Educational DR planning model using canonical cloud tier benchmarks.",
    },
    keyTakeaways: [
      "RPO = maximum acceptable **data loss** measured in time; RTO = target **downtime** to restore live service.",
      "Live replication does NOT protect against accidental `DROP TABLE` or ransomware—maintain immutable cross-account backups.",
      "Classify workloads into DR tiers (`Backup`, `Pilot Light`, `Warm Standby`, `Active-Active`) matched to real downtime cost.",
    ],
    glossaryTermIds: ["rpo-rto", "multi-region-failover", "wal"],
    references: [
      {
        id: "ref-aws-dr-tiers",
        title: "Disaster Recovery of Workloads on AWS: Recovery in the Cloud",
        source: "AWS Whitepaper",
        url: "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html",
        kind: "documentation",
        note: "Canonical definitions of RPO, RTO, Backup & Restore, Pilot Light, Warm Standby, and Multi-Site Active-Active.",
      },
      {
        id: "ref-gcp-dr-planning",
        title: "Google Cloud Architecture: Disaster Recovery Planning Guide",
        source: "Google Cloud",
        url: "https://cloud.google.com/architecture/dr-scenarios-planning-guide",
        kind: "documentation",
        note: "Covers RPO/RTO measurement, cold/warm/hot DR topologies, and regular restore/failover testing.",
      },
    ],
  },

  // =========================================================================
  // 96. Multi-tenancy and Tenant Isolation
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t12-96-multi-tenancy-and-tenant-isolation",
    slug: "multi-tenancy-and-tenant-isolation",
    trackId: "track-12",
    trackSlug: "large-scale-architecture",
    number: 96,
    order: 8,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t8-62-bulkhead-pattern", "t10-77-rbac-vs-abac", "t10-79-api-security-and-rate-limiting"],
    tags: ["multi-tenancy", "rls", "noisy-neighbor", "bulkhead", "silo-pool-bridge", "bola"],
    title: "Multi-tenancy and Tenant Isolation",
    subtitle: "Pool vs Bridge vs Silo data models, RLS authorization boundaries, and stopping noisy-neighbor contention",
    summary:
      "Serve thousands of SaaS customers safely: weigh Pool, Bridge, and Silo storage topologies, enforce unbypassable DB Row-Level Security against cross-tenant BOLA leaks, and isolate noisy-neighbor bursts with per-tenant quotas and bulkheads.",
    learningObjectives: [
      "Compare the three SaaS data isolation models—Pool (shared tables + `tenant_id`), Bridge (schema-per-tenant), and Silo (dedicated DB-per-tenant)—across cost, migration friction, and blast radius.",
      "Explain why authorization boundaries require defense-in-depth (verified JWT `tenant_id` claim + DB Row-Level Security policies) to prevent cross-tenant BOLA/IDOR leaks.",
      "Reproduce a noisy-neighbor connection/worker starvation incident and mitigate it cleanly with per-tenant rate quotas and bulkheads.",
    ],
    theorySections: [
      {
        id: "mt-data-and-auth-isolation",
        heading: "Pool vs Bridge vs Silo & Cross-Tenant Authorization Boundaries",
        summary:
          "Sharing infrastructure cuts SaaS unit costs 10x—yet one missing `WHERE tenant_id = ?` or absent RLS policy leaks private customer records across tenants.",
        body: "Multi-tenant SaaS architectures trade unit economics against isolation across three storage models: (1) **Pool Model** (shared tables with a `tenant_id` column) packs thousands of tenants onto one cluster cleanly with cheap onboarding and one migration, yet relies heavily on authorization hygiene. (2) **Bridge Model** shares one DB server with a separate PostgreSQL schema per tenant—balancing moderate isolation against tricky multi-thousand-schema migrations. (3) **Silo Model** gives enterprise whales dedicated physical DB clusters (highest isolation, highest operational cost & waste). Regardless of model, **never trust client headers (`X-Tenant-Id`) or manual app `WHERE` clauses alone**! Derive `tenant_id` strictly from the signed auth token, set it on DB session context, and enforce **PostgreSQL Row-Level Security (RLS)** as a defense-in-depth safety net blocking cross-tenant BOLA queries.",
        keyPoints: [
          "Always verify `resource.tenant_id === auth.tenantId` AND backstop Pool/Bridge schemas with database-level RLS policies.",
          "Include `tenant_id` in cache keys (`redis.get(\"tenant:\" + tid + \":user:\" + uid)`), S3 object prefixes, and observability logs!",
          "Be careful with shared connection pools (PgBouncer transaction pooling) when passing per-request session settings for RLS—reset `SET LOCAL` cleanly per transaction.",
        ],
      },
      {
        id: "mt-noisy-neighbor-contention",
        heading: "Resource Contention & Taming the Noisy Neighbor",
        summary:
          "Even with bulletproof Row-Level Security, Tenant A launching a 10x traffic spike can saturate shared DB pools, CPU, and queues—crashing innocent Tenant B.",
        body: "Security isolation does **not** automatically grant **performance isolation**. In a **Pool** deployment, suppose Tenant A fires an unthrottled bulk export or bot burst at `250 RPS` into a shared 100-connection worker pool: queued queries spike, Tenant B's p99 latency shoots from `28 ms` to `1,000+ ms`, and Tenant B starts receiving HTTP 500 timeouts! Defending against **Noisy Neighbors** requires multi-layered fairness: (1) **Per-Tenant Rate Limiting** (`token bucket` keyed by `tenantId`, NOT shared globally!) at the API gateway; (2) **Queue Fair Scheduling / Shuffle Sharding** so one tenant only touches a tiny subset of shards/workers; and (3) **Per-Tenant Bulkhead Caps** ensuring Tenant A can consume at most its slice while leaving guaranteed headroom for Tenant B.",
        keyPoints: [
          "A single global rate limiter fails multi-tenancy: Tenant A's flood trips the global cap and blocks Tenant B completely!",
          "Shuffle Sharding (assigning each tenant to e.g. 2 virtual workers out of 10) reduces noisy-neighbor blast radius dramatically vs simple pooling.",
          "Hybrid SaaS tiers often run SMBs in **Pool + RLS + Per-Tenant Quota** while selling Enterprise customers dedicated **Silo** clusters.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "large_scale_architecture",
      scenarioKey: "multi-tenancy-isolation",
      stepLabels: [
        "Trigger cross-tenant BOLA leak with RLS OFF",
        "Trigger Tenant A 250 RPS Noisy-Neighbor spike",
        "Enable DB RLS + Per-Tenant Bulkhead Quotas",
        "Verify zero leak and healthy Tenant B p99 latency",
      ],
      challengeTargetSummary:
        "Reproduce BOTH a cross-tenant BOLA leak (with RLS OFF) AND a noisy-neighbor Tenant B slowdown (with Bulkhead OFF), then isolate both while Tenant A stays at 250 RPS.",
      challengeValidationKey: "multitenant-full-isolation",
    },
    guidedSteps: [
      {
        id: "mt-step-1",
        title: "Catch Missing Authorization Boundary (Cross-Tenant BOLA)",
        instruction:
          "With `Pool (Shared Tables)` and `DB Row-Level Security (RLS): OFF`, click `Test Cross-Tenant BOLA Read`.",
        recommendedAction: "Click `Test Cross-Tenant BOLA Read` while RLS is OFF.",
        observationPrompt:
          "Event log flags a critical **BOLA / CROSS-TENANT LEAK** returning 12 Tenant B invoice rows to Tenant A!",
      },
      {
        id: "mt-step-2",
        title: "Observe Noisy-Neighbor Resource Contention",
        instruction:
          "Keep `Per-Tenant Quota + Bulkhead: OFF` and click `Tenant A: 250 RPS (Noisy Spike!)`.",
        recommendedAction: "Click `Tenant A: 250 RPS (Noisy Spike!)`.",
        observationPrompt:
          "Shared pool saturation pushes innocent **Tenant B p99** above 1,000 ms with rising error rates!",
      },
      {
        id: "mt-step-3",
        title: "Lock Down Authorization + Performance Boundaries",
        instruction:
          "Toggle `DB Row-Level Security (RLS): ON` AND `Per-Tenant Quota + Bulkhead: ON` (keeping Tenant A at 250 RPS), then test BOLA Read again.",
        recommendedAction: "Enable both `DB Row-Level Security` and `Per-Tenant Quota + Bulkhead`, then re-test BOLA Read.",
        observationPrompt:
          "DB RLS blocks cross-tenant reads (0 leaked rows) AND Tenant B's p99 drops immediately back to ~31 ms (0% errors) even under Tenant A's 250 RPS storm!",
      },
    ],
    experiments: [
      {
        id: "mt-exp-silo-isolation",
        title: "Comparing Silo DB Isolation vs Pool + Quotas",
        hypothesis:
          "Switching to `Silo (Dedicated DB)` isolates both cross-tenant queries and shared-pool contention physically at the cost of dedicated per-tenant DB infrastructure.",
        controlsToAdjust: ["Tenant A: 250 RPS", "Bulkhead: OFF", "Select Silo (Dedicated DB)", "Test BOLA Read"],
        expectedObservation:
          "Both BOLA reads and Tenant A CPU spikes fail to touch Tenant B's physically separate cluster.",
        takeaway:
          "Silo gives ironclad regulatory & performance isolation for high-paying Enterprise contracts; Pool + RLS + Bulkheads give great unit economics for thousands of SMB tenants.",
      },
      {
        id: "mt-exp-bridge-auth-need",
        title: "Why Bridge / Schema-Per-Tenant Still Needs Explicit Connection/Schema Scoping",
        hypothesis:
          "Under `Bridge` or `Pool`, forgetting RLS / session schema enforcement still permits accidental cross-tenant leakage if connection context isn't bound safely.",
        controlsToAdjust: ["Select Bridge (Schema/Tenant)", "Toggle RLS OFF vs ON", "Test BOLA Read"],
        expectedObservation:
          "Strict DB-enforced policy protects tenants cleanly whereas un-scoped connection usage leaks.",
        takeaway:
          "Defense-in-depth authorization (`JWT tenantId -> DB policy`) belongs at both API and DB layers.",
      },
    ],
    failureScenarios: [
      {
        id: "mt-fail-unpartitioned-cache-key",
        title: "Cross-Tenant Leakage Inside Shared Redis Cache",
        trigger: "Team secures Postgres with RLS perfectly, yet writes `redis.set(\"invoice:\" + id, payload)` without prefixing `tenantId`.",
        impact: "Tenant A requesting numeric `/invoices/101` hits Tenant B's cached invoice payload directly from Redis—bypassing DB RLS entirely!",
        mitigation: "Use UUIDs + mandatory structured multi-tenant cache keys (`t:{tenantId}:invoice:{id}`) via a centralized cache wrapper.",
      },
      {
        id: "mt-fail-pgbouncer-rls-leak",
        title: "Stale `SET app.current_tenant` Session Variable Across Pooled Connections",
        trigger: "Service sets `SET app.current_tenant = 'tenant_a'` using session-level `SET` over a transaction-pooled PgBouncer backend without `SET LOCAL` reset.",
        impact: "Next request from `tenant_b` reusing that pooled PostgreSQL backend silently executes with `tenant_a`'s RLS context!",
        mitigation: "Always scope tenant context with transaction-local `SET LOCAL` inside an explicit transaction block and `RESET` cleanly.",
      },
    ],
    challenge: {
      id: "mt-challenge",
      title: "Prove Defense Against Both Cross-Tenant Leaks & Noisy Neighbors",
      prompt:
        "1) Observe a BOLA leak with RLS OFF and a Tenant B slowdown at Tenant A 250 RPS with Bulkhead OFF. 2) Enable RLS + Bulkhead Quotas (or Silo DB) while Tenant A stays at 250 RPS so Tenant B runs at 0% error.",
      hints: [
        "1) Click `Test Cross-Tenant BOLA Read` with RLS OFF.",
        "2) Click `Tenant A: 250 RPS (Noisy Spike!)` with Bulkhead OFF.",
        "3) Enable `DB Row-Level Security` AND `Per-Tenant Quota + Bulkhead` (and optionally click `Test Cross-Tenant BOLA Read` again).",
      ],
      successMessage:
        "Multi-tenancy mastery verified! Data boundaries, DB authorization policies, and performance bulkheads keep co-located tenants isolated.",
    },
    nodeExplanations: [
      {
        nodeId: "tenant-auth-boundary",
        label: "Tenant Authorization & RLS Boundary",
        role: "Extracts verified `tenant_id` from server auth context and enforces row/schema scoping inside PostgreSQL.",
        healthyBehavior: "Blocks cross-tenant IDOR/BOLA queries even if an application query misses an explicit `WHERE` clause.",
        failureMode: "Relying solely on unverified `X-Tenant-Id` headers or global cache keys exposes other customers' records.",
        tuningTip: "Bind `SET LOCAL app.tenant_id` inside every DB transaction wrapper and unit-test cross-tenant isolation in CI.",
      },
      {
        nodeId: "tenant-bulkhead",
        label: "Per-Tenant Rate Quota & Pool Bulkhead",
        role: "Caps concurrency, queue depth, and RPS per `tenant_id` before shared compute or DB pools saturate.",
        healthyBehavior: "Absorbs Tenant A floods via 429s/throttling while Tenant B enjoys flat ~24–31 ms p99 latency.",
        failureMode: "Unscoped shared pools allow a single tenant cron job or spike to trigger cascading 504 outages for all customers.",
        tuningTip: "Apply per-tenant token buckets + shuffle sharding across worker/broker partitions.",
      },
    ],
    quiz: [
      {
        id: "mt-q1",
        conceptTag: "pool-vs-bridge-vs-silo",
        question: "Which multi-tenant data architecture offers lowest infrastructure cost per tenant and simplest schema migrations across 10,000 SMB customers?",
        options: [
          {
            id: "a",
            text: "Pool model (shared database and shared tables partitioned logically by a `tenant_id` column + RLS).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Silo model (10,000 separate RDS database clusters).",
            whyWrong: "Provisioning 10,000 idle-heavy DB clusters destroys unit economics for small SMB tiers.",
          },
          {
            id: "c",
            text: "Storing all tenant rows inside local browser `localStorage`.",
            whyWrong: "Client storage isn't a shared authoritative SaaS backend.",
          },
          {
            id: "d",
            text: "Deploying 10,000 separate DNS root domains manually.",
            whyWrong: "DNS domains do not isolate database rows.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Pool maximizes resource density and lets one DDL migration upgrade all 10,000 tenants at once—paired with strict RLS and quotas.",
      },
      {
        id: "mt-q2",
        conceptTag: "rls-defense-in-depth",
        question: "Why do security-mature SaaS backends enforce PostgreSQL Row-Level Security (RLS) *in addition* to application-level `WHERE tenant_id = ?` filters?",
        options: [
          {
            id: "a",
            text: "Defense in depth: if a future endpoint omits a `WHERE tenant_id` filter, the database engine itself refuses cross-tenant row visibility.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because RLS prevents noisy-neighbor CPU spikes automatically.",
            whyWrong: "RLS enforces authorization data isolation, NOT compute/connection quota fairness.",
          },
          {
            id: "c",
            text: "Because SQL databases forbid `WHERE` clauses on indexed columns.",
            whyWrong: "`WHERE tenant_id` works cleanly with indexes; RLS simply eliminates human omission bugs.",
          },
          {
            id: "d",
            text: "Because RLS compresses JSON payloads over TLS.",
            whyWrong: "RLS is an authorization policy inside Postgres.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "One forgotten ORM `.where({ tenantId })` across hundreds of routes is a guaranteed BOLA breach; DB RLS closes that entire bug class.",
      },
      {
        id: "mt-q3",
        conceptTag: "noisy-neighbor",
        question: "Even with PostgreSQL RLS active, Tenant A triggers a 250 RPS export surge in a Pool cluster and Tenant B starts timing out. What failed?",
        options: [
          {
            id: "a",
            text: "Performance/resource isolation (Noisy Neighbor): shared DB connections, CPU, and queue depth lacked per-tenant rate quotas and bulkheads.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "RLS leaked Tenant A's rows to Tenant B.",
            whyWrong: "Timing out due to saturated pools is a resource contention failure, not row disclosure.",
          },
          {
            id: "c",
            text: "UTF-8 strings stopped indexing.",
            whyWrong: "Charset encoding is unrelated.",
          },
          {
            id: "d",
            text: "DNS TTL fell below 1 second.",
            whyWrong: "DNS TTLs do not saturate pooled DB workers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Data isolation (`RLS`) and noisy-neighbor performance isolation (`per-tenant rate limit + bulkheads`) solve orthogonal failure modes!",
      },
      {
        id: "mt-q4",
        conceptTag: "per-tenant-vs-global-limit",
        question: "Why is a **global** `1,000 RPS` API rate limit harmful for a multi-tenant platform compared to **per-tenant** quotas?",
        options: [
          {
            id: "a",
            text: "A single noisy Tenant A blasting 1,000 RPS exhausts the shared global quota and causes HTTP 429 rejections for innocent Tenant B.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Global rate limiters never drop traffic.",
            whyWrong: "They drop traffic—just against the wrong innocent tenants.",
          },
          {
            id: "c",
            text: "Per-tenant rate limiters bypass HTTPS.",
            whyWrong: "Rate limiting runs after TLS termination.",
          },
          {
            id: "d",
            text: "Global limiters forbid Redis clustering.",
            whyWrong: "Key granularity (`global` vs `tenantId`), not Redis topology, determines fairness.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always key fairness limits by verified `tenantId` (plus an overarching global safety circuit breaker above the sum of quotas).",
      },
      {
        id: "mt-q5",
        conceptTag: "cache-and-pool-hygiene",
        question: "Which subtle bug can break tenant isolation even when PostgreSQL RLS is enabled?",
        options: [
          {
            id: "a",
            text: "Storing session tenant variables via non-local `SET` across pooled PgBouncer connections or forgetting `tenantId` prefixes in shared Redis cache keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Using HTTPS 1.3 for client connections.",
            whyWrong: "TLS 1.3 protects transport security.",
          },
          {
            id: "c",
            text: "Compiling TypeScript with strict mode.",
            whyWrong: "Strict typing reduces app bugs.",
          },
          {
            id: "d",
            text: "Enabling gzip compression on static CSS.",
            whyWrong: "Static public CSS isn't tenant-scoped PII.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Audit every shared layer—connection pools, Redis caches, search indexes, S3 keys, and background job queues—for explicit tenant scoping.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Hybrid Enterprise SaaS (Pool SMB + Silo Enterprise)",
        scenario:
          "Standard tiers run in shared Pool tables backed by PostgreSQL RLS + per-tenant rate limits/bulkheads; regulated Enterprise customers buy isolated Silo clusters.",
        whyItFits:
          "Optimizes gross margin on thousands of small accounts while satisfying strict enterprise compliance/SLAs.",
      },
      {
        system: "Cloud Serverless / Control Planes (Shuffle Sharding)",
        scenario:
          "Maps each tenant onto a randomized small subset of worker queues (`2 of N`) rather than a single global queue.",
        whyItFits:
          "Minimizes overlapping noisy-neighbor blast radius across unrelated tenants.",
      },
    ],
    tradeOffs: {
      pros: [
        "Pool & Bridge sharing cut infrastructure waste dramatically vs thousands of half-idle dedicated clusters.",
        "Combining DB RLS + per-tenant bulkheads delivers strong security AND predictable p99 latency.",
      ],
      cons: [
        "Shared clusters demand ruthless tenant-key hygiene across SQL, Redis, Search, S3, Queues, and PgBouncer.",
        "Bridge/Silo tiers multiply schema migration orchestration and backup management complexity at large tenant counts.",
      ],
      useWhen:
        "Building B2B SaaS, developer platforms, or shared multi-customer cloud APIs.",
      avoidWhen:
        "Never skip tenant authorization checks in code or shared caches assuming frontend UI hiding suffices.",
    },
    commonMisconceptions: [
      {
        misconception: "Adding `tenant_id` to every SQL table guarantees tenant isolation cleanly forever.",
        reality: "App developers routinely forget `WHERE tenant_id` in ad-hoc queries/caches, and shared tables still expose everyone to noisy-neighbor exhaustion.",
      },
      {
        misconception: "PostgreSQL RLS stops one tenant from hogging 100% of DB CPU and connections.",
        reality: "RLS only filters row visibility; you still need per-tenant rate limits, query timeouts (`statement_timeout`), and connection bulkheads to stop noisy neighbors.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models shared 100-unit Pool contention formula, deterministic p99 degradation curves, and explicit cross-tenant BOLA query probe.",
        "Treats Silo DB as physically isolated across both row visibility and connection/worker pools.",
      ],
      limitations: [
        "Does not simulate PgBouncer `SET LOCAL` transaction pooling nuances, Redis keyspace collisions, or Shuffle Sharding math.",
        "Latency and error percentages are deterministic educational curves, not live Postgres benchmarks.",
      ],
      disclaimer:
        "Self-contained multi-tenancy isolation simulator covering data models, authorization, and noisy-neighbor fairness.",
    },
    keyTakeaways: [
      "Multi-tenancy has three distinct isolation axes: Data (`Pool`/`Bridge`/`Silo`), Authorization (JWT + DB RLS), and Performance (per-tenant quotas + bulkheads).",
      "Always pair app checks with DB Row-Level Security (or physical Silos) and include `tenantId` in Redis caches, logs, and object prefixes.",
      "Defend against noisy neighbors with per-tenant rate limits, worker bulkheads, and shuffle sharding—never one global quota.",
    ],
    glossaryTermIds: ["noisy-neighbor", "row-level-security", "sharding"],
    references: [
      {
        id: "ref-aws-saas-isolation",
        title: "AWS Well-Architected SaaS Lens: Tenant Isolation (Pool, Bridge, Silo & Noisy Neighbor)",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/tenant-isolation.html",
        kind: "documentation",
        note: "Authoritative SaaS architecture reference covering Pool/Bridge/Silo models, identity-driven isolation, and noisy-neighbor mitigation.",
      },
      {
        id: "ref-postgres-rls",
        title: "PostgreSQL Documentation: Row Security Policies (RLS)",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/ddl-rowsecurity.html",
        kind: "documentation",
        note: "Documents `CREATE POLICY` database-enforced tenant filtering independent of app query bugs.",
      },
      {
        id: "ref-owasp-bola",
        title: "OWASP API Security Top 10: API1:2023 Broken Object Level Authorization (BOLA)",
        source: "OWASP",
        url: "https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/",
        kind: "documentation",
        note: "Explains cross-tenant object/record access vulnerabilities and mandatory object-level authorization checks.",
      },
    ],
  },
];
