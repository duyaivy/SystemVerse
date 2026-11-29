import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_08_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 57. Rate Limiting
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-57-rate-limiting",
    slug: "rate-limiting",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 57,
    order: 1,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t7-50-api-gateway"],
    tags: ["rate-limiting", "api-gateway", "throttling", "http-429", "fairness"],
    title: "Rate Limiting",
    subtitle: "Protecting origin capacity with Fixed Window and Sliding Window admission policies",
    summary:
      "Enforce bounded request admission at the edge gateway using Fixed Window and Sliding Window rate limiters in a live DES topology, observing how HTTP 429 rejections shield downstream origin databases from saturation.",
    learningObjectives: [
      "Distinguish rate limiting (per-tenant or per-route quota enforcement) from global server overload shedding.",
      "Compare Fixed Window boundary edge bursts (up to 2x limit across adjacent windows) against Sliding Window timestamp tracking.",
      "Configure arrival rates and rate-limiting strategies so `core-api` stays healthy with sub-70 ms p95 latency and low error rates.",
    ],
    theorySections: [
      {
        id: "rl-why-throttle-at-edge",
        heading: "Why Enforce Rate Limits at the Edge Gateway",
        summary:
          "Rejecting excess client traffic cheaply at `rl-gateway` prevents downstream `core-api` thread pools and database connections from collapsing.",
        body: "Without admission control, a single misconfigured webhook retry loop, scraping bot, or noisy multi-tenant customer can saturate shared backend workers and degrade latency for every tenant. Placing a rate limiter inside `rl-gateway` enforces an explicit request budget per API key, IP, or route (configured at 120 req/s in this preset) before expensive database queries ever start. Rejected calls receive an immediate HTTP `429 Too Many Requests` response—ideally accompanied by a `Retry-After` header—costing only ~7 ms edge round-trip instead of queuing behind `core-api`'s 8 concurrency slots.",
        keyPoints: [
          "Rate limiting bounds traffic per identity/quota (`429 Too Many Requests`), ensuring fair multi-tenant resource allocation.",
          "Returning `Retry-After` tells well-behaved clients exactly when quota refreshes so they pause rather than hammering immediately.",
          "Distributed gateways must either partition keys consistently across gateway nodes or synchronize counters in an atomic store such as Redis (`INCR` + `EXPIRE` or Lua scripts).",
        ],
      },
      {
        id: "rl-fixed-vs-sliding-window",
        heading: "Fixed Window Counters vs. Sliding Window Logs",
        summary:
          "Fixed Window counters are O(1) memory per key but allow 2x boundary bursts; Sliding Window eliminates boundary spikes at higher memory cost.",
        body: "A **Fixed Window Counter** divides time into discrete intervals (`Math.floor(nowMs / windowMs)`), resetting a counter to zero at each boundary. While cheap in CPU and memory (one integer per key), it suffers from the **boundary burst flaw**: if a client sends 120 requests at `t = 0.95s` and another 120 requests at `t = 1.05s`, 240 requests pass within 200 ms—twice the intended rate! A **Sliding Window Log** stores exact timestamps of accepted requests inside `[nowMs - windowMs, nowMs]` (or approximates via weighted previous/current fixed-window counters in a Sliding Window Counter) so no 1,000 ms span can exceed the quota.",
        keyPoints: [
          "Fixed Window uses O(1) memory per key and is simple to shard, but permits up to 2x limit bursts straddling window boundaries.",
          "Sliding Window Log enforces exact rolling `[now - window, now]` limits at O(limit) memory per key; Sliding Window Counter approximates it in O(1) memory.",
          "Rejecting excess requests raises total client error rate (HTTP 429s) by design—keeping offered load within quota restores <4% error rate and low p95 latency.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-rate-limiting",
      defaultSeed: 5057,
      initialRps: 180,
      controls: {
        rpsRange: [60, 240, 20],
        presetsRps: [80, 110, 180, 220],
        allowRateLimitStrategy: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 70,
        maxErrorRate: 0.04,
      },
      accentMetricLabel: "Rate Limit Rejections",
    },
    guidedSteps: [
      {
        id: "rl-step-1",
        title: "Observe Fixed Window Rejections at 180 RPS",
        instruction:
          "Start the simulation at the default 180 RPS with `fixed_window` active on `rl-gateway` (quota = 120 req/s) and let 30+ requests settle.",
        recommendedAction:
          "Run the simulation at 180 RPS and inspect Rate Limit Rejections, Error Rate, and `core-api` p95 latency.",
        observationPrompt:
          "Notice that ~60 RPS (~33%) are rejected cleanly as `rate_limited` at `rl-gateway`, keeping `core-api` utilization calm while total error rate sits near ~33%.",
      },
      {
        id: "rl-step-2",
        title: "Compare Fixed Window vs. Sliding Window",
        instruction:
          "Switch the Rate Limit Strategy to `sliding_window` at 180 RPS, reset metrics, and watch how rejections behave over the rolling 1,000 ms window.",
        recommendedAction:
          "Toggle Strategy to `sliding_window` and observe steady rolling-window enforcement.",
        observationPrompt:
          "Both algorithms cap admission at 120 req/s, while `sliding_window` tracks exact request timestamps over `[nowMs - 1000, nowMs]` rather than resetting on fixed 1s boundaries.",
      },
      {
        id: "rl-step-3",
        title: "Tune Offered Load Within Quota",
        instruction:
          "Lower incoming RPS to 110 RPS (or 80 RPS), reset metrics, and let at least 30 requests settle.",
        recommendedAction:
          "Select the 110 RPS preset, click Reset, and verify p95 <= 70 ms and Error Rate <= 4%.",
        observationPrompt:
          "Once arrival rate fits below the 120 req/s limiter ceiling, rejections drop to ~0% and `core-api` maintains sub-30 ms p95 latency.",
      },
    ],
    experiments: [
      {
        id: "rl-exp-overload-shield",
        title: "Quota Enforcement Under Extreme Overload (220 RPS)",
        hypothesis:
          "Raising offered traffic from 110 RPS to 220 RPS will cause `rl-gateway` to reject ~45% of requests while `core-api` p95 latency stays flat below 70 ms.",
        controlsToAdjust: [
          "RPS -> 110 vs. 220",
          "Strategy -> fixed_window or sliding_window",
        ],
        expectedObservation:
          "Rate-limit rejections absorb the extra 100 RPS immediately at the gateway; `core-api` never queues above a couple requests and p95 latency barely moves.",
        takeaway:
          "An edge rate limiter decouples origin latency from abusive or runaway client request volume.",
      },
      {
        id: "rl-exp-strategy-swap",
        title: "Comparing All Four Limiter Modes Under Steady Traffic",
        hypothesis:
          "Under steady constant arrivals at 180 RPS, `fixed_window`, `sliding_window`, `token_bucket`, and `leaky_bucket` all converge near the same ~120 req/s sustained pass-through after initial bucket slack drains.",
        controlsToAdjust: [
          "RPS -> 180",
          "Cycle Rate Limit Strategy across fixed_window, sliding_window, token_bucket, leaky_bucket",
        ],
        expectedObservation:
          "Token Bucket briefly admits its initial 55-token capacity before converging to 120/s; Fixed and Sliding Windows cap strictly at 120/s.",
        takeaway:
          "Steady-state average throughput is governed by refill/window rate, whereas burst tolerance is governed by bucket capacity and window semantics.",
      },
    ],
    challenge: {
      id: "rl-challenge-quota-balance",
      title: "Operate Safely Within Gateway Quota",
      prompt:
        "Adjust the incoming traffic rate and rate-limiting strategy so at least 30 requests settle with `core-api` p95 latency <= 70 ms and overall error/rejection rate <= 4%.",
      hints: [
        "`rl-gateway` enforces a 120 req/s quota; running at the default 180 RPS triggers ~33% `rate_limited` rejections.",
        "Drop RPS to 110 or 80 (within the 120 req/s ceiling) and reset metrics so prior 429 rejections clear.",
      ],
      successMessage:
        "Quota balance achieved! Requests flow smoothly through `rl-gateway` to `core-api` with p95 <= 70 ms and <= 4% rejections.",
    },
    nodeExplanations: [
      {
        nodeId: "rl-gateway",
        label: "API Rate-Limit Gateway",
        role: "Evaluates each incoming request against the active deterministic rate-limiter algorithm (120 req/s baseline) in 4 ms before forwarding to `core-api`.",
        healthyBehavior:
          "Forwards up to quota immediately while rejecting excess requests with `rate_limited` (HTTP 429) in O(1) edge time.",
        failureMode:
          "Misconfigured shared limits starve legitimate traffic or, in Fixed Window mode, permit 2x boundary spikes at window rollovers.",
        tuningTip:
          "Partition rate-limit keys by `(tenant_id, route_tier)` and return `X-RateLimit-Remaining` + `Retry-After` headers so SDKs back off cleanly.",
      },
      {
        nodeId: "core-api",
        label: "Protected Origin",
        role: "Terminal backend service (`maxConcurrency: 8`, `~14 ms` mean processing latency) shielded behind `rl-gateway`.",
        healthyBehavior:
          "Maintains comfortable concurrency headroom and tight tail latency because `rl-gateway` caps admitted load.",
        failureMode:
          "If rate limits are set too high or bypassed on unauthenticated routes, excess concurrency spikes queue depth and tail latency.",
        tuningTip:
          "Size rate-limit ceilings below `core-api` sustainable throughput (~70–80% of saturation capacity) to preserve burst headroom.",
      },
    ],
    quiz: [
      {
        id: "rl-q1",
        conceptTag: "fixed-window-flaw",
        question:
          "A Fixed Window limiter allows 100 requests per 60-second minute (`00:00–00:59`, `01:00–01:59`). Why can a bursty client still push 200 requests through within 2 seconds?",
        options: [
          {
            id: "a",
            text: "Sending 100 requests at `00:59` and another 100 requests at `01:01` hits two separate discrete window counters, doubling the short-term rate across the boundary.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Fixed Window limiters only enforce limits on HTTP `POST` requests, ignoring `GET` requests.",
            whyWrong: "Window algorithms apply uniformly to whatever key/route matches the rule regardless of HTTP verb.",
          },
          {
            id: "c",
            text: "Fixed Window counters automatically double their quota whenever CPU utilization is below 50%.",
            whyWrong: "Standard Fixed Window uses a static limit; it does not dynamically inspect origin CPU.",
          },
          {
            id: "d",
            text: "TLS session resumption bypasses gateway rate-limiting middleware.",
            whyWrong: "TLS terminates before HTTP middleware inspects headers/keys.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Resetting a discrete bucket counter at `Math.floor(t / windowMs)` boundaries allows full-quota bursts right before and right after the rollover timestamp.",
      },
      {
        id: "rl-q2",
        conceptTag: "sliding-window-memory",
        question:
          "What is the primary trade-off of an exact Sliding Window Log (storing every accepted request timestamp) compared to a Fixed Window Counter for 10 million active users?",
        options: [
          {
            id: "a",
            text: "Sliding Window Log requires storing up to `limit` timestamps per active key (high Redis RAM and sorted-set pruning cost), whereas Fixed Window stores a single integer counter per key.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sliding Window Log cannot reject excess requests until the entire window expires.",
            whyWrong: "Sliding Window Log rejects excess requests synchronously as soon as `[now - window, now]` count hits `limit`.",
          },
          {
            id: "c",
            text: "Fixed Window Counter guarantees stricter smoothness than Sliding Window Log.",
            whyWrong: "Sliding Window Log is strictly smoother and eliminates boundary bursts.",
          },
          {
            id: "d",
            text: "Sliding Window Log only works over UDP and cannot return HTTP 429.",
            whyWrong: "Rate limiters run at the application/HTTP gateway layer and return HTTP 429 normally.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Exact timestamp logs scale memory with `users * limit`; high-scale systems often use the Sliding Window Counter approximation (weighted sum of current + previous fixed bucket) to get ~99% accuracy in O(1) memory.",
      },
      {
        id: "rl-q3",
        conceptTag: "http-semantics",
        question:
          "When an API gateway rejects a client due to per-tenant rate limiting, which status code and response header pair best guides well-behaved clients?",
        options: [
          {
            id: "a",
            text: "`429 Too Many Requests` with a `Retry-After` header indicating seconds/timestamp until quota recovers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`200 OK` with an empty JSON body so the client keeps polling faster.",
            whyWrong: "Returning `200 OK` tricks clients into believing the action succeeded or encourages tighter polling.",
          },
          {
            id: "c",
            text: "`500 Internal Server Error` so standard client SDKs trigger immediate tight-loop retries.",
            whyWrong: "`500` misclassifies intentional quota enforcement as a server crash and often triggers aggressive retry storms.",
          },
          {
            id: "d",
            text: "`301 Moved Permanently` pointing back to the same endpoint.",
            whyWrong: "`301` causes redirect loops rather than throttling.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 6585 defines `429 Too Many Requests` specifically for rate limiting, and `Retry-After` lets clients wait until capacity replenishes.",
      },
      {
        id: "rl-q4",
        conceptTag: "distributed-counters",
        question:
          "You scale `rl-gateway` horizontally to 6 stateless instances behind a round-robin L4 load balancer, each tracking a 120 req/s limit only in local process RAM. What happens for a single API key?",
        options: [
          {
            id: "a",
            text: "The client effectively receives up to ~720 req/s (6 × 120) because each gateway tracks an independent local counter.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The 6 gateways automatically share RAM via TCP keepalive headers.",
            whyWrong: "Stateless processes do not share in-process memory without an external store or gossip protocol.",
          },
          {
            id: "c",
            text: "The limit becomes 20 req/s total because gateways divide limits automatically.",
            whyWrong: "Unless explicitly configured as `global_limit / instance_count`, each node enforces its configured local threshold.",
          },
          {
            id: "d",
            text: "All requests fail with `404 Not Found`.",
            whyWrong: "Local counters affect quota accuracy, not route matching.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Local per-node counters multiply effective quota by instance count; global enforcement requires a centralized atomic store (Redis Lua/INCR) or sticky consistent-hash routing with local quota fractions.",
      },
      {
        id: "rl-q5",
        conceptTag: "race-condition",
        question:
          "Why do Redis-backed distributed rate limiters execute check-and-increment logic inside a Lua script (or atomic `INCR`) instead of separate `GET` then `SET` commands from the gateway?",
        options: [
          {
            id: "a",
            text: "Concurrent gateways performing read-then-write (`GET` then `SET`) suffer lost-update races, allowing extra requests past the quota.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Redis `GET` commands cannot read integer values stored as strings.",
            whyWrong: "Redis `GET` reads string-encoded integers directly.",
          },
          {
            id: "c",
            text: "Lua scripts bypass Redis persistence and store keys inside client cookies.",
            whyWrong: "Redis Lua scripts execute atomically on the Redis server.",
          },
          {
            id: "d",
            text: "Separate `GET`/`SET` calls automatically convert Fixed Window into Leaky Bucket.",
            whyWrong: "Non-atomic reads/writes create race conditions, not algorithm conversion.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Executing check-and-increment atomically in a single-threaded Redis Lua script prevents two concurrent requests from both reading `count = 119` and both incrementing to `120`.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stripe API Rate Limiter",
        scenario:
          "Protects payment and ledger endpoints against runaway client retry loops while permitting authenticated high-tier merchants higher per-second quotas.",
        whyItFits:
          "Per-account edge limits return `429` with `Retry-After` before unthrottled bursts reach transactional databases.",
      },
      {
        system: "GitHub REST & GraphQL Rate Limiting",
        scenario:
          "Assigns hourly request and query-cost budgets per OAuth token/IP, returning `X-RateLimit-Remaining` and `X-RateLimit-Reset` metadata.",
        whyItFits:
          "Transparent quota headers allow CI/CD integrations to pace polling without degrading interactive git/web traffic.",
      },
    ],
    tradeOffs: {
      pros: [
        "Protects origin databases and downstream paid APIs from runaway loops, scraping, and noisy-neighbor tenants.",
        "Fails fast in milliseconds at the gateway rather than wasting backend CPU and database connections.",
      ],
      cons: [
        "Distributed counters add an extra Redis network hop (or slight over-admission under eventual synchronization).",
        "Overly strict static limits can block legitimate traffic spikes or product launches if burst allowances are missing.",
      ],
      useWhen:
        "Exposing public/partner APIs, multi-tenant SaaS endpoints, login/OTP forms, or costly compute routes that need per-identity fairness.",
      avoidWhen:
        "Protecting global server capacity regardless of caller identity during an infrastructure outage—pair rate limiting with adaptive load shedding instead.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model evaluates rate-limiter admission on a single logical gateway node (`rl-gateway`, 120 req/s quota) with zero external Redis network hop.",
        "Rejected requests finalize immediately as `rate_limited` errors without modeling client `Retry-After` sleep-and-retry loops.",
      ],
      limitations: [
        "Does not simulate multi-key per-tenant partitioning (all simulated traffic shares a single global bucket/window).",
        "Does not model Redis multi-region counter replication lag or Lua script latency.",
      ],
      disclaimer:
        "Educational DES model demonstrating deterministic window and bucket admission math; production gateways must also handle distributed state synchronization and per-tenant key extraction.",
    },
    glossaryTermIds: ["rate-limiting", "api-gateway", "tail-latency"],
    references: [
      {
        id: "ref-rfc-6585",
        title: "RFC 6585 — Additional HTTP Status Codes (429 Too Many Requests)",
        source: "IETF",
        url: "https://datatracker.ietf.org/doc/html/rfc6585",
        kind: "rfc",
        note: "Defines standard HTTP 429 semantics and Retry-After guidance for rate-limited callers.",
      },
      {
        id: "ref-stripe-rate-limiters",
        title: "Scaling your API with rate limiters",
        source: "Stripe Engineering Blog",
        url: "https://stripe.com/blog/rate-limiters",
        kind: "documentation",
        note: "Practical comparison of request rate limiters, concurrent request limiters, and Redis atomic execution.",
      },
    ],
  },

  // =========================================================================
  // 58. Token Bucket
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-58-token-bucket",
    slug: "token-bucket",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 58,
    order: 2,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t8-57-rate-limiting"],
    tags: ["token-bucket", "rate-limiting", "burst-absorption", "traffic-shaping", "api-gateway"],
    title: "Token Bucket",
    subtitle: "Absorbing legitimate traffic bursts with bounded token reserves and steady refill",
    summary:
      "Explore how Token Bucket rate limiting decouples sustained refill rate from short-term burst capacity (`capacity: 55`, `refillRatePerSec: 120`) under periodic burst traffic in the DES engine.",
    learningObjectives: [
      "Compute Token Bucket refill behavior using continuous lazy refill (`tokens = min(capacity, tokens + elapsed * refillRate)`).",
      "Explain why Token Bucket tolerates short user-driven bursts (page loads firing parallel API calls) better than strict pacing while bounding average throughput.",
      "Tune bursty offered load so `token_bucket` absorbs micro-bursts cleanly with `<= 6%` error rate.",
    ],
    theorySections: [
      {
        id: "tb-mechanics-lazy-refill",
        heading: "Bucket Capacity, Steady Refill, and Lazy Arithmetic",
        summary:
          "A Token Bucket stores up to `B` tokens, refills continuously at rate `R` tokens/sec, and lets short bursts spend saved tokens immediately.",
        body: "Imagine a bucket holding at most `capacity` tokens (`55` in this preset), replenished continuously at `refillRatePerSec` (`120` tokens/sec). Each arriving request consumes `cost = 1` token (or higher cost for heavy GraphQL/batch requests). If `tokens >= cost`, the request proceeds immediately with zero artificial queuing delay! Importantly, production implementations do **not** run background cron timers per user; instead they use **lazy refill** on each request arrival: `tokens = min(capacity, tokens + (nowMs - lastRefillMs) * refillRate / 1000)`. That stores just two numbers (`tokens`, `lastRefillMs`) per key in Redis or memory.",
        keyPoints: [
          "Two parameters control everything: `refillRatePerSec` sets long-term average throughput, while `capacity` sets maximum instantaneous burst size.",
          "Lazy refill eliminates per-tenant background timers and executes in O(1) arithmetic on request arrival.",
          "Over any interval `T`, maximum admitted requests cannot exceed `capacity + refillRatePerSec * T`.",
        ],
      },
      {
        id: "tb-burst-absorption-vs-origin",
        heading: "When Burst Absorption Helps—and When It Hurts Origin",
        summary:
          "Token Bucket is ideal for UX-friendly bursty APIs, provided downstream `core-api` has enough concurrency headroom to digest `capacity` bursts.",
        body: "Real users rarely send perfectly spaced requests: opening a dashboard fires 10–20 parallel API calls in 50 ms followed by 10 seconds of reading. A strict constant-rate gate would reject half of those parallel calls even though average RPS is tiny. Token Bucket absorbs that burst instantaneously using idle tokens saved between clicks! The trade-off is downstream shock: if a client drains all 55 tokens in 5 milliseconds, `core-api` receives 55 simultaneous requests. Therefore, `capacity` must remain smaller than `core-api`'s queue + concurrency budget (`8 + 24 = 32` slots in `core-api` if all bursts hit at once, or paced by finite arrival rate).",
        keyPoints: [
          "When `baseRps` stays below `refillRatePerSec`, tokens regenerate between periodic spikes so `burstRps` waves pass without HTTP 429s.",
          "If sustained `initialRps` pushes average demand past `120 req/s`, the bucket stays empty (`tokens < 1`) and rejects excess requests.",
          "Weighted requests (`cost = batchSize`) let one Token Bucket enforce both request rate and compute/byte weight.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-token-bucket",
      defaultSeed: 5058,
      initialRps: 180,
      controls: {
        rpsRange: [60, 240, 20],
        presetsRps: [80, 110, 180, 220],
        allowRateLimitStrategy: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxErrorRate: 0.06,
        requiredRateLimitStrategy: "token_bucket",
      },
      accentMetricLabel: "Burst Absorption",
    },
    guidedSteps: [
      {
        id: "tb-step-1",
        title: "Observe Periodic Bursts Exhausting Bucket Reserves at 180 RPS",
        instruction:
          "Run the simulation at the default 180 RPS (burst profile: 117 base / 261 burst every 900 ms) with `token_bucket` (`capacity: 55, refill: 120/s`).",
        recommendedAction:
          "Let 40+ requests settle and watch Rate Limit Rejections climb after the initial 55 tokens drain.",
        observationPrompt:
          "Because average arrival rate exceeds 120 req/s, the bucket cannot fully recover between 261 RPS bursts, causing ~30%+ rejections.",
      },
      {
        id: "tb-step-2",
        title: "Test Burst Recovery at 110 RPS",
        instruction:
          "Lower RPS to 110 RPS (base ~72 RPS, periodic 250 ms bursts to ~160 RPS) while keeping `token_bucket` selected, then reset metrics.",
        recommendedAction:
          "Click the 110 RPS preset, click Reset, and observe Error Rate over 30+ settled requests.",
        observationPrompt:
          "During the 160 RPS burst (~40 requests in 250 ms), `token_bucket` spends ~10 saved tokens on top of 30 refilled tokens—absorbing the entire burst with ~0% rejections and regenerating back to 55 tokens before the next burst!",
      },
      {
        id: "tb-step-3",
        title: "Contrast With Fixed Window at 110 RPS",
        instruction:
          "Briefly switch strategy to `fixed_window` at 110 RPS or `leaky_bucket` (`capacity: 35`) at 160 RPS to compare how burst reserves differ.",
        recommendedAction:
          "Switch back to `token_bucket` once compared so your final state satisfies the challenge criteria.",
        observationPrompt:
          "Token Bucket gives explicit `capacity` headroom (`55`) for natural client bursts without forcing callers to space requests evenly.",
      },
    ],
    experiments: [
      {
        id: "tb-exp-capacity-drain",
        title: "Initial Burst Credit vs. Sustained Overload",
        hypothesis:
          "At 220 RPS, `token_bucket` initially admits a quick burst using its 55 starting tokens before settling into steady ~45% rejections once tokens hit zero.",
        controlsToAdjust: ["RPS -> 220", "Strategy -> token_bucket"],
        expectedObservation:
          "The first fraction of a second shows 0 rejections, followed by steady `rate_limited` rejections once the initial 55-token reserve empties.",
        takeaway:
          "Token Bucket never invents infinite throughput—it only shifts when saved idle capacity can be spent.",
      },
      {
        id: "tb-exp-idle-regeneration",
        title: "Idle Refill Headroom Under Bursty Workloads",
        hypothesis:
          "At 110 RPS (72 base / 160 burst), 650 ms of sub-capacity base traffic refills `(120 - 72) * 0.65 = 31` tokens, fully covering the next 250 ms burst deficit of `(160 - 120) * 0.25 = 10` tokens.",
        controlsToAdjust: ["RPS -> 110", "Strategy -> token_bucket"],
        expectedObservation:
          "Error rate remains near 0% despite instantaneous bursts reaching 160 RPS (33% above the 120 req/s steady limit).",
        takeaway:
          "Sizing `refillRate > averageRps` and `capacity > burstDeficit` lets bursty clients pass cleanly with zero false 429s.",
      },
    ],
    challenge: {
      id: "tb-challenge-burst-absorption",
      title: "Absorb Periodic Bursts With Token Bucket",
      prompt:
        "Ensure `token_bucket` is active and tune offered RPS so periodic bursts are absorbed cleanly: settle at least 30 requests with overall error rate <= 6%.",
      hints: [
        "Keep Rate Limit Strategy set to `token_bucket` (`capacity: 55`, `refillRatePerSec: 120`).",
        "Lower RPS from 180 to 110 or 80 so tokens replenish between periodic 250 ms spikes, then reset metrics.",
      ],
      successMessage:
        "Bursts absorbed! Token reserves covered transient spikes cleanly while keeping sustained load within `core-api` capacity.",
    },
    nodeExplanations: [
      {
        nodeId: "rl-gateway",
        label: "Token Bucket Gateway",
        role: "Maintains a `55`-token bucket refilling lazily at `120 tokens/sec`, allowing bursts up to `55` above steady rate when idle credit exists.",
        healthyBehavior:
          "Absorbs periodic dashboard or mobile burst waves with zero added queuing delay when tokens are available.",
        failureMode:
          "Setting `capacity` far larger than downstream `core-api` concurrency allows a sudden full-bucket dump to overwhelm backend queues.",
        tuningTip:
          "Set `refillRatePerSec` to sustainable steady RPS and `capacity` to `burst_rps_excess * burst_duration` capped below backend queue depth.",
      },
      {
        nodeId: "core-api",
        label: "Protected Origin",
        role: "Downstream database-backed service (`8` slots, `~14 ms` latency) receiving admitted bursts from `rl-gateway`.",
        healthyBehavior:
          "Digests short `160 RPS` micro-bursts smoothly because `8 slots / 0.014s ≈ 570 RPS` peak processing capacity handles admitted spikes.",
        failureMode:
          "Would queue or timeout if multiple unthrottled tenants dumped multi-thousand-token bursts simultaneously.",
        tuningTip:
          "Combine per-tenant Token Buckets with a global concurrency limit or load-shedding guard on `core-api`.",
      },
    ],
    quiz: [
      {
        id: "tb-q1",
        conceptTag: "token-bucket-math",
        question:
          "A Token Bucket has `capacity = 50` tokens (initially full) and `refillRatePerSec = 100`. What is the maximum number of 1-token requests it can admit during a `0.5 s` burst?",
        options: [
          {
            id: "a",
            text: "100 requests (`50` initial bucket tokens + `100 * 0.5 = 50` refilled tokens).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "50 requests, because tokens never refill while requests are arriving.",
            whyWrong: "Continuous/lazy refill credits elapsed time regardless of whether requests arrive.",
          },
          {
            id: "c",
            text: "150 requests, because unused capacity doubles during bursts.",
            whyWrong: "Total admitted tokens over `T` cannot exceed `initial + refillRate * T`.",
          },
          {
            id: "d",
            text: "25 requests, because half the tokens are reserved for `Retry-After` headers.",
            whyWrong: "All `capacity` tokens are available for admission.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "By the Token Bucket envelope theorem, maximum admitted work over duration `T` starting from a full bucket is `capacity + refillRate * T = 50 + 100 * 0.5 = 100`.",
      },
      {
        id: "tb-q2",
        conceptTag: "lazy-refill",
        question:
          "How do production Token Bucket implementations update token counts for millions of API keys without spawning millions of background timer threads?",
        options: [
          {
            id: "a",
            text: "Lazy refill: store `(tokens, lastRefillMs)` per key and compute `min(capacity, tokens + (nowMs - lastRefillMs) * rate)` only when a request arrives.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Spin up one dedicated OS thread per API key sleeping for `1 / rate` milliseconds.",
            whyWrong: "Millions of threads or timers would exhaust OS memory and scheduler CPU.",
          },
          {
            id: "c",
            text: "Reset every user's bucket to zero every 10 milliseconds globally.",
            whyWrong: "Resetting to zero destroys burst credit and violates Token Bucket semantics.",
          },
          {
            id: "d",
            text: "Ask the client browser to track and sign its own remaining token count.",
            whyWrong: "Untrusted clients can forge or ignore client-side counters.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Lazy refill derives exact elapsed token replenishment mathematically on demand using only two persisted scalars per key.",
      },
      {
        id: "tb-q3",
        conceptTag: "cost-weighted-tokens",
        question:
          "Your API exposes both cheap `GET /status` lookups and expensive `POST /export-csv` reports. How can a single Token Bucket protect backend compute fairly?",
        options: [
          {
            id: "a",
            text: "Charge weighted token costs—for example, `cost = 1` for `/status` and `cost = 20` for `/export-csv` against the tenant's bucket.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Disable rate limiting on `/export-csv` so heavy requests finish sooner.",
            whyWrong: "Unthrottled heavy endpoints are the fastest path to CPU/DB exhaustion.",
          },
          {
            id: "c",
            text: "Force `capacity = 0` so neither endpoint ever admits requests.",
            whyWrong: "`capacity = 0` rejects 100% of traffic.",
          },
          {
            id: "d",
            text: "Switch from HTTP/2 to HTTP/1.0 so TCP sockets close faster.",
            whyWrong: "Closing sockets increases handshake overhead rather than bounding compute cost.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Cost-based Token Buckets (commonly used by GraphQL and cloud APIs) subtract variable `cost` units proportional to query complexity.",
      },
      {
        id: "tb-q4",
        conceptTag: "burst-risk",
        question:
          "What happens if you set Token Bucket `capacity = 5,000` with `refillRate = 100/s` in front of a fragile downstream service that crashes whenever >200 concurrent requests arrive?",
        options: [
          {
            id: "a",
            text: "An idle client accumulates 5,000 tokens and fires them all in 50 ms, overwhelming the downstream service even though average RPS stays low.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The Token Bucket automatically spaces the 5,000 requests at 10 ms intervals.",
            whyWrong: "Token Bucket admits burst requests immediately without smoothing outflow; spacing outflow requires Leaky Bucket/shaping.",
          },
          {
            id: "c",
            text: "Tokens expire after 1 millisecond so `capacity` is ignored.",
            whyWrong: "Bucket tokens persist up to `capacity` until spent.",
          },
          {
            id: "d",
            text: "The gateway converts HTTP 429s into `202 Accepted` retries.",
            whyWrong: "Token Bucket does not queue or convert rejections into async `202` jobs.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Token Bucket allows instantaneous bursts up to `capacity`; if downstream cannot survive a full-bucket spike, lower `capacity` or pair with a Leaky Bucket / queue shaper.",
      },
      {
        id: "tb-q5",
        conceptTag: "token-vs-fixed",
        question:
          "Why does Token Bucket avoid the Fixed Window 'end-of-minute + start-of-minute' 2x boundary spike?",
        options: [
          {
            id: "a",
            text: "Spending tokens drains the bucket directly—there is no artificial clock reset that magically refills all `limit` tokens at `t = 60.0s`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Token Bucket uses 24-hour windows instead of 1-second windows.",
            whyWrong: "Token Bucket uses continuous refill rather than discrete resetting windows.",
          },
          {
            id: "c",
            text: "Token Bucket drops the first 50% of every request payload.",
            whyWrong: "Rate limiting admits or rejects whole requests.",
          },
          {
            id: "d",
            text: "Token Bucket requires synchronous consensus across all clients.",
            whyWrong: "Clients do not participate in rate-limiter consensus.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because tokens refill smoothly at `refillRatePerSec` rather than resetting to full at clock ticks, an empty bucket stays constrained immediately after a burst.",
      },
    ],
    realWorldUseCases: [
      {
        system: "AWS API Gateway & Amazon EC2 Control Plane",
        scenario:
          "Uses Token Bucket throttling (`rate` + `burst` limits) per account/route so spiky Terraform/CI deployments pass quickly without starving steady traffic.",
        whyItFits:
          "Allows bursty infrastructure automation scripts to succeed rapidly while enforcing sustainable per-account average rates.",
      },
      {
        system: "Shopify GraphQL Admin API (Calculated Query Cost)",
        scenario:
          "Assigns each GraphQL query a computed complexity cost deducted from a 1,000-point bucket refilling at 50 points/sec.",
        whyItFits:
          "Prevents a single deeply nested query from consuming as much backend DB work as hundreds of cheap scalar lookups.",
      },
    ],
    tradeOffs: {
      pros: [
        "Permits natural client micro-bursts with zero added queuing latency when token credit is available.",
        "Minimal O(1) per-key memory (`tokens` + `lastRefillMs`) with straightforward cost-weighting support.",
      ],
      cons: [
        "Passes bursts directly downstream—does not smooth spiky arrivals into a constant-rate stream.",
        "Requires careful `capacity` tuning so a full-bucket burst cannot overload downstream worker pools.",
      ],
      useWhen:
        "Serving interactive user APIs, mobile/web dashboards, or cost-weighted endpoints where short bursts are normal and desirable.",
      avoidWhen:
        "Protecting a fragile legacy downstream that requires a strictly paced, constant outflow rate—use a Leaky Bucket / buffered shaper instead.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `TokenBucketRateLimiter` initializes full (`55` tokens), refills continuously on arrival (`120 tokens/sec`), and deducts `cost = 1` per request.",
        "Client node `client-edge` generates deterministic periodic burst waves (`burstEveryMs: 900`, `burstDurationMs: 250`).",
      ],
      limitations: [
        "Does not model variable per-endpoint token costs (`cost > 1`) or multi-node Redis synchronization overhead.",
        "Does not simulate downstream auto-scaling reacting to token-bucket bursts.",
      ],
      disclaimer:
        "Simulated burst absorption reflects exact deterministic Token Bucket math over synthetic periodic bursts; real production traffic often exhibits heavy-tailed correlated bursts.",
    },
    glossaryTermIds: ["rate-limiting", "leaky-bucket", "api-gateway"],
    references: [
      {
        id: "ref-token-bucket-aws",
        title: "Amazon API Gateway: Throttle API requests for better throughput",
        source: "AWS Documentation",
        url: "https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html",
        kind: "documentation",
        note: "Explains burst limit (bucket capacity) vs. steady-state rate limit in managed API gateways.",
      },
      {
        id: "ref-shopify-cost-bucket",
        title: "Shopify API Rate Limits (Leaky/Token Bucket Cost Model)",
        source: "Shopify Developer Docs",
        url: "https://shopify.dev/docs/api/usage/rate-limits",
        kind: "documentation",
        note: "Real-world example of cost-weighted bucket replenishment for GraphQL and REST APIs.",
      },
    ],
  },

  // =========================================================================
  // 59. Leaky Bucket
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-59-leaky-bucket",
    slug: "leaky-bucket",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 59,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 16,
    prerequisites: ["t8-58-token-bucket"],
    tags: ["leaky-bucket", "traffic-shaping", "rate-limiting", "smoothing", "metering"],
    title: "Leaky Bucket",
    subtitle: "Smoothing bursty arrivals with bounded water-level metering and constant drain rates",
    summary:
      "Contrast Leaky Bucket's bounded overflow metering (`capacity: 35`, `drainRatePerSec: 120`) against Token Bucket burst reserves, understanding both traffic-policing (meter) and traffic-shaping (queued egress) variants.",
    learningObjectives: [
      "Explain the water-level analogy of Leaky Bucket (`waterLevel` rises on arrival, drains at constant `drainRatePerSec`, overflows reject when `waterLevel + 1 > capacity`).",
      "Distinguish Leaky Bucket as a Meter (rejecting overflows immediately) vs. Leaky Bucket as a Queue Shaper (buffering bursts and emitting at fixed intervals).",
      "Compare Token Bucket (`capacity: 55`) vs. Leaky Bucket (`capacity: 35`) under bursty traffic in the DES topology.",
    ],
    theorySections: [
      {
        id: "lb-water-level-vs-token",
        heading: "Leaky Bucket as a Meter vs. Traffic Shaper",
        summary:
          "Leaky Bucket models a bucket with a fixed-size hole at the bottom: inflow bursts fill the bucket, a steady drip drains it, and excess inflow spills over.",
        body: "Engineering literature uses **Leaky Bucket** in two closely related forms. In **Leaky Bucket as a Queue (Traffic Shaping)**—classic in telecom ATM networks and NGINX `limit_req` without `nodelay`—arrivals enter a bounded FIFO queue of size `capacity` and leak out at a strictly constant `1 / drainRatePerSec` tick, completely smoothing bursts before they reach `core-api` at the cost of queueing delay. In **Leaky Bucket as a Meter / Policing** (GCRA / water-level meter, used in this DES engine and Stripe/NGINX `burst nodelay`), `waterLevel` increments on accepted arrivals and drains continuously by `elapsedMs * drainRatePerSec / 1000`, forwarding immediately when `waterLevel <= capacity` and rejecting overflow.",
        keyPoints: [
          "Queue-shaping Leaky Bucket enforces strictly uniform spacing downstream, trading added buffer latency for zero downstream bursts.",
          "Water-level policing (GCRA) is mathematically isomorphic to a Token Bucket where `waterLevel = capacity - tokens`, enforcing identical burst-envelope bounds.",
          "With a tighter `capacity: 35` vs. Token Bucket's `55`, `leaky_bucket` overflows earlier during intense spikes to protect `core-api` from sudden queue surges.",
        ],
      },
      {
        id: "lb-choosing-token-vs-leaky",
        heading: "Choosing Between Token Bucket and Leaky Bucket",
        summary:
          "Use Token Bucket when clients expect fast burst completion; use Leaky Bucket shaping when fragile downstreams require steady pacing.",
        body: "Suppose your microservice writes webhook notifications to a third-party banking API that falls over if it receives more than 120 req/s in any 100 ms sub-interval. Passing a 55-request instant burst from a Token Bucket would trip the partner's strict micro-burst guard. Instead, placing a Leaky Bucket shaper (or rate-paced worker queue) in front of the partner buffers temporary spikes inside `capacity` and emits calls smoothly at 120 req/s. Conversely, for interactive user-facing GraphQL/REST endpoints where delaying queued requests hurts UX, fast-fail policing with Token Bucket or water-level metering keeps p95 latency low.",
        keyPoints: [
          "Constant drain rate prevents downstream burst shock—ideal for webhook dispatchers, email relays, and third-party APIs with strict TPS caps.",
          "If arrival rate stays persistently above `drainRatePerSec`, any finite bucket capacity eventually fills and rejects excess traffic.",
          "Keeping offered load <= 100 RPS in this burst preset ensures `waterLevel` drains below `capacity: 35` during inter-burst gaps, keeping p95 <= 70 ms and error rate <= 6%.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-leaky-bucket",
      defaultSeed: 5059,
      initialRps: 160,
      controls: {
        rpsRange: [60, 220, 20],
        presetsRps: [80, 100, 160, 200],
        allowRateLimitStrategy: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 70,
        maxErrorRate: 0.06,
        requiredRateLimitStrategy: "leaky_bucket",
      },
      accentMetricLabel: "Smoothed Outflow",
    },
    guidedSteps: [
      {
        id: "lkb-step-1",
        title: "Observe Tight Capacity Overflow at 160 RPS",
        instruction:
          "Run the simulation at the default 160 RPS (`base: 104`, `burst: 232` every 900 ms) with `leaky_bucket` (`capacity: 35`, `drainRatePerSec: 120`).",
        recommendedAction:
          "Let 30+ requests settle and observe `rate_limited` rejections as `waterLevel` exceeds `35`.",
        observationPrompt:
          "Because average offered RPS (160 base parameter) pushes bursts to 232 RPS and inter-burst recovery is narrow, `waterLevel` quickly hits the `35` ceiling and rejects excess arrivals.",
      },
      {
        id: "lkb-step-2",
        title: "Compare Leaky Bucket (`35`) vs. Token Bucket (`55`) at 160 RPS",
        instruction:
          "Switch temporarily to `token_bucket` at 160 RPS, reset metrics, and compare early rejections against `leaky_bucket`.",
        recommendedAction:
          "Observe the impact of smaller bucket slack (`35` vs `55`), then switch back to `leaky_bucket`.",
        observationPrompt:
          "Smaller bucket capacity overflows sooner during sharp spikes, enforcing tighter short-window protection for `core-api`.",
      },
      {
        id: "lkb-step-3",
        title: "Stabilize Bursty Traffic at 100 RPS",
        instruction:
          "With `leaky_bucket` active, lower RPS to 100 RPS (or 80 RPS), reset metrics, and let 30+ requests settle.",
        recommendedAction:
          "Select the 100 RPS preset, click Reset, and verify p95 <= 70 ms and Error Rate <= 6%.",
        observationPrompt:
          "At 100 RPS (bursts ~145 RPS), `waterLevel` absorbs the transient spike well below `35` and drains smoothly between bursts.",
      },
    ],
    experiments: [
      {
        id: "lkb-exp-sustained-overflow",
        title: "Sustained Inflow Exceeding Drain Rate (200 RPS)",
        hypothesis:
          "At 200 RPS (`200 > 120 drainRatePerSec`), `waterLevel` climbs at 80 units/sec and reaches `capacity: 35` within ~440 ms, rejecting ~40% of steady inflow thereafter.",
        controlsToAdjust: ["RPS -> 200", "Strategy -> leaky_bucket"],
        expectedObservation:
          "After the first half-second fills the 35-unit water buffer, error rate climbs steadily toward ~40% while `core-api` p95 remains <= 40 ms.",
        takeaway:
          "A Leaky Bucket smooths bursts around a mean below `drainRate`, not sustained overload above `drainRate`.",
      },
      {
        id: "lkb-exp-headroom-drain",
        title: "Inter-Burst Drain Headroom at 100 RPS vs. 160 RPS",
        hypothesis:
          "Reducing RPS from 160 to 100 increases idle drain margin during the 650 ms base phase, keeping `waterLevel` near zero before every burst arrives.",
        controlsToAdjust: ["Compare RPS -> 160 vs. 100", "Strategy -> leaky_bucket"],
        expectedObservation:
          "At 100 RPS, error rate drops from >25% down to ~0% while maintaining tight sub-70 ms p95 latency.",
        takeaway:
          "Provision `drainRate` comfortably above long-term average RPS so the bucket resets toward empty before the next burst.",
      },
    ],
    challenge: {
      id: "lkb-challenge-smooth-outflow",
      title: "Keep Leaky Bucket Outflow Healthy Under Bursts",
      prompt:
        "Keep `leaky_bucket` selected and tune offered RPS so at least 30 requests settle with `core-api` p95 latency <= 70 ms and error rate <= 6%.",
      hints: [
        "Ensure Rate Limit Strategy is set to `leaky_bucket` (`capacity: 35`, `drainRatePerSec: 120`).",
        "Lower RPS from 160 to 100 or 80 and click Reset so `waterLevel` drains cleanly between bursts.",
      ],
      successMessage:
        "Outflow stabilized! Leaky Bucket absorbed transient spikes inside its 35-unit capacity and kept `core-api` p95 <= 70 ms.",
    },
    nodeExplanations: [
      {
        nodeId: "rl-gateway",
        label: "Leaky Bucket Gateway",
        role: "Enforces a `35`-unit water-level cap draining at `120 req/s`, rejecting arrivals once `waterLevel + 1 > 35`.",
        healthyBehavior:
          "Absorbs brief spikes within the 35-unit reserve and rejects sustained overload immediately so `core-api` stays un-congested.",
        failureMode:
          "In queue-shaping variants (not metered pass-through), filling a large bucket queue inflates tail latency for every queued caller.",
        tuningTip:
          "Keep bucket `capacity` small enough that worst-case drain time (`capacity / drainRatePerSec`, here ~290 ms) stays well inside caller timeouts.",
      },
      {
        nodeId: "core-api",
        label: "Protected Origin",
        role: "Backend database/service (`8` slots, `~14 ms` latency) shielded from spiky inflows by `rl-gateway`.",
        healthyBehavior:
          "Maintains sub-70 ms p95 latency even while `client-edge` fires periodic 145–232 RPS bursts.",
        failureMode:
          "Experiences queue saturation only if `drainRatePerSec` is configured higher than `core-api`'s sustainable throughput.",
        tuningTip:
          "Match `drainRatePerSec` to the slowest downstream dependency's safe steady-state capacity.",
      },
    ],
    quiz: [
      {
        id: "lkb-q1",
        conceptTag: "shaper-vs-meter",
        question:
          "What distinguishes a **Leaky Bucket Queue (Shaper)** from a **Token Bucket** when a sudden burst of 30 requests arrives all at once into an idle limiter?",
        options: [
          {
            id: "a",
            text: "A Leaky Bucket Queue buffers the 30 requests and emits them downstream at steady `1 / drainRate` intervals, whereas Token Bucket forwards all 30 immediately if 30 tokens are in the bucket.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Leaky Bucket Queue doubles the arrival rate before forwarding downstream.",
            whyWrong: "Leaky Bucket caps outflow to `drainRate`, never doubling it.",
          },
          {
            id: "c",
            text: "Token Bucket always rejects the first 30 requests until a cron job runs.",
            whyWrong: "Token Bucket starts full (or refills lazily) and admits immediately when `tokens >= cost`.",
          },
          {
            id: "d",
            text: "Leaky Bucket Queue discards TCP headers to compress packets.",
            whyWrong: "Rate shapers pace request dispatch timing, not header compression.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Queue-based Leaky Bucket turns bursty arrival patterns into a smooth constant-interval stream downstream, trading queue latency for burst elimination.",
      },
      {
        id: "lkb-q2",
        conceptTag: "nginx-limit-req",
        question:
          "In NGINX `limit_req`, why does adding the `nodelay` flag make a leaky-bucket zone behave like a water-level meter (`GCRA`) rather than delaying bursts in a paced queue?",
        options: [
          {
            id: "a",
            text: "With `nodelay`, requests within `burst` capacity are forwarded immediately while still incrementing the water level, and excess above `burst` returns `429/503` immediately.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`nodelay` disables rate limiting completely.",
            whyWrong: "The rate and burst ceiling are still strictly enforced; only artificial sleep pacing is skipped.",
          },
          {
            id: "c",
            text: "`nodelay` shifts rate limiting from the server into the user's browser.",
            whyWrong: "NGINX still tracks and enforces the leaky-bucket state in shared memory zones.",
          },
          {
            id: "d",
            text: "`nodelay` increases bucket capacity to infinity.",
            whyWrong: "`burst` capacity remains finite and rejects overflow.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Without `nodelay`, NGINX sleeps/paces excess requests up to `burst`; with `nodelay`, it meters burst allowance immediately without adding artificial tail latency.",
      },
      {
        id: "lkb-q3",
        conceptTag: "overflow-math",
        question:
          "A Leaky Bucket meter (`capacity = 35`, `drainRatePerSec = 120`) starts empty (`waterLevel = 0`). After `500 ms` of constant `200 req/s` inflow, approximately what is `waterLevel`?",
        options: [
          {
            id: "a",
            text: "Full at `35`—because net fill rate is `200 - 120 = 80/s`, filling `35` units in `~438 ms`, with subsequent arrivals rejected.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`100`, because `capacity` expands automatically during bursts.",
            whyWrong: "Fixed capacity caps `waterLevel` at `35` and rejects overflow.",
          },
          {
            id: "c",
            text: "`0`, because `120` is greater than `35`.",
            whyWrong: "Inflow (`200/s`) exceeds drain (`120/s`), so water accumulates.",
          },
          {
            id: "d",
            text: "`-25`, because the bucket drains below zero.",
            whyWrong: "`waterLevel` clamps at `0` minimum.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Net accumulation is `(200 - 120) * 0.5 = 40`, which saturates the `35`-unit bucket around `438 ms` and sheds the extra ~5 requests.",
      },
      {
        id: "lkb-q4",
        conceptTag: "timeout-interaction",
        question:
          "If you deploy a **queue-based** Leaky Bucket shaper draining at `50 req/s` with `capacity = 200` in front of a service whose client timeout is `1,000 ms`, what hidden failure occurs when the queue fills?",
        options: [
          {
            id: "a",
            text: "A request entering at queue position 200 waits `200 / 50 = 4,000 ms`—4x longer than the `1,000 ms` client timeout—wasting work on already-abandoned requests.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Clients automatically extend their HTTP timeouts to match the bucket capacity.",
            whyWrong: "Clients disconnect at their own timeout regardless of server queue depth.",
          },
          {
            id: "c",
            text: "Draining accelerates to `200 req/s` automatically when clients time out.",
            whyWrong: "A constant-rate leaky bucket drains at fixed `drainRate` and doesn't know if queued requests timed out unless checked.",
          },
          {
            id: "d",
            text: "TCP guarantees queued HTTP requests never expire.",
            whyWrong: "Application HTTP deadlines still expire and abort.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always bound `capacity / drainRatePerSec` well below client request deadlines, or use fast-fail metering (`nodelay`) so overflow rejects immediately.",
      },
      {
        id: "lkb-q5",
        conceptTag: "use-case-fit",
        question:
          "Which workload is the **strongest** fit for a paced Leaky Bucket queue shaper?",
        options: [
          {
            id: "a",
            text: "An outbound webhook/SMS delivery worker calling a partner API that strictly enforces `<= 100 req/sec` with zero burst tolerance.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "An interactive autocomplete search box where every 50 ms of added queue delay degrades user typing feel.",
            whyWrong: "Autocomplete wants zero artificial shaping delay; use fast-fail Token Bucket or debouncing.",
          },
          {
            id: "c",
            text: "Static image delivery served directly out of a local CDN edge memory cache.",
            whyWrong: "CDN static hits are cheap and don't need artificial outflow pacing.",
          },
          {
            id: "d",
            text: "An internal health-check ping running once every 30 seconds.",
            whyWrong: "A single 30-second probe never generates bursts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Outbound dispatching to rate-sensitive third-party APIs benefits hugely from Leaky Bucket pacing so internal job spikes never trigger partner bans.",
      },
    ],
    realWorldUseCases: [
      {
        system: "NGINX `limit_req` Module",
        scenario:
          "Shapes incoming bursts against upstream app workers using a configurable `rate=r/s` and `burst=N` leaky bucket zone.",
        whyItFits:
          "Protects single-threaded or worker-limited app pools (e.g., Ruby/Python Gunicorn workers) from micro-burst thread exhaustion.",
      },
      {
        system: "Outbound Webhook / Notification Dispatchers (Twilio / SendGrid Clients)",
        scenario:
          "Internal batch jobs enqueue 50,000 notifications at once, and a Leaky Bucket shaper drains calls at the vendor's contracted TPS.",
        whyItFits:
          "Smooths internal burst spikes into a flat, contract-compliant stream without triggering partner 429 penalties.",
      },
    ],
    tradeOffs: {
      pros: [
        "Queue-shaping variant produces a smooth, predictable outflow rate that shields fragile downstreams from micro-bursts.",
        "Water-level policing (GCRA) uses minimal state (`waterLevel` + `lastDrainMs`) and enforces strict short-interval burst caps.",
      ],
      cons: [
        "Queue-shaping adds buffering latency during bursts (`queueDepth / drainRate`) and risks client timeouts if `capacity` is oversized.",
        "Tighter burst rejection (`capacity: 35`) can return 429s to legitimate user bursts sooner than a generous Token Bucket.",
      ],
      useWhen:
        "Downstream services or third-party APIs require steady, burst-free request pacing or tight micro-burst containment.",
      avoidWhen:
        "Interactive low-latency endpoints need bursts to complete immediately without artificial pacing delays.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `LeakyBucketRateLimiter` models water-level policing (GCRA meter: `capacity: 35`, `drainRatePerSec: 120`), rejecting immediately when `waterLevel + 1 > 35`.",
        "Assumes constant `drainRatePerSec` independent of downstream latency fluctuations.",
      ],
      limitations: [
        "Does not add artificial egress ticker sleep delays inside `rl-gateway` (packets accepted within `waterLevel <= 35` advance immediately at 4 ms gateway latency).",
        "Does not model multi-tier priority queues inside the leaky bucket buffer.",
      ],
      disclaimer:
        "Educational DES model implements the water-level policing form of Leaky Bucket; queue-shaping deployments additionally incur `depth / drainRate` pacing latency.",
    },
    glossaryTermIds: ["leaky-bucket", "rate-limiting", "tail-latency"],
    references: [
      {
        id: "ref-nginx-limit-req",
        title: "NGINX Rate Limiting (`ngx_http_limit_req_module`)",
        source: "NGINX Official Blog & Docs",
        url: "https://www.nginx.com/blog/rate-limiting-nginx/",
        kind: "documentation",
        note: "Classic explanation of leaky bucket queuing, `burst`, and `nodelay` metering semantics.",
      },
      {
        id: "ref-gcra-brandur",
        title: "Rate Limiting, Cells, and GCRA (Generic Cell Rate Algorithm)",
        source: "Brandur Leach",
        url: "https://brandur.org/rate-limiting",
        kind: "documentation",
        note: "Shows mathematical equivalence between water-level leaky bucket meters and token buckets.",
      },
    ],
  },

  // =========================================================================
  // 60. Circuit Breaker
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-60-circuit-breaker",
    slug: "circuit-breaker",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 60,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t2-11-load-balancer-fundamentals"],
    tags: ["circuit-breaker", "fail-fast", "cascading-failure", "half-open", "resilience"],
    title: "Circuit Breaker",
    subtitle: "Failing fast across Closed, Open, and Half-Open states to halt cascading outages",
    summary:
      "Prevent a slow, failing downstream payment provider from tying up upstream caller threads by enabling a deterministic three-state Circuit Breaker (`Closed` -> `Open` -> `Half-Open`) in a live DES topology.",
    learningObjectives: [
      "Trace every transition of the Circuit Breaker state machine: `Closed` (monitoring failures), `Open` (fail-fast `circuit_open` rejection), and `Half-Open` (bounded recovery probing).",
      "Explain why failing fast in ~11 ms saves `caller-svc` thread/connection pools compared to waiting 180–1,600 ms for hanging downstream timeouts.",
      "Demonstrate breaker tripping under downstream failure and clean recovery back to `Closed` once `payment-ext` heals.",
    ],
    theorySections: [
      {
        id: "cb-state-machine",
        heading: "The Three-State Machine: Closed, Open, and Half-Open",
        summary:
          "A Circuit Breaker monitors downstream errors in `Closed`, trips `Open` to fail fast when failures cross a threshold, and tests recovery in `Half-Open`.",
        body: "Like an electrical breaker protecting house wiring from a short circuit, a software Circuit Breaker wraps calls from `caller-svc` to `payment-ext` in a deterministic state machine:\n1. **Closed (Normal Operation):** Requests flow through to `payment-ext`. Consecutive failures (or sliding-window failure rate) are counted. In this preset, `failureThreshold = 5` consecutive failures trips the breaker.\n2. **Open (Fail-Fast Protection):** While Open (`openDurationMs = 600` here), `caller-svc` immediately rejects incoming calls as `circuit_open` without touching `payment-ext`. Instead of blocking 12 caller slots for 180+ ms timeouts, calls return fallback responses in ~11 ms and give `payment-ext` breathing room to recover.\n3. **Half-Open (Controlled Recovery Probe):** Once `openDurationMs` expires, the next probe request transitions the breaker to `Half-Open` and tests `payment-ext`. If `halfOpenSuccessThreshold` (`2` consecutive successes here) succeed, the breaker resets to `Closed`; if any probe fails, it immediately trips back to `Open` for another cooldown.",
        keyPoints: [
          "**Closed -> Open:** Triggered when consecutive failures reach `failureThreshold` (5 in this preset).",
          "**Open -> Half-Open:** Triggered automatically on the first arrival after `openDurationMs` (600 ms) elapses.",
          "**Half-Open -> Closed / Open:** `2` consecutive probe successes restore `Closed`; `1` probe failure re-opens the circuit immediately.",
        ],
      },
      {
        id: "cb-cascading-failure-prevention",
        heading: "Why Hanging Timeouts Cause Cascading Collapse Without a Breaker",
        summary:
          "Slow failures are far deadlier than fast crashes: hanging downstream calls exhaust upstream thread pools and freeze unrelated endpoints.",
        body: "When `payment-ext` degrades (`meanMs: 180` and `failureProbability: 0.85`), every call without a circuit breaker occupies one of `caller-svc`'s concurrency slots (`12`) and `payment-ext`'s slots (`4`) for nearly 200 ms—only to fail 85% of the time. At 90 RPS, `4 slots / 0.18s ≈ 22 RPS` capacity saturates immediately, queues fill, and end-to-end latency explodes. Enabling the Circuit Breaker trips `Open` after 5 failures, slashing wasted upstream occupancy and letting `caller-svc` serve degraded fallbacks (cached prices, queued checkout, or friendly retry UI) in ~11 ms instead of timing out.",
        keyPoints: [
          "Circuit breakers protect *both* sides: the caller avoids thread exhaustion, and the failing downstream avoids relentless retry/traffic pounding during recovery.",
          "In Half-Open mode, only bounded probe calls should be permitted so a stampede doesn't crush a barely-booted downstream.",
          "Pair Circuit Breakers with explicit fallback logic—never trip Open unless callers handle fast rejections gracefully.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-circuit-breaker",
      defaultSeed: 5060,
      initialRps: 90,
      controls: {
        rpsRange: [40, 150, 10],
        presetsRps: [60, 90, 120],
        allowCircuitBreakerToggle: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        minCircuitBreakerTrips: 1,
        requiredControlMatch: {
          circuitBreakerEnabled: true,
        },
      },
      accentMetricLabel: "Breaker State (Closed/Open/Half-Open)",
    },
    guidedSteps: [
      {
        id: "cb-step-1",
        title: "Watch Slow Downstream Degradation Without a Breaker",
        instruction:
          "Start the simulation at 90 RPS with `Downstream Failure` ON and `Circuit Breaker` OFF (`Caller (No Breaker)`).",
        recommendedAction:
          "Let 25+ requests run and observe `payment-ext` queue saturation and high latency (~180+ ms).",
        observationPrompt:
          "Notice `caller-svc` keeps hammering failing `payment-ext` (`85%` error rate), filling queues and stalling callers for hundreds of milliseconds.",
      },
      {
        id: "cb-step-2",
        title: "Enable the Circuit Breaker and Watch Closed -> Open -> Half-Open",
        instruction:
          "Toggle `Circuit Breaker` ON while `Downstream Failure` remains ON, then reset metrics and watch the breaker state and event log.",
        recommendedAction:
          "Enable Circuit Breaker, click Reset, and let 25+ requests settle.",
        observationPrompt:
          "After 5 failures (`Closed -> Open`), calls fail fast as `circuit_open` in ~11 ms. Every `600 ms`, the breaker enters `Half-Open` to probe `payment-ext`—re-opening if the probe fails!",
      },
      {
        id: "cb-step-3",
        title: "Heal Downstream and Observe Half-Open -> Closed Recovery",
        instruction:
          "Toggle `Downstream Failure` OFF once the breaker has tripped at least once, and watch the next Half-Open cycle.",
        recommendedAction:
          "Turn Downstream Failure OFF and observe two consecutive healthy probes (`halfOpenSuccessThreshold: 2`) restore `Closed` state.",
        observationPrompt:
          "Two clean probe responses transition `Half-Open -> Closed`, restoring normal ~27 ms end-to-end checkout latency automatically.",
      },
    ],
    experiments: [
      {
        id: "cb-exp-fail-fast-latency",
        title: "Latency Impact of Fail-Fast vs. Hanging Downstream",
        hypothesis:
          "Enabling the Circuit Breaker during an 85%-failure, 180 ms-latency downstream outage drops caller p95 latency sharply while increasing `circuit_open` rejections.",
        controlsToAdjust: [
          "Downstream Failure -> ON",
          "Compare Circuit Breaker -> OFF vs. ON",
        ],
        expectedObservation:
          "With Breaker OFF, requests wait in `payment-ext`'s saturated 4-slot queue for 250–600+ ms before failing; with Breaker ON, Open periods reject in ~11 ms.",
        takeaway:
          "Failing fast frees caller threads immediately and caps worst-case wait time during downstream outages.",
      },
      {
        id: "cb-exp-recovery-cycle",
        title: "Probing Recovery Through Half-Open State",
        hypothesis:
          "Turning `Downstream Failure` OFF after tripping allows the next `openDurationMs` (600 ms) timer expiration to transition `Open -> Half-Open -> Closed` within 2 successful probes.",
        controlsToAdjust: [
          "Trip breaker with Downstream Failure -> ON",
          "Flip Downstream Failure -> OFF and watch events",
        ],
        expectedObservation:
          "Domain events emit `CIRCUIT_BREAKER_STATE_CHANGED` (`open -> half_open`, then `half_open -> closed`), and error rate drops toward 0%.",
        takeaway:
          "Automatic Half-Open probing removes manual on-call intervention for transient dependency brownouts.",
      },
    ],
    challenge: {
      id: "cb-challenge-trip-breaker",
      title: "Protect Caller With an Active Circuit Breaker",
      prompt:
        "Enable the Circuit Breaker on `caller-svc` while downstream failures occur so the breaker trips Open at least once (`trips >= 1`) across 25+ settled requests.",
      hints: [
        "Keep `Downstream Failure` enabled initially so 5 consecutive failures trigger the `Closed -> Open` trip.",
        "Toggle `Circuit Breaker` ON, click Reset if needed, and let at least 25 requests settle.",
      ],
      successMessage:
        "Circuit Breaker tripped and protected `caller-svc`! Fast-fail Open rejections halted cascading queue buildup.",
    },
    nodeExplanations: [
      {
        nodeId: "caller-svc",
        label: "Checkout Caller + Circuit Breaker",
        role: "Orchestrates calls to `payment-ext` through a `Closed / Open / Half-Open` breaker (`failureThreshold: 5`, `openDurationMs: 600`, `halfOpenSuccessThreshold: 2`).",
        healthyBehavior:
          "Passes traffic cleanly in `Closed` state, trips `Open` after 5 consecutive failures to fail fast (~11 ms), and probes `Half-Open` every 600 ms.",
        failureMode:
          "With breaker disabled, caller slots (`12`) pile up waiting on slow `payment-ext` failures, propagating latency spikes upstream.",
        tuningTip:
          "Ignore client `4xx` validation errors in breaker failure counts—only trip on `5xx`, connection refusals, and downstream timeouts.",
      },
      {
        nodeId: "payment-ext",
        label: "External Payment Provider",
        role: "Simulated third-party dependency (`4` slots) that shifts from healthy (`16 ms`, `0%` fail) to degraded (`180 ms`, `85%` fail) when fault injection is ON.",
        healthyBehavior:
          "Processes payment authorizations in ~16 ms with zero errors, keeping `caller-svc` breaker `Closed`.",
        failureMode:
          "High latency (`180 ms`) + `85%` errors saturate its 4 slots rapidly; relentless un-breakered retries worsen recovery.",
        tuningTip:
          "Set aggressive per-call HTTP/RPC timeouts *underneath* the circuit breaker so hanging sockets convert into countable timeout failures quickly.",
      },
    ],
    quiz: [
      {
        id: "cb-q1",
        conceptTag: "state-transitions",
        question:
          "In a three-state Circuit Breaker (`Closed`, `Open`, `Half-Open`), what happens immediately after `openDurationMs` expires and the next request arrives?",
        options: [
          {
            id: "a",
            text: "The breaker transitions `Open -> Half-Open` and allows limited probe call(s); `halfOpenSuccessThreshold` successes return it to `Closed`, while a failed probe re-trips `Open`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The breaker jumps straight `Open -> Closed` and opens the floodgates to 100% traffic immediately.",
            whyWrong: "Skipping `Half-Open` risks re-crushing a barely recovered dependency with full traffic.",
          },
          {
            id: "c",
            text: "The breaker permanently stays `Open` until an engineer restarts the process.",
            whyWrong: "Automated cooldown + `Half-Open` probing enables self-healing recovery.",
          },
          {
            id: "d",
            text: "The breaker shuts down the caller's load balancer health check.",
            whyWrong: "Circuit breakers govern outbound dependency calls rather than shutting down ingress health probes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`Half-Open` acts as a cautious canary gate: only once probe requests prove the downstream is healthy again does the circuit close fully.",
      },
      {
        id: "cb-q2",
        conceptTag: "failure-classification",
        question:
          "A user submits an invalid credit card CVV (`400 Bad Request` / `422 Unprocessable Entity`) 10 times in a row. Should a Circuit Breaker count those `4xx` responses toward tripping `Open`?",
        options: [
          {
            id: "a",
            text: "No—`4xx` client input errors mean the payment provider is healthy and reachable; tripping `Open` would deny valid payments for all other users.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—every non-`200` status code must trip the breaker immediately.",
            whyWrong: "Treating normal business rejections (`400`/`404`/`422`) as infrastructure failure lets bad user input trigger a global outage.",
          },
          {
            id: "c",
            text: "Yes—unless the request used HTTP/2 instead of HTTP/1.1.",
            whyWrong: "Transport protocol version has nothing to do with business vs. infrastructure error semantics.",
          },
          {
            id: "d",
            text: "No—because `4xx` responses automatically convert into `200 OK` inside the breaker.",
            whyWrong: "The breaker passes `4xx` back to the caller untouched without altering status codes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Only dependency health signals (`5xx`, network resets, timeouts) should feed the circuit breaker error counter; business `4xx` errors indicate healthy downstream validation.",
      },
      {
        id: "cb-q3",
        conceptTag: "fail-fast-value",
        question:
          "Why does failing fast in `Open` state (`~11 ms`) protect unrelated features on `caller-svc` during a `payment-ext` brownout?",
        options: [
          {
            id: "a",
            text: "It stops `payment-ext` calls from holding `caller-svc` threads, sockets, and memory for multi-second timeouts, leaving worker capacity free for healthy routes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It repairs corrupt database rows inside `payment-ext` automatically.",
            whyWrong: "Circuit breakers do not mutate or repair remote storage.",
          },
          {
            id: "c",
            text: "It doubles the CPU clock speed of `caller-svc` while `Open`.",
            whyWrong: "Fail-fast saves worker occupancy time, not CPU clock frequency.",
          },
          {
            id: "d",
            text: "It converts synchronous TCP calls into DNS TXT records.",
            whyWrong: "Circuit breakers bypass the outbound call altogether in `Open` state.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "By Little's Law (`L = λ * W`), slashing average wait time `W` on failing calls from `1,500 ms` to `2 ms` slashes occupied worker slots `L` by ~750x.",
      },
      {
        id: "cb-q4",
        conceptTag: "rate-limit-vs-breaker",
        question:
          "How does a **Circuit Breaker** differ architecturally from a **Rate Limiter**?",
        options: [
          {
            id: "a",
            text: "A Rate Limiter is an *inbound* shield capping how much traffic callers may send to you; a Circuit Breaker is an *outbound* guard stopping your service from calling a broken downstream.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Circuit Breakers only work on databases, while Rate Limiters only work on message queues.",
            whyWrong: "Circuit Breakers wrap any unreliable downstream (RPC, HTTP, DB); Rate Limiters guard any API/service boundary.",
          },
          {
            id: "c",
            text: "Rate Limiters have a Half-Open state whereas Circuit Breakers use Fixed Windows.",
            whyWrong: "You have them reversed: `Closed/Open/Half-Open` belongs to Circuit Breakers; windows/buckets belong to Rate Limiters.",
          },
          {
            id: "d",
            text: "They are identical patterns with different marketing names.",
            whyWrong: "Their triggers (quota exceeded vs. downstream failure rate) and directions differ fundamentally.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Rate limiters police incoming caller quotas regardless of server health; circuit breakers react to downstream failures to fail fast on outbound calls.",
      },
      {
        id: "cb-q5",
        conceptTag: "per-instance-caveat",
        question:
          "If 50 replicas of `caller-svc` each maintain an independent in-memory Circuit Breaker (`failureThreshold = 5`), what occurs during a `Half-Open` probe wave if all 50 tripped at roughly the same time?",
        options: [
          {
            id: "a",
            text: "All 50 replicas simultaneously enter `Half-Open` and send probe bursts together unless jittered `openDurationMs` or single-probe gating is used.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Only 1 replica out of 50 can ever compile circuit-breaker code.",
            whyWrong: "All replicas execute the same application binary.",
          },
          {
            id: "c",
            text: "In-memory circuit breakers automatically share state over local RAM.",
            whyWrong: "Separate replicas on separate VMs/pods do not share local process RAM.",
          },
          {
            id: "d",
            text: "The circuit never enters `Half-Open` when >10 replicas exist.",
            whyWrong: "Each replica's local timer expires independently.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Independent local breakers are simple and dependency-free, but adding small jitter to `openDurationMs` prevents synchronized Half-Open probe spikes across large fleets.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Resilience4j / Polly / Envoy Outlier Detection",
        scenario:
          "E-commerce checkout wraps third-party fraud scoring or shipping quote APIs in circuit breakers that fall back to safe default rules when external latency spikes.",
        whyItFits:
          "Prevents a third-party vendor outage from taking down the entire storefront checkout pipeline.",
      },
      {
        system: "Netflix Hystrix Legacy Pattern (Service-to-Service Meshes)",
        scenario:
          "Recommendation or personalization widgets fail fast into generic top-picks cached fallback when an upstream personalization microservice degrades.",
        whyItFits:
          "Graceful degradation preserves homepage availability and <100 ms SLA even when non-critical dependencies fail.",
      },
    ],
    tradeOffs: {
      pros: [
        "Halts cascading thread/connection-pool exhaustion immediately via O(1) fail-fast rejections.",
        "Gives struggling downstream dependencies quiet recovery time before automated `Half-Open` probing.",
      ],
      cons: [
        "Requires thoughtful fallback behavior (`degraded mode`, stale cache, or async queue) when `Open`.",
        "Poorly tuned thresholds (`failureThreshold` too low or counting `4xx`) can cause false-positive outages or flapping.",
      ],
      useWhen:
        "Calling unreliable external vendors, slower cross-service RPCs, or non-critical enrichment dependencies where graceful fallbacks beat slow hangs.",
      avoidWhen:
        "Protecting an essential single database with zero fallback where failing fast is identical to failing the request—though even then a short open guard can relieve DB crash loops.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `DeterministicCircuitBreaker` triggers `Closed -> Open` after `5` consecutive downstream failures (`openDurationMs: 600`, `halfOpenSuccessThreshold: 2`).",
        "Models a single logical `caller-svc` instance; `circuit_open` rejections finalize cleanly in ~11 ms without calling `payment-ext`.",
      ],
      limitations: [
        "Uses consecutive failure count rather than sliding-window percentage error rate (`50%` over `minCalls: 20`), which real Resilience4j setups often prefer at low traffic.",
        "Does not simulate `Half-Open` concurrency admission caps (`permittedNumberOfCallsInHalfOpenState`) across multiple in-flight requests simultaneously.",
      ],
      disclaimer:
        "Educational DES state-machine simulation demonstrating `Closed -> Open -> Half-Open` dynamics; production libraries additionally support rolling time/count windows and slow-call-duration thresholds.",
    },
    glossaryTermIds: ["circuit-breaker", "tail-latency", "api-gateway"],
    references: [
      {
        id: "ref-fowler-circuit-breaker",
        title: "CircuitBreaker (Bliki)",
        source: "Martin Fowler",
        url: "https://martinfowler.com/bliki/CircuitBreaker.html",
        kind: "documentation",
        note: "Canonical formulation of the Closed, Open, and Half-Open state transitions and fail-fast benefits.",
      },
      {
        id: "ref-resilience4j-cb",
        title: "Resilience4j CircuitBreaker Architecture",
        source: "Resilience4j Documentation",
        url: "https://resilience4j.readme.io/docs/circuitbreaker",
        kind: "documentation",
        note: "Details count-based/time-based sliding windows, slow-call thresholds, and Half-Open probing rules.",
      },
    ],
  },

  // =========================================================================
  // 61. Exponential Backoff & Jitter
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-61-exponential-backoff-and-jitter",
    slug: "exponential-backoff-and-jitter",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 61,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t8-60-circuit-breaker"],
    tags: ["retries", "exponential-backoff", "jitter", "retry-amplification", "thundering-herd"],
    title: "Exponential Backoff & Jitter",
    subtitle: "Desynchronizing retry waves while controlling retry amplification and duplicate side effects",
    summary:
      "Compare fixed retries, pure exponential backoff, and exponential backoff with Full Jitter in a live DES topology—and understand why unguarded retries cause retry amplification storms and duplicate mutations on non-idempotent endpoints.",
    learningObjectives: [
      "Derive retry sleep schedules across Fixed (`base`), Exponential (`min(maxDelay, base * 2^(attempt-1))`), and Full Jitter (`rand[0, expDelay]`).",
      "Explain why deterministic exponential backoff without jitter still produces synchronized thundering-herd retry spikes across fleets.",
      "Analyze **retry amplification** (`1 + maxRetries` compounded across multi-hop call chains) and **duplicate side-effect risks** when retrying non-idempotent operations.",
    ],
    theorySections: [
      {
        id: "ebj-backoff-and-jitter-math",
        heading: "Why Fixed and Unjittered Backoff Still Cause Retry Waves",
        summary:
          "Doubling wait intervals eases sustained load, while randomized jitter spreads synchronized callers smoothly across recovery windows.",
        body: "When `flaky-downstream` suffers a 35% transient failure rate (or brief restart), immediate fixed retries (`35 ms`, `35 ms`) pound the recovering dependency right away. **Exponential Backoff** scales wait intervals as `min(maxDelayMs, baseDelayMs * 2^(attempt - 1))`—giving the downstream progressively longer recovery windows (`35 ms -> 70 ms -> 140 ms`). Yet pure exponential backoff has a subtle flaw: if 5,000 clients all fail at `t = 0`, **every single client** computes the exact same deterministic wake-up timestamps (`t = 35 ms`, `t = 105 ms`), creating synchronized **thundering-herd spikes**! Adding **Full Jitter** (`uniform_random(0, expDelay)` via deterministic PRNG) smears retries evenly across the interval.",
        keyPoints: [
          "**Fixed Backoff:** Retries at identical intervals (`35 ms`), keeping load spikes concentrated and harsh on recovering servers.",
          "**Pure Exponential Backoff:** Stretches intervals by `2^k`, but correlated failures still wake up in lockstep waves.",
          "**Exponential + Full Jitter:** Spreads retry timestamps uniformly across `[0, min(max, base * 2^(k-1))]`, maximizing downstream smoothing and fastest fleet recovery.",
        ],
      },
      {
        id: "ebj-amplification-and-non-idempotency",
        heading: "Retry Amplification Storms and Non-Idempotent Side-Effect Risks",
        summary:
          "Blindly retrying across multiple service hops multiplies traffic exponentially, and retrying non-idempotent writes can execute duplicate charges or mutations.",
        body: "Two critical dangers govern production retry design:\n1. **Retry Amplification:** Even a modest `maxRetries = 2` turns 100 failing requests into `300` calls (`3x` amplification). Worse, if Service A retries Service B 3 times and Service B retries Service C 3 times, a brief brownout on C triggers `3 × 3 = 9x` (or `4 × 4 = 16x` with 3 retries) traffic amplification! Production meshes cap retries via **retry budgets** (e.g., max 10–20% extra traffic) and retry only at the outermost safe layer.\n2. **Duplicate Side-Effect Risks:** A network timeout or `502` after sending `POST /charge` does *not* prove the server failed before committing—the server may have charged the card and crashed right before sending `200 OK`! Retrying a **non-idempotent** operation creates duplicate charges, duplicate emails, or double inventory decrements unless paired with idempotency keys.",
        keyPoints: [
          "Multi-hop retry multiplication (`(1 + r)^hops`) turns localized brownouts into self-inflicted DDoS storms—enforce per-client retry budgets and deadlines.",
          "Never retry non-idempotent mutations (`POST /payments`, `POST /orders`) unless the endpoint enforces idempotency keys or atomic conditional updates.",
          "Only retry transient errors (`429`, `502`, `503`, `504`, socket timeouts)—never retry `400`/`401`/`403`/`422` permanent failures.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-backoff-jitter",
      defaultSeed: 5061,
      initialRps: 90,
      controls: {
        rpsRange: [40, 150, 10],
        presetsRps: [60, 90, 120],
        allowRetriesToggle: true,
        allowBackoffPolicy: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        requiredRetriesEnabled: true,
        requiredControlMatch: {
          backoffStrategy: "exponential_jitter",
        },
      },
      accentMetricLabel: "Retry Storm Mitigation",
    },
    guidedSteps: [
      {
        id: "ebj-step-1",
        title: "Observe Fixed Retries Against 35% Transient Failures",
        instruction:
          "Start the simulation at 90 RPS with `Retries` ON, `Backoff Policy = fixed`, and `Downstream Failure` ON (`35%` failure probability).",
        recommendedAction:
          "Let 30+ requests settle and observe Retry Attempts (`~35–45%` amplification on top of 90 RPS) and final Error Rate.",
        observationPrompt:
          "With `maxRetries: 2`, transient failures shrink dramatically (from `35%` raw failure down to `0.35^3 ≈ 4.3%` failing all 3 attempts!), at the cost of extra retry traffic.",
      },
      {
        id: "ebj-step-2",
        title: "Disable Retries to Measure Raw Failure Exposure",
        instruction:
          "Toggle `Retries` OFF temporarily, reset metrics, and observe how error rate rises back to `~35%`.",
        recommendedAction:
          "Flip Retries OFF, observe the ~35% raw failure rate, then turn Retries back ON.",
        observationPrompt:
          "Retries turn transient hiccups into client successes—when failures are brief and uncorrelated—while multiplying downstream call volume.",
      },
      {
        id: "ebj-step-3",
        title: "Switch to Exponential Backoff + Full Jitter",
        instruction:
          "With `Retries` ON, switch Backoff Policy from `fixed` to `exponential_jitter`, reset metrics, and settle 30+ requests.",
        recommendedAction:
          "Select `exponential_jitter`, click Reset, and inspect `RETRY_ATTEMPTED` event delays.",
        observationPrompt:
          "Notice the varied randomized delays (`0` to `min(280, 35 * 2^(attempt-1))` ms), smoothing retry arrivals across `flaky-downstream`.",
      },
    ],
    experiments: [
      {
        id: "ebj-exp-amplification-budget",
        title: "Measuring Retry Amplification Under High Load (120 RPS)",
        hypothesis:
          "Raising offered load to 120 RPS while `flaky-downstream` fails 35% of attempts pushes effective downstream load toward `120 * (1 + 0.35 + 0.35^2) ≈ 177 RPS`, elevating queue wait compared to healthy operation.",
        controlsToAdjust: [
          "RPS -> 120",
          "Retries -> ON vs. OFF",
          "Downstream Failure -> ON",
        ],
        expectedObservation:
          "Retries boost total call arrivals at `flaky-downstream` by nearly ~47%; if `flaky-downstream` had lower concurrency, retry amplification alone would saturate its queue.",
        takeaway:
          "Retries trade lower error rate for higher downstream QPS (`retry amplification`)—which makes overload worse unless paired with backoff, jitter, and retry budgets.",
      },
      {
        id: "ebj-exp-jitter-spread",
        title: "Comparing Fixed vs. Pure Exponential vs. Exponential + Jitter",
        hypothesis:
          "Switching from `fixed` (`35 ms`) to `exponential_jitter` distributes retry timestamps smoothly across `[0, 35 ms]` (attempt 1) and `[0, 70 ms]` (attempt 2) instead of clustered spikes.",
        controlsToAdjust: [
          "Backoff Policy -> fixed vs. exponential vs. exponential_jitter",
        ],
        expectedObservation:
          "Domain events show identical `35.0ms` delays under `fixed`, deterministic `35ms/70ms` steps under `exponential`, and smoothly scattered delays under `exponential_jitter`.",
        takeaway:
          "Always include jitter on exponential backoff so fleet retries never synchronize into waves.",
      },
    ],
    challenge: {
      id: "ebj-challenge-full-jitter",
      title: "Mitigate Retry Waves With Exponential Backoff & Jitter",
      prompt:
        "Keep retries enabled on `retry-caller` and switch the backoff policy to `exponential_jitter`, settling at least 30 requests.",
      hints: [
        "Ensure `Retries` toggle is ON.",
        "Change Backoff Policy from `fixed` to `exponential_jitter` and let 30+ requests settle.",
      ],
      successMessage:
        "Retry storm mitigated! Exponential Backoff + Full Jitter recovered transient failures while desynchronizing retry arrivals.",
    },
    nodeExplanations: [
      {
        nodeId: "retry-caller",
        label: "Retry Client",
        role: "Retries failed downstream calls up to `maxRetries: 2` (`baseDelayMs: 35`, `maxDelayMs: 280`) using Fixed, Exponential, or Full-Jitter backoff.",
        healthyBehavior:
          "Recovers ~95% of transient `35%` failures (`1 - 0.35^3`) while respecting request deadlines (`nowMs + backoffMs < deadlineMs`).",
        failureMode:
          "Amplifies downstream traffic during prolonged outages and risks duplicate mutations if retrying non-idempotent POST writes without keys.",
        tuningTip:
          "Cap `maxRetries` at 2–3, enforce per-client retry token budgets (~10% overhead), and attach `Idempotency-Key` headers on any retried write.",
      },
      {
        nodeId: "flaky-downstream",
        label: "Recovering Service",
        role: "External service (`8` slots, `~18 ms` latency) experiencing `35%` failure probability when fault injection is enabled.",
        healthyBehavior:
          "Processes primary and jittered retry traffic smoothly when total amplified RPS stays inside its ~440 RPS processing ceiling.",
        failureMode:
          "Under heavy overload, retry amplification (`+47%` or higher across chained services) keeps queues pinned even after the initial root cause clears.",
        tuningTip:
          "Expose `Retry-After` on 429/503 responses and disable lower-layer retries when an upstream caller already retries end-to-end.",
      },
    ],
    quiz: [
      {
        id: "ebj-q1",
        conceptTag: "jitter-purpose",
        question:
          "Why does AWS's famous *Exponential Backoff and Jitter* analysis show **Full Jitter** outperforms plain **Exponential Backoff (no jitter)** during a brief server outage?",
        options: [
          {
            id: "a",
            text: "Plain exponential backoff causes all failed callers from `t = 0` to wake up at identical powers-of-two timestamps in synchronized waves, whereas Full Jitter spreads retries smoothly across `[0, cap]`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Full Jitter automatically increases `maxRetries` from 2 to 100 without touching the server.",
            whyWrong: "Jitter modifies sleep timing, not retry count caps.",
          },
          {
            id: "c",
            text: "Plain exponential backoff sleeps forever on attempt 1.",
            whyWrong: "Plain exponential backoff computes finite `base * 2^(k-1)` delays.",
          },
          {
            id: "d",
            text: "Full Jitter skips contacting the server on odd attempts and guesses responses locally.",
            whyWrong: "Retries still execute real calls at randomized backoff delays.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Randomizing within `[0, min(maxDelay, base * 2^(attempt-1))]` breaks temporal synchronization across thousands of concurrent callers.",
      },
      {
        id: "ebj-q2",
        conceptTag: "retry-amplification",
        question:
          "In a 3-hop microservice chain (`API Gateway -> Checkout -> Payment`), each layer configures `maxRetries = 3` (4 total attempts per failure). In the worst-case brownout at `Payment`, how much traffic amplification can a single user request generate on `Payment`?",
        options: [
          {
            id: "a",
            text: "Up to `4 × 4 × 4 = 64x` calls (`(1 + 3)^3`), turning a minor brownout into a massive self-inflicted outage.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`3 + 3 = 6` calls maximum, because retries only add linearly across layers.",
            whyWrong: "Each outer attempt triggers up to 4 inner attempts, multiplying exponentially across hops.",
          },
          {
            id: "c",
            text: "`1x`, because TCP merges retries from different microservices automatically.",
            whyWrong: "Independent RPC clients do not coalesce retries from distinct service hops.",
          },
          {
            id: "d",
            text: "`0x`, because multi-hop retries cancel each other out.",
            whyWrong: "Each layer independently retries failed downstream calls.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Multiplying `(1 + retries)` at every hop creates exponential `64x` retry storms; Google SRE recommends retrying at only one layer or using strict retry budgets.",
      },
      {
        id: "ebj-q3",
        conceptTag: "non-idempotent-risk",
        question:
          "A client calls `POST /payments/charge` (`$50`) without an idempotency key and receives a `504 Gateway Timeout` after 2,000 ms. Why is blindly retrying with exponential backoff dangerous here?",
        options: [
          {
            id: "a",
            text: "The payment processor may have already committed the `$50` charge before the response socket dropped, so retrying executes a **duplicate `$50` charge**.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Exponential backoff makes the second HTTP request arrive before the first one.",
            whyWrong: "The danger is ambiguous commit state on timeout, not time travel.",
          },
          {
            id: "c",
            text: "`504` guarantees zero database writes occurred downstream.",
            whyWrong: "A timeout only tells you no response arrived in time—never whether the server committed or crashed pre-commit.",
          },
          {
            id: "d",
            text: "Jitter alters the JSON body amount from `$50` to `$100`.",
            whyWrong: "Jitter only randomizes delay duration, not request payloads.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "In distributed networks, caller timeouts are fundamentally ambiguous; retrying non-idempotent mutations requires an idempotency key so replays return the original result safely.",
      },
      {
        id: "ebj-q4",
        conceptTag: "deadline-budget",
        question:
          "An incoming HTTP request has a `500 ms` total deadline, and attempt #1 already consumed `380 ms` before failing. If the next jittered backoff computes `200 ms`, what should the caller do?",
        options: [
          {
            id: "a",
            text: "Skip scheduling the retry and fail immediately (`deadline exceeded`), because `380 + 200 = 580 ms` already exceeds the caller's `500 ms` deadline.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sleep for `200 ms` anyway and send the retry to a disconnected client.",
            whyWrong: "Executing retries past the caller's deadline wastes downstream CPU on work nobody is waiting for.",
          },
          {
            id: "c",
            text: "Multiply the deadline by 2x silently so retries finish.",
            whyWrong: "Inner services cannot unilaterally extend the end-user's or upstream's timeout.",
          },
          {
            id: "d",
            text: "Retry 10 times with `0 ms` sleep instead.",
            whyWrong: "Tight-loop retries at `0 ms` worsen overload and still risk exceeding remaining budget.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Checking `nowMs + backoffMs < request.deadlineMs` before scheduling retries avoids burning server work for already-expired requests.",
      },
      {
        id: "ebj-q5",
        conceptTag: "non-retryable-errors",
        question:
          "Which failure response should **never** trigger automated exponential-backoff retries?",
        options: [
          {
            id: "a",
            text: "`400 Bad Request` (schema validation error) or `401 Unauthorized` (invalid credentials).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`503 Service Unavailable` during a rolling pod restart.",
            whyWrong: "`503` is a classic transient error suitable for jittered retry (respecting `Retry-After`).",
          },
          {
            id: "c",
            text: "TCP `ECONNRESET` during a load-balancer connection drain.",
            whyWrong: "Transient connection resets on safe/idempotent calls are retryable.",
          },
          {
            id: "d",
            text: "`429 Too Many Requests` with `Retry-After: 1`.",
            whyWrong: "Wait-and-retry after `Retry-After` (or jittered backoff) is appropriate for `429`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Deterministic client/auth errors (`400`, `401`, `403`, `404`, `422`) will fail identically on every retry and only waste capacity.",
      },
    ],
    realWorldUseCases: [
      {
        system: "AWS SDK / Google Cloud Client Libraries",
        scenario:
          "Built-in Standard and Adaptive retry modes apply capped exponential backoff with Full Jitter on `429`, `500`, `502`, `503`, `504` responses.",
        whyItFits:
          "Prevents thousands of distributed workers hitting S3 or DynamoDB from synchronizing retry spikes after transient throttling.",
      },
      {
        system: "Google SRE Retry Budgets (Envoy / Finagle)",
        scenario:
          "Caps fleet-wide retry overhead at 10–20% of normal traffic volume using a token-bucket retry budget per upstream cluster.",
        whyItFits:
          "Stops multi-hop retry amplification from turning partial outages into cascading collapse.",
      },
    ],
    tradeOffs: {
      pros: [
        "Recovers transient packet loss, pod restarts, and brief glitches transparently with minimal added code.",
        "Full Jitter breaks synchronized thundering herds across large fleets of callers.",
      ],
      cons: [
        "Increases downstream load during outages (`retry amplification`) unless bounded by retry budgets and circuit breakers.",
        "Unsafe on non-idempotent mutations (`POST`, non-idempotent side effects) without idempotency-key deduplication.",
      ],
      useWhen:
        "Handling transient network/5xx errors on read queries (`GET`) or idempotent writes (`PUT`, `DELETE`, or `POST` with `Idempotency-Key`).",
      avoidWhen:
        "Retrying non-idempotent mutations without deduplication, retrying `4xx` permanent errors, or stacking deep retry loops across multiple synchronous hops.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `retry-caller` caps `maxRetries: 2` (`baseDelayMs: 35`, `maxDelayMs: 280`), checks request deadlines before scheduling retries, and uses deterministic PRNG for Full Jitter.",
        "Models downstream failures stochastically (`35%` probability) on `flaky-downstream` rather than correlated multi-second node restarts.",
      ],
      limitations: [
        "Single-hop topology does not simulate multi-hop `(1 + r)^hops` compounding directly, though theory and quiz cover the full amplification math.",
        "Does not enforce an aggregate fleet-wide retry budget token pool across requests.",
      ],
      disclaimer:
        "Educational DES model demonstrating single-caller retry schedules and jitter dispersion; production systems must combine jittered retries with idempotency keys and fleet retry budgets.",
    },
    glossaryTermIds: ["exponential-backoff-jitter", "idempotency", "circuit-breaker"],
    references: [
      {
        id: "ref-aws-backoff-jitter",
        title: "Exponential Backoff And Jitter",
        source: "AWS Architecture Blog (Marc Brooker)",
        url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/",
        kind: "documentation",
        note: "Seminal simulation comparing Fixed, Exponential, Full Jitter, Equal Jitter, and Decorrelated Jitter.",
      },
      {
        id: "ref-sre-cascading",
        title: "Site Reliability Engineering — Chapter 22: Addressing Cascading Failures",
        source: "Google SRE Book (O'Reilly)",
        url: "https://sre.google/sre-book/addressing-cascading-failures/",
        kind: "book",
        note: "Covers retry amplification across service layers, per-request retry budgets, and load shedding.",
      },
    ],
  },

  // =========================================================================
  // 62. Bulkhead Pattern
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-62-bulkhead-pattern",
    slug: "bulkhead-pattern",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 62,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t4-30-database-connection-pooling", "t8-60-circuit-breaker"],
    tags: ["bulkhead", "isolation", "thread-pools", "connection-pool", "fault-containment"],
    title: "Bulkhead Pattern",
    subtitle: "Partitioning worker and connection pools so one slow dependency never sinks healthy routes",
    summary:
      "Observe shared-pool head-of-line starvation when a slow `payment-pool` degrades in a live DES topology, then enable Bulkhead pool isolation so healthy `catalog-pool` traffic stays fast and error-free.",
    learningObjectives: [
      "Explain the ship-hull bulkhead analogy: compartmentalizing thread pools, semaphores, and DB connection pools by dependency or tenant.",
      "Diagnose why a single shared worker pool (`4` shared slots) causes healthy `catalog-pool` calls to queue behind slow `payment-pool` calls (`92 ms` vs. `12 ms`).",
      "Verify that enabling `bulkheadEnabled` isolates fault blast radius and keeps error rate `<= 5%` across 30+ settled requests.",
    ],
    theorySections: [
      {
        id: "bh-shared-pool-starvation",
        heading: "How a Single Slow Dependency Starves Healthy Endpoints",
        summary:
          "When Catalog and Payment routes share one common thread/connection pool, slow Payment calls occupy every slot and block Catalog reads.",
        body: "Named after watertight compartments inside a ship's hull—where a breach in one compartment floods only that compartment without sinking the vessel—the **Bulkhead Pattern** isolates capacity pools per downstream dependency or customer tier. Consider `edge-router` serving both fast `catalog-pool` queries (`~12 ms`, 8 slots, 3:1 read traffic ratio) and slower `payment-pool` calls (`~92 ms` when degraded, 4 slots). Without bulkheads, `edge-router` uses one **shared pool** of 4 slots (`52 ms` effective hold when slow payment traffic backs up): `4 / 0.052 ≈ 77 RPS` ceiling! At 140 RPS, slow payment waits plug the shared pool, queuing and dropping healthy `catalog-pool` traffic too.",
        keyPoints: [
          "Without isolation, one degraded dependency (`payment-pool` jumping from `16 ms` to `92 ms`) silently consumes 100% of shared caller threads.",
          "Little's Law (`L = λ * W`): increasing `W` by ~6x on Payment traffic multiplies its pool occupancy `L` by ~6x, starving fast Catalog requests.",
          "Thread-pool bulkheads isolate queues and timeouts asynchronously; semaphore bulkheads bound concurrent calls cheaply with zero thread-context-switch overhead.",
        ],
      },
      {
        id: "bh-isolation-and-sizing-tradeoffs",
        heading: "Sizing Isolated Pools and Blast-Radius Trade-Offs",
        summary:
          "Bulkhead partitioning eliminates cross-route contagion while trading peak single-route burst sharing for strict minimum guarantees.",
        body: "When `Bulkhead` is enabled on `edge-router`, routing capacity decouples into dedicated isolated pools: `catalog-pool` keeps its own 8 fast slots (`~12 ms`, >650 RPS capacity) and `payment-pool` is fenced inside its own 4 slots (`92 ms` slow, `24` queue depth, ~43 RPS capacity—sufficient for the 35 RPS payment share at 140 RPS total). Even while `payment-pool` slows down to 92 ms, Catalog browsing stays brisk and error-free! The classic trade-off is **bin-packing efficiency**: partitioning 12 total workers into 8 Catalog + 4 Payment means Catalog cannot borrow idle Payment workers during a read-only flash sale (and vice versa). Yet in multi-dependency systems, bounded blast radius far outweighs small idle slack.",
        keyPoints: [
          "Isolate at *both* application worker pools and database connection pools (`catalog_db_pool` vs. `analytics_db_pool`).",
          "Tenant bulkheads prevent one whale enterprise tenant running heavy exports from starving smaller tenants on the same SaaS cluster.",
          "Pair Bulkheads with Circuit Breakers per pool: the Bulkhead caps concurrent blast radius immediately, while the Circuit Breaker trips Open if failures persist.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-bulkhead",
      defaultSeed: 5062,
      initialRps: 140,
      controls: {
        rpsRange: [60, 200, 20],
        presetsRps: [80, 140, 180],
        allowBulkheadToggle: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxErrorRate: 0.05,
        requiredBulkheadEnabled: true,
      },
      accentMetricLabel: "Pool Isolation",
    },
    guidedSteps: [
      {
        id: "bh-step-1",
        title: "Observe Shared-Pool Starvation Without Bulkheads",
        instruction:
          "Start the simulation at 140 RPS with `Bulkhead` OFF (`Shared Pool (4)`) and `Downstream Failure` ON (`payment-pool` slowed to `92 ms`).",
        recommendedAction:
          "Let 30+ requests run and watch `edge-router` queue overflow (`BACKPRESSURE_TRIGGERED`) and high error rate.",
        observationPrompt:
          "Because `edge-router` shares a single constrained 4-slot pool bogged down by slow payment latency, total capacity drops below 140 RPS and overflows drop both Payment and Catalog requests!",
      },
      {
        id: "bh-step-2",
        title: "Enable Bulkhead Pool Isolation",
        instruction:
          "Toggle `Bulkhead` ON (`Bulkhead Pools`), click Reset, and run at 140 RPS while keeping `Downstream Failure` ON.",
        recommendedAction:
          "Enable Bulkhead, reset metrics, and let 30+ requests settle.",
        observationPrompt:
          "Notice that `edge-router` immediately stops starving `catalog-pool`: Catalog processes in ~12 ms cleanly and aggregate error rate drops to <= 5%!",
      },
      {
        id: "bh-step-3",
        title: "Verify Healthy Baseline vs. Faulty Payment Isolation",
        instruction:
          "Test 180 RPS with `Bulkhead` ON and toggle `Downstream Failure` OFF vs. ON to observe bounded impact.",
        recommendedAction:
          "Observe `payment-pool` latency stay contained to its own pool without collapsing `catalog-pool`.",
        observationPrompt:
          "Even under 180 RPS mixed load, isolated pools prevent slow Payment requests from piling up shared dispatch slots.",
      },
    ],
    experiments: [
      {
        id: "bh-exp-contagion-vs-isolation",
        title: "Blast Radius: Shared Pool vs. Bulkhead Pools at 140 RPS",
        hypothesis:
          "Toggling `Bulkhead` from OFF to ON at 140 RPS with `Downstream Failure` ON eliminates `edge-router` queue overflows and drops overall error rate from >35% down to <= 5%.",
        controlsToAdjust: [
          "RPS -> 140",
          "Downstream Failure -> ON",
          "Compare Bulkhead -> OFF vs. ON",
        ],
        expectedObservation:
          "Shared Pool saturates at `edge-router` (`maxConcurrency: 4`, `queueDepth: 16`), shedding requests aggressively; Bulkhead dispatches directly into independent `catalog-pool` and `payment-pool` lanes.",
        takeaway:
          "Never let a slow external dependency share the same bounded worker/socket pool as fast core endpoints.",
      },
      {
        id: "bh-exp-payment-saturation",
        title: "Pushing Mixed Load Past Payment Pool Capacity (180 RPS)",
        hypothesis:
          "At 180 RPS (`~45 RPS` to Payment under 3:1 read/write routing) with `payment-pool` degraded (`4 slots / 0.092s ≈ 43.5 RPS`), `payment-pool` alone saturates while `catalog-pool` (`8 slots / 0.012s ≈ 667 RPS`) remains completely fast.",
        controlsToAdjust: [
          "RPS -> 180",
          "Bulkhead -> ON",
          "Downstream Failure -> ON",
        ],
        expectedObservation:
          "`payment-pool` builds queue/backpressure locally while `catalog-pool` continues settling sub-20 ms responses.",
        takeaway:
          "Bulkheads turn a total site outage into a localized single-feature degradation.",
      },
    ],
    challenge: {
      id: "bh-challenge-isolate-pools",
      title: "Isolate Catalog & Payment Pools With Bulkheads",
      prompt:
        "Enable the Bulkhead pattern on `edge-router` under fault injection so `catalog-pool` stays isolated and at least 30 requests settle with error rate <= 5%.",
      hints: [
        "Toggle `Bulkhead` ON so `edge-router` partitions traffic into separate `catalog-pool` and `payment-pool` lanes instead of a 4-slot shared pool.",
        "Keep RPS at 140 (or 80) and click Reset so prior shared-pool errors clear.",
      ],
      successMessage:
        "Pools isolated! Bulkheads contained `payment-pool` slowdown without starving `catalog-pool` or overflowing `edge-router`.",
    },
    nodeExplanations: [
      {
        nodeId: "edge-router",
        label: "Edge Router (Shared vs. Bulkhead)",
        role: "Routes mixed traffic between `catalog-pool` and `payment-pool`; models a constrained shared pool (`4` slots) when Bulkhead is OFF vs. non-blocking isolated dispatch (`32` slots) when ON.",
        healthyBehavior:
          "With Bulkhead ON, fast Catalog calls never wait behind slow Payment calls.",
        failureMode:
          "With Bulkhead OFF, slow `payment-pool` occupancy backs up into `edge-router`'s shared 4-slot pool and drops Catalog requests via `queue_overflow`.",
        tuningTip:
          "Enforce per-downstream `maxConcurrentCalls` semaphores or separate Tokio/thread executors for every external RPC.",
      },
      {
        nodeId: "catalog-pool",
        label: "Catalog Pool",
        role: "Isolated worker/connection pool (`8` slots, `~12 ms` latency) serving fast product browsing requests.",
        healthyBehavior:
          "Sustains >600 RPS cleanly with low tail latency regardless of `payment-pool` health when bulkheaded.",
        failureMode:
          "Cannot receive requests promptly when starved upstream by a shared `edge-router` pool.",
        tuningTip:
          "Allocate larger pool quotas and stricter low timeouts to fast, high-volume core read paths.",
      },
      {
        nodeId: "payment-pool",
        label: "Payment Pool",
        role: "Isolated pool (`4` slots, `16 ms` healthy vs. `110 ms` degraded) handling slow external payment authorizations.",
        healthyBehavior:
          "Handles normal payment traffic smoothly inside its 4-slot concurrency cap.",
        failureMode:
          "Under latency degradation (`110 ms`), its 4 slots cap at ~36 RPS; bulkheading keeps that backlog confined strictly to Payment.",
        tuningTip:
          "Combine a small Payment bulkhead with a Circuit Breaker so degraded payment calls fail fast rather than sitting in Payment's 16-slot queue.",
      },
    ],
    quiz: [
      {
        id: "bh-q1",
        conceptTag: "shared-pool-contagion",
        question:
          "An API server runs one shared 50-thread pool for `/catalog` (`10 ms`) and `/reports` (`2,000 ms`). Why does a burst of `/reports` requests make `/catalog` return `503` timeouts even though the catalog database is idle?",
        options: [
          {
            id: "a",
            text: "Slow `/reports` calls occupy all 50 threads for 2 seconds each, starving `/catalog` requests in the shared ingress queue.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP routes running on the same port share the same SQL table lock.",
            whyWrong: "Catalog DB is explicitly idle; the bottleneck is the shared application thread pool.",
          },
          {
            id: "c",
            text: "`/catalog` automatically slows down its SQL query to match `/reports`.",
            whyWrong: "Catalog query time stays `10 ms`, but requests wait behind occupied worker threads.",
          },
          {
            id: "d",
            text: "TCP ports cannot multiplex two different URL paths simultaneously.",
            whyWrong: "URL paths share ports cleanly; thread-pool occupancy is the resource bottleneck.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Shared thread or connection pools couple the latency fate of every endpoint; isolating `/reports` into a capped 10-thread bulkhead leaves 40 threads free for `/catalog`.",
      },
      {
        id: "bh-q2",
        conceptTag: "semaphore-vs-threadpool",
        question:
          "How does a **Semaphore Bulkhead** differ from a **Thread-Pool Bulkhead**?",
        options: [
          {
            id: "a",
            text: "A Semaphore Bulkhead limits concurrent callers on the calling thread (`O(1)` atomic counter, zero thread-hop overhead, but cannot enforce async timeouts on blocking I/O), whereas a Thread-Pool Bulkhead executes calls on an isolated worker pool with its own queue and timeout.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Semaphore Bulkheads allow infinite concurrency while Thread-Pool Bulkheads allow only 1 call per minute.",
            whyWrong: "Both enforce strict bounded concurrency limits.",
          },
          {
            id: "c",
            text: "Thread-Pool Bulkheads only work in Python and cannot run on the JVM or Go.",
            whyWrong: "Executor pools and bounded worker goroutines exist across all major runtimes.",
          },
          {
            id: "d",
            text: "Semaphore Bulkheads automatically store responses in Redis.",
            whyWrong: "Semaphores regulate concurrency permits, not caching.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Semaphores have near-zero overhead for non-blocking async I/O (`async/await`), while separate thread pools isolate blocking legacy drivers.",
      },
      {
        id: "bh-q3",
        conceptTag: "tenant-isolation",
        question:
          "In a multi-tenant SaaS ingestion pipeline, Customer A suddenly sends 100x normal webhook volume. How do **Tenant Bulkheads** prevent Customer A from degrading Customer B?",
        options: [
          {
            id: "a",
            text: "Cap maximum concurrent workers, queue slots, or partitions per `tenant_id` so Customer A saturates only its own allocation while Customer B's dedicated capacity stays untouched.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Put all tenants into one single unpartitioned FIFO queue without limits.",
            whyWrong: "A single FIFO queue lets Customer A's spike delay every Customer B item behind it (noisy neighbor).",
          },
          {
            id: "c",
            text: "Increase global timeout from 1 second to 60 seconds.",
            whyWrong: "Longer timeouts worsen thread starvation rather than isolating tenants.",
          },
          {
            id: "d",
            text: "Switch from PostgreSQL indexes to full-table scans.",
            whyWrong: "Full-table scans degrade all tenants simultaneously.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Noisy-neighbor protection combines per-tenant rate limits with per-tenant concurrency/queue bulkheads (or shuffle sharding).",
      },
      {
        id: "bh-q4",
        conceptTag: "bin-packing-tradeoff",
        question:
          "What is the main capacity-efficiency drawback of dividing a 100-connection database pool into five strict 20-connection bulkheads?",
        options: [
          {
            id: "a",
            text: "Static fragmentation: if Service 1 needs 35 connections temporarily while Services 2–5 are idle, Service 1 still throttles at 20 (`80` connections sit unused).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Databases reject SQL queries whenever pools are smaller than 100 connections.",
            whyWrong: "Databases actually prefer smaller, bounded connection pools.",
          },
          {
            id: "c",
            text: "Bulkhead pools cause network packets to duplicate across endpoints.",
            whyWrong: "Pool partitioning does not duplicate network requests.",
          },
          {
            id: "d",
            text: "It eliminates the need for database indexes.",
            whyWrong: "Connection isolation is orthogonal to query indexing.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strict partitioning sacrifices statistical multiplexing (idle borrowing) in exchange for guaranteed isolation under partial failure.",
      },
      {
        id: "bh-q5",
        conceptTag: "bulkhead-plus-breaker",
        question:
          "Why do resilience libraries (such as Resilience4j) commonly stack a **Circuit Breaker** alongside a **Bulkhead** for an external API call?",
        options: [
          {
            id: "a",
            text: "The Bulkhead immediately caps maximum concurrent threads/slots exposed to slow hangs, while the Circuit Breaker stops sending even those capped calls once sustained failure is confirmed.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The Bulkhead encrypts TLS certificates while the Circuit Breaker hashes passwords.",
            whyWrong: "Neither pattern handles TLS or password hashing.",
          },
          {
            id: "c",
            text: "A Circuit Breaker cannot transition to `Half-Open` unless a Bulkhead deletes its logs.",
            whyWrong: "Circuit breakers operate independently of bulkhead logging.",
          },
          {
            id: "d",
            text: "Stacking both patterns guarantees 0 ms network RTT across continents.",
            whyWrong: "Resilience patterns bound failure blast radius; they cannot beat speed-of-light RTT.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bulkhead provides instantaneous concurrency containment on the very first slow spike, and Circuit Breaker turns sustained outages into fast fails.",
      },
    ],
    realWorldUseCases: [
      {
        system: "HikariCP / PgBouncer Per-Service Connection Pools",
        scenario:
          "Separating OLTP checkout connection pools from slow reporting/admin pools against PostgreSQL.",
        whyItFits:
          "Prevents a sudden burst of slow analytical queries from exhausting all database sockets needed by checkout.",
      },
      {
        system: "Amazon Shuffle Sharding (Route 53 / AWS Hyperplane)",
        scenario:
          "Assigns each tenant a unique subset of `k` workers out of `N` rather than one global pool or dedicated 1-tenant silos.",
        whyItFits:
          "Combines bulkhead blast-radius isolation with multi-tenant hardware efficiency.",
      },
    ],
    tradeOffs: {
      pros: [
        "Contains slow-dependency latency spikes and thread exhaustion strictly to the affected subsystem.",
        "Enforces deterministic concurrency budgets per downstream service or tenant tier.",
      ],
      cons: [
        "Fragments total capacity across partitions—idle capacity in Pool A cannot be borrowed by Pool B during uneven spikes.",
        "Adds pool sizing and monitoring overhead for every isolated dependency.",
      ],
      useWhen:
        "A single gateway or service fans out to multiple dependencies/routes with markedly different latencies or reliability profiles.",
      avoidWhen:
        "Operating a tiny single-dependency worker where partitioning one pool into tiny sub-pools reduces utilization without meaningful isolation gain.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `rel-bulkhead` models shared-pool head-of-line blocking by constraining `edge-router` (`maxConcurrency: 4`, `52 ms` effective hold under `payment-pool` fault) when Bulkhead is OFF, and lifting shared contention (`32` dispatch slots) when Bulkhead is ON.",
        "Incoming mixed traffic splits `50/50` via `round_robin` between `catalog-pool` and `payment-pool`.",
      ],
      limitations: [
        "Does not implement per-route dedicated thread-pool queues inside a single node object; instead uses `edge-router` shared concurrency vs. downstream `catalog-pool`/`payment-pool` capacities to demonstrate the effect.",
        "Does not model dynamic adaptive concurrency limits (AIMD / Vegas concurrency control).",
      ],
      disclaimer:
        "Educational DES abstraction illustrating shared-pool starvation vs. isolated pool concurrency; real runtimes implement bulkheads via dedicated executors, semaphores, or separate PgBouncer pools.",
    },
    glossaryTermIds: ["bulkhead", "connection-pool", "tail-latency"],
    references: [
      {
        id: "ref-azure-bulkhead",
        title: "Cloud Design Patterns — Bulkhead Pattern",
        source: "Microsoft Azure Architecture Center",
        url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead",
        kind: "documentation",
        note: "Covers thread-pool/connection-pool partitioning, blast-radius isolation, and sizing trade-offs.",
      },
      {
        id: "ref-aws-shuffle-sharding",
        title: "Workload Isolation Using Shuffle-Sharding",
        source: "AWS Builders' Library",
        url: "https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/",
        kind: "documentation",
        note: "Explains advanced bulkhead isolation for multi-tenant systems using combinatoric shard subsets.",
      },
    ],
  },

  // =========================================================================
  // 63. Idempotency
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-63-idempotency",
    slug: "idempotency",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 63,
    order: 7,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t8-61-exponential-backoff-and-jitter"],
    tags: ["idempotency", "idempotency-key", "payments", "retries", "deduplication"],
    title: "Idempotency",
    subtitle: "Preventing duplicate side effects during retries with atomic idempotency keys",
    summary:
      "Observe duplicate ledger charges arising when retries execute without deduplication in a live DES topology, then activate `idempotencyEnabled` on `checkout-caller` to achieve zero duplicate side effects (`maxDuplicateSideEffects: 0`) via safe cached replays.",
    learningObjectives: [
      "Define mathematical and systems idempotency (`f(f(x)) = f(x)`) and contrast naturally idempotent HTTP methods (`GET`, `PUT`, `DELETE`) against non-idempotent `POST` mutations.",
      "Design an atomic `Idempotency-Key` storage workflow (handling concurrent in-flight races, payload hash verification, and TTL cleanup).",
      "Eliminate duplicate side effects (`0`) while recovering transient failures via `IDEMPOTENCY_HIT` replays.",
    ],
    theorySections: [
      {
        id: "idem-ambiguity-and-double-charge",
        heading: "Why Retries Without Idempotency Create Duplicate Side Effects",
        summary:
          "Because a caller cannot distinguish a pre-commit crash from a post-commit lost ACK, retrying a non-idempotent write risks executing it twice.",
        body: "When `checkout-caller` submits a charge to `ledger-api` and encounters a failure or timeout (`35%` fault injection), two distinct realities look identical to the client: either `ledger-api` rejected the request *before* touching the balance, or `ledger-api` committed the `$50` charge and failed while returning the HTTP response! If `checkout-caller` retries without an idempotency guard (`API (No Key Guard)`), every post-commit retry executes the mutation a second time—producing **duplicate side effects** (`duplicateSideEffects > 0`), double-charging customers or shipping two orders.",
        keyPoints: [
          "HTTP `PUT /users/42` (replace state) and `DELETE /orders/9` are naturally idempotent; `POST /payments` (append/charge) is not.",
          "In distributed networks, at-least-once delivery or client retries guarantees duplicates *will* happen during partial failures.",
          "Idempotency lets callers retry aggressively and safely without fearing double execution.",
        ],
      },
      {
        id: "idem-key-implementation",
        heading: "Atomic `Idempotency-Key` Architecture & Edge Cases",
        summary:
          "Store `(idempotency_key, request_hash, state, response_payload)` inside the same local ACID transaction as the business mutation.",
        body: "To make `POST /charges` idempotent:\n1. **Client generates a UUIDv4 `Idempotency-Key`** per logical user intent (regenerated only when the user intentionally places a *new* order, reused across all network retries of the *same* checkout).\n2. **Server records key atomically (`INSERT ... ON CONFLICT`)**: Inside the database transaction that debits the ledger, insert `(key, request_payload_hash, status='IN_PROGRESS')` with a `UNIQUE` constraint on `(tenant_id, idempotency_key)`.\n3. **Handle replays and conflicts cleanly:**\n   - If the key already completed with the *same* payload hash, skip re-executing the debit (`IDEMPOTENCY_HIT`) and replay the stored original response (`200/201`).\n   - If a client reuses the same key with a *different* request body (e.g., `$50` vs. `$90`), reject with `422 Unprocessable Entity` / `409 Conflict`.\n   - If the original request is still `IN_PROGRESS` (concurrent double-click), return `409 Conflict` (`Retry-After`) rather than executing in parallel.",
        keyPoints: [
          "Never check Redis for an idempotency key *outside* the DB commit without atomic locking—commit the key row inside the same local ACID transaction as the state mutation.",
          "Validate `request_hash` (method + path + body) against the stored key so client bugs never silently replay a mismatched request.",
          "Expire completed keys after a bounded retention window (e.g., 24–72 hours) so storage doesn't grow forever.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-idempotency",
      defaultSeed: 5063,
      initialRps: 100,
      controls: {
        rpsRange: [40, 160, 20],
        presetsRps: [60, 100, 140],
        allowRetriesToggle: true,
        allowIdempotencyToggle: true,
        allowDownstreamFailureToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxDuplicateSideEffects: 0,
        minIdempotencyHits: 1,
        requiredIdempotencyEnabled: true,
      },
      accentMetricLabel: "Duplicate Side Effects vs Replays",
    },
    guidedSteps: [
      {
        id: "idem-step-1",
        title: "Expose Duplicate Side Effects Without Idempotency Keys",
        instruction:
          "Start at 100 RPS with `Retries` ON, `Idempotency` OFF (`API (No Key Guard)`), and `Downstream Failure` ON (`35%`).",
        recommendedAction:
          "Let 25+ requests settle and watch `Duplicate Side Effects` climb steadily alongside retry attempts.",
        observationPrompt:
          "Whenever a request commits its side effect on `ledger-api` before failing late and `checkout-caller` retries it, a duplicate charge is recorded!",
      },
      {
        id: "idem-step-2",
        title: "Enable Idempotency-Key Deduplication",
        instruction:
          "Toggle `Idempotency` ON (`API + Idempotency Key`), click Reset, and run 25+ requests with `Retries` and `Downstream Failure` still ON.",
        recommendedAction:
          "Enable Idempotency, reset metrics, and observe `Duplicate Side Effects` vs. `Idempotency Hits`.",
        observationPrompt:
          "`Duplicate Side Effects` stays strictly at `0`, while `Idempotency Hits` increments whenever a retry encounters an already-committed key and replays the prior outcome safely!",
      },
      {
        id: "idem-step-3",
        title: "Verify Safe High-Load Retries",
        instruction:
          "Test 140 RPS with `Idempotency` ON and `Retries` ON to confirm deduplication holds under higher retry concurrency.",
        recommendedAction:
          "Check `IDEMPOTENCY_HIT` domain events in the live stream.",
        observationPrompt:
          "Retries continue recovering transient failures while the idempotency store shields `ledger-api` from every duplicate execution.",
      },
    ],
    experiments: [
      {
        id: "idem-exp-zero-duplicates",
        title: "Eliminating Double Charges Under Active Retries",
        hypothesis:
          "Toggling `Idempotency` from OFF to ON while `Retries` and `Downstream Failure` remain ON drops `duplicateSideEffects` to `0` and converts post-commit retries into `idempotencyHits >= 1`.",
        controlsToAdjust: [
          "Retries -> ON",
          "Downstream Failure -> ON",
          "Compare Idempotency -> OFF vs. ON",
        ],
        expectedObservation:
          "Without Idempotency, `duplicateSideEffects > 0` and `idempotencyHits = 0`; with Idempotency ON, `duplicateSideEffects = 0` and `idempotencyHits >= 1`.",
        takeaway:
          "Idempotency keys make at-least-once retries safe for financial mutations and state changes.",
      },
      {
        id: "idem-exp-no-retries",
        title: "What Happens If You Disable Retries Instead?",
        hypothesis:
          "Turning `Retries` OFF eliminates duplicates too, but leaves clients exposed to the full `35%` downstream error rate and generates zero `idempotencyHits`.",
        controlsToAdjust: [
          "Compare (Retries OFF, Idempotency OFF) vs. (Retries ON, Idempotency ON)",
        ],
        expectedObservation:
          "Disabling retries sacrifices availability (`~35%` failures), whereas `Retries ON + Idempotency ON` delivers both high success rate and `0` duplicates.",
        takeaway:
          "You need *both* retries (for availability) and idempotency (for correctness)—neither alone solves both halves.",
      },
    ],
    challenge: {
      id: "idem-challenge-zero-duplicates",
      title: "Achieve Zero Duplicate Side Effects Under Retries",
      prompt:
        "Enable Idempotency-Key deduplication on `checkout-caller` with retries active under downstream failures: settle 25+ requests with `Duplicate Side Effects = 0` and at least `1` Idempotency Hit.",
      hints: [
        "Keep `Retries` ON and `Downstream Failure` ON so retries occur and trigger idempotency replays.",
        "Toggle `Idempotency` ON and click Reset so prior unguarded `duplicateSideEffects` reset to 0.",
      ],
      successMessage:
        "Zero duplicate charges! Idempotency keys turned dangerous retry replays into safe cached responses.",
    },
    nodeExplanations: [
      {
        nodeId: "checkout-caller",
        label: "API + Idempotency Key Guard",
        role: "Orchestrates checkout mutations (`maxRetries: 2`, exponential jitter) and, when `idempotencyEnabled` is true, deduplicates retries via `IdempotencyKeyStore`.",
        healthyBehavior:
          "Replays the cached outcome (`IDEMPOTENCY_HIT`) whenever a retried request already committed its side effect, keeping `duplicateSideEffects = 0`.",
        failureMode:
          "With `idempotencyEnabled: false`, late-stage retries re-execute `ledger-api` mutations and inflate `duplicateSideEffects`.",
        tuningTip:
          "Always tie idempotency key persistence to the *same* local database transaction as the ledger row so crash windows between DB and cache never exist.",
      },
      {
        nodeId: "ledger-api",
        label: "Charge Ledger",
        role: "Terminal transactional store (`8` slots, `~14 ms` latency, `35%` fault injection) executing financial state mutations.",
        healthyBehavior:
          "Applies each unique logical payment request at most once, even under transient response drops.",
        failureMode:
          "Suffers double-debits and reconciliation corruption if upstream callers retry without an enforced idempotency guard.",
        tuningTip:
          "Enforce a `UNIQUE (merchant_id, idempotency_key)` constraint at the database level as the ultimate correctness backstop.",
      },
    ],
    quiz: [
      {
        id: "idem-q1",
        conceptTag: "client-key-lifecycle",
        question:
          "A user taps 'Pay Now', gets a network timeout, and the mobile SDK automatically retries twice. Then the user realizes they wanted a second copy of the item and taps 'Pay Now' again intentionally. How should `Idempotency-Key` values be generated?",
        options: [
          {
            id: "a",
            text: "Generate one UUIDv4 key per logical checkout attempt—reuse that same key across the 2 automatic SDK retries, and generate a brand-new key for the user's second intentional purchase.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Generate a fresh random UUID on every single HTTP retry attempt.",
            whyWrong: "Changing the key on every retry defeats deduplication completely and causes triple charges.",
          },
          {
            id: "c",
            text: "Use `user_id` alone as the static `Idempotency-Key` forever.",
            whyWrong: "Using `user_id` alone blocks that user from ever making a second purchase until the key expires.",
          },
          {
            id: "d",
            text: "Let the server generate the `Idempotency-Key` only after committing the charge.",
            whyWrong: "If the response drops, the client never learns the key to send on its retry.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "The client owns intent boundaries: one key per logical user action, persisted across all network retries of that action.",
      },
      {
        id: "idem-q2",
        conceptTag: "payload-mismatch",
        question:
          "A client sends `Idempotency-Key: abc-123` with `{ amount: 50 }`, then bugs out and resends the same `Idempotency-Key: abc-123` with `{ amount: 500 }`. What should a well-designed idempotent API do?",
        options: [
          {
            id: "a",
            text: "Compare a hash of the request payload against the stored key record and reject the mismatch with `422` / `409 Conflict`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Silently return `200 OK` from the `$50` charge while ignoring that the client thought it charged `$500`.",
            whyWrong: "Silently masking a mutated request body hides severe client bugs and accounting mismatches.",
          },
          {
            id: "c",
            text: "Charge `$500` as well and overwrite the `$50` record.",
            whyWrong: "Overwriting executes two charges on one idempotency key.",
          },
          {
            id: "d",
            text: "Refund `$450` automatically without logging.",
            whyWrong: "Blind financial adjustments corrupt audit trails.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Stripe and standard idempotency specs persist a cryptographic hash of request parameters and raise an error if a key is reused with different parameters.",
      },
      {
        id: "idem-q3",
        conceptTag: "atomic-tx-vs-redis",
        question:
          "Why is committing the `idempotency_keys` row inside the **same PostgreSQL ACID transaction** as the `ledger_entries` insert safer than updating Redis *after* PostgreSQL commits?",
        options: [
          {
            id: "a",
            text: "If the process crashes in the window after PostgreSQL commits but before Redis `SET` completes, a subsequent retry finds nothing in Redis and double-charges the ledger.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "PostgreSQL cannot run alongside Redis on the same network.",
            whyWrong: "They run together cleanly; the flaw is the non-atomic dual-write crash window.",
          },
          {
            id: "c",
            text: "Redis deletes keys immediately after every `GET`.",
            whyWrong: "Redis reads do not delete keys unless explicitly evicted or expired.",
          },
          {
            id: "d",
            text: "PostgreSQL unique indexes run without disk persistence.",
            whyWrong: "PostgreSQL WAL persists both the ledger row and idempotency row atomically.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Putting the idempotency record and business mutation in one local ACID transaction eliminates dual-write inconsistency.",
      },
      {
        id: "idem-q4",
        conceptTag: "concurrent-double-tap",
        question:
          "Two identical requests carrying `Idempotency-Key: k1` arrive simultaneously (`0.1 ms` apart) from a double-click before the first DB transaction finishes. How do you prevent a race condition?",
        options: [
          {
            id: "a",
            text: "Acquire an atomic `IN_PROGRESS` lock/row (`INSERT ... ON CONFLICT DO NOTHING` or short lock) for `k1` at request start; the second request observes `IN_PROGRESS` and returns `409 Conflict` (or waits briefly) instead of executing twice.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Check `SELECT * FROM idempotency_keys WHERE key = 'k1'` without locks, see zero rows on both workers, and proceed in parallel.",
            whyWrong: "An unlocked `SELECT`-before-`INSERT` check allows both concurrent threads to pass and double-execute (TOCTOU race).",
          },
          {
            id: "c",
            text: "Return `200 OK` immediately on the second request with an empty response.",
            whyWrong: "Returning `200 OK` before the first request commits misleads the client if the first request later rolls back.",
          },
          {
            id: "d",
            text: "Disable primary keys on the ledger table.",
            whyWrong: "Removing uniqueness constraints eliminates database-level safety.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Atomic `IN_PROGRESS` state transitions (via DB `UNIQUE` lock or Redis `SET NX`) prevent concurrent double-tap TOCTOU races.",
      },
      {
        id: "idem-q5",
        conceptTag: "http-methods",
        question:
          "In standard REST semantics, which combination of HTTP methods is designed to be **naturally idempotent** without requiring an extra `Idempotency-Key` header (assuming normal replace/remove semantics)?",
        options: [
          {
            id: "a",
            text: "`GET`, `HEAD`, `PUT`, and `DELETE`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`POST` and `PATCH` with relative `increment` operations.",
            whyWrong: "`POST` creates new resources / triggers non-idempotent actions, and relative `increment` changes state on every repeat.",
          },
          {
            id: "c",
            text: "Only `POST`.",
            whyWrong: "`POST` is explicitly non-idempotent in HTTP specifications.",
          },
          {
            id: "d",
            text: "None—every HTTP method executes side effects twice on retry.",
            whyWrong: "`GET`/`HEAD` are safe (read-only), and `PUT`/`DELETE` target a canonical resource state.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 9110 designates `GET`/`HEAD` as safe and `PUT`/`DELETE` as idempotent; `POST` requires explicit `Idempotency-Key` support for safe retries.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stripe `Idempotency-Key` Header",
        scenario:
          "Every `POST /v1/charges` or `PaymentIntent` creation accepts a client-supplied UUIDv4 `Idempotency-Key` persisted for 24 hours with payload validation.",
        whyItFits:
          "Guarantees mobile and server checkouts can retry network drops safely without double-billing customers.",
      },
      {
        system: "Kafka Consumers & Payment Ledger Deduplication",
        scenario:
          "At-least-once event consumers insert `(event_id)` into a `processed_events` table inside the same DB transaction as account balance updates.",
        whyItFits:
          "Turns at-least-once broker redelivery after consumer restarts into effectively-once financial state.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates duplicate side effects across network retries, mobile reconnects, and at-least-once message redelivery.",
        "Pairs cleanly with aggressive exponential-backoff retries to deliver both high availability and strict correctness.",
      ],
      cons: [
        "Adds storage overhead and TTL cleanup lifecycle for persisted keys and cached response payloads.",
        "Requires careful handling of `IN_PROGRESS` concurrent races, payload-hash mismatches, and key-expiration boundaries.",
      ],
      useWhen:
        "Any mutating `POST`/RPC endpoint (payments, order creation, email/SMS triggers, webhook receivers) or at-least-once queue consumer.",
      avoidWhen:
        "Pure read-only `GET` queries or operations already naturally idempotent via unconditional `SET` (`PUT` with full state replacement).",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `IdempotencyKeyStore` deduplicates retried logical request IDs inside `checkout-caller` once a prior attempt committed a side effect, emitting `IDEMPOTENCY_HIT`.",
        "When `idempotencyEnabled: false`, retries after late failures increment `duplicateSideEffects` deterministically.",
      ],
      limitations: [
        "Models key deduplication in memory on `checkout-caller` rather than simulating a separate `UNIQUE (idempotency_key)` SQL table inside `ledger-api`.",
        "Does not simulate `422` payload-mismatch errors, `409 IN_PROGRESS` concurrent double-taps, or 24-hour key TTL eviction.",
      ],
      disclaimer:
        "Educational DES abstraction illustrating duplicate side-effect prevention under retries; production implementations must persist idempotency keys atomically alongside the target mutation in durable storage.",
    },
    glossaryTermIds: ["idempotency", "exponential-backoff-jitter", "message-queue"],
    references: [
      {
        id: "ref-stripe-idempotency",
        title: "Designing Robust and Predictable APIs with Idempotency",
        source: "Stripe Engineering (Brandur Leach)",
        url: "https://stripe.com/blog/idempotency",
        kind: "documentation",
        note: "Industry-standard blueprint for atomic idempotency keys, payload hashing, and crash-recovery checkpoints.",
      },
      {
        id: "ref-rfc-9110-idempotent",
        title: "RFC 9110 — HTTP Semantics (Section 9.2.2 Idempotent Methods)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2",
        kind: "rfc",
        note: "Formal specification of safe and idempotent HTTP method semantics.",
      },
    ],
  },

  // =========================================================================
  // 64. Backpressure & Load Shedding
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t8-64-backpressure-and-load-shedding",
    slug: "backpressure-and-load-shedding",
    trackId: "track-08",
    trackSlug: "reliability-and-resilience",
    number: 64,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t5-34-producer-consumer-pattern", "t8-62-bulkhead-pattern"],
    tags: ["load-shedding", "backpressure", "overload-control", "goodput", "little-law"],
    title: "Backpressure & Load Shedding",
    subtitle: "Dropping excess overload early to preserve goodput and sub-95 ms p95 latency",
    summary:
      "Watch unbounded queueing inflate tail latency past 140 ms when 240 RPS overload hits a 181 RPS gateway (`maxConcurrency: 4`, `22 ms` latency), then enable adaptive queue-ratio Load Shedding to shed excess calls (`minLoadShedCount: 3`) and restore admitted p95 latency `<= 95 ms`.",
    learningObjectives: [
      "Distinguish **backpressure** (propagating bounded queue saturation upstream to slow producers) from **load shedding** (proactively rejecting excess requests at ingress to protect SLOs).",
      "Explain why deep queues destroy **goodput** during overload: requests wait longer than client timeouts and get dropped *after* wasting server work.",
      "Demonstrate how `maxQueueRatio: 0.35` load shedding keeps admitted `shed-gateway` p95 latency `<= 95 ms` even at 240–280 RPS overload.",
    ],
    theorySections: [
      {
        id: "bpls-queue-buildup-goodput",
        heading: "Why 'Queue Everything' Collapses Goodput Under Overload",
        summary:
          "When arrival rate exceeds service capacity (`240 RPS > ~181 RPS`), a deep queue simply turns every admitted request into a slow high-latency wait.",
        body: "At `shed-gateway`, 4 concurrency slots averaging `22 ms` processing time sustain `4 / 0.022 ≈ 181 RPS` maximum throughput. When an overload surge sends `240 RPS` (`Gateway (Queue All)`), the `25`-slot queue fills to capacity (`25 / 181 ≈ 138 ms` queue delay *plus* `22 ms` processing *plus* `db-core` latency = `>160 ms` p95!), and once full, overflows blindly as `queue_overflow`. In real production servers with huge queues, requests wait seconds past client deadlines—meaning the server achieves nearly **zero useful goodput** while burning 100% CPU on already-abandoned connections.",
        keyPoints: [
          "By Little's Law (`W = L / λ`), letting queue length `L` grow unchecked inflates wait time `W` proportionally for *every* user.",
          "**Backpressure** signals upstream callers or producers (via TCP window zeroing, HTTP 429/503, or bounded async channels) to slow down.",
          "When external end-users cannot be slowed down (e.g., viral traffic spikes), edge servers must **shed load** rather than queuing endlessly.",
        ],
      },
      {
        id: "bpls-load-shedding-lifo-priority",
        heading: "Adaptive Load Shedding, Priority Tiers, and LIFO Queues",
        summary:
          "Rejecting excess or low-priority requests early keeps the active queue shallow so all admitted requests finish inside latency SLOs.",
        body: "Enabling `Load Shedding` on `shed-gateway` sets a queue guard at `maxQueueRatio = 0.35` (`~9` out of `25` queue slots). As soon as queue depth crosses `35%`, incoming requests are shed cleanly (`LOAD_SHED`) in ~3 ms rather than packing the queue to 25! That caps worst-case queue wait near `9 / 181 ≈ 50 ms`, restoring admitted p95 latency comfortably below `95 ms`! In production, engineers pair queue-ratio shedding with **priority-based shedding** (drop background analytics/prefetch traffic before checkout payments) and **LIFO (CoDel) queuing** under overload so fresh requests survive instead of every request expiring.",
        keyPoints: [
          "Load shedding turns a 100% outage (everyone timing out at >1,500 ms) into graceful partial service (75% succeed at <= 95 ms p95; 25% fail fast in ~3 ms).",
          "Priority shedding preserves revenue-critical paths (`checkout`, `auth`) by shedding low-value endpoints (`recommendations`, `telemetry`) first.",
          "Never retry `503` load-shed errors aggressively without backoff—otherwise clients convert shed traffic into retry storms.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "rel-backpressure-load-shedding",
      defaultSeed: 5064,
      initialRps: 240,
      controls: {
        rpsRange: [100, 300, 20],
        presetsRps: [140, 200, 240, 280],
        allowLoadSheddingToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 95,
        minLoadShedCount: 3,
        requiredLoadSheddingEnabled: true,
      },
      accentMetricLabel: "Shed Count & Admitted p95",
    },
    guidedSteps: [
      {
        id: "bpls-step-1",
        title: "Observe Queue Bloat at 240 RPS Without Load Shedding",
        instruction:
          "Run the simulation at the default 240 RPS with `Load Shedding` OFF (`Gateway (Queue All)`) and let 30+ requests settle.",
        recommendedAction:
          "Inspect Queue Depth (climbing toward 25/25) and p95 latency (surging well above 95 ms into ~150+ ms).",
        observationPrompt:
          "Because `240 RPS` exceeds `shed-gateway`'s `~181 RPS` capacity (`4 slots / 22 ms`), all 25 queue slots pack full and drag p95 latency way past 95 ms!",
      },
      {
        id: "bpls-step-2",
        title: "Enable Queue-Ratio Load Shedding",
        instruction:
          "Toggle `Load Shedding` ON (`Gateway + Load Shed`, `maxQueueRatio: 0.35`), click Reset, and run at 240 RPS for 30+ requests.",
        recommendedAction:
          "Enable Load Shedding, reset metrics, and monitor `Load Shed Count` alongside p95 latency.",
        observationPrompt:
          "`shed-gateway` caps its queue near ~9 requests (`35%` of `25`), emits `LOAD_SHED` (>= 3) for excess arrivals, and slashes admitted p95 latency below 95 ms!",
      },
      {
        id: "bpls-step-3",
        title: "Compare Under Normal Load (140 RPS) vs. Extreme Surge (280 RPS)",
        instruction:
          "Test 140 RPS (`< 181 RPS`) and 280 RPS (`>> 181 RPS`) with Load Shedding ON.",
        recommendedAction:
          "Observe zero shedding at 140 RPS and stable sub-95 ms p95 even under 280 RPS overload.",
        observationPrompt:
          "Load shedding stays dormant during normal traffic (140 RPS) and engages automatically only when congestion threatens latency SLOs.",
      },
    ],
    experiments: [
      {
        id: "bpls-exp-p95-collapse-recovery",
        title: "Queue-All vs. Load-Shedding p95 Latency Under 240 RPS",
        hypothesis:
          "Enabling `Load Shedding` (`maxQueueRatio: 0.35`) at 240 RPS bounds queue depth to ~9 instead of 25, reducing admitted p95 latency from >140 ms down below 95 ms.",
        controlsToAdjust: [
          "RPS -> 240",
          "Compare Load Shedding -> OFF vs. ON",
        ],
        expectedObservation:
          "With Load Shedding OFF, queue hits 25 and p95 climbs past 140 ms; with Load Shedding ON, `loadShedCount >= 3` and p95 stays comfortably <= 95 ms.",
        takeaway:
          "Shallow bounded queues + early load shedding are the only reliable defense against Little's Law latency collapse during sustained overload.",
      },
      {
        id: "bpls-exp-extreme-surge",
        title: "Protecting Core Store Under 280 RPS Overload",
        hypothesis:
          "Even at 280 RPS (`+55%` above gateway capacity), Load Shedding keeps `db-core` completely un-congested and admitted p95 latency flat below 95 ms.",
        controlsToAdjust: ["RPS -> 280", "Load Shedding -> ON"],
        expectedObservation:
          "`shed-gateway` absorbs the surge by shedding ~35% excess arrivals immediately, while admitted calls cruise through `db-core` in ~8 ms.",
        takeaway:
          "Goodput stays maximized near ~180 req/s regardless of how extreme the overload spike grows.",
      },
    ],
    challenge: {
      id: "bpls-challenge-protect-p95",
      title: "Preserve Sub-95 ms p95 Latency Under Overload",
      prompt:
        "Enable Load Shedding on `shed-gateway` during the overload surge so at least 30 requests settle, at least 3 excess requests are shed (`loadShedCount >= 3`), and p95 latency stays `<= 95 ms`.",
      hints: [
        "Keep RPS at the overload default (240 or 200/280 RPS) so queue depth crosses the 35% threshold and triggers shedding.",
        "Toggle `Load Shedding` ON and click Reset so prior >95 ms Queue-All latency samples clear.",
      ],
      successMessage:
        "Overload tamed! Early load shedding kept queues shallow and preserved <= 95 ms p95 latency for admitted traffic.",
    },
    nodeExplanations: [
      {
        nodeId: "shed-gateway",
        label: "Gateway + Load Shedder",
        role: "Admission gateway (`4` slots, `~22 ms` latency, `maxQueueDepth: 25`) that sheds arrivals as `LOAD_SHED` once queue occupancy hits `35%` when enabled.",
        healthyBehavior:
          "Admits traffic freely below `~181 RPS` and sheds excess above `9/25` queue depth during overload so admitted p95 stays `<= 95 ms`.",
        failureMode:
          "With load shedding disabled, all 25 queue slots pack tight during overload, inflating p95 latency past `140–170 ms` before overflowing.",
        tuningTip:
          "Use adaptive latency/concurrency limiters (such as Netflix Concurrency Limits or Envoy adaptive concurrency) + priority headers rather than static CPU% thresholds alone.",
      },
      {
        nodeId: "db-core",
        label: "Core Store",
        role: "Terminal database (`8` slots, `8 ms` constant latency) serving admitted requests downstream of `shed-gateway`.",
        healthyBehavior:
          "Processes every admitted query in 8 ms with ample concurrency headroom because `shed-gateway` bounds ingress.",
        failureMode:
          "If an un-shed gateway or oversized queue forwards stale timed-out queries blindly, `db-core` wastes IOPS on abandoned user sessions.",
        tuningTip:
          "Propagate `X-Request-Deadline` headers into SQL `statement_timeout` so `db-core` aborts any query whose caller already disconnected.",
      },
    ],
    quiz: [
      {
        id: "bpls-q1",
        conceptTag: "goodput-collapse",
        question:
          "Why does increasing a gateway's HTTP request queue from `20` slots to `5,000` slots actually **worsen** outage recovery during a 2x traffic spike?",
        options: [
          {
            id: "a",
            text: "A 5,000-slot queue inflates wait time far past client timeouts, forcing workers to spend 100% of CPU processing already-abandoned requests (goodput collapse) while retries add more queue bloat.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP servers automatically halve CPU frequency when queue size exceeds 100.",
            whyWrong: "CPU frequency stays constant; the collapse is caused by Little's Law wait times exceeding client deadlines.",
          },
          {
            id: "c",
            text: "Large queues convert `200 OK` responses into `304 Not Modified`.",
            whyWrong: "Queue depth does not alter caching status codes.",
          },
          {
            id: "d",
            text: "Queues larger than 100 disable TCP flow control.",
            whyWrong: "Application queue sizing is separate from TCP receive windows.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Deep queues trap servers in zombie work (`metastable failure`): every slot is spent serving callers who already timed out minutes ago.",
      },
      {
        id: "bpls-q2",
        conceptTag: "backpressure-vs-shedding",
        question:
          "What is the key operational difference between **Backpressure** and **Load Shedding**?",
        options: [
          {
            id: "a",
            text: "Backpressure signals *cooperative upstream producers* to slow down emission (e.g., Kafka/TCP flow control), whereas Load Shedding *actively drops excess/low-priority requests* at ingress when incoming demand cannot be paused.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Backpressure deletes database rows while Load Shedding scales up CPU cores.",
            whyWrong: "Neither deletes stored data or provisions cloud VMs.",
          },
          {
            id: "c",
            text: "Load Shedding only runs inside browsers, whereas Backpressure only runs on DNS servers.",
            whyWrong: "Both are core backend/gateway congestion-control mechanisms.",
          },
          {
            id: "d",
            text: "Backpressure requires dropping 100% of traffic during normal load.",
            whyWrong: "Backpressure only engages when downstream buffers approach capacity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Internal pipelines (stream processors, batch ETL) use backpressure to throttle upstream producers; public internet gateways must shed load because external browsers don't obey TCP backpressure across CDNs.",
      },
      {
        id: "bpls-q3",
        conceptTag: "lifo-codel",
        question:
          "During sustained overload where a small bounded queue exists, why do systems like **CoDel** or **LIFO (Last-In, First-Out)** scheduling dramatically raise successful goodput compared to FIFO?",
        options: [
          {
            id: "a",
            text: "Under FIFO, the oldest items at the front have likely already timed out—serving newest arrivals first (LIFO) or dropping head-of-queue stale items ensures workers serve live callers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "LIFO deletes the database transaction log to save disk space.",
            whyWrong: "Queue scheduling affects request dispatch order, not storage WAL.",
          },
          {
            id: "c",
            text: "FIFO forces every request to execute twice.",
            whyWrong: "FIFO executes requests once in arrival order, which unfortunately prioritizes the stalest requests during saturation.",
          },
          {
            id: "d",
            text: "LIFO guarantees infinite capacity without ever dropping a request.",
            whyWrong: "Excess stale items at the tail/expired head still must be dropped.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "When arrival rate exceeds service rate, FIFO guarantees every queued item suffers max delay and times out; LIFO/CoDel preserves fresh requests within deadline.",
      },
      {
        id: "bpls-q4",
        conceptTag: "priority-shedding",
        question:
          "An e-commerce API gateway hits 95% saturation during a flash sale. Which **Priority Load Shedding** policy maximizes business continuity?",
        options: [
          {
            id: "a",
            text: "Shed low-criticality requests first (analytics beacons, personalized recommendations, prefetching) while reserving remaining slots for `checkout` and `payment` traffic.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Drop `POST /checkout` first because checkout requests take slightly more CPU than analytics.",
            whyWrong: "Dropping core revenue checkout traffic while serving analytics pings destroys business value.",
          },
          {
            id: "c",
            text: "Drop random 50% of all TCP packets at the NIC driver without distinguishing routes.",
            whyWrong: "Blind packet drops kill active checkouts mid-flight and trigger aggressive TCP/HTTP retries.",
          },
          {
            id: "d",
            text: "Disable health checks and route everything to one node.",
            whyWrong: "Concentrating overload on one node crashes it immediately.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Criticality-tiered shedding (like Google's *criticality* tags) ensures essential user workflows keep running cleanly even when total traffic exceeds capacity.",
      },
      {
        id: "bpls-q5",
        conceptTag: "rate-limit-vs-shed",
        question:
          "Why does a **per-tenant Rate Limiter** alone fail to protect a service if 10,000 *distinct* legitimate tenants all send 10% of their allowed quota at the exact same second?",
        options: [
          {
            id: "a",
            text: "Every single tenant passes its individual quota check, yet the aggregate sum (`10,000 × quota/10`) still exceeds global cluster capacity—requiring global Load Shedding based on server queue/latency.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Per-tenant rate limiters stop working whenever tenant counts exceed 1,000.",
            whyWrong: "They enforce per-tenant limits accurately, which is precisely why aggregate overload can still slip through.",
          },
          {
            id: "c",
            text: "Tenants sharing one gateway automatically combine into a single Leaky Bucket.",
            whyWrong: "Per-tenant keys enforce independent buckets per tenant.",
          },
          {
            id: "d",
            text: "Load shedding only protects single-tenant monoliths.",
            whyWrong: "Load shedding protects global server health across *any* tenant mix.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Rate limiting bounds *per-caller fairness*; load shedding bounds *global server survival* based on live queue/concurrency saturation.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Amazon Load Shedding & Priority Criticality Tiers",
        scenario:
          "Frontend gateways tag calls (`CRITICAL_PLUS` checkout vs. `SHEDDABLE` telemetry/recommendations) and shed lower tiers as queue wait or CPU climbs.",
        whyItFits:
          "Keeps core purchasing working at <100 ms latency during Prime Day surges even if auxiliary widgets degrade gracefully.",
      },
      {
        system: "Envoy Adaptive Concurrency & Netflix Concurrency Limits",
        scenario:
          "Dynamically adjusts max in-flight concurrency (`Little's Law` + gradient latency tracking) and sheds excess immediately with `503`.",
        whyItFits:
          "Prevents metastable queue collapse automatically without brittle manual static RPS thresholds.",
      },
    ],
    tradeOffs: {
      pros: [
        "Preserves sub-100 ms tail latency and maximum sustainable goodput for admitted requests during extreme overload.",
        "Prevents zombie work on timed-out calls and protects downstream databases (`db-core`) from cascading saturation.",
      ],
      cons: [
        "Intentionally rejects a fraction of valid requests during spikes (`503` / `LOAD_SHED`), requiring graceful client UX or priority tiers.",
        "Static queue-ratio thresholds must be tuned alongside processing latency so normal short micro-bursts aren't shed prematurely.",
      ],
      useWhen:
        "Operating any latency-sensitive ingress gateway, microservice, or database proxy exposed to unpredictable traffic spikes.",
      avoidWhen:
        "Durable offline batch pipelines where delaying completion in an async message queue (`Track 05`) is acceptable instead of dropping HTTP requests.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES `shouldShedLoad` triggers on `shed-gateway` whenever `queue.size / queue.capacity >= 0.35` (`~9 / 25` slots), finalizing shed requests immediately as `load_shed`.",
        "Models single-tier FIFO admission without distinct priority classes (`CRITICAL` vs. `SHEDDABLE`).",
      ],
      limitations: [
        "Does not simulate CoDel/LIFO queue ordering or adaptive latency-gradient concurrency limits (`AIMD`).",
        "Does not model client retry loops reacting to `503` load-shed responses.",
      ],
      disclaimer:
        "Educational DES simulation demonstrating Little's Law queue-depth control via threshold load shedding; production systems add request criticality tiers and deadline propagation.",
    },
    glossaryTermIds: ["load-shedding", "tail-latency", "message-queue"],
    references: [
      {
        id: "ref-aws-load-shedding",
        title: "Using Load Shedding to Avoid Overload",
        source: "AWS Builders' Library (David Yanacek)",
        url: "https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/",
        kind: "documentation",
        note: "Essential guide to goodput collapse, LIFO queues, criticality tiers, and deadline-aware shedding.",
      },
      {
        id: "ref-sre-handling-overload",
        title: "Site Reliability Engineering — Chapter 21: Handling Overload",
        source: "Google SRE Book (O'Reilly)",
        url: "https://sre.google/sre-book/handling-overload/",
        kind: "book",
        note: "Covers per-customer limits, client-side throttling, criticality shedding, and shedding vs. retrying.",
      },
    ],
  },
];
