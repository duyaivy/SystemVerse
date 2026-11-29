import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_11_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 81. Logging, Metrics and Tracing
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-81-logging-metrics-and-tracing",
    slug: "logging-metrics-and-tracing",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 81,
    order: 1,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t7-49-monolith-vs-microservices", "t8-60-circuit-breaker"],
    tags: ["observability", "logging", "metrics", "tracing", "cardinality"],
    title: "Logging, Metrics and Tracing",
    subtitle: "Separating the three telemetry pillars, correlation IDs, and label cardinality safety",
    summary:
      "Emit structured JSON logs, bounded-label metrics, and trace-correlated incidents—and witness how placing unbounded user or request IDs into metric labels explodes time-series memory.",
    learningObjectives: [
      "Distinguish the distinct roles and cost profiles of Logs (discrete context), Metrics (aggregatable numbers), and Traces (causal request paths).",
      "Explain why structured JSON logs linked with `traceId` speed up incident triage dramatically over plain unstructured text.",
      "Identify why unbounded label cardinality (`user_id`, `request_id`) crashes time-series databases whereas bounded labels (`service`, `status_code`) keep memory flat.",
    ],
    theorySections: [
      {
        id: "obs-three-pillars",
        heading: "Logs vs. Metrics vs. Traces: Different Questions, Different Costs",
        summary:
          "Metrics alert cheaply ('how much?'), Traces isolate bottlenecks ('where?'), and Logs explain failures ('why?').",
        body: "**Metrics** are compact numeric time-series (`http_requests_total`, latency histogram buckets) that stay constant in cost regardless of RPS—ideal for dashboards and SLO alerting. **Distributed Traces** capture end-to-end causal call graphs for sampled requests across microservices, pinpointing *which* RPC or DB query stalled. **Structured Logs** emit JSON records (`ts`, `level`, `service`, `traceId`, `errorCode`) explaining *why* an individual operation failed. Using only logs at 50k RPS creates multi-terabyte storage bills; using only metrics tells you 5xx errors spiked without revealing the exact root cause.",
        keyPoints: [
          "Always embed `traceId` / correlation IDs inside structured JSON logs so alert dashboards link straight to failing traces and log lines.",
          "Keep metrics low-cardinality and sample traces smartly (e.g., 1–5% baseline + 100% tail/error sampling).",
          "Avoid logging raw PII, JWTs, passwords, or credit card numbers inside application logs.",
        ],
      },
      {
        id: "obs-cardinality-explosion",
        heading: "The Cardinality Trap & High-Volume Telemetry Trade-Offs",
        summary:
          "Every unique combination of metric label values allocates a brand-new time series in Prometheus/TSDB RAM.",
        body: "Time-series databases index every unique `(metric_name, label_key=label_value)` tuple as an active series in memory. If you attach `status_code=200|504` (`2` values) and `route=/checkout` (`1` value), you store `2` active series even at 1,000,000 RPS. If a developer accidentally adds `user_id` or `request_id` as a metric label, every request creates a brand-new series—causing **cardinality explosion** that OOMs your monitoring stack right in the middle of a traffic spike! Put high-cardinality IDs in **structured logs** and **trace span attributes**, never in metric labels.",
        keyPoints: [
          "Bounded metric labels: `service`, `method`, `route_template` (`/orders/:id`), `status_class` (`2xx`/`5xx`).",
          "Forbidden metric labels: `user_id`, `request_id`, raw URL query strings, IP addresses, unbounded error messages.",
          "Under load, synchronous unbuffered logging to disk/stdout can block app threads—use async non-blocking log shipping.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "logging-metrics-tracing",
      stepLabels: [
        "Emit healthy requests with bounded labels",
        "Trigger Unbounded label cardinality explosion",
        "Restore bounded labels & emit 504 incident",
        "Verify traceId correlation across logs",
      ],
      challengeTargetSummary:
        "Trigger metric cardinality explosion (>8 series) via Unbounded labels, then switch back to Bounded labels with traceId Correlation ON and emit a Failure Incident.",
      challengeValidationKey: "obs-pillars-cardinality",
    },
    guidedSteps: [
      {
        id: "obs-step-1",
        title: "Observe Healthy Bounded Telemetry",
        instruction:
          "Keep `traceId Correlation: ON` and `Labels: Bounded (status)` and click `Emit Healthy Batch (+5 reqs)`.",
        recommendedAction: "Click `Emit Healthy Batch (+5 reqs)`.",
        observationPrompt:
          "Requests climb by 5 while `Active TSDB Series` stays at `1` (`route=/checkout,status=200`).",
      },
      {
        id: "obs-step-2",
        title: "Trigger Cardinality Explosion",
        instruction:
          "Toggle `Labels` to `Unbounded (user_id)` and emit two batches.",
        recommendedAction: "Toggle `Labels: Unbounded (user_id)` and click `Emit Healthy Batch` twice.",
        observationPrompt:
          "`Active TSDB Series` jumps past 8 (`EXPLODED!`) because every `user_id`/`req_id` creates a distinct time series.",
      },
      {
        id: "obs-step-3",
        title: "Recover & Correlate Incident Logs",
        instruction:
          "Switch `Labels` back to `Bounded (status)` with `traceId Correlation: ON` and click `Emit Failure Incident (+5 reqs w/ 504s)`.",
        recommendedAction: "Select `Bounded (status)` and click `Emit Failure Incident`.",
        observationPrompt:
          "Error counter increments and structured JSON `ERROR` logs appear carrying exact `traceId` links.",
      },
    ],
    experiments: [
      {
        id: "obs-exp-no-correlation",
        title: "Debugging Blind When Correlation IDs Are Missing",
        hypothesis:
          "Toggling `traceId Correlation: OFF` and emitting an incident strips `traceId` from logs (`\"traceId\":\"none\"`), breaking cross-service log joining.",
        controlsToAdjust: ["traceId Correlation -> OFF", "Emit Failure Incident"],
        expectedObservation:
          "Errors show up in metrics and logs, yet you cannot match `payment-svc` timeouts to specific `api-gateway` requests.",
        takeaway:
          "Propagating and logging a unified `traceId` is the cheapest highest-leverage observability win.",
      },
      {
        id: "obs-exp-bounded-flat",
        title: "Bounded Series Stay Flat Across Arbitrary Request Volume",
        hypothesis:
          "Under `Bounded (status)`, emitting 10+ batches leaves `Active TSDB Series` capped at <= 2 (`200` and `504`).",
        controlsToAdjust: ["Reset", "Bounded (status)", "Emit Healthy + Incident batches repeatedly"],
        expectedObservation:
          "`Reqs` grows unboundedly while `Active TSDB Series` stays at `2`.",
        takeaway:
          "Separating volume (counter values) from dimensions (bounded label sets) keeps monitoring reliable under surges.",
      },
    ],
    failureScenarios: [
      {
        id: "obs-fail-cardinality-oom",
        title: "Prometheus OOM Crash During Traffic Spike",
        trigger: "Deploy adds `user_id` or raw `request_path` (`/users/12345`) as a Prometheus metric label.",
        impact: "TSDB active series spikes from 10k to 10M+, crashing monitoring right when alerts are needed most.",
        mitigation: "Normalize route templates (`/users/:id`), enforce metric label linting in CI, and keep IDs in logs/traces.",
      },
      {
        id: "obs-fail-pii-leak",
        title: "Credential & PII Leak in Unredacted Structured Logs",
        trigger: "Service dumps raw HTTP request headers (`Authorization`, `Cookie`) or body payloads into `INFO`/`ERROR` JSON logs.",
        impact: "Plaintext bearer tokens and PII enter third-party log aggregators accessible to broad teams.",
        mitigation: "Scrub sensitive keys (`authorization`, `password`, `token`, `ssn`) centrally in logger serializers.",
      },
    ],
    challenge: {
      id: "obs-challenge",
      title: "Contain Cardinality & Correlate Failure Telemetry",
      prompt:
        "Demonstrate a cardinality explosion (`Unbounded` labels > 8 series), then switch back to `Bounded (status)` with `traceId Correlation: ON` and emit a Failure Incident.",
      hints: [
        "1) Toggle Labels to `Unbounded (user_id)` and emit 2 batches.",
        "2) Toggle Labels back to `Bounded (status)`, keep `traceId Correlation: ON`, and click `Emit Failure Incident`.",
      ],
      successMessage:
        "Observability pillars verified! Bounded metric labels preserved TSDB health while traceId linked incident logs.",
    },
    nodeExplanations: [
      {
        nodeId: "metrics-tsdb",
        label: "Metrics Collector (TSDB)",
        role: "Aggregates numeric request/error counters keyed by label tuples.",
        healthyBehavior: "Tracks millions of requests in just a few bounded series (`status=200|504`).",
        failureMode: "Memory explodes linearly with unique label combinations if unbounded IDs leak into labels.",
        tuningTip: "Use OpenTelemetry metric Views or Prometheus `relabel_configs` to drop/cap high-cardinality labels.",
      },
      {
        nodeId: "structured-logs",
        label: "Structured JSON Logger",
        role: "Emits machine-parseable log records enriched with `service`, `level`, and `traceId`.",
        healthyBehavior: "Links discrete failure details cleanly to traces without bloating metric indices.",
        failureMode: "Missing `traceId` turns multi-service incident debugging into timestamp guesswork.",
        tuningTip: "Inject `traceId` and `spanId` automatically via OpenTelemetry logging instrumentation.",
      },
    ],
    quiz: [
      {
        id: "obs-q1",
        conceptTag: "three-pillars",
        question: "Which telemetry signal is best suited for cheap continuous SLO alerting across 50,000 RPS?",
        options: [
          {
            id: "a",
            text: "Metrics (numeric counters and latency histograms with bounded labels).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Full uncompressed `DEBUG` stack-trace logs on every `200 OK` request.",
            whyWrong: "Logging full debug payloads at 50k RPS explodes disk/network cost.",
          },
          {
            id: "c",
            text: "100% unsampled full packet captures in Wireshark.",
            whyWrong: "Full packet dumps are unsustainable as continuous alerting telemetry.",
          },
          {
            id: "d",
            text: "Manual SSH `tail -f` on one pod.",
            whyWrong: "Cannot aggregate fleet-wide SLIs or fire automated alerts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Metrics summarize fleet health in constant space, triggering alerts that link to sampled traces and structured error logs.",
      },
      {
        id: "obs-q2",
        conceptTag: "cardinality",
        question: "Why should you NEVER put `user_id`, `uuid`, or `order_id` as a label on a Prometheus/metrics counter?",
        options: [
          {
            id: "a",
            text: "Each unique label combination creates a separate time series in TSDB memory, causing cardinality explosion and OOM crashes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Metrics databases reject numeric strings.",
            whyWrong: "TSDBs accept strings; the problem is unbounded distinct series count.",
          },
          {
            id: "c",
            text: "Adding `user_id` disables HTTPS.",
            whyWrong: "Metric labels do not affect transport TLS.",
          },
          {
            id: "d",
            text: "It slows down CPU branch prediction by 1000x.",
            whyWrong: "The failure is TSDB index/memory blowup.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keep high-cardinality identifiers inside structured logs and distributed trace span attributes instead of metric labels.",
      },
      {
        id: "obs-q3",
        conceptTag: "correlation",
        question: "How do teams jump seamlessly from a slow trace in Jaeger/Tempo to the exact error logs in Loki/Elasticsearch?",
        options: [
          {
            id: "a",
            text: "By injecting the active `traceId` (and `spanId`) into every structured JSON log record emitted during that request.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "By guessing based on nearest whole-second wall clocks across unsynced VMs.",
            whyWrong: "Hundreds of concurrent requests share the same second; timestamps alone cause ambiguity.",
          },
          {
            id: "c",
            text: "By writing logs into the JWT payload.",
            whyWrong: "JWTs are client auth tokens, not log sinks.",
          },
          {
            id: "d",
            text: "By disabling concurrent requests on the load balancer.",
            whyWrong: "Serializing all traffic destroys throughput.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Trace-log correlation unifies the three observability pillars during production triage.",
      },
      {
        id: "obs-q4",
        conceptTag: "url-cardinality",
        question: "An HTTP server records `http_requests_total{path=\"...\"}` using raw `req.url` (`/users/9812/profile`) instead of route template (`/users/:id/profile`). What happens?",
        options: [
          {
            id: "a",
            text: "Unbounded path cardinality creates millions of distinct time series (especially under 404 bot scans).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP caching turns off globally.",
            whyWrong: "Server metrics do not control CDN caching.",
          },
          {
            id: "c",
            text: "Browsers strip the `path` header.",
            whyWrong: "This is server-side metric instrumentation.",
          },
          {
            id: "d",
            text: "Latency drops to 0 ms.",
            whyWrong: "Exploding series actually increases scraper CPU and OOM risk.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always normalize parameterized paths and group unmatched 404 paths under a single `route=\"unmatched\"` bucket.",
      },
      {
        id: "obs-q5",
        conceptTag: "structured-logs",
        question: "Why are structured JSON logs (`{\"level\":\"ERROR\",\"traceId\":\"...\",\"latencyMs\":1200}`) strongly preferred over free-form text strings in distributed systems?",
        options: [
          {
            id: "a",
            text: "Log collectors can index, filter, and aggregate exact typed fields reliably without brittle regex parsing.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "JSON logs automatically encrypt themselves on disk without keys.",
            whyWrong: "JSON is a structured format, not encryption.",
          },
          {
            id: "c",
            text: "Free-form text cannot be written to stdout.",
            whyWrong: "Both write to stdout; structured JSON scales querying.",
          },
          {
            id: "d",
            text: "JSON removes the need for error handling.",
            whyWrong: "You still must handle and log errors cleanly.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Structured logs make filtering by `traceId`, `service`, `tenantId`, and numeric latency fast and reliable.",
      },
    ],
    realWorldUseCases: [
      {
        system: "OpenTelemetry + Prometheus + Tempo + Loki (LGTM Stack)",
        scenario:
          "Apps emit one unified OpenTelemetry SDK stream: bounded Prometheus metrics + Exemplars linking directly to Tempo traces and Loki JSON logs via `traceId`.",
        whyItFits:
          "Gives fast cheap SLO alerts with one-click drill-down to exact causal spans and error context.",
      },
      {
        system: "Datadog / Honeycomb High-Cardinality Wide Events",
        scenario:
          "Emits rich per-request trace/log wide events containing `user_id` and `tenant_id` for ad-hoc slicing without overloading metric TSDB indices.",
        whyItFits:
          "Balances low-cardinality alerting against deep per-customer debugging.",
      },
    ],
    tradeOffs: {
      pros: [
        "Combining metrics, traces, and correlated structured logs eliminates blind spots during distributed incidents.",
        "Bounded metric labels keep alerting fast and cost-predictable under traffic spikes.",
      ],
      cons: [
        "Full un-sampled tracing and verbose debug logging at high RPS create heavy network, storage, and CPU overhead.",
        "Requires strict engineering hygiene to prevent high-cardinality label leaks and PII logging.",
      ],
      useWhen:
        "Operating any production multi-service or stateful backend system.",
      avoidWhen:
        "Never dump unbounded identifiers into metric labels or log unredacted credentials.",
    },
    commonMisconceptions: [
      {
        misconception: "If we collect 100% verbose logs from every service, we don't need metrics or tracing.",
        reality: "Scanning terabytes of logs for fleet-wide p99 alerts is slow and expensive, and unlinked logs cannot reconstruct cross-service critical paths.",
      },
      {
        misconception: "Adding `user_id` to a Prometheus metric helps debug user issues for free.",
        reality: "It causes TSDB cardinality explosion and crashes monitoring; keep `user_id` in traces and logs instead.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 3-service checkout pipeline emitting synthetic JSON logs and bounded vs unbounded TSDB keys (`>8` threshold marks explosion visually).",
        "Assumes structured JSON log shipping does not block application event loops under normal batch volume.",
      ],
      limitations: [
        "Does not simulate OpenTelemetry tail-based sampling buffers, Prometheus exemplar links, or log-shipping backpressure.",
        "All telemetry stays in memory inside the lesson sandbox.",
      ],
      disclaimer:
        "Educational observability sandbox; production pipelines size TSDB series limits in hundreds of thousands and enforce trace sampling.",
    },
    keyTakeaways: [
      "Metrics = cheap bounded aggregates ('how much?'); Traces = causal paths ('where?'); Logs = detailed context ('why?').",
      "Link logs and traces with a shared `traceId` propagated across every service hop.",
      "Never put unbounded IDs (`user_id`, `request_id`, raw URLs) into metric labels.",
    ],
    glossaryTermIds: ["observability-pillars", "cardinality-explosion", "distributed-tracing"],
    references: [
      {
        id: "ref-otel-concepts",
        title: "OpenTelemetry Documentation: Signals (Traces, Metrics, Logs)",
        source: "CNCF OpenTelemetry",
        url: "https://opentelemetry.io/docs/concepts/signals/",
        kind: "documentation",
        note: "Vendor-neutral specification unifying traces, metrics, and correlated structured logs.",
      },
      {
        id: "ref-prom-best-practices",
        title: "Prometheus Best Practices: Metric and Label Naming (Cardinality)",
        source: "Prometheus / CNCF",
        url: "https://prometheus.io/docs/practices/naming/",
        kind: "documentation",
        note: "Explains label cardinality limits and why unbounded user/request IDs must stay out of metric labels.",
      },
    ],
  },

  // =========================================================================
  // 82. Distributed Tracing
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-82-distributed-tracing",
    slug: "distributed-tracing",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 82,
    order: 2,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t11-81-logging-metrics-and-tracing", "t7-52-synchronous-vs-asynchronous-communication"],
    tags: ["distributed-tracing", "spans", "traceparent", "waterfall", "critical-path"],
    title: "Distributed Tracing",
    subtitle: "Trace IDs, parent-child span hierarchies, W3C traceparent propagation, and waterfall analysis",
    summary:
      "Inspect an interactive distributed trace span waterfall across gateway, auth, inventory, DB, and async receipt workers—break W3C `traceparent` propagation to observe orphaned spans, and isolate critical-path DB stalls.",
    learningObjectives: [
      "Explain the relationship between `traceId` (entire request journey), `spanId` (single unit of work), and `parentSpanId` (causal parent).",
      "Trace how W3C `traceparent` headers propagate context across HTTP and asynchronous queue boundaries.",
      "Use a span waterfall to distinguish parallel/non-blocking child spans from the synchronous **critical path**.",
    ],
    theorySections: [
      {
        id: "dt-context-propagation",
        heading: "Trace IDs, Span IDs, Parent-Child Trees & W3C `traceparent`",
        summary:
          "Distributed tracing stitches independent service spans into one causal tree using propagated context headers.",
        body: "When a request enters `api-gateway`, the tracer mints a globally unique 128-bit **`traceId`** and a root **`spanId`** (`sp-100`, `parentSpanId=null`). Whenever `api-gateway` calls `auth-svc` or `inventory-svc`, it injects the W3C Trace Context header `traceparent: 00-<traceId>-<parentSpanId>-01`. Downstream services extract that header, keep the exact same `traceId`, generate their own `spanId` (`sp-101`, `sp-102`), and set `parentSpanId = sp-100`. If an async queue producer or worker thread drops the `traceparent` header, the worker starts a brand-new unrelated `traceId`, creating **orphaned spans** that break end-to-end debugging.",
        keyPoints: [
          "`traceId` stays constant across the entire distributed workflow; every hop creates a new `spanId` pointing to its caller's `parentSpanId`.",
          "Async message queues (Kafka/RabbitMQ) must embed `traceparent` inside message headers and extract it in consumers.",
          "Always propagate context across thread pools/async tasks—implicit thread-local storage breaks in Go goroutines or JS callbacks unless passed explicitly.",
        ],
      },
      {
        id: "dt-waterfall-critical-path",
        heading: "Reading a Trace Waterfall & Finding the Critical Path",
        summary:
          "Optimizing a span off the critical path yields zero improvement in user-facing latency.",
        body: "A **Trace Span Waterfall** plots every span's `startMs` and `durationMs` along a shared horizontal timeline. Notice `auth-svc` (`12 ms`) runs briefly early on, while `inventory-svc` waits synchronously on `inventory-db` (`35 ms` normal, `210 ms` slowed). That synchronous chain (`api-gateway -> inventory-svc -> inventory-db`) is the **Critical Path**—any slowdown there delays the client response millisecond-for-millisecond. Meanwhile, async `receipt-worker` runs *after* or in parallel with the HTTP reply (`onCriticalPath: false`), so speeding up email rendering won't improve checkout p95 latency!",
        keyPoints: [
          "Focus latency optimization strictly on spans along the synchronous critical path.",
          "Tail-based sampling buffers complete traces briefly (e.g., 10–30s) so slow (`p99`) or error traces are kept at 100% while fast `200` traces sample at 1%.",
          "Watch out for clock skew between VMs: a child span's wall clock can appear slightly before its parent's start unless adjusted by trace viewers.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "distributed-tracing",
      stepLabels: [
        "Inspect healthy parent-child waterfall",
        "Drop traceparent to observe orphaned span",
        "Restore traceparent propagation",
        "Inject inventory-db slowdown on critical path",
      ],
      challengeTargetSummary:
        "Break `traceparent` propagation to observe an orphaned worker span, then restore propagation and inject DB slowdown to inspect the critical path.",
      challengeValidationKey: "distributed-tracing-waterfall",
    },
    guidedSteps: [
      {
        id: "dt-step-1",
        title: "Explore Healthy Span Hierarchy",
        instruction:
          "Inspect the 5 spans (`sp-100..sp-104`) under one shared `traceId` with `traceparent: PROPAGATED`.",
        recommendedAction: "Notice indentation showing depth (`sp-100 -> sp-102 -> sp-103`) and accent critical-path bars.",
        observationPrompt: "`inventory-db` sits at depth 2 nested inside `inventory-svc`.",
      },
      {
        id: "dt-step-2",
        title: "Break Context Propagation",
        instruction: "Click `traceparent: PROPAGATED` to toggle it to `DROPPED`.",
        recommendedAction: "Toggle `traceparent` to `DROPPED` and watch `receipt-worker` (`sp-104`).",
        observationPrompt:
          "`receipt-worker` turns yellow (`orphaned`) with `depth=0` and a disconnected `orphan-trace-*` ID.",
      },
      {
        id: "dt-step-3",
        title: "Diagnose Critical-Path Database Stall",
        instruction:
          "Restore `traceparent: PROPAGATED`, then toggle `DB Slowdown: ON (+175ms)`.",
        recommendedAction: "Restore `traceparent`, enable `DB Slowdown: ON`, and inspect the waterfall.",
        observationPrompt:
          "`inventory-db` stretches to `210 ms`, dragging `inventory-svc` (`225 ms`) and root `api-gateway` (`270 ms`) along the critical path.",
      },
    ],
    experiments: [
      {
        id: "dt-exp-non-critical",
        title: "Critical Path vs. Off-Critical-Path Spans",
        hypothesis:
          "When `DB Slowdown` is ON, total trace latency jumps by +175 ms because `inventory-db` is on the critical path, whereas `auth-svc` (12 ms) is negligible.",
        controlsToAdjust: ["traceparent: PROPAGATED", "Compare DB Slowdown OFF vs ON"],
        expectedObservation:
          "Total duration jumps from `95 ms` to `270 ms`, matching the +175 ms DB spike directly.",
        takeaway:
          "Waterfalls prevent teams from wasting weeks optimizing fast non-critical-path microservices.",
      },
      {
        id: "dt-exp-async-linkage",
        title: "Preserving Context Across Async Message Queues",
        hypothesis:
          "When `traceparent` is propagated into `receipt-worker`'s message metadata, `sp-104` stays linked as a child of `sp-100` even though it finishes asynchronously.",
        controlsToAdjust: ["Toggle traceparent DROPPED vs PROPAGATED"],
        expectedObservation:
          "With propagation ON, `Orphaned Span` count returns to `0`.",
        takeaway:
          "Always inject W3C trace context into Kafka/RabbitMQ headers and extract it before running consumer handlers.",
      },
    ],
    failureScenarios: [
      {
        id: "dt-fail-broken-propagation",
        title: "Orphaned Traces Across Thread Pools or Message Queues",
        trigger: "Service spawns a background goroutine/thread or publishes to Kafka without serializing `traceparent`.",
        impact: "Trace waterfall stops at the queue publish; slow or failing downstream consumers disappear into disconnected orphan traces.",
        mitigation: "Propagate `Context` explicitly across async boundaries and inject/extract W3C headers in queue client wrappers.",
      },
      {
        id: "dt-fail-head-sampling-blindspot",
        title: "Head-Based 1% Sampling Dropping Rare P99 Outages",
        trigger: "Gateway decides `sampled=false` at t=0 for 99% of requests before knowing whether `inventory-db` will stall 200 ms later.",
        impact: "Only 1% of rare failure traces are captured, slowing root-cause investigation.",
        mitigation: "Use Tail-Based Sampling in an OpenTelemetry Collector (buffer spans briefly and retain 100% of error/high-latency traces).",
      },
    ],
    challenge: {
      id: "dt-challenge",
      title: "Diagnose Context Drops & Critical-Path Latency",
      prompt:
        "Break `traceparent` propagation to observe an orphaned span, then restore `traceparent: PROPAGATED` and turn `DB Slowdown: ON` to inspect the critical-path bottleneck.",
      hints: [
        "1) Click `traceparent: PROPAGATED` once -> `DROPPED`.",
        "2) Click it again -> `PROPAGATED`, then click `DB Slowdown: OFF` -> `ON (+175ms)`.",
      ],
      successMessage:
        "Tracing waterfall verified! You isolated both context-propagation loss and critical-path bottlenecks.",
    },
    nodeExplanations: [
      {
        nodeId: "api-gateway",
        label: "Root Span (api-gateway)",
        role: "Generates root `traceId` and `sp-100`, propagating W3C `traceparent` downstream.",
        healthyBehavior: "Captures full end-to-end duration across child spans.",
        failureMode: "Omitting header injection breaks all downstream parent-child linkage.",
        tuningTip: "Attach `traceparent` (and `tracestate`) in standard HTTP client middleware automatically.",
      },
      {
        nodeId: "inventory-db",
        label: "Nested Critical-Path Span (inventory-db)",
        role: "Leaf SQL span (`sp-103`, `parentSpanId=sp-102`) executing row locks.",
        healthyBehavior: "Completes in ~35 ms inside `inventory-svc`.",
        failureMode: "Lock contention adds +175 ms, directly inflating `inventory-svc` and root `api-gateway` duration.",
        tuningTip: "Sanitize SQL queries (`UPDATE stock WHERE id = ?`) before attaching `db.statement` attributes so PII never leaks.",
      },
    ],
    quiz: [
      {
        id: "dt-q1",
        conceptTag: "span-hierarchy",
        question: "In a distributed trace, how do spans reconstruct a parent-child call tree across separate machines?",
        options: [
          {
            id: "a",
            text: "Every hop shares the same `traceId`, creates its own `spanId`, and sets `parentSpanId` to the caller's `spanId` passed via `traceparent`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Every machine generates a completely unrelated random `traceId`.",
            whyWrong: "Different `traceId`s would create orphaned fragments instead of one trace.",
          },
          {
            id: "c",
            text: "Spans share identical `spanId` values across all services.",
            whyWrong: "Each operation must have a unique `spanId` so child timing and errors stay distinct.",
          },
          {
            id: "d",
            text: "By running a distributed Raft election per HTTP request.",
            whyWrong: "Tracing uses lightweight header propagation, zero consensus overhead.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Shared `traceId` + unique `spanId` + `parentSpanId` links form the Directed Acyclic Graph rendered in trace waterfalls.",
      },
      {
        id: "dt-q2",
        conceptTag: "w3c-traceparent",
        question: "What does the standard W3C `traceparent` header (`00-<traceId>-<parentId>-<flags>`) prevent?",
        options: [
          {
            id: "a",
            text: "Incompatible proprietary trace headers across proxies, languages, and cloud gateways, enabling seamless cross-vendor trace stitching.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All SQL injection attacks automatically.",
            whyWrong: "Parameterized queries prevent SQLi; `traceparent` propagates trace context.",
          },
          {
            id: "c",
            text: "TCP three-way handshakes.",
            whyWrong: "`traceparent` is an HTTP/message header, not a transport bypass.",
          },
          {
            id: "d",
            text: "NTP clock drift across servers.",
            whyWrong: "Trace viewers handle minor clock skew; `traceparent` doesn't sync hardware clocks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "W3C Trace Context standardizes `traceparent` across Envoy, NGINX, OpenTelemetry, AWS, and browser RUM.",
      },
      {
        id: "dt-q3",
        conceptTag: "orphan-spans",
        question: "Why do async background workers often show up as disconnected 'orphan traces' in observability tools?",
        options: [
          {
            id: "a",
            text: "The producer did not inject `traceparent` into the message queue headers, or the consumer ignored it when creating its span.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Message queues delete JSON bodies automatically.",
            whyWrong: "Queues deliver payloads/headers; the missing step is context injection/extraction.",
          },
          {
            id: "c",
            text: "Tracing only works on HTTP `GET` requests.",
            whyWrong: "Tracing works across `POST`, gRPC, Kafka, RabbitMQ, and DB drivers.",
          },
          {
            id: "d",
            text: "Async workers run with negative latency.",
            whyWrong: "Async jobs start later; they simply need parent span/link context.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Explicitly propagating trace headers through message metadata preserves end-to-end visibility across async decoupling.",
      },
      {
        id: "dt-q4",
        conceptTag: "critical-path",
        question: "If `auth-svc` takes 12 ms in parallel while synchronous `inventory-db` takes 210 ms, cutting `auth-svc` down to 2 ms will:",
        options: [
          {
            id: "a",
            text: "Barely change end-to-end checkout latency if `auth-svc` is NOT dominating the critical path; optimizing `inventory-db` yields real wins.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Cut total latency in half automatically.",
            whyWrong: "10 ms off a 270 ms path (or off-critical parallel branch) barely affects total latency.",
          },
          {
            id: "c",
            text: "Make `inventory-db` run 10x faster.",
            whyWrong: "Downstream DB latency is independent of `auth-svc`.",
          },
          {
            id: "d",
            text: "Break `traceparent` headers.",
            whyWrong: "Speeding up a service doesn't break context propagation.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always target spans on the synchronous critical path when optimizing tail latency.",
      },
      {
        id: "dt-q5",
        conceptTag: "sampling-tradeoff",
        question: "Why do high-traffic systems combine Head Sampling (e.g., 1%) with Tail-Based Sampling in an OpenTelemetry Collector?",
        options: [
          {
            id: "a",
            text: "Tail sampling inspects completed traces to retain 100% of rare errors and slow p99 outliers without paying to store 100% of fast normal requests.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Head sampling guarantees every future database error is known before the request starts.",
            whyWrong: "At t=0 (head), the gateway cannot predict whether a DB deadlock will happen 50 ms later.",
          },
          {
            id: "c",
            text: "Tail sampling turns off spans on all microservices.",
            whyWrong: "Tail sampling selects *which* complete traces to export.",
          },
          {
            id: "d",
            text: "To increase storage costs by 100x.",
            whyWrong: "Smart sampling *reduces* trace storage cost while keeping high signal.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Tail sampling trades collector buffering RAM for far higher diagnostic coverage of errors and tail spikes.",
      },
    ],
    realWorldUseCases: [
      {
        system: "OpenTelemetry + Jaeger / Grafana Tempo",
        scenario:
          "Auto-instruments HTTP, gRPC, PostgreSQL, and Kafka libraries with W3C `traceparent` headers and exports spans to Tempo/Jaeger.",
        whyItFits:
          "Visualizes cross-service waterfalls and critical-path bottlenecks with zero manual correlation boilerplate.",
      },
      {
        system: "Uber Jaeger / Meta Canopy",
        scenario:
          "Traces fan-out RPC trees across hundreds of microservices with adaptive tail/error sampling.",
        whyItFits:
          "Allows engineers to debug multi-hop tail-latency regressions across dynamic microservice topologies.",
      },
    ],
    tradeOffs: {
      pros: [
        "Pinpoints exact slow microservices, lock waits, and N+1 DB queries along the synchronous critical path.",
        "Standardized W3C `traceparent` links heterogeneous languages, proxies, and async queues seamlessly.",
      ],
      cons: [
        "100% tracing at high RPS adds CPU serialization, collector bandwidth, and storage cost—requiring sampling.",
        "Context propagation breaks easily across custom async queues or thread pools if wrappers omit header injection.",
      ],
      useWhen:
        "Running multi-hop microservices, async event pipelines, or debugging tail latency across network/DB boundaries.",
      avoidWhen:
        "Exporting 100% of fast health-check `/healthz` traces—exclude noisy health probes from tracing.",
    },
    commonMisconceptions: [
      {
        misconception: "Distributed tracing replaces metrics and logs.",
        reality: "Traces are sampled per-request timelines; you still need low-cardinality metrics for continuous SLO alerting and structured logs for detailed state.",
      },
      {
        misconception: "If HTTP services propagate `traceparent`, Kafka/RabbitMQ queues propagate it automatically too.",
        reality: "Message brokers pass opaque bytes/headers—you must explicitly inject/extract trace context in producer and consumer wrappers.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 5-span checkout waterfall (`api-gateway`, `auth-svc`, `inventory-svc`, `inventory-db`, `receipt-worker`) with deterministic timings.",
        "Assumes synchronized monotonic span durations relative to the root `api-gateway` start timestamp.",
      ],
      limitations: [
        "Does not simulate distributed clock-skew correction, span links (`Link` vs `parentSpanId` for fan-in batches), or OpenTelemetry tail-sampling memory buffers.",
        "All span hierarchies represent single synthetic checkout executions without concurrent background load contention.",
      ],
      disclaimer:
        "Educational trace-waterfall explorer; production OpenTelemetry collectors must sanitize sensitive SQL/HTTP attributes and apply sampling.",
    },
    keyTakeaways: [
      "`traceId` identifies the end-to-end request; `spanId` + `parentSpanId` build the causal waterfall tree.",
      "W3C `traceparent` must be propagated across both HTTP RPCs and asynchronous message queue headers.",
      "Optimize spans on the synchronous critical path—and use tail-based sampling to capture 100% of slow/error traces.",
    ],
    glossaryTermIds: ["distributed-tracing", "observability-pillars", "tail-latency"],
    references: [
      {
        id: "ref-w3c-trace-context",
        title: "W3C Trace Context Recommendation (`traceparent` / `tracestate`)",
        source: "W3C",
        url: "https://www.w3.org/TR/trace-context/",
        kind: "spec",
        note: "Standard specification for cross-vendor HTTP distributed trace context propagation headers.",
      },
      {
        id: "ref-otel-tracing",
        title: "OpenTelemetry Documentation: Tracing Concepts & Sampling",
        source: "CNCF OpenTelemetry",
        url: "https://opentelemetry.io/docs/concepts/signals/traces/",
        kind: "documentation",
        note: "Covers spans, parent-child context propagation, span links, and head vs tail sampling.",
      },
    ],
  },

  // =========================================================================
  // 83. SLI, SLO and SLA
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-83-sli-slo-and-sla",
    slug: "sli-slo-and-sla",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 83,
    order: 3,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t11-81-logging-metrics-and-tracing", "t2-14-least-connections"],
    tags: ["sli", "slo", "sla", "error-budget", "sre"],
    title: "SLI, SLO and SLA",
    subtitle: "Measuring user-facing reliability, setting internal targets, and managing error budgets",
    summary:
      "Simulate healthy traffic, canary deploy bugs, and major outages to distinguish Service Level Indicators (SLIs), internal Service Level Objectives (SLOs), contractual SLAs, and release-freezing Error Budgets.",
    learningObjectives: [
      "Clearly distinguish SLI (measured ratio), SLO (internal engineering target), SLA (external contractual promise), and Error Budget (`1 - SLO`).",
      "Explain why internal SLOs must always be stricter than external SLAs to create an operational warning buffer.",
      "Apply error-budget governance to balance feature release velocity against reliability engineering work.",
    ],
    theorySections: [
      {
        id: "sre-sli-slo-sla",
        heading: "SLI vs. SLO vs. SLA: Three Distinct Layers",
        summary:
          "SLI is what you measure; SLO is what you aim for internally; SLA is what you pay customers if you miss.",
        body: "An **SLI (Service Level Indicator)** is a quantitative ratio measuring user-perceived reliability—typically `good_events / valid_events` (e.g., successful non-5xx requests under 200 ms divided by total valid requests). An **SLO (Service Level Objective)** is the internal engineering reliability target over a rolling window (e.g., `99.9%` over 28 days). An **SLA (Service Level Agreement)** is the legal/business contract with external customers specifying financial credits or penalties if reliability drops below a looser threshold (e.g., `99.5%`). Always set your **SLO stricter than your SLA** so engineering pages and freezes releases *before* legal penalties trigger!",
        keyPoints: [
          "Good SLIs measure user pain (availability, latency, freshness)—not noisy CPU % or host uptime.",
          "100% reliability is almost never the right SLO: chasing the last 0.01% costs exponential engineering effort and halts feature velocity.",
          "Never treat an internal engineering SLO as a contractual SLA directly—leave margin for unknown unknowns.",
        ],
      },
      {
        id: "sre-error-budgets",
        heading: "Error Budgets & Burn Rate Alerts",
        summary:
          "The error budget (`1 - SLO`) turns reliability debates between Product and SRE into objective data.",
        body: "If your SLO is `99.9%` over `10,000` requests, your **Error Budget** is `0.1% × 10,000 = 10` failed requests. As long as error budget remains positive, product teams can ship features, run chaos experiments, and deploy rapidly. When buggy deploys burn the budget down to `0%`, policy triggers a **release freeze**: feature launches pause while teams invest strictly in reliability fixes, automated rollbacks, and load resilience. In production SRE, **multi-window burn-rate alerts** page on-call engineers when errors are burning budget 14x faster than sustainable—avoiding noisy paging on single isolated blips.",
        keyPoints: [
          "99.9% ('three nines') over 30 days allows only `~43.2 minutes` of total outage; 99.99% allows only `~4.3 minutes`!",
          "Error budgets align incentives: SREs tolerate controlled risk within budget, and product teams respect reliability freezes when budget runs dry.",
          "Exclude planned client-side `4xx` errors (bad user input) from availability SLIs unless measuring auth/rate-limit regressions separately.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "sli-slo-sla",
      stepLabels: [
        "Inspect baseline SLI (99.98%) vs 99.9% SLO / 99.5% SLA",
        "Simulate canary bug burning error budget",
        "Trigger internal SLO Release Freeze before SLA breach",
        "Compare major outage breaching external SLA",
      ],
      challengeTargetSummary:
        "Burn the internal 99.9% SLO Error Budget down to 0% (RELEASE FREEZE) while keeping the external 99.5% SLA SAFE.",
      challengeValidationKey: "slo-budget-buffer",
    },
    guidedSteps: [
      {
        id: "sre-step-1",
        title: "Review Initial Error Budget Buffer",
        instruction:
          "Verify `SLO 99.9%` is selected (`Budget: 10 errs` out of `10,000`) while `External SLA Contract` sits at `99.5%`.",
        recommendedAction: "Inspect the 4 telemetry cards in the baseline state.",
        observationPrompt:
          "Observed SLI starts at `99.980%` with `80.0%` remaining error budget (`8 errs left`).",
      },
      {
        id: "sre-step-2",
        title: "Trigger Release Freeze Before SLA Breach",
        instruction:
          "Click `+2k Canary Bug (8 errs)` twice to push total errors past the 99.9% SLO budget.",
        recommendedAction: "Click `+2k Canary Bug (8 errs)` twice.",
        observationPrompt:
          "Remaining Error Budget hits `0.0% (RELEASE FREEZE)`, yet Observed SLI (`~99.87%`) stays safely above the `99.5%` contractual SLA!",
      },
    ],
    experiments: [
      {
        id: "sre-exp-major-outage",
        title: "Major Outage Breaching Both SLO and Contractual SLA",
        hypothesis:
          "Simulating two `+2k Major Outage (45 errs)` batches pushes Observed SLI below `99.5%`, turning External SLA Contract to `BREACHED`.",
        controlsToAdjust: ["Reset", "Click +2k Major Outage (45 errs) twice"],
        expectedObservation:
          "92 errors across 14,000 requests yields `99.34%` SLI < `99.5%` SLA.",
        takeaway:
          "Burn-rate alerts tied to the tighter 99.9% SLO warn teams early before an incident snowballs into an SLA breach.",
      },
      {
        id: "sre-exp-healthy-dilution",
        title: "Recovering Error Budget Through Sustained Healthy Volume",
        hypothesis:
          "Adding many `+2k Healthy Reqs (1 err)` batches gradually raises total denominator and replenishes the error budget percentage.",
        controlsToAdjust: ["After a Canary Bug freeze, click +2k Healthy Reqs (1 err) 5+ times"],
        expectedObservation:
          "As total valid requests grow faster than errors, `SLI` climbs back above `99.9%`.",
        takeaway:
          "Rolling 28-day windows naturally recover budget once defective deploys are rolled back and healthy traffic dominates.",
      },
    ],
    failureScenarios: [
      {
        id: "sre-fail-slo-equals-sla",
        title: "Setting External SLA Equal to Internal SLO (Zero Buffer)",
        trigger: "Sales contract promises `99.99%` SLA while engineering operates to `99.99%` SLO.",
        impact: "The moment a minor 5-minute glitch uses up the engineering budget, legal SLA credits trigger immediately with zero warning margin.",
        mitigation: "Keep internal SLOs tighter than contractual SLAs (e.g., 99.95% SLO vs 99.9% SLA).",
      },
      {
        id: "sre-fail-alert-fatigue",
        title: "Paging On-Call for Single Transient 500s Instead of Burn Rate",
        trigger: "Alert rule fires a PagerDuty page whenever 1-minute error rate > 0.1%.",
        impact: "Engineers wake up 10 times a week for harmless 5-second blips that barely dent 0.5% of the monthly budget.",
        mitigation: "Use Google SRE multi-window, multi-burn-rate SLO alerts so pages fire only when sustained burn threatens the monthly budget.",
      },
    ],
    challenge: {
      id: "sre-challenge",
      title: "Prove the SLO-Before-SLA Safety Buffer",
      prompt:
        "Keep SLO at `99.9%` (`SLA 99.5%`) and exhaust the internal Error Budget (`RELEASE FREEZE`) while keeping External SLA `SAFE`.",
      hints: [
        "Click `+2k Canary Bug (8 errs)` twice from the reset `99.9%` state.",
      ],
      successMessage:
        "SRE governance verified! Internal SLO freeze caught the regression well before breaching the customer SLA.",
    },
    nodeExplanations: [
      {
        nodeId: "sli-meter",
        label: "SLI Ratio (Good / Total)",
        role: "Measures actual user-facing success rate from valid requests (`good / total`).",
        healthyBehavior: "Remains above internal SLO target (`>= 99.9%`).",
        failureMode: "Drops sharply on buggy canary deploys or downstream outages.",
        tuningTip: "Define exact SLI exclusions upfront (e.g., exclude client `400`/`404` errors, include gateway `5xx` timeouts).",
      },
      {
        nodeId: "error-budget",
        label: "Error Budget Policy Gate",
        role: "Tracks `allowedBadBudget - badRequests` against internal SLO.",
        healthyBehavior: "Permits rapid feature launches and controlled experiments while positive.",
        failureMode: "Reaching `0%` freezes new feature rollouts until reliability work restores margin.",
        tuningTip: "Pair error budgets with automated canary rollback gates (Lesson 88) to stop bad deploys in minutes.",
      },
    ],
    quiz: [
      {
        id: "sre-q1",
        conceptTag: "sli-slo-sla-diff",
        question: "Which statement accurately distinguishes SLI, SLO, and SLA?",
        options: [
          {
            id: "a",
            text: "SLI is the measured metric ratio, SLO is the internal reliability goal, and SLA is the external legal contract with penalties.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "SLA is stricter than SLO so customers get refunds before engineers notice.",
            whyWrong: "Internal SLOs should always be *stricter* than customer SLAs.",
          },
          {
            id: "c",
            text: "SLI and SLA are different spellings for CPU load average.",
            whyWrong: "SLIs measure user-perceived service health, not raw host CPU.",
          },
          {
            id: "d",
            text: "SLO means zero errors are ever permitted under any circumstance.",
            whyWrong: "SLOs explicitly define a non-zero allowable Error Budget (`1 - SLO`).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "SLI = measurement; SLO = internal target; SLA = external business commitment.",
      },
      {
        id: "sre-q2",
        conceptTag: "error-budget-math",
        question: "Your API handles `1,000,000` valid requests over 28 days with an availability SLO of `99.9%`. What is your total Error Budget?",
        options: [
          {
            id: "a",
            text: "`1,000` failed requests (`0.1%` of `1,000,000`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`100,000` failed requests.",
            whyWrong: "That would be a `90%` SLO, not `99.9%`.",
          },
          {
            id: "c",
            text: "`0` failed requests.",
            whyWrong: "`0` error budget corresponds to an unrealistic `100%` SLO.",
          },
          {
            id: "d",
            text: "`10` failed requests.",
            whyWrong: "`0.001 × 1,000,000 = 1,000`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Error Budget = `(1 - 0.999) × 1,000,000 = 1,000` bad requests.",
      },
      {
        id: "sre-q3",
        conceptTag: "why-not-100",
        question: "Why does Google SRE advise against setting a `100%` reliability SLO for almost all products?",
        options: [
          {
            id: "a",
            text: "The last fraction of a percent yields diminishing user value (hidden behind flaky client mobile networks anyway) while freezing all feature velocity and inflating multi-region costs exponentially.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because floating-point numbers cannot represent `100.0`.",
            whyWrong: "The barrier is real-world hardware/network failures and velocity cost, not IEEE 754 math.",
          },
          {
            id: "c",
            text: "Because Prometheus forbids targets above `99%`.",
            whyWrong: "Prometheus supports any numeric threshold.",
          },
          {
            id: "d",
            text: "Because `100%` requires turning off backups.",
            whyWrong: "High reliability adds redundancy, which increases cost and coordination overhead.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Every extra 'nine' costs roughly 10x in redundancy, complexity, and slowed iteration.",
      },
      {
        id: "sre-q4",
        conceptTag: "good-sli",
        question: "Which metric makes the BEST user-facing availability SLI for a checkout API?",
        options: [
          {
            id: "a",
            text: "Percentage of valid `/checkout` HTTP requests returning non-5xx responses within the latency threshold (`good / valid`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Average CPU utilization across Kubernetes nodes.",
            whyWrong: "CPU can be 20% while a deadlocked DB pool fails 100% of user checkouts.",
          },
          {
            id: "c",
            text: "Number of lines of code deployed per week.",
            whyWrong: "Deployment count measures activity, not user reliability.",
          },
          {
            id: "d",
            text: "Total RAM installed on the load balancer.",
            whyWrong: "Hardware capacity is not a user-experience indicator.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Good SLIs measure outcomes directly experienced by callers at the service boundary.",
      },
      {
        id: "sre-q5",
        conceptTag: "release-freeze",
        question: "When an error budget hits `0%` mid-month, what does a healthy Error Budget policy prescribe?",
        options: [
          {
            id: "a",
            text: "Pause risky feature launches and prioritize reliability improvements (tests, rollbacks, resilience) until the budget recovers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Delete the monitoring dashboard so the team can deploy faster.",
            whyWrong: "Hiding telemetry invites catastrophic SLA breaches.",
          },
          {
            id: "c",
            text: "Lower the customer SLA retroactively.",
            whyWrong: "Contractual SLAs cannot be silently weakened mid-billing cycle.",
          },
          {
            id: "d",
            text: "Disable automated health checks.",
            whyWrong: "Disabling health checks degrades reliability further.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Error budgets create a shared, blameless engineering contract balancing speed and stability.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google SRE Production Services (Search, Gmail, Cloud)",
        scenario:
          "Defines per-service availability & latency SLIs/SLOs with multi-window burn-rate alerts and error-budget release policies.",
        whyItFits:
          "Eliminates subjective conflict between product velocity and operational stability.",
      },
      {
        system: "Stripe / AWS Managed Service SLAs vs Internal SLOs",
        scenario:
          "Publishes 99.9%–99.99% external SLAs while engineering teams track tighter internal 99.95%–99.995% SLOs.",
        whyItFits:
          "Protects customer trust and prevents SLA credit payouts via early error-budget intervention.",
      },
    ],
    tradeOffs: {
      pros: [
        "Aligns product and engineering teams around measurable user-facing reliability rather than gut feelings.",
        "Error budgets allow safe experimentation while healthy and automatic stabilization when reliability slips.",
      ],
      cons: [
        "Requires clean instrumentation (excluding invalid client errors/bots cleanly) and organizational buy-in to honor release freezes.",
        "Overly complex multi-tier SLIs confuse responders during high-stress outages.",
      ],
      useWhen:
        "Running any user-facing or partner-facing production service with ongoing deployments.",
      avoidWhen:
        "Setting internal SLO equal to external SLA, or alerting on raw CPU instead of user-facing SLIs.",
    },
    commonMisconceptions: [
      {
        misconception: "SLO and SLA are interchangeable terms.",
        reality: "SLOs are internal engineering targets with error budgets; SLAs are external legal contracts with penalties and must always be looser than SLOs.",
      },
      {
        misconception: "Aiming for 100% uptime is the gold standard of engineering.",
        reality: "100% leaves zero budget for deployments or upgrades and wastes massive resources chasing margins invisible to end users.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Simulates cumulative good/bad request ratios over an expanding window starting at `10,000` requests.",
        "Assumes all simulated requests represent valid SLI-eligible traffic (excluding malformed 4xx client abuse).",
      ],
      limitations: [
        "Models cumulative count-based budget rather than sliding 28-day time-window expiration or multi-window burn-rate alerting pairs (5m/1h + 6h/3d).",
        "Does not include latency-SLO error budget splits alongside availability SLIs.",
      ],
      disclaimer:
        "Educational SRE error-budget model; follow Google SRE Workbook guidelines for rolling-window and multi-burn-rate alert formulas.",
    },
    keyTakeaways: [
      "SLI = measured ratio (`good / valid`); SLO = internal reliability goal; SLA = external legal contract.",
      "Always set internal SLO stricter than external SLA so error-budget freezes protect customers before penalties occur.",
      "Error budgets (`1 - SLO`) turn speed-vs-reliability debates into objective engineering decisions.",
    ],
    glossaryTermIds: ["sli-slo-sla", "error-budget", "tail-latency"],
    references: [
      {
        id: "ref-google-sre-slo",
        title: "Google SRE Book — Chapter 4: Service Level Objectives",
        source: "Google (Beyer, Jones, Petoff, Murphy)",
        url: "https://sre.google/sre-book/service-level-objectives/",
        kind: "book",
        note: "Canonical definition of SLIs, SLOs, SLAs, and choosing reliability targets.",
      },
      {
        id: "ref-google-sre-workbook-alerting",
        title: "The Site Reliability Workbook — Chapter 5: Alerting on SLOs",
        source: "Google SRE",
        url: "https://sre.google/workbook/alerting-on-slos/",
        kind: "book",
        note: "Details error budget burn rates and multi-window alerting.",
      },
    ],
  },

  // =========================================================================
  // 84. Latency Percentiles
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-84-latency-percentiles",
    slug: "latency-percentiles",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 84,
    order: 4,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t11-83-sli-slo-and-sla"],
    tags: ["latency", "percentiles", "p99", "tail-at-scale", "histograms"],
    title: "Latency Percentiles",
    subtitle: "Computing p50/p95/p99 from real observations, averaging fallacies, and fan-out tail amplification",
    summary:
      "Generate 1,000 seeded request latency observations dynamically, watch `mean` and `p50` stay deceptively calm while `p99` explodes under parallel microservice fan-out, and learn why averaging percentiles is invalid.",
    learningObjectives: [
      "Compute `p50`, `p95`, `p99`, and `p99.9` from actual observed sample distributions rather than assuming symmetric Gaussian curves.",
      "Demonstrate mathematically and empirically why parallel microservice fan-out (`K` calls) amplifies tail-latency probability (`1 - (1 - p)^K`).",
      "Explain why averaging percentiles across servers is mathematically broken—and why HDR/DDSketch/Prometheus histograms must merge raw counts instead.",
    ],
    theorySections: [
      {
        id: "lp-why-averages-lie",
        heading: "Why Averages & Medians Hide User Pain (And Percentiles Matter)",
        summary:
          "Real latency distributions are heavily right-skewed and multimodal due to GC pauses, cache misses, and lock queues.",
        body: "Imagine 97% of requests complete in `16 ms` while 3% hit a `250 ms` GC pause or cache miss. The **mean** sits peacefully around `~23 ms` and **p50 (median)** stays at `16 ms`, making dashboards look green—yet **p99** is already `250+ ms`! Worse, in web apps where loading a single page issues **10–25 parallel API/shard calls** (`K` fan-out), the page waits for the **slowest** call (`max(call_1..call_K)`). With a `3%` per-call tail spike rate and `K=25`, the chance that *at least one* sub-call hits the tail jumps to `1 - 0.97^25 = 53.3%`—turning a 'rare 3% glitch' into a majority-of-users slowdown (*The Tail at Scale*, Dean & Barroso 2013).",
        keyPoints: [
          "All percentiles in this lab (`p50`, `p95`, `p99`, `p99.9`) are computed directly via NIST R-7 linear interpolation from 1,000 simulated observations—never hardcoded.",
          "Fan-out amplification: `P(at least one slow sub-call) = 1 - (1 - p_slow)^K`.",
          "Mitigate tail amplification with hedged requests, timeouts + fallbacks, and cutting unnecessary fan-out hops.",
        ],
      },
      {
        id: "lp-merging-and-coordinated-omission",
        heading: "Why You Cannot Average Percentiles & Coordinated Omission",
        summary:
          "Averaging p99 across 10 servers produces nonsense; merge histograms or sketches instead.",
        body: "A notorious telemetry mistake is calculating `p99` locally on 10 API pods and taking `AVG(p99)` in a dashboard! If Pod 1 receives 10 requests (`p99 = 500 ms`) and Pods 2–10 receive 10,000 requests (`p99 = 20 ms`), averaging produces `68 ms`—completely invalid! Percentiles are **non-additive**; you must aggregate **latency histograms** (Prometheus `histogram_quantile()` over cumulative `_bucket` counters) or mergeable quantile sketches (`DDSketch`, `HdrHistogram`). Also beware **Coordinated Omission** in load generators: if a benchmark pauses sending the next request until the previous slow request finishes, it under-samples outages dramatically.",
        keyPoints: [
          "Never average `p95`/`p99` across hosts or time windows; always merge bucketed counts or quantile sketches first.",
          "In open-loop load testing, schedule request arrivals independently of response completion to avoid Coordinated Omission.",
          "Track `p50` (typical UX), `p95`/`p99` (SLO tail), and `p99.9` (outlier stalls) together.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "latency-percentiles",
      stepLabels: [
        "Inspect K=1 observed distribution",
        "Sweep tail spike rate (1% -> 8%)",
        "Scale Parallel Fan-Out to K=10 or K=25",
        "Compare Mean/p50 vs p99 divergence",
      ],
      challengeTargetSummary:
        "Increase Parallel Fan-Out Calls to K >= 10 (with >= 3% tail spike rate) and observe computed p99 shooting past 180 ms.",
      challengeValidationKey: "latency-fanout-amplification",
    },
    guidedSteps: [
      {
        id: "lp-step-1",
        title: "Inspect Single-Call Distribution (K=1)",
        instruction:
          "Examine the 1,000 seeded latency observations at `K=1` and `3%` tail spike rate.",
        recommendedAction: "Compare `Mean`, `p50`, `p95`, and `p99` in the KPI cards.",
        observationPrompt:
          "`p50` stays near ~16 ms and `Mean` looks calm (~25 ms), even though `p99` reaches ~300+ ms due to the 3% tail.",
      },
      {
        id: "lp-step-2",
        title: "Amplify Tail Latency via Parallel Fan-Out (K=10 / K=25)",
        instruction:
          "Click `K=10` and `K=25` while keeping `3%` tail spike rate.",
        recommendedAction: "Click `K=10` (or `K=25`) and watch the histogram bars shift right.",
        observationPrompt:
          "Notice `Fan-Out Tail Hit %` jumps to ~26% at `K=10` and ~53% at `K=25`, pulling `p95` and `p99` massively upward!",
      },
    ],
    experiments: [
      {
        id: "lp-exp-tail-sweep",
        title: "Why Even a 1% Tail Becomes Common at K=25",
        hypothesis:
          "Lowering per-call tail spike rate to `1%` at `K=25` still gives `1 - 0.99^25 ≈ 22.2%` chance of hitting a slow call, keeping `p95`/`p99` elevated.",
        controlsToAdjust: ["K -> 25", "Tail Spike Rate -> 1%"],
        expectedObservation:
          "`Fan-Out Tail Hit %` reads `22.2%`, meaning over 1 in 5 fan-out requests hits a tail spike.",
        takeaway:
          "In wide fan-out architectures, you must crush `p99.9` at every leaf service to protect `p95` at the aggregator.",
      },
      {
        id: "lp-exp-median-vs-p99",
        title: "Median Insensitivity to 3% Tail Spikes",
        hypothesis:
          "At `K=1`, raising tail spike rate from `1%` to `8%` changes `p50` by only ~1 ms while jumping `p95` and `p99` dramatically.",
        controlsToAdjust: ["K -> 1", "Compare Tail Spike Rate 1% vs 8%"],
        expectedObservation:
          "`p50` stays anchored in the `0–20ms` bucket while `p95` leaps into the `150–350ms` tail.",
        takeaway:
          "Monitoring only `p50` or average latency leaves teams blind to severe tail regressions affecting real users.",
      },
    ],
    failureScenarios: [
      {
        id: "lp-fail-avg-p99",
        title: "Broken Capacity Decisions from Averaging Pre-Computed p99s",
        trigger: "Dashboard runs `AVG(pod_p99)` across 50 Kubernetes pods with skewed traffic.",
        impact: "Masks hot-shard tail explosions (`1500 ms` on busy shard) behind 49 lightly loaded pods.",
        mitigation: "Export cumulative latency histogram buckets (`le=...`) and compute global `histogram_quantile(0.99, sum by (le) (rate(...)))`.",
      },
      {
        id: "lp-fail-coordinated-omission",
        title: "Coordinated Omission Hiding GC Stalls in Load Benchmarks",
        trigger: "Closed-loop benchmark waits for each request to finish before sending the next.",
        impact: "When the server freezes for 2 seconds, the benchmark sends 0 requests during the stall and underreports `p99` dramatically.",
        mitigation: "Use open-loop constant-rate arrival schedules (`wrk2`, `k6 constant-arrival-rate`) that measure intended-send-time latency.",
      },
    ],
    challenge: {
      id: "lp-challenge",
      title: "Prove Fan-Out Tail Latency Amplification",
      prompt:
        "Configure `K >= 10` parallel fan-out calls with `>= 3%` per-call tail spike rate so computed `p99` exceeds `180 ms`.",
      hints: [
        "Click `K=10` or `K=25` while keeping `3%` (or `8%`) tail spike rate selected.",
      ],
      successMessage:
        "Tail amplification verified! Observed percentiles from 1,000 runs proved how parallel fan-out magnifies leaf tail spikes.",
    },
    nodeExplanations: [
      {
        nodeId: "sample-generator",
        label: "Seeded Observation Generator",
        role: "Draws 1,000 deterministic `max(K calls)` latencies using `SeededPRNG` log-normal baseline + exponential tail spikes.",
        healthyBehavior: "Tightly clustered in `0–20ms` and `20–50ms` buckets when `K=1`.",
        failureMode: "Mass shifts into `150–350ms+` buckets as parallel fan-out `K` grows.",
        tuningTip: "Use hedged requests (send backup read after `p95` wait if idempotent) to slice fan-out `p99` sharply.",
      },
      {
        nodeId: "percentile-calc",
        label: "NIST R-7 Percentile Calculator",
        role: "Sorts the 1,000 observed samples and computes exact `p50`, `p95`, `p99`, and `p99.9`.",
        healthyBehavior: "Reflects true non-Gaussian bimodal skew without hardcoding numbers.",
        failureMode: "Never replace raw sample/histogram aggregation with averages of averages.",
        tuningTip: "In production, use Prometheus native histograms or `DDSketch` for bounded-error mergeable quantiles.",
      },
    ],
    quiz: [
      {
        id: "lp-q1",
        conceptTag: "averaging-fallacy",
        question: "Why is `AVG(p99)` across 20 microservices pods mathematically invalid?",
        options: [
          {
            id: "a",
            text: "Percentiles are non-additive rank statistics; you must merge raw histogram bucket counts or quantile sketches (`DDSketch`) first, then take the 99th percentile.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because `p99` is always equal to `p50` on Linux.",
            whyWrong: "In skewed distributions, `p99` is often 5x–50x higher than `p50`.",
          },
          {
            id: "c",
            text: "Because division by 20 causes integer overflow.",
            whyWrong: "The error is statistical invalidity, not arithmetic overflow.",
          },
          {
            id: "d",
            text: "Because Prometheus forbids `p99`.",
            whyWrong: "Prometheus computes valid cluster-wide quantiles via `histogram_quantile` over summed `_bucket` series.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Summing cumulative histogram buckets preserves exact fleet weight before interpolating the 99th percentile.",
      },
      {
        id: "lp-q2",
        conceptTag: "fan-out-math",
        question: "A user request makes `20` parallel backend RPCs, and each RPC independently has a `2%` chance of taking > 300 ms. Roughly what fraction of user requests exceed 300 ms?",
        options: [
          {
            id: "a",
            text: "`1 - (0.98)^20 ≈ 33.2%` — roughly one-third of all user requests!",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`2%` — parallel calls never affect end-to-end tail rate.",
            whyWrong: "Waiting for *all* 20 responses means the *slowest* of 20 dictates user latency.",
          },
          {
            id: "c",
            text: "`0.1%` — parallel calls average each other out.",
            whyWrong: "Latency takes `max()`, not `mean()`, across parallel sub-calls.",
          },
          {
            id: "d",
            text: "`100%` automatically.",
            whyWrong: "With 20 calls at 2%, `(0.98)^20 ≈ 66.8%` stay fast.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Dean & Barroso's classic *Tail at Scale* result explains why tail latency dominates distributed fan-out systems.",
      },
      {
        id: "lp-q3",
        conceptTag: "coordinated-omission",
        question: "What is 'Coordinated Omission' in latency benchmarking?",
        options: [
          {
            id: "a",
            text: "A closed-loop load generator waits for slow responses before sending the next request, under-sampling pauses and making `p99` look artificially rosy.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "When two Raft nodes omit sending heartbeats.",
            whyWrong: "Coordinated omission is a latency measurement methodology flaw, not Raft.",
          },
          {
            id: "c",
            text: "Dropping `404` responses from HTTP logs.",
            whyWrong: "Filtering 404s is normal log configuration.",
          },
          {
            id: "d",
            text: "Compressing JSON payloads with Brotli.",
            whyWrong: "Compression is unrelated to measurement scheduling.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always benchmark tail latency with open-loop arrival schedules measuring service time + queue wait from intended start time.",
      },
      {
        id: "lp-q4",
        conceptTag: "hedged-requests",
        question: "How do large distributed storage systems (like Bigtable/Dynamo-style readers) mitigate rare `p99` tail spikes on idempotent reads?",
        options: [
          {
            id: "a",
            text: "Hedged requests: if the first replica hasn't answered after the expected `p95` delay, issue a duplicate read to a second replica and use whichever returns first.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sending `100` duplicate writes for every payment charge.",
            whyWrong: "Hedged requests are ONLY for safe idempotent reads and are capped cleanly (e.g., after `p95`) to avoid doubling load.",
          },
          {
            id: "c",
            text: "Deleting the histogram buckets above 50 ms.",
            whyWrong: "Hiding slow buckets doesn't speed up real requests.",
          },
          {
            id: "d",
            text: "Switching to `Single-Node RAM` sessions.",
            whyWrong: "Unrelated to tail read hedging.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Deferring the hedge until `p95` adds at most ~5% extra read traffic while cutting `p99.9` tail latency drastically.",
      },
      {
        id: "lp-q5",
        conceptTag: "mean-vs-p99",
        question: "Why can an average (`mean`) latency metric look completely healthy while 1% of high-value checkout customers wait 2+ seconds?",
        options: [
          {
            id: "a",
            text: "99% of fast 15 ms responses dominate the arithmetic mean, completely diluting the 1% 2,000 ms outliers (`mean ≈ 35 ms`, `p99 >= 2,000 ms`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Arithmetic means ignore values larger than 100 ms.",
            whyWrong: "Means include outliers, just diluted 99-to-1.",
          },
          {
            id: "c",
            text: "`p99` always equals half of the mean.",
            whyWrong: "`p99 >= p50` always, and for right-skewed latency `p99 >> mean`.",
          },
          {
            id: "d",
            text: "Browsers round all responses down to `15 ms`.",
            whyWrong: "Users experience the real 2-second wait.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Percentiles capture the true experience of your slowest 5% (`p95`) and 1% (`p99`) requests without dilution.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Google Search Fan-Out & *The Tail at Scale*",
        scenario:
          "Queries fan out across hundreds of index shards where waiting for the slowest shard dictates total query latency.",
        whyItFits:
          "Uses hedged requests, tied requests, and canary timeouts based on observed `p95`/`p99` histograms.",
      },
      {
        system: "Datadog DDSketch & Prometheus Native Histograms",
        scenario:
          "Aggregates distributed service latency sketches cleanly across Kubernetes fleets with bounded relative error.",
        whyItFits:
          "Produces mathematically valid cluster-wide `p99` metrics without storing raw per-request sample arrays.",
      },
    ],
    tradeOffs: {
      pros: [
        "Accurately captures real user-facing tail latency (`p95`/`p99`/`p99.9`) masked by averages.",
        "Mergeable histograms/sketches enable valid fleet-wide percentile aggregation across distributed pods.",
      ],
      cons: [
        "Too many fixed histogram buckets inflate TSDB cardinality (`series × buckets`); sketches/native histograms help mitigate this.",
        "Taming `p99.9` often requires architectural hedges, circuit breakers, or cutting fan-out depth.",
      ],
      useWhen:
        "Measuring API SLOs, database query latency, and microservice fan-out paths.",
      avoidWhen:
        "Never average pre-computed percentiles across nodes or rely solely on `mean`/`p50` for SLOs.",
    },
    commonMisconceptions: [
      {
        misconception: "If average latency is 25 ms, users aren't seeing slow requests.",
        reality: "Heavy-tailed bimodal latencies can keep `mean=25 ms` while `p99` exceeds 300+ ms, especially under parallel fan-out.",
      },
      {
        misconception: "Taking the average of each server's `p99` gives the fleet's `p99`.",
        reality: "Percentiles cannot be averaged—you must merge bucketed histograms or quantile sketches before computing `p99`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Computes exact NIST R-7 percentiles from 1,000 deterministic `SeededPRNG` observations (`logNormal(16, 0.3)` + `exponential` tail spikes).",
        "Models independent parallel sub-call latencies (`max(K calls)`) rather than correlated shared-DB contention across those `K` calls.",
      ],
      limitations: [
        "Does not simulate `HdrHistogram` / `DDSketch` compression error bounds or open-loop vs closed-loop load-generator divergence.",
        "Models synthetic request batches of 1,000 observations per parameter change rather than streaming continuous time windows.",
      ],
      disclaimer:
        "Educational latency-distribution simulator; percentiles are computed directly from generated observations, never fabricated constants.",
    },
    keyTakeaways: [
      "Compute percentiles from actual observations or mergeable histograms—never average pre-computed percentiles.",
      "Parallel fan-out multiplies tail probability (`1 - (1 - p)^K`), making leaf `p99.9` critical.",
      "Use open-loop load testing to avoid Coordinated Omission hiding server stalls.",
    ],
    glossaryTermIds: ["tail-latency", "sli-slo-sla", "observability-pillars"],
    references: [
      {
        id: "ref-dean-barroso-2013",
        title: "The Tail at Scale",
        source: "Jeffrey Dean & Luiz André Barroso — Communications of the ACM (2013)",
        url: "https://research.google/pubs/the-tail-at-scale/",
        kind: "paper",
        note: "Foundational paper explaining fan-out tail amplification, hedged requests, and tail-tolerant architectures.",
      },
      {
        id: "ref-prom-histograms",
        title: "Prometheus Documentation: Histograms and Summaries",
        source: "Prometheus / CNCF",
        url: "https://prometheus.io/docs/practices/histograms/",
        kind: "documentation",
        note: "Explains why cumulative histogram buckets aggregate cleanly across servers while summaries/quantiles cannot be averaged.",
      },
    ],
  },

  // =========================================================================
  // 85. Docker and Container Architecture
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-85-docker-and-container-architecture",
    slug: "docker-and-container-architecture",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 85,
    order: 5,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t2-10-horizontal-scaling"],
    tags: ["docker", "containers", "oci-image", "namespaces", "cgroups"],
    title: "Docker and Container Architecture",
    subtitle: "Distinguishing registries, OCI images, container runtimes, and kernel isolation",
    summary:
      "Pull an immutable OCI image from a registry, spawn multiple containers sharing read-only OverlayFS layers on one host kernel, and trigger a cgroup OOMKill to see isolated failure containment.",
    learningObjectives: [
      "Clearly distinguish Container Registries, OCI Images (read-only layers), Container Runtimes (`containerd`/`runc`), and Running Containers.",
      "Explain how Linux Namespaces (visibility isolation) and Control Groups / cgroups (CPU/memory resource limits) replace full guest OS virtualization.",
      "Demonstrate how OverlayFS shares read-only lower layers across containers while isolating each container's thin writable upper layer and cgroup memory ceiling.",
    ],
    theorySections: [
      {
        id: "docker-four-concepts",
        heading: "Registry vs. OCI Image vs. Container Runtime vs. Container",
        summary:
          "A container is NOT a lightweight VM—it is an isolated Linux process sharing the host kernel.",
        body: "Engineering precision starts by separating four terms often conflated: (1) A **Container Registry** (Docker Hub, ECR, GHCR) is an HTTP/OCI blob & manifest distribution service storing content-addressed layers (`sha256:...`). (2) An **OCI Image** is an immutable, tar-layered filesystem + JSON config (`ENTRYPOINT`, `ENV`) cached locally. (3) A **Container Runtime** consists of a high-level daemon (`containerd`) that pulls images and delegates to an OCI low-level runtime (`runc`) to invoke Linux kernel syscalls (`clone`, `unshare`, `pivot_root`). (4) A **Container** is a live running host process with its own thin writable OverlayFS upper layer.",
        keyPoints: [
          "Ten containers spawned from an 84 MB image do NOT copy 840 MB on disk—they share the 84 MB read-only lower layers!",
          "Containers start in tens of milliseconds because no guest BIOS/hypervisor/OS kernel needs to boot.",
          "Because containers share the host Linux kernel, a kernel panic or container-escape kernel CVE affects the host unless isolated via gVisor/Firecracker microVMs.",
        ],
      },
      {
        id: "docker-namespaces-cgroups",
        heading: "Namespaces (Isolation) & Cgroups (Resource Ceilings)",
        summary:
          "Namespaces hide what a container can *see*; cgroups cap how much CPU/RAM it can *consume*.",
        body: "Two Linux kernel features make containers work: **Namespaces** (`pid`, `net`, `mnt`, `ipc`, `uts`, `user`) give each container its own process tree (`PID 1`), network interface, and mount root so `ctr-1` cannot inspect `ctr-2`'s processes. **Control Groups (cgroups v2)** enforce strict hardware quotas (`memory.max`, `cpu.max`). If a memory leak pushes `ctr-1` above its 256 MB `memory.max`, the Linux cgroup OOM killer terminates **only `ctr-1`** (`Exit 137 / OOMKilled`) while keeping sibling containers and the host OS safe.",
        keyPoints: [
          "Without cgroup memory limits, one leaking container can exhaust host RAM and trigger host-wide OOM kills across healthy neighbors.",
          "Container writable layers are ephemeral—persist database state on external volumes/storage rather than inside container layers.",
          "Use multi-stage `Dockerfile` builds and minimal distroless/alpine base images to shrink registry pull latency and CVE attack surface.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "docker-containers",
      stepLabels: [
        "Pull immutable OCI image from Registry",
        "Spawn multiple containers sharing read-only layers",
        "Inspect PID namespaces & OverlayFS storage",
        "Trigger isolated cgroup OOMKill (Exit 137)",
      ],
      challengeTargetSummary:
        "Spawn at least 2 containers from the cached OCI image and trigger an isolated OOMKilled exit on one container while keeping a sibling Running.",
      challengeValidationKey: "docker-cgroup-isolation",
    },
    guidedSteps: [
      {
        id: "doc-step-1",
        title: "Pull OCI Image & Spawn Two Containers",
        instruction:
          "Click `1. Pull Image from Registry`, then click `2. Spawn Container (256MB cgroup)` twice.",
        recommendedAction: "Pull image and spawn `ctr-2` and `ctr-3`.",
        observationPrompt:
          "Notice `Total host disk` grows only by `2 MB` writable layer per container because the `84 MB` image layers are shared!",
      },
      {
        id: "doc-step-2",
        title: "Trigger Isolated Cgroup OOMKill",
        instruction:
          "Click `Trigger +220MB Memory Leak` on one container while leaving the sibling untouched.",
        recommendedAction: "Trigger the memory leak on the first container.",
        observationPrompt:
          "That container hits `oom_killed` (`256/256 MB`, Exit 137) while the sibling stays `running` safely.",
      },
    ],
    experiments: [
      {
        id: "doc-exp-shared-layers",
        title: "OverlayFS Storage Efficiency Across Replicas",
        hypothesis:
          "Spawning 4 containers from the same 84 MB image consumes ~92 MB total disk (`84 + 4*2`) rather than `4 * 84 = 336 MB`.",
        controlsToAdjust: ["Reset", "Spawn Container x4", "Check Total host disk"],
        expectedObservation:
          "Host image storage stays compact because immutable lower layers are mounted read-only and shared.",
        takeaway:
          "Base-image layer caching speeds up Kubernetes node scale-out dramatically when common layers already exist on host disk.",
      },
      {
        id: "doc-exp-auto-pull",
        title: "Runtime Pull-Through Caching",
        hypothesis:
          "Spawning a container before explicitly clicking Pull triggers `containerd` to fetch missing layers from the registry first.",
        controlsToAdjust: ["Reset", "Click 2. Spawn Container directly"],
        expectedObservation:
          "Event log shows image pull followed immediately by `runc` namespace creation.",
        takeaway:
          "Keep images small so cold autoscaling pulls don't blow pod startup budgets.",
      },
    ],
    failureScenarios: [
      {
        id: "doc-fail-missing-cgroup-limit",
        title: "Unbounded Container Memory Crashing Neighboring Services",
        trigger: "Container launched without `-m` / `resources.limits.memory` runs a runaway heap allocation.",
        impact: "Host Linux kernel hits global memory exhaustion and OOM-kills critical system daemons or sibling databases.",
        mitigation: "Always set explicit cgroup memory/CPU limits and pair runtime limits with JVM/Node heap caps (`-XX:MaxRAMPercentage`).",
      },
      {
        id: "doc-fail-ephemeral-write-loss",
        title: "Data Loss from Writing Stateful Files to Container Writable Layer",
        trigger: "App writes uploads or SQLite data inside `/app/data` without mounting a persistent volume; container restarts after OOMKill.",
        impact: "Thin writable OverlayFS upper layer is destroyed on container recreation, erasing all data.",
        mitigation: "Keep containers stateless and mount external volumes or object storage for durable state.",
      },
    ],
    challenge: {
      id: "doc-challenge",
      title: "Prove Shared Image Layers & Cgroup OOM Isolation",
      prompt:
        "Spawn at least 2 containers from the shared image, then trigger an isolated `oom_killed` exit on one container while keeping at least 1 sibling `running`.",
      hints: [
        "Click `2. Spawn Container (256MB cgroup)` twice.",
        "Click `Trigger +220MB Memory Leak` on just one container.",
      ],
      successMessage:
        "Container isolation verified! OverlayFS shared read-only layers and cgroups contained the OOM failure cleanly.",
    },
    nodeExplanations: [
      {
        nodeId: "oci-registry",
        label: "OCI Registry & Image Layers",
        role: "Stores content-addressed read-only layers pulled once per host by `containerd`.",
        healthyBehavior: "Shares immutable layers across any number of running containers.",
        failureMode: "Bloated 2 GB images slow cold autoscaling and registry egress.",
        tuningTip: "Order `Dockerfile` instructions from least-frequently changed (OS/deps) to most-frequently changed (app code) for layer cache hits.",
      },
      {
        nodeId: "container-runtime",
        label: "Runtime (`containerd` + `runc`)",
        role: "Configures Linux Namespaces and cgroups v2 around each container process.",
        healthyBehavior: "Starts isolated processes in milliseconds and kills only OOM-breaching containers.",
        failureMode: "Shared host kernel means multi-tenant untrusted code needs stronger sandboxing (gVisor / Firecracker).",
        tuningTip: "Run containers as non-root (`USER 1000`) and drop unnecessary Linux capabilities (`--cap-drop=ALL`).",
      },
    ],
    quiz: [
      {
        id: "doc-q1",
        conceptTag: "image-vs-container",
        question: "What is the exact relationship between an OCI Docker Image and a Running Container?",
        options: [
          {
            id: "a",
            text: "An image is an immutable read-only layered template; a container is a live host process running from that image with a thin writable OverlayFS layer, namespaces, and cgroups.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Every container boots its own independent Linux kernel inside hardware virtualization.",
            whyWrong: "Containers share the host OS kernel (unlike VMs).",
          },
          {
            id: "c",
            text: "A container registry runs live production traffic directly inside tar files.",
            whyWrong: "Registries only store and distribute image blobs/manifests.",
          },
          {
            id: "d",
            text: "Images are deleted as soon as one container starts.",
            whyWrong: "Immutable image layers remain cached and shared across many containers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Separating immutable images from ephemeral live containers enables fast reproducible deployments and layer sharing.",
      },
      {
        id: "doc-q2",
        conceptTag: "namespaces-vs-cgroups",
        question: "Which Linux kernel mechanism limits a container's maximum RAM to 256 MB vs hiding the host's other process IDs?",
        options: [
          {
            id: "a",
            text: "**cgroups** enforce CPU/RAM limits (`OOMKill` at 256 MB), while **Namespaces** (`pid`, `net`, `mnt`) isolate resource visibility.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Namespaces enforce RAM limits while cgroups encrypt DNS.",
            whyWrong: "That reverses cgroups/namespaces and misstates DNS.",
          },
          {
            id: "c",
            text: "OverlayFS enforces CPU limits.",
            whyWrong: "OverlayFS is a union filesystem for layered files, not CPU scheduling.",
          },
          {
            id: "d",
            text: "Both are handled inside JavaScript `localStorage`.",
            whyWrong: "Containers rely on Linux kernel primitives.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Namespaces = isolation of what a process sees; cgroups = metering and capping what a process uses.",
      },
      {
        id: "doc-q3",
        conceptTag: "runtime-stack",
        question: "In modern container engines (Docker / Kubernetes), what are the distinct roles of `containerd` and `runc`?",
        options: [
          {
            id: "a",
            text: "`containerd` manages image pulls, snapshots, and container lifecycle; `runc` is the low-level OCI runtime that invokes kernel namespace/cgroup syscalls to spawn the container process.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`runc` is a SQL database while `containerd` is a CSS bundler.",
            whyWrong: "Both are container runtime components.",
          },
          {
            id: "c",
            text: "`containerd` runs inside the browser.",
            whyWrong: "`containerd` is a host OS daemon.",
          },
          {
            id: "d",
            text: "They replace TCP/IP with shared memory.",
            whyWrong: "Networking uses Linux `net` namespaces and veth pairs.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Kubernetes talks to `containerd` via CRI (Container Runtime Interface), which delegates OCI spawning to `runc` (or `kata`/`gVisor`).",
      },
      {
        id: "doc-q4",
        conceptTag: "shared-kernel-security",
        question: "Why do multi-tenant serverless platforms (like AWS Lambda / Fly.io) often use Firecracker microVMs or gVisor instead of bare `runc` containers for untrusted user code?",
        options: [
          {
            id: "a",
            text: "Standard `runc` containers share the host Linux kernel directly; microVMs or user-space kernels reduce blast radius from kernel-exploit escapes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because `runc` containers cannot run Python or Node.js.",
            whyWrong: "`runc` runs any Linux binary; the motivation is multi-tenant kernel isolation.",
          },
          {
            id: "c",
            text: "Because microVMs share zero memory with guests and take 10 minutes to boot.",
            whyWrong: "Firecracker microVMs boot in ~125 ms specifically for fast serverless isolation.",
          },
          {
            id: "d",
            text: "Because Docker images cannot be stored in registries.",
            whyWrong: "Firecracker/gVisor platforms still consume standard OCI images.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strong multi-tenant untrusted execution adds hardware virtualization (microVMs) or syscall interception (gVisor) beyond namespaces/cgroups.",
      },
      {
        id: "doc-q5",
        conceptTag: "exit-137",
        question: "When Kubernetes reports a Pod exited with code `137` (`OOMKilled`), what actually happened?",
        options: [
          {
            id: "a",
            text: "The container's memory usage breached its cgroup `memory.max` limit, causing the Linux kernel to send `SIGKILL` (`128 + 9 = 137`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The Docker Registry deleted the image mid-request.",
            whyWrong: "Running containers use local cached layers; Exit 137 (`SIGKILL`) is cgroup OOM termination.",
          },
          {
            id: "c",
            text: "The app returned HTTP `200 OK` gracefully.",
            whyWrong: "Exit 0 is clean exit; 137 is abrupt `SIGKILL`.",
          },
          {
            id: "d",
            text: "The CPU clock speed doubled.",
            whyWrong: "Exit 137 signals memory-limit termination (`SIGKILL`).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Unix exit code `128 + signal_number(9 = SIGKILL) = 137` indicates cgroup OOM enforcement or forced kill.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloud-Native Microservices (Docker + AWS ECR + containerd)",
        scenario:
          "Builds immutable OCI images once in CI, pushes signed digests to ECR, and deploys identically across dev, staging, and production.",
        whyItFits:
          "Eliminates 'works on my machine' dependency drift while booting replicas in sub-second times.",
      },
      {
        system: "AWS Firecracker & gVisor Sandboxed Containers",
        scenario:
          "Packages workloads as standard OCI images while swapping `runc` for microVM/user-space kernel isolation in multi-tenant clouds.",
        whyItFits:
          "Preserves OCI developer ergonomics with hardware-grade tenant kernel boundaries.",
      },
    ],
    tradeOffs: {
      pros: [
        "Millisecond startup, high packing density, and immutable reproducible runtime environments via OCI images.",
        "OverlayFS shares base layers across containers while cgroups + namespaces contain noisy resource leaks.",
      ],
      cons: [
        "Shared host kernel weakens isolation against kernel exploits compared to full VMs/microVMs for untrusted multi-tenant code.",
        "Ephemeral writable layers lose state on crash/restart unless backed by external persistent storage.",
      ],
      useWhen:
        "Packaging and isolating trusted or internal microservices, CI runners, and horizontally scalable stateless workloads.",
      avoidWhen:
        "Executing arbitrary untrusted third-party code without microVM (`Firecracker`/`Kata`) or gVisor sandboxing.",
    },
    commonMisconceptions: [
      {
        misconception: "Docker containers are mini Virtual Machines with their own OS kernel.",
        reality: "Containers are isolated Linux processes sharing the host kernel via namespaces and cgroups.",
      },
      {
        misconception: "Spawning 10 containers from a 100 MB image uses 1 GB of disk for the image.",
        reality: "OverlayFS shares the 100 MB read-only lower layers across all 10 containers; only tiny per-container writable deltas are added.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models an 84 MB shared read-only OCI image with 2 MB per-container writable OverlayFS layers and 256 MB cgroup memory ceilings.",
        "Assumes Linux host kernel semantics (`containerd` + `runc`).",
      ],
      limitations: [
        "Does not simulate CPU CFS quota throttling, network `veth` bridge routing, or multi-stage layer diffing.",
        "Uses a single-host memory pool model without swap or page-cache accounting nuances.",
      ],
      disclaimer:
        "Educational container-architecture model; production hosts enforce non-root users, seccomp/AppArmor profiles, and explicit cgroup limits.",
    },
    keyTakeaways: [
      "Registries store images; OCI Images are immutable layers; Runtimes (`containerd`/`runc`) spawn isolated Containers.",
      "Namespaces isolate visibility (`pid`, `net`, `mnt`); cgroups enforce resource limits (`memory.max`, `OOMKill`).",
      "Containers share the host kernel and lose ephemeral writable layers on restart—externalize durable state.",
    ],
    glossaryTermIds: ["oci-image", "kubernetes-control-plane"],
    references: [
      {
        id: "ref-docker-overview",
        title: "Docker Documentation: Docker Architecture & OverlayFS Storage",
        source: "Docker, Inc.",
        url: "https://docs.docker.com/get-started/docker-overview/",
        kind: "documentation",
        note: "Explains Docker daemon/containerd/runc, registries, images, containers, and union filesystems.",
      },
      {
        id: "ref-oci-spec",
        title: "Open Container Initiative (OCI) Image & Runtime Specifications",
        source: "Linux Foundation / OCI",
        url: "https://opencontainers.org/",
        kind: "spec",
        note: "Vendor-neutral standards defining OCI image manifests, layers, and container runtime lifecycle.",
      },
    ],
  },

  // =========================================================================
  // 86. Kubernetes Architecture
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-86-kubernetes-architecture",
    slug: "kubernetes-architecture",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 86,
    order: 6,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t11-85-docker-and-container-architecture", "t9-66-raft-consensus"],
    tags: ["kubernetes", "control-plane", "etcd", "kubelet", "reconciliation"],
    title: "Kubernetes Architecture",
    subtitle: "Control plane vs worker nodes, declarative reconciliation, and failure-domain boundaries",
    summary:
      "Operate a Kubernetes cluster interactively: separate Control Plane components (`apiserver`, `etcd`, `scheduler`, `controller-manager`) from Worker Nodes (`kubelet`, `kube-proxy`, Pods), crash a worker to watch auto-rescheduling, and verify data-plane survival during a control-plane outage.",
    learningObjectives: [
      "Distinguish Control Plane components (`kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`) from Worker Node agents (`kubelet`, `kube-proxy`, container runtime) and Workloads (`Pod`, `Deployment`, `Service`).",
      "Explain Kubernetes' declarative level-triggered reconciliation loop (`desired state` in `etcd` -> `actual state` on workers).",
      "Demonstrate what breaks—and what keeps working—during a Control Plane outage vs. a Worker Node crash.",
    ],
    theorySections: [
      {
        id: "k8s-planes-and-components",
        heading: "Control Plane vs. Worker Nodes vs. Workloads",
        summary:
          "Control Plane manages cluster state and scheduling; Worker Nodes run Pods and forward data-plane traffic.",
        body: "A Kubernetes cluster cleanly separates three layers: (1) **Control Plane**: `kube-apiserver` (sole gateway validating & serving cluster state), `etcd` (Raft-backed distributed KV store holding all cluster objects), `kube-scheduler` (binds unscheduled Pods to feasible Worker Nodes), and `kube-controller-manager` (runs reconciliation loops like ensuring `Deployment` replica counts match). (2) **Worker Nodes**: `kubelet` (node agent watching `apiserver` and instructing `containerd` to run Pods), `kube-proxy` (maintains iptables/IPVS rules for `Service` virtual IPs), and the container runtime. (3) **Workloads**: `Pod` (smallest deployable unit of co-located containers), `ReplicaSet`/`Deployment` (declarative replica/rollout management), and `Service` (stable virtual endpoint).",
        keyPoints: [
          "Only `kube-apiserver` talks directly to `etcd`—controllers, schedulers, and `kubelet` all communicate through `apiserver`.",
          "Because `etcd` uses Raft consensus, run 3 or 5 Control Plane nodes across availability zones for HA.",
          "Pods are ephemeral with changing IPs; `Service` objects track healthy Pod endpoints dynamically.",
        ],
      },
      {
        id: "k8s-reconciliation-failures",
        heading: "Declarative Reconciliation & Plane Failure Isolation",
        summary:
          "Separating Control Plane from Data Plane keeps running services online even when `apiserver` goes down temporarily.",
        body: "Unlike imperative scripts ('run container X on host Y'), Kubernetes uses **declarative reconciliation**: you declare `replicas: 4` in `etcd`, and controllers continuously compare desired vs actual state. If `worker-1` crashes, `controller-manager` detects lost Pods and `scheduler` schedules replacements onto `worker-2`. Crucially, if the **Control Plane** goes down temporarily, **existing Running Pods and `kube-proxy` routes on healthy Worker Nodes KEEP serving production traffic normally!** Only control-plane operations (scaling to 4 replicas, rolling deploys, rescheduling crashed Pods) pause until `apiserver` and `etcd` recover.",
        keyPoints: [
          "Control Plane outage = degraded *management/scaling*, NOT immediate data-plane downtime.",
          "Worker Node crash with healthy Control Plane = automatic Pod rescheduling onto surviving capacity (assuming spare CPU/RAM).",
          "Overloading `etcd` with huge secrets/configmaps or unpaginated controller list watches degrades the whole Control Plane.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "kubernetes-architecture",
      stepLabels: [
        "Inspect Control Plane, Workers & 3 Running Pods",
        "Kill Control Plane & verify Data Plane stays live",
        "Attempt scale to 4 while Control Plane is down",
        "Recover Control Plane to trigger reconciliation",
      ],
      challengeTargetSummary:
        "Kill Control Plane to verify Data Plane continues serving, attempt scaling to Replicas=4, then recover Control Plane so 4/4 Pods run.",
      challengeValidationKey: "k8s-control-vs-data-plane",
    },
    guidedSteps: [
      {
        id: "k8s-step-1",
        title: "Verify Control Plane & Worker Baseline",
        instruction:
          "Inspect the Control Plane (`apiserver`, `etcd`, `scheduler`, `controller-manager`) and `worker-1`/`worker-2` holding 3 Running Pods.",
        recommendedAction: "Review component placements and Pod badges.",
        observationPrompt: "`Desired vs Running Pods` shows `3/3` and `Data Plane Traffic: SERVING NORMALLY`.",
      },
      {
        id: "k8s-step-2",
        title: "Simulate Control Plane Outage",
        instruction:
          "Click `Kill Control Plane`, then click `Replicas=4` while the Control Plane is down.",
        recommendedAction: "Kill Control Plane and click `Replicas=4`.",
        observationPrompt:
          "Existing Pods keep serving traffic (`SERVING NORMALLY`), while scaling to 4 pauses because `apiserver`/`etcd` are unreachable.",
      },
      {
        id: "k8s-step-3",
        title: "Recover Control Plane & Watch Automatic Reconciliation",
        instruction: "Click `Recover Control Plane` to resume controller reconciliation.",
        recommendedAction: "Click `Recover Control Plane`.",
        observationPrompt:
          "Controllers immediately reconcile desired state (`4`) against actual (`3`) and schedule `api-pod-4` (`4/4 Running`).",
      },
    ],
    experiments: [
      {
        id: "k8s-exp-worker-failover",
        title: "Automatic Pod Rescheduling on Worker Node Crash",
        hypothesis:
          "Crashing `worker-1` while Control Plane is healthy causes `controller-manager` and `scheduler` to recreate lost Pods onto `worker-2`.",
        controlsToAdjust: ["Reset", "Click Crash Worker Node on worker-1"],
        expectedObservation:
          "All 3 desired Pods converge onto `worker-2` cleanly without operator intervention.",
        takeaway:
          "Declarative controllers self-heal worker hardware failures automatically as long as surviving nodes have headroom.",
      },
      {
        id: "k8s-exp-double-worker-loss",
        title: "Pending Pods When All Workers Are Down",
        hypothesis:
          "Crashing both `worker-1` and `worker-2` leaves Control Plane unable to place Pods, placing them in `Pending` state.",
        controlsToAdjust: ["Crash worker-1", "Crash worker-2"],
        expectedObservation:
          "Pods switch to `Pending` until a worker node recovers.",
        takeaway:
          "`Pending` usually signals insufficient cluster compute/schedulable workers rather than application code crashes.",
      },
    ],
    failureScenarios: [
      {
        id: "k8s-fail-etcd-quorum-loss",
        title: "etcd Quorum Loss Freezing Cluster Scheduling",
        trigger: "Two of three Control Plane nodes lose disk or network connectivity simultaneously.",
        impact: "API writes and pod rescheduling stall (`apiserver` returns timeouts), though healthy Worker Pods continue serving live traffic.",
        mitigation: "Run 3 or 5 Control Plane nodes across separate AZs on fast SSDs and take automated `etcd` snapshots.",
      },
      {
        id: "k8s-fail-no-headroom",
        title: "Cascading Evictions When Cluster Lacks N+1 Node Headroom",
        trigger: "Workers run at 95% memory utilization and one worker node suffers a hardware failure.",
        impact: "Rescheduled Pods stay `Pending` or trigger OOM evictions on surviving packed workers.",
        mitigation: "Provision cluster autoscaler + N+1 capacity headroom and configure PodDisruptionBudgets (PDBs).",
      },
    ],
    challenge: {
      id: "k8s-challenge",
      title: "Prove Control-Plane Isolation & Declarative Reconciliation",
      prompt:
        "Kill the Control Plane to verify Data Plane continues serving, request `Replicas=4`, then recover the Control Plane so the cluster reconciles to `4/4 Running` Pods.",
      hints: [
        "1) Click `Kill Control Plane`.",
        "2) Click `Replicas=4`.",
        "3) Click `Recover Control Plane`.",
      ],
      successMessage:
        "Kubernetes verified! Data plane survived the control-plane outage and controllers reconciled state upon recovery.",
    },
    nodeExplanations: [
      {
        nodeId: "control-plane",
        label: "Control Plane (`apiserver` + `etcd` + `scheduler`)",
        role: "Stores declarative state in Raft-backed `etcd`, schedules Pods, and runs reconciliation controllers.",
        healthyBehavior: "Converges actual Pod counts rapidly whenever workers fail or replica counts change.",
        failureMode: "Outages pause scaling/deploys/rescheduling without killing already-running worker Pods.",
        tuningTip: "Dedicate fast low-latency NVMe disks to `etcd` so Raft fsyncs never stall API watches.",
      },
      {
        nodeId: "worker-nodes",
        label: "Worker Nodes (`kubelet` + `kube-proxy` + `containerd`)",
        role: "Runs assigned Pod containers and maintains Service load-balancing rules.",
        healthyBehavior: "Executes workloads autonomously even if the Control Plane blips temporarily.",
        failureMode: "Node crash kills local Pods, requiring Control Plane rescheduling onto surviving workers.",
        tuningTip: "Set `requests` and `limits` thoughtfully and configure readiness/liveness probes per container.",
      },
    ],
    quiz: [
      {
        id: "k8s-q1",
        conceptTag: "control-vs-worker",
        question: "Which components belong to the Kubernetes Control Plane vs Worker Nodes?",
        options: [
          {
            id: "a",
            text: "Control Plane: `kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`. Worker Nodes: `kubelet`, `kube-proxy`, container runtime.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`kubelet` and `kube-proxy` store Raft logs inside `etcd` directly without `apiserver`.",
            whyWrong: "Only `kube-apiserver` communicates directly with `etcd`.",
          },
          {
            id: "c",
            text: "All user application Pods must run exclusively inside `etcd`.",
            whyWrong: "`etcd` stores cluster metadata only; Pods run on Worker Nodes.",
          },
          {
            id: "d",
            text: "`kube-scheduler` runs inside every browser tab.",
            whyWrong: "`kube-scheduler` is a Control Plane server component.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Knowing exact component boundaries prevents confusing management-plane issues with worker data-plane execution.",
      },
      {
        id: "k8s-q2",
        conceptTag: "control-plane-outage",
        question: "If your Kubernetes Control Plane (`apiserver` + `etcd`) goes unreachable for 2 minutes, what happens to existing healthy Pods serving HTTP traffic on Worker Nodes?",
        options: [
          {
            id: "a",
            text: "Existing Running Pods and `kube-proxy` rules keep serving live data-plane traffic normally; only scaling, deploys, and rescheduling pause.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Every running Pod crashes within 1 millisecond.",
            whyWrong: "Workers execute containers locally and autonomously via `kubelet`/`containerd`.",
          },
          {
            id: "c",
            text: "Kubernetes automatically deletes all databases.",
            whyWrong: "Persistent volumes and running workloads remain intact.",
          },
          {
            id: "d",
            text: "`kube-proxy` switches all traffic to `alg:none`.",
            whyWrong: "Existing service routing tables remain active on worker nodes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Data-plane resilience during transient control-plane interruptions is a deliberate architectural strength of Kubernetes.",
      },
      {
        id: "k8s-q3",
        conceptTag: "reconciliation",
        question: "Why does Kubernetes use declarative reconciliation loops instead of imperative 'start 3 containers now' commands?",
        options: [
          {
            id: "a",
            text: "Level-triggered controllers continuously observe actual cluster state and converge it back to desired state automatically after crashes, restarts, or transient errors.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because YAML files forbid numbers.",
            whyWrong: "Manifests declare numeric `replicas: 3` values.",
          },
          {
            id: "c",
            text: "To avoid storing any state in `etcd`.",
            whyWrong: "Declarative desired state lives persistently in `etcd`.",
          },
          {
            id: "d",
            text: "Because imperative scripts run too fast.",
            whyWrong: "Imperative scripts fail silently on edge-triggered partial failures; level-triggered reconciliation self-heals.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Level-triggered reconciliation handles node crashes and dropped events naturally without fragile state machines.",
      },
      {
        id: "k8s-q4",
        conceptTag: "etcd-role",
        question: "Why is `etcd` backed by the Raft consensus algorithm inside Kubernetes?",
        options: [
          {
            id: "a",
            text: "To store authoritative cluster configuration, Pod assignments, and leader leases consistently without split-brain across HA Control Plane failures.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To act as a public CDN edge cache for JPEG images.",
            whyWrong: "`etcd` is a small strongly consistent metadata KV store, never a bulk asset cache.",
          },
          {
            id: "c",
            text: "To replace `containerd` on worker nodes.",
            whyWrong: "`containerd` runs containers; `etcd` stores metadata.",
          },
          {
            id: "d",
            text: "To disable health checks.",
            whyWrong: "Unrelated to disabling health checks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Split-brain in cluster metadata would schedule duplicate singleton workloads or corrupt service routing.",
      },
      {
        id: "k8s-q5",
        conceptTag: "pod-vs-deployment",
        question: "What happens if you create a bare standalone `Pod` without a `Deployment`/`ReplicaSet` and its Worker Node crashes?",
        options: [
          {
            id: "a",
            text: "Nothing recreates the lost Pod—only controllers like `Deployment`/`ReplicaSet`/`StatefulSet` watch and replace failed Pods.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`kube-proxy` recreates the Pod automatically.",
            whyWrong: "`kube-proxy` only routes network traffic to ready endpoints.",
          },
          {
            id: "c",
            text: "The Pod migrates live memory state over UDP.",
            whyWrong: "Kubernetes does not live-migrate container RAM; controllers schedule a fresh replacement Pod.",
          },
          {
            id: "d",
            text: "Docker Hub restarts the Pod automatically.",
            whyWrong: "Registries are passive storage.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always wrap production workloads in controllers (`Deployment`, `StatefulSet`, `DaemonSet`, `Job`).",
      },
    ],
    realWorldUseCases: [
      {
        system: "Managed Kubernetes (EKS / GKE / AKS)",
        scenario:
          "Cloud provider operates HA Control Plane (`apiserver` + multi-AZ `etcd`) while user workloads scale dynamically across Worker Node pools.",
        whyItFits:
          "Clean separation of Control Plane management from elastic Worker Node compute pools.",
      },
      {
        system: "Kubernetes Operator Pattern (Custom Controllers)",
        scenario:
          "Extends Kubernetes' reconciliation loop via CRDs to automate Postgres, Kafka, and certificate lifecycle management.",
        whyItFits:
          "Reuses the exact same `apiserver` + `etcd` watch/reconcile architecture for stateful infrastructure.",
      },
    ],
    tradeOffs: {
      pros: [
        "Self-healing declarative scheduling, rolling/canary orchestration, and service discovery across heterogeneous compute pools.",
        "Clean isolation between Control Plane management and Worker data-plane uptime.",
      ],
      cons: [
        "Significant operational complexity (networking CNI, ingress, RBAC, etcd backups, upgrades, resource tuning).",
        "Overkill for small single-service apps where managed PaaS/containers suffice.",
      ],
      useWhen:
        "Operating multiple microservices, multi-team deployment platforms, or elastic auto-scaled workloads needing declarative self-healing.",
      avoidWhen:
        "Running a single small web app + database where managed serverless containers or a simple PaaS deliver faster velocity.",
    },
    commonMisconceptions: [
      {
        misconception: "If the Kubernetes Control Plane goes down, all live production containers stop immediately.",
        reality: "Existing Running Pods and `kube-proxy` rules on Worker Nodes continue serving traffic; only new scheduling/scaling pauses.",
      },
      {
        misconception: "Kubernetes is just a container runtime alternative to Docker.",
        reality: "Kubernetes is a cluster *orchestrator* that still delegates actual container execution to an OCI runtime like `containerd`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models 1 Control Plane aggregate (`apiserver`, `etcd`, `scheduler`, `controller-manager`) and 2 Worker Nodes (`worker-1`, `worker-2`).",
        "Assumes unlimited spare CPU/RAM per healthy worker when rescheduling up to 4 replicas.",
      ],
      limitations: [
        "Does not simulate Pod Disruption Budgets (PDBs), affinity/taints, CNI Pod networking, or `etcd` split-brain.",
        "Models instantaneous Pod scheduling rather than container image pull and readiness-probe startup delays.",
      ],
      disclaimer:
        "Educational Kubernetes architecture model; validate PDBs, readiness probes, and `etcd` HA in real clusters.",
    },
    keyTakeaways: [
      "Control Plane (`apiserver`, `etcd`, `scheduler`, `controller-manager`) manages state; Workers (`kubelet`, `kube-proxy`, runtime) execute Pods.",
      "Declarative controllers continuously reconcile actual state toward desired state in `etcd`.",
      "Worker data planes keep serving existing traffic during brief Control Plane outages.",
    ],
    glossaryTermIds: ["kubernetes-control-plane", "oci-image", "raft-consensus"],
    references: [
      {
        id: "ref-k8s-arch",
        title: "Kubernetes Documentation: Cluster Architecture",
        source: "CNCF / Kubernetes",
        url: "https://kubernetes.io/docs/concepts/architecture/",
        kind: "documentation",
        note: "Authoritative overview of Control Plane components, Node components (`kubelet`, `kube-proxy`), and CRI runtimes.",
      },
      {
        id: "ref-k8s-deployments",
        title: "Kubernetes Documentation: Deployments & Reconciliation",
        source: "CNCF / Kubernetes",
        url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/",
        kind: "documentation",
        note: "Details declarative ReplicaSet management, rolling updates, and rollback semantics.",
      },
    ],
  },

  // =========================================================================
  // 87. Rolling vs Blue-Green Deployment
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-87-rolling-vs-blue-green-deployment",
    slug: "rolling-vs-blue-green-deployment",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 87,
    order: 7,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t11-86-kubernetes-architecture", "t2-11-load-balancer-fundamentals"],
    tags: ["deployment", "rolling-update", "blue-green", "rollback", "zero-downtime"],
    title: "Rolling vs Blue-Green Deployment",
    subtitle: "Comparing incremental pod replacement against 2x parallel cutover, health checks, and schema safety",
    summary:
      "Step through Rolling Update vs Blue-Green releases side-by-side: inspect traffic splits, 1.25x vs 2x compute overhead, readiness health gates blocking broken v2 releases, and instant router rollback.",
    learningObjectives: [
      "Compare Rolling Updates and Blue-Green Deployments across peak compute cost, mixed-version coexistence, readiness checks, and rollback speed.",
      "Explain why both strategies require backward-compatible database migrations (`expand-and-contract`) to achieve zero-downtime rollbacks.",
      "Demonstrate how readiness health checks prevent broken v2 binaries from receiving live customer traffic.",
    ],
    theorySections: [
      {
        id: "dep-rolling-vs-bg",
        heading: "Rolling Updates vs. Blue-Green Environments",
        summary:
          "Rolling updates optimize infrastructure cost while mixing versions; Blue-Green pays 2x peak compute for clean pre-cutover verification and instant rollback.",
        body: "A **Rolling Update** replaces instances incrementally (`maxSurge=1`, `maxUnavailable=0`), scaling from 4 -> 5 instances temporarily while shifting traffic `25% -> 50% -> 75% -> 100%` to `v2`. It saves money (`~1.25x` peak), but **both `v1` and `v2` run concurrently**, and rolling back requires spinning `v1` pods back up. By contrast, **Blue-Green Deployment** provisions an entire parallel `Green (v2)` fleet (`2x = 8` instances) offline, runs smoke & readiness checks with `0%` customer exposure, and flips the load balancer atomically `100% Blue -> 100% Green`. Keeping Blue warm for 15 minutes gives **sub-second rollback** via one router flip.",
        keyPoints: [
          "Rolling Update: low extra compute (`+1` surge), mixed `v1+v2` versions live, gradual rollback.",
          "Blue-Green: `2x` temporary compute, zero mixed versions at the web tier, instant router rollback.",
          "Readiness probes must pass on `v2` *before* draining `v1` or flipping the Blue-Green router—otherwise users hit 502/500 errors.",
        ],
      },
      {
        id: "dep-schema-compatibility",
        heading: "The Hidden Trap: Database Schema Compatibility & Graceful Drain",
        summary:
          "Instant router rollback fails catastrophically if `v2` already dropped a column that `v1` still queries.",
        body: "Zero-downtime deployment is easy for stateless HTTP servers and tricky for shared state! Even in Blue-Green, if `v2` runs a destructive SQL migration (`ALTER TABLE users DROP COLUMN full_name`) upon boot, rolling back the load balancer to `v1` crashes `v1` immediately! Always apply the **Expand-and-Contract** pattern: (1) *Expand*: add new column nullable and dual-write in `v2`; (2) Deploy `v2` (safe to roll back to `v1`); (3) Backfill; (4) *Contract*: drop old column only in a later release after `v1` is long gone. Similarly, drain in-flight HTTP/WebSocket connections (`preStop` + `terminationGracePeriodSeconds`) before killing `v1` pods.",
        keyPoints: [
          "Never pair destructive DB migrations (`DROP COLUMN` / `RENAME`) with the same deploy that stops using them.",
          "Check serialized cache/session formats too: if `v2` writes new JSON fields to shared Redis, `v1` must ignore unknown fields gracefully.",
          "Configure graceful shutdown (`SIGTERM` drain) so zero in-flight requests reset mid-response during cutover.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "rolling-vs-blue-green",
      stepLabels: [
        "Compare Rolling (1.25x) vs Blue-Green (2x) compute",
        "Inject Broken v2 Health Check",
        "Verify Blue-Green blocks cutover with 0% impact",
        "Fix health check & complete 100% v2 cutover",
      ],
      challengeTargetSummary:
        "In Blue-Green mode, block a broken v2 at Step 2 with 0% user traffic impact, then clear the health failure and cut over 100% to v2.",
      challengeValidationKey: "blue-green-health-gate",
    },
    guidedSteps: [
      {
        id: "dep-step-1",
        title: "Test Rolling Update Mixed Versions",
        instruction:
          "In `Rolling Update` mode, click `Advance Rollout Step` twice and inspect `Mixed Versions Live` and `Active Compute Fleet`.",
        recommendedAction: "Advance Rolling Update to Step 2/4.",
        observationPrompt:
          "`Traffic Split` shows `50% / 50%` with `Mixed Versions Live: YES` and only `5 instances (1.25x)`.",
      },
      {
        id: "dep-step-2",
        title: "Block a Faulty Release Off-Line in Blue-Green",
        instruction:
          "Switch to `Blue-Green`, enable `Broken v2 Health Check: ON`, and advance 2 steps.",
        recommendedAction: "Select `Blue-Green`, turn `Broken v2 Health Check: ON`, and advance twice.",
        observationPrompt:
          "`8 instances (2x)` run Green off-line, Green fails smoke checks, and `Traffic Split` stays `100% / 0%` (zero customer impact!).",
      },
      {
        id: "dep-step-3",
        title: "Fix Health Check & Cut Over Cleanly",
        instruction:
          "Turn `Broken v2 Health Check: OFF`, Reset or advance to Step 3+ so Green takes `100%` traffic.",
        recommendedAction: "Disable `Broken v2 Health Check` and advance to Step 3+.",
        observationPrompt:
          "Traffic flips atomically `0% / 100%` with `Downtime: 0s`.",
      },
    ],
    experiments: [
      {
        id: "dep-exp-instant-rollback",
        title: "Instant Router Rollback After Blue-Green Cutover",
        hypothesis:
          "After cutting over to `100%` Green in Blue-Green mode, clicking `Rollback to v1` flips traffic back to `100% v1` immediately.",
        controlsToAdjust: ["Blue-Green", "Advance to Step 3 (100% v2)", "Click Rollback to v1"],
        expectedObservation:
          "Traffic returns immediately to `100% / 0%` as long as Blue stays warm and DB schemas remain compatible.",
        takeaway:
          "Keep the old Blue environment warm for a cooldown window before terminating instances.",
      },
      {
        id: "dep-exp-rolling-pause",
        title: "Readiness Probe Halts Bad Rolling Update",
        hypothesis:
          "Enabling `Broken v2 Health Check: ON` during a Rolling Update halts rollout progression at Step 2 (`25% v2`) instead of replacing all 4 healthy `v1` pods.",
        controlsToAdjust: ["Rolling Update", "Broken v2 Health Check: ON", "Advance Rollout Step x3"],
        expectedObservation:
          "Rollout freezes rather than taking down 100% of production capacity.",
        takeaway:
          "Readiness probes + `maxUnavailable=0` prevent faulty binaries from wiping out healthy capacity during rolling deploys.",
      },
    ],
    failureScenarios: [
      {
        id: "dep-fail-destructive-migration",
        title: "Rollback Crash from Non-Backward-Compatible DB Migration",
        trigger: "`v2` executes `ALTER TABLE orders RENAME COLUMN total TO amount_cents`, then `v2` exhibits a memory leak and rolls back to `v1`.",
        impact: "`v1` queries missing `total` column and returns 100% 500 errors even after instant Blue-Green rollback.",
        mitigation: "Use Expand-and-Contract schema migrations separated across releases.",
      },
      {
        id: "dep-fail-missing-readiness",
        title: "502 Errors During Rollout Without Readiness Probes or Graceful Drain",
        trigger: "Load balancer routes traffic to booting `v2` pods before DB pools warm, or kills `v1` sockets mid-request.",
        impact: "Users see transient 502/connection-reset errors on every deployment.",
        mitigation: "Configure HTTP readiness probes, `preStop` sleep/drain hooks, and `maxUnavailable=0`.",
      },
    ],
    challenge: {
      id: "dep-challenge",
      title: "Gate Faulty Builds & Execute Clean Blue-Green Cutover",
      prompt:
        "In `Blue-Green` mode, verify `Broken v2 Health Check: ON` blocks cutover at Step 2 (`0% v2`), then disable the bug and advance to `100% v2`.",
      hints: [
        "1) Select `Blue-Green`, turn `Broken v2 Health Check: ON`, click `Advance Rollout Step` twice.",
        "2) Click `Broken v2 Health Check: ON` -> `OFF`, then click `Advance Rollout Step` to Step 3+.",
      ],
      successMessage:
        "Deployment verified! Health gates protected customers before atomic Blue-Green cutover.",
    },
    nodeExplanations: [
      {
        nodeId: "lb-router",
        label: "Traffic Router / Ingress",
        role: "Shifts weighted traffic incrementally (Rolling) or flips `Blue -> Green` atomically (Blue-Green).",
        healthyBehavior: "Routes traffic exclusively to readiness-passing endpoints with graceful connection draining.",
        failureMode: "Cutting over before readiness checks pass exposes customers to cold-start or broken builds.",
        tuningTip: "Drain existing HTTP keep-alive connections cleanly before terminating old instances.",
      },
      {
        nodeId: "green-fleet",
        label: "Target v2 Environment",
        role: "New binary fleet receiving pre-cutover smoke tests (Blue-Green) or gradual surge capacity (Rolling).",
        healthyBehavior: "Passes readiness and DB-compatibility checks before carrying 100% production traffic.",
        failureMode: "Doubles compute demand temporarily in Blue-Green (`2x` capacity).",
        tuningTip: "Ensure cloud quota and RDS connection pool limits (`max_connections`) can handle 2x parallel fleet connections during Blue-Green!",
      },
    ],
    quiz: [
      {
        id: "dep-q1",
        conceptTag: "blue-green-cost",
        question: "What is the main resource and rollback trade-off between Rolling Update and Blue-Green Deployment?",
        options: [
          {
            id: "a",
            text: "Rolling Update uses minimal extra compute (~1 surge pod) but mixes v1/v2 live and rolls back gradually; Blue-Green requires 2x peak capacity but enables offline validation and instant router rollback.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Rolling Update requires 10x compute while Blue-Green runs on zero servers.",
            whyWrong: "Blue-Green runs two full environments (2x) during transition; Rolling replaces subsets incrementally.",
          },
          {
            id: "c",
            text: "Blue-Green deletes the database before every deploy.",
            whyWrong: "Both environments normally share the backing database (with compatible schemas).",
          },
          {
            id: "d",
            text: "Rolling Updates cause 1 hour of planned downtime.",
            whyWrong: "Properly configured rolling updates with readiness probes achieve zero downtime.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Choosing between Rolling and Blue-Green balances infrastructure headroom against cutover atomicity and rollback speed.",
      },
      {
        id: "dep-q2",
        conceptTag: "expand-contract",
        question: "Why can an instant Blue-Green router rollback STILL cause a full outage if `v2` dropped a database column used by `v1`?",
        options: [
          {
            id: "a",
            text: "Both Blue (`v1`) and Green (`v2`) share the same database; reverting app traffic to `v1` breaks because the dropped column is gone.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because SQL databases store DNS records.",
            whyWrong: "The failure is incompatible schema expectations between `v1` and the mutated database.",
          },
          {
            id: "c",
            text: "Because Blue servers delete their CPU when idle.",
            whyWrong: "Blue stays warm; its SQL queries fail against the altered schema.",
          },
          {
            id: "d",
            text: "Because `v1` refuses HTTPS connections after 5 minutes.",
            whyWrong: "The break is schema mismatch.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always use Expand-and-Contract migrations so `v1` and `v2` both run cleanly against the database during the rollback window.",
      },
      {
        id: "dep-q3",
        conceptTag: "readiness-probes",
        question: "What role does a Readiness Probe play during a Rolling Update?",
        options: [
          {
            id: "a",
            text: "It signals when a newly started `v2` pod is ready to receive traffic—preventing the load balancer from sending requests to booting/broken pods and halting rollout if `v2` fails.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It encrypts container images in Docker Hub.",
            whyWrong: "Readiness probes are runtime HTTP/TCP/exec checks, not image encryption.",
          },
          {
            id: "c",
            text: "It skips graceful shutdown of `v1` pods.",
            whyWrong: "Graceful shutdown uses `preStop` / `SIGTERM` draining.",
          },
          {
            id: "d",
            text: "It deletes old Prometheus metrics.",
            whyWrong: "Unrelated to Prometheus retention.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Pair readiness probes with `maxUnavailable=0` so broken builds stall safely without eroding healthy `v1` capacity.",
      },
      {
        id: "dep-q4",
        conceptTag: "db-connections-2x",
        question: "During a Blue-Green deployment, what infrastructure limit besides CPU/RAM can unexpectedly break when Green (v2) boots at 100% scale alongside Blue (v1)?",
        options: [
          {
            id: "a",
            text: "Database `max_connections` limits—because 2x running application pods open twice as many pooled DB connections simultaneously.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "ASCII character limits in URLs.",
            whyWrong: "URL lengths do not change with pod count.",
          },
          {
            id: "c",
            text: "Bloom filter hash count `k`.",
            whyWrong: "Unrelated to deployment fleet size.",
          },
          {
            id: "d",
            text: "Browser `SameSite` rules.",
            whyWrong: "Cookies are unaffected by backend environment count.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always size PgBouncer/DB connection pools for peak `2x` Blue-Green overlap!",
      },
      {
        id: "dep-q5",
        conceptTag: "graceful-drain",
        question: "Why do zero-downtime deployments combine a `preStop` drain delay with `SIGTERM` handling?",
        options: [
          {
            id: "a",
            text: "Load balancer / `kube-proxy` endpoint removal happens asynchronously in parallel with `SIGTERM`; a brief drain window prevents sending new requests to a dying socket while finishing in-flight ones.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To force immediate `SIGKILL` (`Exit 137`) on active checkouts.",
            whyWrong: "Immediate `SIGKILL` drops in-flight HTTP requests with 502 errors.",
          },
          {
            id: "c",
            text: "To bypass readiness checks.",
            whyWrong: "Readiness stops new routing while graceful drain finishes existing requests.",
          },
          {
            id: "d",
            text: "To double TLS handshake round trips.",
            whyWrong: "Draining preserves clean HTTP/TLS termination.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Asynchronous endpoint propagation across proxies requires a brief `preStop` wait before closing the server listener.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Kubernetes `RollingUpdate` Strategy (`maxSurge: 25%`, `maxUnavailable: 0`)",
        scenario:
          "Default zero-downtime rollout for stateless APIs where keeping 2x spare cluster capacity idle is too expensive.",
        whyItFits:
          "Gradually shifts traffic pod-by-pod while respecting readiness probes and PodDisruptionBudgets.",
      },
      {
        system: "AWS ECS / ALB Blue-Green Target Groups",
        scenario:
          "Spins up Green target group, runs automated smoke tests against a test listener port, and swaps production ALB listener rules atomically.",
        whyItFits:
          "Eliminates mixed `v1`/`v2` frontend/backend version skew and supports 1-second rollback.",
      },
    ],
    tradeOffs: {
      pros: [
        "Rolling updates minimize extra cloud compute (`~1.25x` peak) with zero downtime.",
        "Blue-Green eliminates mixed-version traffic and provides instant atomic router rollback.",
      ],
      cons: [
        "Rolling updates expose mixed `v1`+`v2` simultaneously and roll back slowly.",
        "Blue-Green costs `2x` peak compute and `2x` DB connection pool headroom during transition.",
      ],
      useWhen:
        "Use Rolling for everyday cost-efficient stateless deploys; use Blue-Green for high-stakes cutovers needing pre-live smoke validation and instant rollback.",
      avoidWhen:
        "Running destructive un-backfilled DB schema drops during either strategy—always use Expand-and-Contract.",
    },
    commonMisconceptions: [
      {
        misconception: "Blue-Green gives instant rollback for any change, including destructive SQL migrations.",
        reality: "If `v2` dropped or mutated shared DB tables destructively, rolling back to `v1` fails immediately.",
      },
      {
        misconception: "Rolling Update means zero mixed versions in production.",
        reality: "During a rolling update, `v1` and `v2` serve requests side-by-side until the rollout reaches 100%.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 4-instance baseline fleet with 4 discrete rollout steps and deterministic readiness checks.",
        "Assumes shared database schema compatibility across `v1` and `v2`.",
      ],
      limitations: [
        "Does not model `preStop` connection-draining races, PgBouncer pool saturation at `2x`, or stateful StatefulSet ordered termination.",
        "Assumes instant load-balancer weight swaps rather than DNS TTL or sticky-session cache lag.",
      ],
      disclaimer:
        "Educational deployment strategy comparator; verify DB migrations and graceful `SIGTERM` drains in staging.",
    },
    keyTakeaways: [
      "Rolling updates trade mixed-version coexistence and slower rollbacks for ~1.25x compute efficiency.",
      "Blue-Green trades 2x temporary fleet capacity for offline smoke testing and instant router rollback.",
      "Readiness probes + Expand-and-Contract DB migrations + graceful `SIGTERM` draining are mandatory for zero-downtime releases.",
    ],
    glossaryTermIds: ["blue-green-deployment", "kubernetes-control-plane", "health-check"],
    references: [
      {
        id: "ref-fowler-blue-green",
        title: "BlueGreenDeployment",
        source: "Martin Fowler",
        url: "https://martinfowler.com/bliki/BlueGreenDeployment.html",
        kind: "documentation",
        note: "Classic architectural treatment of Blue-Green cutovers, instant rollback, and database schema synchronization challenges.",
      },
      {
        id: "ref-k8s-rolling",
        title: "Kubernetes Documentation: Rolling Update Strategy (`maxSurge`, `maxUnavailable`)",
        source: "CNCF / Kubernetes",
        url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-update-deployment",
        kind: "documentation",
        note: "Official guide to readiness-gated rolling updates and rollout pause/undo mechanics.",
      },
    ],
  },

  // =========================================================================
  // 88. Canary Releases and Feature Flags
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t11-88-canary-releases-and-feature-flags",
    slug: "canary-releases-and-feature-flags",
    trackId: "track-11",
    trackSlug: "observability-and-infrastructure",
    number: 88,
    order: 8,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t11-87-rolling-vs-blue-green-deployment", "t11-83-sli-slo-and-sla"],
    tags: ["canary-release", "feature-flags", "progressive-delivery", "rollback", "kill-switch"],
    title: "Canary Releases and Feature Flags",
    subtitle: "Progressive traffic shifting with SLI-gated rollbacks vs decoupled runtime feature toggles",
    summary:
      "Distinguish binary deployment strategies (Canary 5% -> 100% traffic shifting with automatic 5xx rollback) from runtime Feature Flags (cohort targeting and instant kill-switches without redeploying pods).",
    learningObjectives: [
      "Distinguish **Canary Releases** (a deployment strategy routing live traffic slices to a new binary) from **Feature Flags** (runtime application logic decoupling code deployment from feature release).",
      "Demonstrate how automated canary analysis compares canary error/latency SLIs against baseline to trigger fast rollbacks at 5% blast radius.",
      "Apply feature-flag kill-switches, beta cohort targeting, and cleanup hygiene to avoid technical debt.",
    ],
    theorySections: [
      {
        id: "cf-canary-deployments",
        heading: "Canary Releases: Limiting Binary Blast Radius via Progressive Traffic",
        summary:
          "Canary deployments route a small percentage of live requests to a new binary and promote only if SLIs stay healthy.",
        body: "Even thorough staging tests miss rare production edge cases (traffic shapes, hot keys, real client headers). A **Canary Release** deploys the new binary alongside baseline `v1` and shifts just `5%` of production traffic (or internal employees first). An automated canary analyzer (e.g., Argo Rollouts + Prometheus, Kayenta) compares canary error rate, `p99` latency, and saturation against the `95%` baseline cohort. If `5xx` spikes (`8.5%` vs `0.05%` baseline), the router rolls canary traffic back to `0%` automatically—containing damage to a tiny slice before promoting `25% -> 50% -> 100%`.",
        keyPoints: [
          "Canary is a **deployment strategy** operating on binaries/pods via ingress or service-mesh traffic weights.",
          "Low-traffic routes need longer canary soak windows so statistical comparisons have enough sample size.",
          "Always run automated SLI/SLO gates rather than waiting for manual human dashboard watching.",
        ],
      },
      {
        id: "cf-feature-flags",
        heading: "Feature Flags: Decoupling Deployment from Release",
        summary:
          "Feature flags live inside application code and evaluate dynamic rules in milliseconds without redeploying binaries.",
        body: "Crucially, **Feature Flags are NOT a deployment strategy**—they are a **runtime release & experimentation mechanism** evaluated inside already-deployed code (`if (flags.isEnabled('new_checkout_ui', user))`). Deploying code safely behind an `OFF` flag enables trunk-based development without long-lived merge branches. Product teams can turn features on strictly for `beta-testers`, ramp `10% -> 50% -> 100%` deterministically by hashed `user_id` (consistent UX across reloads!), or hit an instant **kill-switch** in <1 second if a feature misbehaves—without touching Kubernetes pods or rolling back unrelated bugfixes.",
        keyPoints: [
          "Deployment = pushing a new binary to servers (`Canary`/`Rolling`/`Blue-Green`); Release = exposing a user-facing capability (`Feature Flag`).",
          "Always use sticky consistent user hashing (`hash(flagKey + userId) % 100`) for percentage flags so a user doesn't flicker between old and new UI on refresh.",
          "Expire and delete temporary release flags promptly after 100% rollout—stale flags create exponential untested code branches!",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "observability_infra",
      scenarioKey: "canary-feature-flags",
      stepLabels: [
        "Shift Canary binary to 5% traffic",
        "Inject 5xx regression & watch auto-rollback",
        "Toggle runtime Feature Flag independent of deploy",
        "Target Beta Cohort vs Percentage rollout",
      ],
      challengeTargetSummary:
        "Trigger automated Canary rollback from a 5% regression AND enable the `new_checkout_ui` Feature Flag independently.",
      challengeValidationKey: "canary-and-feature-flag",
    },
    guidedSteps: [
      {
        id: "cf-step-1",
        title: "Test Canary Progressive Rollout & Auto-Rollback",
        instruction:
          "In panel 1 (`Canary Binary Routing`), click `5%`, then click `Inject 5xx Regression in Canary`.",
        recommendedAction: "Select `5%` Canary traffic, then click `Inject 5xx Regression in Canary`.",
        observationPrompt:
          "Error SLI spikes to `8.5%`, tripping automated canary rollback back to `0%` before reaching 25%–100%.",
      },
      {
        id: "cf-step-2",
        title: "Operate Runtime Feature Flag Independently",
        instruction:
          "In panel 2 (`Runtime Feature Flag`), click `Toggle Kill-Switch` to turn `new_checkout_ui` ON and test `Target: Beta Cohort` vs `% All Users`.",
        recommendedAction: "Enable the Feature Flag and switch targeting cohort.",
        observationPrompt:
          "Feature exposure updates immediately with zero pod restarts or binary redeployments.",
      },
    ],
    experiments: [
      {
        id: "cf-exp-promotion-blocked",
        title: "Automated Gate Blocks Unsafe Canary Promotion",
        hypothesis:
          "With `Canary Bug` active, attempting to promote traffic to `25%` or `50%` immediately aborts back to `0%`.",
        controlsToAdjust: ["Inject 5xx Regression in Canary", "Click 25% or 50%"],
        expectedObservation:
          "Event log displays `CANARY AUTO-ROLLBACK!` holding Canary traffic at `0%`.",
        takeaway:
          "Automated SLI gates prevent accidental manual promotion during active regressions.",
      },
      {
        id: "cf-exp-killswitch",
        title: "Instant Feature Kill-Switch vs Full Binary Rollback",
        hypothesis:
          "Toggling a Feature Flag `OFF` disables a broken UI/algorithm in milliseconds without rolling back 100 other commits bundled in the binary.",
        controlsToAdjust: ["Toggle Kill-Switch ON -> OFF"],
        expectedObservation:
          "Feature flag flips `FLAG OFF` cleanly while binary pods stay online.",
        takeaway:
          "Combine Canary deploys (binary safety) with Feature Flags (feature-level kill-switches and trunk-based delivery).",
      },
    ],
    failureScenarios: [
      {
        id: "cf-fail-flag-debt",
        title: "Flag Combinatorial Explosion & Dead-Code Outage (Knight Capital Lesson)",
        trigger: "Team leaves hundreds of old uncleaned feature flags in code and accidentally flips an obsolete flag during a deploy.",
        impact: "Dormant untested code path executes in production causing catastrophic unintended behavior.",
        mitigation: "Give every temporary release flag an owner + expiration date, test both `ON`/`OFF` states in CI, and delete stale flags after 100% launch.",
      },
      {
        id: "cf-fail-low-sample-canary",
        title: "False Confidence from 2-Minute Canary on Low-Traffic Endpoint",
        trigger: "Endpoint receives only 0.5 RPS; 5% canary gets just 3 requests in 2 minutes before auto-promoting to 100%.",
        impact: "Rare regression slips past canary unnoticed and hits 100% traffic.",
        mitigation: "Require minimum sample counts (`N >= 200` canary requests) or synthetic canary probes before promoting.",
      },
    ],
    challenge: {
      id: "cf-challenge",
      title: "Master Canary Auto-Rollback & Feature Flag Decoupling",
      prompt:
        "Trigger an automated Canary rollback (by shifting to `5%` and injecting the 5xx regression) AND enable the `new_checkout_ui` Feature Flag independently.",
      hints: [
        "1) Click `5%` under Canary Traffic Shift, then click `Inject 5xx Regression in Canary`.",
        "2) Click `Toggle Kill-Switch (OFF)` under Feature Flag so it reads `FLAG ON`.",
      ],
      successMessage:
        "Progressive delivery verified! You separated binary Canary rollbacks from runtime Feature Flag control.",
    },
    nodeExplanations: [
      {
        nodeId: "canary-router",
        label: "Canary Traffic Splitter (Argo / Envoy)",
        role: "Routes `0%..100%` of requests to the canary binary and halts/reverts if canary SLIs breach baseline.",
        healthyBehavior: "Gradually promotes clean binaries (`5% -> 25% -> 50% -> 100%`) with minimal blast radius.",
        failureMode: "Insufficient traffic volume during canary window can mask low-frequency bugs.",
        tuningTip: "Ensure canary and baseline pods use identical hardware/cache warmup windows (ignore first 60s JIT/cache cold start).",
      },
      {
        nodeId: "flag-sdk",
        label: "Runtime Feature Flag Evaluator",
        role: "Evaluates targeting rules (`beta-testers`, `% rollout`, kill-switch) locally in-process via cached config.",
        healthyBehavior: "Flips features in <1s without restarting containers; falls back to safe default if flag service disconnects.",
        failureMode: "Unbounded stale flags bloat code complexity and risk accidental activation of dead branches.",
        tuningTip: "Embed local streaming SDK rules with safe fallback defaults so flag provider outages never break app requests.",
      },
    ],
    quiz: [
      {
        id: "cf-q1",
        conceptTag: "deployment-vs-flag",
        question: "How does a Feature Flag fundamentally differ from a Canary Deployment?",
        options: [
          {
            id: "a",
            text: "Canary is an infrastructure deployment strategy shifting traffic across *different binaries*; Feature Flags evaluate runtime config *inside already-deployed code* without redeploying.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Feature flags require rebuilding Docker images and running `kubectl apply` on every user toggle.",
            whyWrong: "Feature flags update runtime configuration without rebuilding or restarting binaries.",
          },
          {
            id: "c",
            text: "Canary releases cannot measure HTTP 5xx errors.",
            whyWrong: "Canary analysis relies directly on HTTP error/latency SLIs.",
          },
          {
            id: "d",
            text: "Feature flags only work on single-server monoliths.",
            whyWrong: "Distributed microservices evaluate centralized/streamed feature flags via SDKs.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Deploying binaries and releasing features are orthogonal concerns that work powerfully together.",
      },
      {
        id: "cf-q2",
        conceptTag: "consistent-hashing-flag",
        question: "Why should a `10%` Feature Flag rollout hash `hash(flagName + userId) % 100 < 10` instead of `Math.random() < 0.1`?",
        options: [
          {
            id: "a",
            text: "Deterministic hashing gives each user a consistent experience across page reloads and API calls instead of randomly flipping UIs on every click.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because `Math.random()` always returns `0` in browsers.",
            whyWrong: "`Math.random()` varies every call—which is precisely why UIs would flicker randomly!",
          },
          {
            id: "c",
            text: "Hashing automatically deletes old SQL tables.",
            whyWrong: "Consistent bucketing only assigns cohort membership.",
          },
          {
            id: "d",
            text: "Hashing encrypts the entire HTTP body.",
            whyWrong: "Bucketing hashes are non-cryptographic cohort selectors.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Including `flagName` in the hash salt also prevents all `10%` rollouts from hitting the exact same unlucky 10% of users!",
      },
      {
        id: "cf-q3",
        conceptTag: "flag-outage-resilience",
        question: "What happens if your external Feature Flag SaaS provider goes unreachable for 5 minutes?",
        options: [
          {
            id: "a",
            text: "Well-designed SDKs evaluate cached local rules in RAM and fall back to safe default values (`false`) with zero added request latency.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Your API should fail every user checkout with `500` until the SaaS recovers.",
            whyWrong: "Never introduce a synchronous network dependency per request to an external flag API.",
          },
          {
            id: "c",
            text: "All flags automatically flip to `true` for admins.",
            whyWrong: "Fallback defaults should fail safe (`false`/stable baseline).",
          },
          {
            id: "d",
            text: "Kubernetes deletes the Ingress.",
            whyWrong: "External flag SaaS outages must stay isolated inside local SDK fallbacks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Local streaming rule caches + safe defaults guarantee zero availability coupling to the flag vendor.",
      },
      {
        id: "cf-q4",
        conceptTag: "canary-math",
        question: "Why might a `5%` Canary release running for only 60 seconds miss a bug on a low-traffic B2B endpoint (`1 req/sec`)?",
        options: [
          {
            id: "a",
            text: "In 60 seconds, 5% of `1 req/s` is only ~3 requests—far too small a statistical sample to detect a 5–10% failure rate reliably.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because Envoy cannot count below 100 RPS.",
            whyWrong: "Envoy routes 5% accurately; the limitation is statistical sample size.",
          },
          {
            id: "c",
            text: "Because canary pods disable TCP sockets during the first minute.",
            whyWrong: "Canary pods serve normally once readiness passes.",
          },
          {
            id: "d",
            text: "Because `5%` routes to `v1` instead of `v2`.",
            whyWrong: "5% goes to `v2`, yielding too few samples in 60s.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Canary promotion gates must check minimum sample counts or use synthetic shadow/probe traffic on low-QPS routes.",
      },
      {
        id: "cf-q5",
        conceptTag: "flag-hygiene",
        question: "What is the biggest long-term engineering hazard of uncleaned Feature Flags?",
        options: [
          {
            id: "a",
            text: "Flag debt creates exponential untested code combinations, confusing dead branches, and risk of accidentally toggling obsolete flags (like Knight Capital's $440M outage).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Flags reduce unit test runtime to 0 ms.",
            whyWrong: "More flag combinations increase test burden.",
          },
          {
            id: "c",
            text: "Flags break `git commit` hashes.",
            whyWrong: "The hazard is runtime branch complexity and stale flag activation.",
          },
          {
            id: "d",
            text: "Flags double Kubernetes node counts automatically.",
            whyWrong: "Flags live in app code/config, not extra nodes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Treat temporary release flags as short-lived scaffolding with explicit cleanup tickets.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Argo Rollouts + Prometheus Canary Analysis",
        scenario:
          "Automates Kubernetes traffic progression (`5% -> 25% -> 50% -> 100%`) via Istio/Nginx while polling Prometheus error/latency queries for auto-rollback.",
        whyItFits:
          "Catches binary-level regressions (memory leaks, bad dependencies, crash loops) automatically on small traffic slices.",
      },
      {
        system: "LaunchDarkly / OpenFeature / Unleash",
        scenario:
          "Streams JSON targeting rules to in-memory app SDKs for sub-millisecond cohort rollouts, A/B experiments, and instant feature kill-switches.",
        whyItFits:
          "Decouples engineering deployment cadence from product launch schedules and instant emergency mitigations.",
      },
    ],
    tradeOffs: {
      pros: [
        "Canary limits binary regression blast radius automatically via live SLI feedback.",
        "Feature Flags enable trunk-based development, targeted beta rollouts, and instant kill-switches with zero redeploy.",
      ],
      cons: [
        "Canary adds rollout duration and requires sufficient traffic volume + clean baseline-vs-canary metrics.",
        "Feature Flags accumulate technical debt and untested code-path permutations if stale flags aren't pruned.",
      ],
      useWhen:
        "Use Canary deployments for infrastructure/binary safety; use Feature Flags for incremental user releases, experiments, and runtime kill-switches.",
      avoidWhen:
        "Leaving temporary release flags in production code indefinitely or running un-gated 100% binary pushes.",
    },
    commonMisconceptions: [
      {
        misconception: "Feature flags and canary deployments are the same thing.",
        reality: "Canary deploys route traffic across *binary versions*; feature flags evaluate runtime config *inside* a binary without redeploying.",
      },
      {
        misconception: "If a feature flag is `OFF`, its code doesn't need testing or cleanup.",
        reality: "Untested/stale flags rot over time and can cause catastrophic incidents if accidentally flipped back on.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models discrete canary traffic weight steps (`0%..100%`) with synthetic 8.5% 5xx spike detection triggering auto-rollback.",
        "Models instantaneous in-memory feature flag evaluation independent of pod restarts.",
      ],
      limitations: [
        "Does not compute Mann-Whitney U statistical significance tests across canary vs baseline latency histograms.",
        "Does not simulate sticky session hashing across 10,000 individual synthetic user IDs.",
      ],
      disclaimer:
        "Educational progressive-delivery model; production canary pipelines require minimum sample thresholds and prompt stale-flag cleanup.",
    },
    keyTakeaways: [
      "Canary Releases progressively shift traffic across binary versions using automated SLI rollback gates.",
      "Feature Flags decouple code deployment from feature release via runtime targeting and instant kill-switches.",
      "Hash user IDs consistently for % rollouts, keep local SDK fallbacks, and clean up retired flags promptly.",
    ],
    glossaryTermIds: ["canary-release", "feature-flag", "sli-slo-sla"],
    references: [
      {
        id: "ref-fowler-feature-toggles",
        title: "Feature Toggles (aka Feature Flags)",
        source: "Pete Hodgson / Martin Fowler",
        url: "https://martinfowler.com/articles/feature-toggles.html",
        kind: "documentation",
        note: "Taxonomy of Release, Experiment, Ops, and Permission toggles plus flag hygiene practices.",
      },
      {
        id: "ref-sre-canarying",
        title: "The Site Reliability Workbook — Chapter 16: Canarying Releases",
        source: "Google SRE",
        url: "https://sre.google/workbook/canarying-releases/",
        kind: "book",
        note: "Explains progressive canary sizing, baseline vs canary comparison, and automated rollback metrics.",
      },
    ],
  },
];

