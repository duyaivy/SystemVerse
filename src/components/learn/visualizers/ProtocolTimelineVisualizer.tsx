"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import {
  SeededPRNG,
  decomposeNetworkDelay,
  simulateConnectionHandshake,
  simulateDnsResolution,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ProtocolTimelineVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

interface TimelineStep {
  readonly step: number;
  readonly from: string;
  readonly to: string;
  readonly title: string;
  readonly badge: string;
  readonly latencyMs: number;
  readonly cumulativeMs: number;
  readonly status: "normal" | "hit" | "error" | "success";
  readonly detail: string;
  readonly stateSnapshot: Readonly<Record<string, string>>;
}

export function ProtocolTimelineVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: ProtocolTimelineVisualizerProps): React.JSX.Element {
  const [activeStepIndex, setActiveStepIndex] = React.useState(0);
  const [autoPlaying, setAutoPlaying] = React.useState(false);

  // Interactive scenario parameters
  const [dnsCacheHit, setDnsCacheHit] = React.useState(false);
  const [dnsUdpDrop, setDnsUdpDrop] = React.useState(false);
  const [transportMode, setTransportMode] = React.useState<"tcp" | "udp">("tcp");
  const [dropPacket, setDropPacket] = React.useState(true);
  const [tlsVersion, setTlsVersion] = React.useState<"tls12" | "tls13">("tls13");
  const [keepAliveReuse, setKeepAliveReuse] = React.useState(false);
  const [restMethod, setRestMethod] = React.useState<"POST" | "PUT">("POST");
  const [idempotencyKeyEnabled, setIdempotencyKeyEnabled] = React.useState(false);
  const [realtimeMode, setRealtimeMode] = React.useState<
    "short_polling" | "long_polling" | "sse" | "websocket"
  >("websocket");

  // Build authentic protocol trace steps
  const { steps, summaryMetric, challengeMetNow, challengeHint } = React.useMemo((): {
    steps: TimelineStep[];
    summaryMetric: ReadonlyArray<{ readonly label: string; readonly value: string; readonly tone?: string }>;
    challengeMetNow: boolean;
    challengeHint: string;
  } => {
    const prng = new SeededPRNG(4201);

    if (scenarioKey === "dns-resolution") {
      const dns = simulateDnsResolution(
        {
          domain: "api.systemverse.dev",
          cacheHitAtRecursive: dnsCacheHit,
          recursiveRttMs: 6,
          rootRttMs: 24,
          tldRttMs: 22,
          authRttMs: 28,
          ttlSeconds: 300,
          simulateUdpDrop: !dnsCacheHit && dnsUdpDrop,
        },
        prng,
      );
      return {
        steps: dns.hops.map((h) => ({
          step: h.step,
          from: h.from,
          to: h.to,
          title: h.action,
          badge: h.cacheStatus.toUpperCase(),
          latencyMs: h.durationMs,
          cumulativeMs: h.cumulativeMs,
          status:
            h.cacheStatus === "hit" || h.cacheStatus === "answer"
              ? "hit"
              : h.cacheStatus === "retry"
                ? "error"
                : "normal",
          detail: h.detail,
          stateSnapshot: {
            Domain: dns.domain,
            "Resolved IP": dns.resolvedIp,
            TTL: `${dns.ttlSeconds}s`,
            "Cache Status": h.cacheStatus,
          },
        })),
        summaryMetric: [
          { label: "Total Resolution", value: `${dns.totalMs} ms`, tone: dns.cacheHit ? "text-success" : "text-accent" },
          { label: "DNS Hops", value: `${dns.hops.length}` },
          { label: "Cache State", value: dns.cacheHit ? "Recursive HIT" : "Cold Miss" },
          { label: "Record TTL", value: `${dns.ttlSeconds}s` },
        ],
        challengeMetNow: dnsCacheHit && activeStepIndex >= dns.hops.length - 1,
        challengeHint: "Enable Recursive Cache Hit and step to the resolved answer to verify sub-10ms cached DNS lookup.",
      };
    }

    if (scenarioKey === "tcp-vs-udp") {
      if (transportMode === "tcp") {
        const list: TimelineStep[] = [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: "Frame 1 (seq=1) · Video/Telemetry chunk",
            badge: "TCP STREAM",
            latencyMs: 14,
            cumulativeMs: 14,
            status: "hit",
            detail: "In-order packet delivered cleanly and acknowledged.",
            stateSnapshot: { "HoL Blocked": "No", Retransmits: "0", Mode: "Ordered Byte Stream" },
          },
          {
            step: 2,
            from: "Client",
            to: "Server",
            title: dropPacket ? "Frame 2 (seq=2) LOST ON WIRE" : "Frame 2 (seq=2) Delivered",
            badge: dropPacket ? "PACKET LOSS" : "ACK 3",
            latencyMs: dropPacket ? 85 : 14,
            cumulativeMs: dropPacket ? 99 : 28,
            status: dropPacket ? "error" : "hit",
            detail: dropPacket
              ? "TCP detects gap via DupACKs / RTO; Frames 3–4 sit stalled in kernel receive buffer (Head-of-Line Blocking)."
              : "Delivered sequentially without triggering Head-of-Line blocking.",
            stateSnapshot: {
              "HoL Blocked": dropPacket ? "YES (Frames 3+ stalled)" : "No",
              Retransmits: dropPacket ? "1 pending" : "0",
              Guarantee: "Lossless Ordered",
            },
          },
          {
            step: 3,
            from: "Client",
            to: "Server",
            title: dropPacket ? "Retransmit Frame 2 -> Flush HoL Buffer" : "Frame 3 (seq=3) Delivered",
            badge: "RECOVERED",
            latencyMs: 14,
            cumulativeMs: dropPacket ? 113 : 42,
            status: "success",
            detail: dropPacket
              ? "Once missing seq=2 arrives, application finally reads frames 2, 3, and 4 together—introducing a jitter spike."
              : "Smooth ordered delivery under zero loss.",
            stateSnapshot: { "App Buffer Flushed": "Frames 1..3", "Max Frame Gap": dropPacket ? "99ms" : "14ms" },
          },
        ];
        return {
          steps: list,
          summaryMetric: [
            { label: "Transport", value: "TCP" },
            { label: "Total Jitter", value: dropPacket ? "113 ms" : "42 ms", tone: dropPacket ? "text-warning" : "text-success" },
            { label: "Reliability", value: "100% Ordered" },
            { label: "HoL Blocking", value: dropPacket ? "Triggered" : "None" },
          ],
          challengeMetNow: false,
          challengeHint: "Switch Transport to UDP while keeping Packet Drop enabled, then step through to observe zero Head-of-Line blocking.",
        };
      }

      const list: TimelineStep[] = [
        {
          step: 1,
          from: "Client",
          to: "Server",
          title: "Datagram 1 (timestamp=10ms)",
          badge: "UDP DGRAM",
          latencyMs: 12,
          cumulativeMs: 12,
          status: "hit",
          detail: "Fire-and-forget datagram delivered immediately to app socket without connection state.",
          stateSnapshot: { "HoL Blocked": "Never", Retransmits: "0", Mode: "Unreliable Datagrams" },
        },
        {
          step: 2,
          from: "Client",
          to: "Server",
          title: dropPacket ? "Datagram 2 DROPPED (Skipped)" : "Datagram 2 Delivered",
          badge: dropPacket ? "DROPPED" : "DELIVERED",
          latencyMs: 12,
          cumulativeMs: 24,
          status: dropPacket ? "error" : "hit",
          detail: dropPacket
            ? "Network drops Datagram 2; UDP does NOT wait or retransmit stale voice/telemetry state."
            : "Arrives directly at application without handshake latency.",
          stateSnapshot: { "HoL Blocked": "No", "Packet 2 State": dropPacket ? "Dropped (No Retry)" : "Delivered" },
        },
        {
          step: 3,
          from: "Client",
          to: "Server",
          title: "Datagram 3 Immediate Playback (No Stall)",
          badge: "LOW JITTER",
          latencyMs: 12,
          cumulativeMs: 36,
          status: "success",
          detail: "App processes Datagram 3 right on schedule at T+36ms, keeping real-time voice/gaming responsive.",
          stateSnapshot: { "Playback Jitter": "0ms HoL stall", "Total Elapsed": "36ms" },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: "Transport", value: "UDP", tone: "text-accent" },
          { label: "Delivery Span", value: "36 ms", tone: "text-success" },
          { label: "Reliability", value: dropPacket ? "Best-Effort (1 drop)" : "Best-Effort" },
          { label: "HoL Blocking", value: "0 ms" },
        ],
        challengeMetNow: dropPacket && activeStepIndex >= list.length - 1,
        challengeHint: "Switch Transport to UDP while Packet Drop is active, then inspect Datagram 3 arriving without stalling.",
      };
    }

    if (scenarioKey === "tcp-three-way-handshake" || scenarioKey === "https-and-tls") {
      const result = simulateConnectionHandshake({
        protocol:
          scenarioKey === "tcp-three-way-handshake" ? "tcp" : tlsVersion,
        rttMs: 40,
        connectionReused: keepAliveReuse,
        dropSynAck: scenarioKey === "tcp-three-way-handshake" && dropPacket,
      });
      return {
        steps: result.steps.map((s) => ({
          step: s.step,
          from: s.from,
          to: s.to,
          title: s.packetLabel,
          badge: `${s.rttIndex} RTT`,
          latencyMs: s.step === 1 ? s.elapsedMs : s.elapsedMs - (result.steps[s.step - 2]?.elapsedMs ?? 0),
          cumulativeMs: s.elapsedMs,
          status: s.lost ? "error" : s.tcpStateServer.includes("ESTABLISHED") || s.tcpStateClient === "ENCRYPTED_DATA" ? "success" : "normal",
          detail: s.explanation,
          stateSnapshot: {
            "Client State": s.tcpStateClient,
            "Server State": s.tcpStateServer,
            "Cumulative Delay": `${s.elapsedMs}ms`,
          },
        })),
        summaryMetric: [
          { label: "Protocol", value: scenarioKey === "tcp-three-way-handshake" ? "TCP" : tlsVersion.toUpperCase() },
          { label: "Handshake RTTs", value: `${result.handshakeRtts} RTT`, tone: result.handshakeRtts <= 2 ? "text-success" : "text-warning" },
          { label: "Time to 1st App Byte", value: `${result.timeToFirstAppByteMs} ms` },
          { label: "Keep-Alive Reuse", value: keepAliveReuse ? "Enabled" : "Cold Socket" },
        ],
        challengeMetNow:
          scenarioKey === "tcp-three-way-handshake"
            ? !dropPacket && activeStepIndex >= result.steps.length - 1
            : tlsVersion === "tls13" && keepAliveReuse && activeStepIndex >= result.steps.length - 1,
        challengeHint:
          scenarioKey === "tcp-three-way-handshake"
            ? "Disable SYN-ACK Packet Drop and complete the final ACK step to reach ESTABLISHED in 1.5 RTT."
            : "Select TLS 1.3 and enable Pooled Keep-Alive Reuse, then step through to inspect zero-handshake latency.",
      };
    }

    if (scenarioKey === "http-request-lifecycle") {
      const delay = decomposeNetworkDelay({
        distanceKm: 1800,
        bandwidthMbps: 50,
        payloadBytes: 64_000,
        queueDelayMs: 6,
        processingDelayMs: 18,
      });
      const tcpSteps = simulateConnectionHandshake({
        protocol: "tls13",
        rttMs: Math.round(delay.propagationMs * 2),
        connectionReused: keepAliveReuse,
      });
      const list: TimelineStep[] = [
        ...tcpSteps.steps.map((s) => ({
          step: s.step,
          from: s.from,
          to: s.to,
          title: s.packetLabel,
          badge: "TRANSPORT",
          latencyMs: 9,
          cumulativeMs: s.elapsedMs,
          status: "normal" as const,
          detail: s.explanation,
          stateSnapshot: { Phase: "Connection Setup", Client: s.tcpStateClient, Server: s.tcpStateServer },
        })),
        {
          step: tcpSteps.steps.length + 1,
          from: "Client",
          to: "Server",
          title: "GET /v1/orders?limit=20 (HTTP/2 HEADERS+DATA)",
          badge: "REQUEST",
          latencyMs: Math.round(delay.propagationMs + delay.transmissionMs),
          cumulativeMs: Math.round(tcpSteps.timeToFirstAppByteMs + delay.propagationMs + delay.transmissionMs),
          status: "normal",
          detail: `Propagation (${delay.propagationMs.toFixed(1)}ms) + Serialization (${delay.transmissionMs.toFixed(1)}ms).`,
          stateSnapshot: { Method: "GET", Serialization: `${delay.transmissionMs.toFixed(1)}ms`, Propagation: `${delay.propagationMs.toFixed(1)}ms` },
        },
        {
          step: tcpSteps.steps.length + 2,
          from: "Server",
          to: "Client",
          title: "HTTP/2 200 OK (JSON Payload 64 KB)",
          badge: "200 OK",
          latencyMs: Math.round(delay.queueMs + delay.processingMs + delay.propagationMs),
          cumulativeMs: Math.round(tcpSteps.timeToFirstAppByteMs + delay.totalOneWayMs * 2),
          status: "success",
          detail: "Reverse proxy routes to app worker; response headers & body stream back over persistent connection.",
          stateSnapshot: { Status: "200 OK", "Server Processing": `${delay.processingMs}ms`, Queueing: `${delay.queueMs}ms` },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: "Propagation (1800km)", value: `${delay.propagationMs.toFixed(1)} ms` },
          { label: "Serialization (64KB)", value: `${delay.transmissionMs.toFixed(1)} ms` },
          { label: "Connection Mode", value: keepAliveReuse ? "Keep-Alive" : "Cold TCP+TLS", tone: keepAliveReuse ? "text-success" : "text-warning" },
          { label: "Lifecycle Hops", value: `${list.length}` },
        ],
        challengeMetNow: keepAliveReuse && activeStepIndex >= list.length - 1,
        challengeHint: "Enable Keep-Alive Connection Reuse and step to 200 OK to eliminate cold TLS handshake RTTs.",
      };
    }

    if (scenarioKey === "rest-apis") {
      const safeRetry = restMethod === "PUT" || idempotencyKeyEnabled;
      const list: TimelineStep[] = [
        {
          step: 1,
          from: "Client",
          to: "API Gateway",
          title:
            restMethod === "POST"
              ? `POST /payments ${idempotencyKeyEnabled ? "(Idempotency-Key: k-91)" : "(No Idempotency Key)"}`
              : "PUT /orders/ord-42 (Idempotent Replace)",
          badge: "REQ #1",
          latencyMs: 24,
          cumulativeMs: 24,
          status: "normal",
          detail: "Server commits balance mutation in DB, then sends HTTP 201/200 response.",
          stateSnapshot: { "DB Ledger Count": "1 charge", Response: "Committed (in transit)" },
        },
        {
          step: 2,
          from: "API Gateway",
          to: "Client",
          title: "201/200 Response DROPPED -> Client Retry Timeout",
          badge: "TIMEOUT",
          latencyMs: 200,
          cumulativeMs: 224,
          status: "error",
          detail: "Network drops the response packet! Client cannot tell if server executed the mutation, so retry fires.",
          stateSnapshot: { "Client Knowledge": "Unknown", "Server DB Count": "1 charge" },
        },
        {
          step: 3,
          from: "Client",
          to: "API Gateway",
          title: safeRetry
            ? `Retry Accepted -> Deduplicated Cache Return (1 Charge Only)`
            : "Retry Executed Again -> DUPLICATE CHARGE (2 Charges!)",
          badge: safeRetry ? "SAFE RETRY" : "DUPLICATE MUTATION",
          latencyMs: 18,
          cumulativeMs: 242,
          status: safeRetry ? "success" : "error",
          detail: safeRetry
            ? restMethod === "PUT"
              ? "PUT replaces resource state at /orders/ord-42 identically without side-effect duplication."
              : "Idempotency store recognizes k-91 and replays stored 201 Created without re-charging."
            : "Non-idempotent POST without an Idempotency-Key creates a second ledger entry!",
          stateSnapshot: {
            "Final DB Charges": safeRetry ? "1 (Safe)" : "2 (BROKEN INVARIANT)",
            "Idempotency Safe": safeRetry ? "YES" : "NO",
          },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: "HTTP Method", value: restMethod },
          { label: "Idempotency Key", value: idempotencyKeyEnabled ? "Present" : "Absent" },
          { label: "DB Final Mutations", value: safeRetry ? "1" : "2 (Duplicate)", tone: safeRetry ? "text-success" : "text-danger" },
          { label: "Retry Outcome", value: safeRetry ? "Safe" : "Unsafe" },
        ],
        challengeMetNow: restMethod === "POST" && idempotencyKeyEnabled && activeStepIndex >= list.length - 1,
        challengeHint: "Keep Method = POST, enable Idempotency-Key protection, and step through the retry timeout to confirm 1 mutation.",
      };
    }

    // websocket-sse-polling
    const modeMap: Record<
      typeof realtimeMode,
      { readonly rpsOverhead: string; readonly direction: string; readonly steps: TimelineStep[] }
    > = {
      short_polling: {
        rpsOverhead: "High (Many Empty 304/200 Polls)",
        direction: "Client-Pull Timer",
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: "GET /messages (Poll #1 -> Empty)",
            badge: "HTTP POLL",
            latencyMs: 20,
            cumulativeMs: 20,
            status: "normal",
            detail: "Full HTTP headers sent every interval even when 0 events are ready.",
            stateSnapshot: { Overhead: "High headers/RTT", Direction: "Request -> Response" },
          },
          {
            step: 2,
            from: "Client",
            to: "Server",
            title: "GET /messages (Poll #2 -> Event Arrived Late)",
            badge: "STALE GAP",
            latencyMs: 1000,
            cumulativeMs: 1020,
            status: "error",
            detail: "Average delivery delay equals half the polling interval (~500ms–1000ms).",
            stateSnapshot: { Latency: "Up to 1000ms", WastedCalls: "90%+" },
          },
        ],
      },
      long_polling: {
        rpsOverhead: "Medium (Socket Re-open per Event)",
        direction: "Held HTTP Request",
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: "GET /events (Server Holds Connection Open)",
            badge: "HOLD",
            latencyMs: 15,
            cumulativeMs: 15,
            status: "normal",
            detail: "Server holds HTTP response until new data arrives or timeout.",
            stateSnapshot: { OpenConnections: "Held until event", Latency: "Immediate on event" },
          },
          {
            step: 2,
            from: "Server",
            to: "Client",
            title: "200 OK Payload -> Client Immediately Re-Polls",
            badge: "PUSH + RECONNECT",
            latencyMs: 12,
            cumulativeMs: 27,
            status: "normal",
            detail: "Avoids empty polls, but every single message incurs request teardown and re-establishment.",
            stateSnapshot: { ReconnectChurn: "1 HTTP req per msg", Direction: "Half-Duplex" },
          },
        ],
      },
      sse: {
        rpsOverhead: "Low (Single HTTP Stream)",
        direction: "Server -> Client Push",
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: "GET /stream (Accept: text/event-stream)",
            badge: "HTTP/2 STREAM",
            latencyMs: 18,
            cumulativeMs: 18,
            status: "normal",
            detail: "Standard HTTP request upgrades to long-lived UTF-8 event stream; built-in Last-Event-ID resume.",
            stateSnapshot: { Direction: "Server -> Client Only", Protocol: "Standard HTTP" },
          },
          {
            step: 2,
            from: "Server",
            to: "Client",
            title: "data: {token: 'hello'}\\n\\n (Zero Client Re-Poll)",
            badge: "PUSH EVENT",
            latencyMs: 10,
            cumulativeMs: 28,
            status: "hit",
            detail: "Minimal framing overhead for feeds, dashboards, and LLM token streaming.",
            stateSnapshot: { PushLatency: "10ms one-way", ClientSend: "Needs separate HTTP POST" },
          },
        ],
      },
      websocket: {
        rpsOverhead: "Minimal (2–6 Byte Frame Header)",
        direction: "Full-Duplex Bidirectional",
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: "GET /ws (Connection: Upgrade: websocket -> 101)",
            badge: "101 UPGRADE",
            latencyMs: 20,
            cumulativeMs: 20,
            status: "normal",
            detail: "One-time HTTP handshake promotes persistent TCP socket into binary-capable full-duplex frames.",
            stateSnapshot: { State: "FULL-DUPLEX", Status: "101 Switching Protocols" },
          },
          {
            step: 2,
            from: "Client <-> Server",
            to: "Bidirectional",
            title: "Simultaneous Binary/JSON Frames Both Ways",
            badge: "FULL DUPLEX",
            latencyMs: 8,
            cumulativeMs: 28,
            status: "success",
            detail: "Server and client push simultaneously over 1 open socket without HTTP header repetition.",
            stateSnapshot: { Framing: "2–6 byte header", Duplex: "Simultaneous Two-Way" },
          },
        ],
      },
    };
    const active = modeMap[realtimeMode];
    return {
      steps: active.steps,
      summaryMetric: [
        { label: "Transport Mode", value: realtimeMode.replace("_", " ").toUpperCase(), tone: "text-accent" },
        { label: "Directionality", value: active.direction },
        { label: "Wire Overhead", value: active.rpsOverhead },
      ],
      challengeMetNow: realtimeMode === "sse" && activeStepIndex >= active.steps.length - 1,
      challengeHint: "Switch to SSE (Server-Sent Events) and step to the pushed event frame to inspect server-to-client HTTP streaming.",
    };
  }, [
    scenarioKey,
    dnsCacheHit,
    dnsUdpDrop,
    transportMode,
    dropPacket,
    tlsVersion,
    keepAliveReuse,
    restMethod,
    idempotencyKeyEnabled,
    realtimeMode,
    activeStepIndex,
  ]);

  const clampedStepIdx = Math.min(activeStepIndex, Math.max(0, steps.length - 1));

  React.useEffect(() => {
    setActiveStepIndex(0);
    setAutoPlaying(false);
  }, [scenarioKey]);

  React.useEffect(() => {
    if (!autoPlaying) return;
    const timer = setInterval(() => {
      setActiveStepIndex((prev) => {
        if (prev >= steps.length - 1) {
          setAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 950);
    return () => clearInterval(timer);
  }, [autoPlaying, steps.length]);

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="flex flex-col rounded-md border border-border bg-surface p-4 space-y-4">
      {/* Header & Step Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">Protocol Sequence Explorer</Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            Step {clampedStepIdx + 1} / {steps.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setAutoPlaying((p) => !p)}
            className="h-7 gap-1 px-2.5 text-xs"
          >
            {autoPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {autoPlaying ? "Pause" : "Animate"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={clampedStepIdx <= 0}
            onClick={() => setActiveStepIndex((p) => Math.max(0, p - 1))}
            className="h-7 px-2"
            aria-label="Previous protocol step"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="default"
            disabled={clampedStepIdx >= steps.length - 1}
            onClick={() => setActiveStepIndex((p) => Math.min(steps.length - 1, p + 1))}
            className="h-7 gap-1 px-2.5 text-xs"
          >
            Next Step
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setAutoPlaying(false);
              setActiveStepIndex(0);
            }}
            className="h-7 px-2"
            aria-label="Reset steps"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Scenario-Specific Interactive Parameters */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-background/70 px-3 py-2 text-xs">
        <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-muted-foreground">
          Controls:
        </span>

        {scenarioKey === "dns-resolution" && (
          <>
            <Button
              type="button"
              size="sm"
              variant={dnsCacheHit ? "default" : "outline"}
              onClick={() => {
                setDnsCacheHit((v) => !v);
                setActiveStepIndex(0);
              }}
              className="h-6 px-2 text-[11px]"
            >
              Recursive Cache: {dnsCacheHit ? "HIT (Warm)" : "MISS (Cold)"}
            </Button>
            {!dnsCacheHit && (
              <Button
                type="button"
                size="sm"
                variant={dnsUdpDrop ? "danger" : "outline"}
                onClick={() => {
                  setDnsUdpDrop((v) => !v);
                  setActiveStepIndex(0);
                }}
                className="h-6 px-2 text-[11px]"
              >
                UDP Packet Drop: {dnsUdpDrop ? "ON" : "OFF"}
              </Button>
            )}
          </>
        )}

        {scenarioKey === "tcp-vs-udp" && (
          <>
            {(["tcp", "udp"] as const).map((mode) => (
              <Button
                key={mode}
                type="button"
                size="sm"
                variant={transportMode === mode ? "default" : "outline"}
                onClick={() => {
                  setTransportMode(mode);
                  setActiveStepIndex(0);
                }}
                className="h-6 px-2.5 text-[11px] uppercase"
              >
                {mode}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={dropPacket ? "danger" : "outline"}
              onClick={() => {
                setDropPacket((v) => !v);
                setActiveStepIndex(0);
              }}
              className="h-6 px-2 text-[11px]"
            >
              Inject Packet Loss: {dropPacket ? "ON" : "OFF"}
            </Button>
          </>
        )}

        {scenarioKey === "tcp-three-way-handshake" && (
          <Button
            type="button"
            size="sm"
            variant={dropPacket ? "danger" : "outline"}
            onClick={() => {
              setDropPacket((v) => !v);
              setActiveStepIndex(0);
            }}
            className="h-6 px-2 text-[11px]"
          >
            Drop SYN-ACK: {dropPacket ? "ON" : "OFF"}
          </Button>
        )}

        {scenarioKey === "https-and-tls" && (
          <>
            {(["tls12", "tls13"] as const).map((ver) => (
              <Button
                key={ver}
                type="button"
                size="sm"
                variant={tlsVersion === ver ? "default" : "outline"}
                onClick={() => {
                  setTlsVersion(ver);
                  setActiveStepIndex(0);
                }}
                className="h-6 px-2.5 text-[11px] uppercase"
              >
                {ver === "tls12" ? "TLS 1.2 (2-RTT)" : "TLS 1.3 (1-RTT)"}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={keepAliveReuse ? "default" : "outline"}
              onClick={() => {
                setKeepAliveReuse((v) => !v);
                setActiveStepIndex(0);
              }}
              className="h-6 px-2 text-[11px]"
            >
              Pooled Keep-Alive: {keepAliveReuse ? "ON" : "OFF"}
            </Button>
          </>
        )}

        {scenarioKey === "http-request-lifecycle" && (
          <Button
            type="button"
            size="sm"
            variant={keepAliveReuse ? "default" : "outline"}
            onClick={() => {
              setKeepAliveReuse((v) => !v);
              setActiveStepIndex(0);
            }}
            className="h-6 px-2 text-[11px]"
          >
            Keep-Alive Reuse: {keepAliveReuse ? "ON (Pooled)" : "OFF (Cold Handshake)"}
          </Button>
        )}

        {scenarioKey === "rest-apis" && (
          <>
            {(["POST", "PUT"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={restMethod === m ? "default" : "outline"}
                onClick={() => {
                  setRestMethod(m);
                  setActiveStepIndex(0);
                }}
                className="h-6 px-2.5 font-mono-tabular text-[11px]"
              >
                {m}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={idempotencyKeyEnabled ? "default" : "outline"}
              onClick={() => {
                setIdempotencyKeyEnabled((v) => !v);
                setActiveStepIndex(0);
              }}
              className="h-6 px-2 text-[11px]"
            >
              Idempotency-Key Header: {idempotencyKeyEnabled ? "ON" : "OFF"}
            </Button>
          </>
        )}

        {scenarioKey === "websocket-sse-polling" &&
          (["short_polling", "long_polling", "sse", "websocket"] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={realtimeMode === mode ? "default" : "outline"}
              onClick={() => {
                setRealtimeMode(mode);
                setActiveStepIndex(0);
              }}
              className="h-6 px-2 text-[11px]"
            >
              {mode === "short_polling"
                ? "Short Poll"
                : mode === "long_polling"
                  ? "Long Poll"
                  : mode === "sse"
                    ? "SSE"
                    : "WebSocket"}
            </Button>
          ))}
      </div>

      {/* Summary Telemetry Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular">
        {summaryMetric.map((item) => (
          <div key={item.label} className="rounded border border-border bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground">{item.label}</div>
            <div className={cn("text-xs font-semibold text-foreground", item.tone)}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Sequence Diagram Steps */}
      <div className="space-y-2">
        {steps.map((s, idx) => {
          const isCurrent = idx === clampedStepIdx;
          const isVisited = idx <= clampedStepIdx;
          return (
            <button
              key={`${s.step}-${s.title}`}
              type="button"
              onClick={() => setActiveStepIndex(idx)}
              className={cn(
                "w-full text-left rounded-md border p-3 transition-colors",
                isCurrent
                  ? "border-accent bg-accent-muted/30"
                  : isVisited
                    ? "border-border-strong bg-surface-elevated/40"
                    : "border-border bg-background/40 opacity-60 hover:opacity-90",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono-tabular rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                    #{s.step}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {s.from} → {s.to}
                  </span>
                  <span className="font-medium text-foreground">{s.title}</span>
                </div>
                <div className="flex items-center gap-2 font-mono-tabular text-[10px]">
                  <Badge
                    variant={
                      s.status === "error"
                        ? "danger"
                        : s.status === "hit" || s.status === "success"
                          ? "success"
                          : "muted"
                    }
                  >
                    {s.badge}
                  </Badge>
                  <span className="text-muted-foreground">
                    +{s.latencyMs}ms (T+{s.cumulativeMs}ms)
                  </span>
                </div>
              </div>
              {isCurrent && (
                <div className="mt-2 space-y-2 border-t border-border/60 pt-2">
                  <p className="text-xs text-muted-foreground leading-relaxed">{s.detail}</p>
                  <div className="flex flex-wrap gap-2 font-mono-tabular text-[10px]">
                    {Object.entries(s.stateSnapshot).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded border border-border bg-background px-2 py-0.5 text-foreground"
                      >
                        <span className="text-muted-foreground">{k}: </span>
                        <span className="font-semibold text-accent">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Interactive Challenge Bar */}
      <div
        className={cn(
          "flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-xs",
          challengePassed
            ? "border-success/40 bg-success-muted/15 text-foreground"
            : "border-border bg-background/60 text-muted-foreground",
        )}
      >
        <div className="flex items-start gap-2">
          {challengePassed ? (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          )}
          <div>
            <div className="font-medium text-foreground">
              {challengePassed ? "Interactive Verification Passed" : "Interactive Challenge Goal"}
            </div>
            <p className="mt-0.5 text-[11px]">{challengeHint}</p>
          </div>
        </div>
        {challengePassed && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
      </div>
    </div>
  );
}
