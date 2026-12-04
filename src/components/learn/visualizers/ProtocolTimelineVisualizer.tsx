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
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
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

function localizeDnsEndpoint(endpoint: string, locale: Locale): string {
  if (locale === "en") return endpoint;
  switch (endpoint) {
    case "Client Stub Resolver":
      return "Client Stub Resolver";
    case "Recursive Resolver (Cache)":
      return "Recursive Resolver (Cache)";
    case "Recursive Resolver":
      return "Recursive Resolver";
    case "Root Nameserver (.)":
      return "Root Nameserver (.)";
    case "Authoritative Nameserver":
      return "Authoritative Nameserver";
    default:
      return endpoint;
  }
}

function localizeHandshakeStep(
  step: ReturnType<typeof simulateConnectionHandshake>["steps"][number],
  protocol: "tcp" | "udp" | "tls12" | "tls13",
  locale: Locale,
): { readonly title: string; readonly detail: string } {
  if (locale === "en") {
    return { title: step.packetLabel, detail: step.explanation };
  }
  if (step.lost) {
    return {
      title: "TCP SYN-ACK (MẤT GÓI TRÊN ĐƯỜNG TRUYỀN)",
      detail: "Mất gói tin gây chờ hết hạn RTO trước khi gửi lại SYN/SYN-ACK thành công.",
    };
  }
  if (step.packetLabel.includes("Pooled Keep-Alive")) {
    return {
      title: "Dữ liệu ứng dụng HTTP/TLS (Keep-Alive dùng lại)",
      detail: "Connection pooling tái sử dụng kết nối TCP+TLS sẵn có, tiết kiệm 1–3 RTT trước khi truyền dữ liệu.",
    };
  }
  if (step.packetLabel.startsWith("TCP SYN (")) {
    return {
      title: "TCP SYN (seq=1000)",
      detail: "Client khởi tạo kết nối với số thứ tự ban đầu ngẫu nhiên (ISN=1000).",
    };
  }
  if (step.packetLabel.startsWith("TCP SYN-ACK (")) {
    return {
      title: "TCP SYN-ACK (seq=5000, ack=1001)",
      detail: "Server xác nhận ISN+1 của Client và thông báo ISN=5000 của mình.",
    };
  }
  if (step.packetLabel.startsWith("TCP ACK + TLS 1.3")) {
    return {
      title: "TCP ACK + TLS 1.3 ClientHello + KeyShare",
      detail: "Client ghép kèm TLS 1.3 ClientHello vào gói TCP ACK cuối cùng để chồng lấp bước thiết lập mã hóa.",
    };
  }
  if (step.packetLabel.startsWith("TCP ACK (")) {
    return {
      title: "TCP ACK (ack=5001)",
      detail: "Hoàn tất bắt tay 3 bước TCP; kết nối chuyển sang trạng thái ESTABLISHED.",
    };
  }
  if (step.packetLabel.startsWith("TLS 1.3 ServerHello")) {
    return {
      title: "TLS 1.3 ServerHello + Chứng chỉ + Finished",
      detail: "TLS 1.3 thương lượng bộ mã và key share trong 1 TLS RTT (tổng 2 RTT tính cả TCP).",
    };
  }
  if (step.packetLabel.startsWith("TLS Finished + Encrypted")) {
    return {
      title: "TLS Finished + HTTP Request đã mã hóa",
      detail: "HTTP Request mã hóa được gửi đi ngay sau khi xác minh Finished từ Server.",
    };
  }
  if (step.packetLabel === "TLS 1.2 ClientHello") {
    return {
      title: "TLS 1.2 ClientHello",
      detail: "Client phải chờ TCP ACK hoàn tất mới bắt đầu trao đổi cipher suite của TLS 1.2.",
    };
  }
  if (step.packetLabel.startsWith("TLS 1.2 ServerHello")) {
    return {
      title: "TLS 1.2 ServerHello + Certificate + ServerKeyExchange",
      detail: "Server gửi chuỗi chứng chỉ X.509 và tham số ECDHE tạm thời.",
    };
  }
  if (step.packetLabel.startsWith("ClientKeyExchange")) {
    return {
      title: "ClientKeyExchange + ChangeCipherSpec + Finished",
      detail: "TLS RTT thứ 2 hoàn tất xác nhận khóa trước khi dữ liệu HTTP ứng dụng được truyền.",
    };
  }
  if (step.packetLabel.startsWith("Server ChangeCipherSpec")) {
    return {
      title: "Server ChangeCipherSpec + Cho phép HTTP mã hóa",
      detail:
        protocol === "tls12"
          ? "TLS 1.2 cần đủ 3 RTT (1 TCP + 2 TLS) trước khi trao đổi payload đã mã hóa."
          : step.explanation,
    };
  }
  return { title: step.packetLabel, detail: step.explanation };
}

export function ProtocolTimelineVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: ProtocolTimelineVisualizerProps): React.JSX.Element {
  const locale = useLocale();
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
        steps: dns.hops.map((h) => {
          let title = h.action;
          let detail = h.detail;
          if (locale === "vi") {
            if (h.cacheStatus === "hit") {
              title = `A? ${dns.domain} -> CACHED HIT`;
              detail = `Recursive resolver trả về ${dns.resolvedIp} ngay lập tức từ hot cache (TTL còn lại ${dns.ttlSeconds}s).`;
            } else if (h.cacheStatus === "miss") {
              title = `A? ${dns.domain} (Cache Miss)`;
              detail = "Chưa có bản ghi hoặc TTL đã hết hạn; recursive resolver bắt đầu phân giải lặp.";
            } else if (h.cacheStatus === "retry") {
              title = "Hết thời gian chờ UDP -> Gửi lại";
              detail = "Truy vấn UDP phi trạng thái bị rơi trên đường truyền; resolver thử lại sau bộ đếm backoff.";
            } else if (h.cacheStatus === "referral" && h.from === "Recursive Resolver" && h.to.startsWith("Root")) {
              title = "Truy vấn lặp -> Chuyển hướng tới .dev TLD";
              detail = "Root nameserver ủy quyền thẩm quyền vùng .dev cho các TLD nameserver.";
            } else if (h.cacheStatus === "referral") {
              title = `Chuyển hướng tới Authoritative NS của ${dns.domain}`;
              detail = "TLD nameserver phản hồi bản ghi NS glue trỏ tới authoritative server.";
            } else if (h.cacheStatus === "answer") {
              title = `Bản ghi A xác thực: ${dns.resolvedIp} (TTL ${dns.ttlSeconds}s)`;
              detail = "Recursive resolver lưu cache bản ghi theo TTL và trả IP về cho stub resolver.";
            }
          }
          return {
            step: h.step,
            from: localizeDnsEndpoint(h.from, locale),
            to: localizeDnsEndpoint(h.to, locale),
            title,
            badge: h.cacheStatus.toUpperCase(),
            latencyMs: h.durationMs,
            cumulativeMs: h.cumulativeMs,
            status:
              h.cacheStatus === "hit" || h.cacheStatus === "answer"
                ? "hit"
                : h.cacheStatus === "retry"
                  ? "error"
                  : "normal",
            detail,
            stateSnapshot: {
              [tBi(locale, "Tên miền", "Domain")]: dns.domain,
              [tBi(locale, "IP phân giải", "Resolved IP")]: dns.resolvedIp,
              TTL: `${dns.ttlSeconds}s`,
              [tBi(locale, "Trạng thái Cache", "Cache Status")]: h.cacheStatus.toUpperCase(),
            },
          };
        }),
        summaryMetric: [
          {
            label: tBi(locale, "Tổng thời gian phân giải", "Total Resolution"),
            value: `${dns.totalMs} ms`,
            tone: dns.cacheHit ? "text-success" : "text-accent",
          },
          { label: tBi(locale, "Số bước DNS", "DNS Hops"), value: `${dns.hops.length}` },
          {
            label: tBi(locale, "Trạng thái Cache", "Cache State"),
            value: dns.cacheHit
              ? tBi(locale, "Recursive HIT", "Recursive HIT")
              : tBi(locale, "Cold Miss", "Cold Miss"),
          },
          { label: tBi(locale, "TTL bản ghi", "Record TTL"), value: `${dns.ttlSeconds}s` },
        ],
        challengeMetNow: dnsCacheHit && activeStepIndex >= dns.hops.length - 1,
        challengeHint: tBi(
          locale,
          "Bật Cache đệ quy ở chế độ HIT và bước đến kết quả phân giải để kiểm chứng tra cứu DNS dưới 10ms.",
          "Enable Recursive Cache Hit and step to the resolved answer to verify sub-10ms cached DNS lookup.",
        ),
      };
    }

    if (scenarioKey === "tcp-vs-udp") {
      if (transportMode === "tcp") {
        const list: TimelineStep[] = [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: tBi(locale, "Khung 1 (seq=1) · Gói Video/Telemetry", "Frame 1 (seq=1) · Video/Telemetry chunk"),
            badge: "TCP STREAM",
            latencyMs: 14,
            cumulativeMs: 14,
            status: "hit",
            detail: tBi(
              locale,
              "Gói tin đúng thứ tự được giao sạch sẽ và xác nhận ACK.",
              "In-order packet delivered cleanly and acknowledged.",
            ),
            stateSnapshot: {
              [tBi(locale, "Nghẽn HoL", "HoL Blocked")]: tBi(locale, "Không", "No"),
              [tBi(locale, "Gửi lại", "Retransmits")]: "0",
              [tBi(locale, "Chế độ", "Mode")]: tBi(locale, "Luồng byte có thứ tự", "Ordered Byte Stream"),
            },
          },
          {
            step: 2,
            from: "Client",
            to: "Server",
            title: dropPacket
              ? tBi(locale, "Khung 2 (seq=2) MẤT TRÊN ĐƯỜNG TRUYỀN", "Frame 2 (seq=2) LOST ON WIRE")
              : tBi(locale, "Khung 2 (seq=2) Đã giao", "Frame 2 (seq=2) Delivered"),
            badge: dropPacket ? tBi(locale, "MẤT GÓI", "PACKET LOSS") : "ACK 3",
            latencyMs: dropPacket ? 85 : 14,
            cumulativeMs: dropPacket ? 99 : 28,
            status: dropPacket ? "error" : "hit",
            detail: dropPacket
              ? tBi(
                  locale,
                  "TCP phát hiện khoảng trống qua DupACK / RTO; các khung 3–4 bị kẹt lại trong bộ đệm nhận của kernel (nghẽn Head-of-Line).",
                  "TCP detects gap via DupACKs / RTO; Frames 3–4 sit stalled in kernel receive buffer (Head-of-Line Blocking).",
                )
              : tBi(
                  locale,
                  "Giao tuần tự mượt mà không kích hoạt nghẽn Head-of-Line.",
                  "Delivered sequentially without triggering Head-of-Line blocking.",
                ),
            stateSnapshot: {
              [tBi(locale, "Nghẽn HoL", "HoL Blocked")]: dropPacket
                ? tBi(locale, "CÓ (Khung 3+ bị kẹt)", "YES (Frames 3+ stalled)")
                : tBi(locale, "Không", "No"),
              [tBi(locale, "Gửi lại", "Retransmits")]: dropPacket
                ? tBi(locale, "1 đang chờ", "1 pending")
                : "0",
              [tBi(locale, "Đảm bảo", "Guarantee")]: tBi(locale, "Không mất gói, đúng thứ tự", "Lossless Ordered"),
            },
          },
          {
            step: 3,
            from: "Client",
            to: "Server",
            title: dropPacket
              ? tBi(locale, "Gửi lại Khung 2 -> Xả bộ đệm HoL", "Retransmit Frame 2 -> Flush HoL Buffer")
              : tBi(locale, "Khung 3 (seq=3) Đã giao", "Frame 3 (seq=3) Delivered"),
            badge: tBi(locale, "ĐÃ KHÔI PHỤC", "RECOVERED"),
            latencyMs: 14,
            cumulativeMs: dropPacket ? 113 : 42,
            status: "success",
            detail: dropPacket
              ? tBi(
                  locale,
                  "Khi seq=2 bị thiếu đến nơi, ứng dụng mới đọc được đồng loạt khung 2, 3, 4 — gây gai jitter.",
                  "Once missing seq=2 arrives, application finally reads frames 2, 3, and 4 together—introducing a jitter spike.",
                )
              : tBi(
                  locale,
                  "Giao nhận có thứ tự mượt mà khi không có mất gói.",
                  "Smooth ordered delivery under zero loss.",
                ),
            stateSnapshot: {
              [tBi(locale, "Đã xả App Buffer", "App Buffer Flushed")]: tBi(locale, "Khung 1..3", "Frames 1..3"),
              [tBi(locale, "Khoảng trễ tối đa", "Max Frame Gap")]: dropPacket ? "99ms" : "14ms",
            },
          },
        ];
        return {
          steps: list,
          summaryMetric: [
            { label: tBi(locale, "Giao vận", "Transport"), value: "TCP" },
            {
              label: tBi(locale, "Tổng Jitter", "Total Jitter"),
              value: dropPacket ? "113 ms" : "42 ms",
              tone: dropPacket ? "text-warning" : "text-success",
            },
            { label: tBi(locale, "Độ tin cậy", "Reliability"), value: tBi(locale, "100% đúng thứ tự", "100% Ordered") },
            {
              label: tBi(locale, "Nghẽn HoL", "HoL Blocking"),
              value: dropPacket ? tBi(locale, "Bị kích hoạt", "Triggered") : tBi(locale, "Không", "None"),
            },
          ],
          challengeMetNow: false,
          challengeHint: tBi(
            locale,
            "Chuyển giao vận sang UDP trong khi vẫn bật mất gói, sau đó duyệt qua từng bước để thấy không bị nghẽn Head-of-Line.",
            "Switch Transport to UDP while keeping Packet Drop enabled, then step through to observe zero Head-of-Line blocking.",
          ),
        };
      }

      const list: TimelineStep[] = [
        {
          step: 1,
          from: "Client",
          to: "Server",
          title: tBi(locale, "Datagram 1 (timestamp=10ms)", "Datagram 1 (timestamp=10ms)"),
          badge: "UDP DGRAM",
          latencyMs: 12,
          cumulativeMs: 12,
          status: "hit",
          detail: tBi(
            locale,
            "Datagram bắn-và-quên được giao ngay tới socket ứng dụng mà không cần giữ trạng thái kết nối.",
            "Fire-and-forget datagram delivered immediately to app socket without connection state.",
          ),
          stateSnapshot: {
            [tBi(locale, "Nghẽn HoL", "HoL Blocked")]: tBi(locale, "Không bao giờ", "Never"),
            [tBi(locale, "Gửi lại", "Retransmits")]: "0",
            [tBi(locale, "Chế độ", "Mode")]: tBi(locale, "Datagram không đảm bảo", "Unreliable Datagrams"),
          },
        },
        {
          step: 2,
          from: "Client",
          to: "Server",
          title: dropPacket
            ? tBi(locale, "Datagram 2 BỊ RƠI (Bỏ qua)", "Datagram 2 DROPPED (Skipped)")
            : tBi(locale, "Datagram 2 Đã giao", "Datagram 2 Delivered"),
          badge: dropPacket ? tBi(locale, "ĐÃ RƠI", "DROPPED") : tBi(locale, "ĐÃ GIAO", "DELIVERED"),
          latencyMs: 12,
          cumulativeMs: 24,
          status: dropPacket ? "error" : "hit",
          detail: dropPacket
            ? tBi(
                locale,
                "Mạng làm rơi Datagram 2; UDP KHÔNG chờ đợi hay gửi lại dữ liệu thoại/telemetry đã cũ.",
                "Network drops Datagram 2; UDP does NOT wait or retransmit stale voice/telemetry state.",
              )
            : tBi(
                locale,
                "Đến thẳng ứng dụng mà không tốn độ trễ bắt tay.",
                "Arrives directly at application without handshake latency.",
              ),
          stateSnapshot: {
            [tBi(locale, "Nghẽn HoL", "HoL Blocked")]: tBi(locale, "Không", "No"),
            [tBi(locale, "Trạng thái Gói 2", "Packet 2 State")]: dropPacket
              ? tBi(locale, "Bị rơi (Không gửi lại)", "Dropped (No Retry)")
              : tBi(locale, "Đã giao", "Delivered"),
          },
        },
        {
          step: 3,
          from: "Client",
          to: "Server",
          title: tBi(
            locale,
            "Datagram 3 Phát ngay lập tức (Không khựng)",
            "Datagram 3 Immediate Playback (No Stall)",
          ),
          badge: tBi(locale, "JITTER THẤP", "LOW JITTER"),
          latencyMs: 12,
          cumulativeMs: 36,
          status: "success",
          detail: tBi(
            locale,
            "Ứng dụng xử lý Datagram 3 đúng nhịp ở mốc T+36ms, giữ thoại thời gian thực và game luôn mượt.",
            "App processes Datagram 3 right on schedule at T+36ms, keeping real-time voice/gaming responsive.",
          ),
          stateSnapshot: {
            [tBi(locale, "Jitter phát lại", "Playback Jitter")]: tBi(locale, "0ms nghẽn HoL", "0ms HoL stall"),
            [tBi(locale, "Tổng thời gian", "Total Elapsed")]: "36ms",
          },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: tBi(locale, "Giao vận", "Transport"), value: "UDP", tone: "text-accent" },
          { label: tBi(locale, "Khoảng giao nhận", "Delivery Span"), value: "36 ms", tone: "text-success" },
          {
            label: tBi(locale, "Độ tin cậy", "Reliability"),
            value: dropPacket
              ? tBi(locale, "Best-Effort (rơi 1 gói)", "Best-Effort (1 drop)")
              : "Best-Effort",
          },
          { label: tBi(locale, "Nghẽn HoL", "HoL Blocking"), value: "0 ms" },
        ],
        challengeMetNow: dropPacket && activeStepIndex >= list.length - 1,
        challengeHint: tBi(
          locale,
          "Chuyển giao vận sang UDP khi đang bật mất gói, rồi kiểm tra Datagram 3 đến nơi mà không bị khựng.",
          "Switch Transport to UDP while Packet Drop is active, then inspect Datagram 3 arriving without stalling.",
        ),
      };
    }

    if (scenarioKey === "tcp-three-way-handshake" || scenarioKey === "https-and-tls") {
      const protocol = scenarioKey === "tcp-three-way-handshake" ? "tcp" : tlsVersion;
      const result = simulateConnectionHandshake({
        protocol,
        rttMs: 40,
        connectionReused: keepAliveReuse,
        dropSynAck: scenarioKey === "tcp-three-way-handshake" && dropPacket,
      });
      return {
        steps: result.steps.map((s) => {
          const localized = localizeHandshakeStep(s, protocol, locale);
          return {
            step: s.step,
            from: s.from,
            to: s.to,
            title: localized.title,
            badge: `${s.rttIndex} RTT`,
            latencyMs: s.step === 1 ? s.elapsedMs : s.elapsedMs - (result.steps[s.step - 2]?.elapsedMs ?? 0),
            cumulativeMs: s.elapsedMs,
            status: s.lost
              ? "error"
              : s.tcpStateServer.includes("ESTABLISHED") || s.tcpStateClient === "ENCRYPTED_DATA"
                ? "success"
                : "normal",
            detail: localized.detail,
            stateSnapshot: {
              [tBi(locale, "Trạng thái Client", "Client State")]: s.tcpStateClient,
              [tBi(locale, "Trạng thái Server", "Server State")]: s.tcpStateServer,
              [tBi(locale, "Độ trễ tích lũy", "Cumulative Delay")]: `${s.elapsedMs}ms`,
            },
          };
        }),
        summaryMetric: [
          {
            label: tBi(locale, "Giao thức", "Protocol"),
            value: scenarioKey === "tcp-three-way-handshake" ? "TCP" : tlsVersion === "tls13" ? "TLS 1.3" : "TLS 1.2",
          },
          {
            label: tBi(locale, "Số RTT bắt tay", "Handshake RTTs"),
            value: `${result.handshakeRtts} RTT`,
            tone: result.handshakeRtts <= 2 ? "text-success" : "text-warning",
          },
          { label: tBi(locale, "Tới byte ứng dụng đầu", "Time to 1st App Byte"), value: `${result.timeToFirstAppByteMs} ms` },
          {
            label: tBi(locale, "Dùng lại Keep-Alive", "Keep-Alive Reuse"),
            value: keepAliveReuse
              ? tBi(locale, "Đã bật", "Enabled")
              : tBi(locale, "Socket mới", "Cold Socket"),
          },
        ],
        challengeMetNow:
          scenarioKey === "tcp-three-way-handshake"
            ? !dropPacket && activeStepIndex >= result.steps.length - 1
            : tlsVersion === "tls13" && keepAliveReuse && activeStepIndex >= result.steps.length - 1,
        challengeHint:
          scenarioKey === "tcp-three-way-handshake"
            ? tBi(
                locale,
                "Tắt rơi gói SYN-ACK và hoàn tất bước ACK cuối cùng để đạt ESTABLISHED trong 1.5 RTT.",
                "Disable SYN-ACK Packet Drop and complete the final ACK step to reach ESTABLISHED in 1.5 RTT.",
              )
            : tBi(
                locale,
                "Chọn TLS 1.3 và bật Pooled Keep-Alive Reuse, rồi bước qua để xem độ trễ không cần bắt tay lại.",
                "Select TLS 1.3 and enable Pooled Keep-Alive Reuse, then step through to inspect zero-handshake latency.",
              ),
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
        ...tcpSteps.steps.map((s) => {
          const localized = localizeHandshakeStep(s, "tls13", locale);
          return {
            step: s.step,
            from: s.from,
            to: s.to,
            title: localized.title,
            badge: "TRANSPORT",
            latencyMs: 9,
            cumulativeMs: s.elapsedMs,
            status: "normal" as const,
            detail: localized.detail,
            stateSnapshot: {
              [tBi(locale, "Pha", "Phase")]: tBi(locale, "Thiết lập kết nối", "Connection Setup"),
              Client: s.tcpStateClient,
              Server: s.tcpStateServer,
            },
          };
        }),
        {
          step: tcpSteps.steps.length + 1,
          from: "Client",
          to: "Server",
          title: "GET /v1/orders?limit=20 (HTTP/2 HEADERS+DATA)",
          badge: "REQUEST",
          latencyMs: Math.round(delay.propagationMs + delay.transmissionMs),
          cumulativeMs: Math.round(tcpSteps.timeToFirstAppByteMs + delay.propagationMs + delay.transmissionMs),
          status: "normal",
          detail: tBi(
            locale,
            `Truyền lan (${delay.propagationMs.toFixed(1)}ms) + Tuần tự hóa (${delay.transmissionMs.toFixed(1)}ms).`,
            `Propagation (${delay.propagationMs.toFixed(1)}ms) + Serialization (${delay.transmissionMs.toFixed(1)}ms).`,
          ),
          stateSnapshot: {
            [tBi(locale, "Phương thức", "Method")]: "GET",
            [tBi(locale, "Tuần tự hóa", "Serialization")]: `${delay.transmissionMs.toFixed(1)}ms`,
            [tBi(locale, "Truyền lan", "Propagation")]: `${delay.propagationMs.toFixed(1)}ms`,
          },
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
          detail: tBi(
            locale,
            "Reverse proxy định tuyến tới app worker; response headers & body stream về qua kết nối bền vững.",
            "Reverse proxy routes to app worker; response headers & body stream back over persistent connection.",
          ),
          stateSnapshot: {
            [tBi(locale, "Trạng thái", "Status")]: "200 OK",
            [tBi(locale, "Xử lý Server", "Server Processing")]: `${delay.processingMs}ms`,
            [tBi(locale, "Hàng đợi", "Queueing")]: `${delay.queueMs}ms`,
          },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: tBi(locale, "Truyền lan (1800km)", "Propagation (1800km)"), value: `${delay.propagationMs.toFixed(1)} ms` },
          { label: tBi(locale, "Tuần tự hóa (64KB)", "Serialization (64KB)"), value: `${delay.transmissionMs.toFixed(1)} ms` },
          {
            label: tBi(locale, "Chế độ kết nối", "Connection Mode"),
            value: keepAliveReuse
              ? "Keep-Alive"
              : tBi(locale, "TCP+TLS mới", "Cold TCP+TLS"),
            tone: keepAliveReuse ? "text-success" : "text-warning",
          },
          { label: tBi(locale, "Số bước vòng đời", "Lifecycle Hops"), value: `${list.length}` },
        ],
        challengeMetNow: keepAliveReuse && activeStepIndex >= list.length - 1,
        challengeHint: tBi(
          locale,
          "Bật dùng lại kết nối Keep-Alive và bước tới 200 OK để loại bỏ các RTT bắt tay TLS lạnh.",
          "Enable Keep-Alive Connection Reuse and step to 200 OK to eliminate cold TLS handshake RTTs.",
        ),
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
              ? `POST /payments ${
                  idempotencyKeyEnabled
                    ? "(Idempotency-Key: k-91)"
                    : tBi(locale, "(Không có Idempotency Key)", "(No Idempotency Key)")
                }`
              : tBi(locale, "PUT /orders/ord-42 (Thay thế lũy đẳng)", "PUT /orders/ord-42 (Idempotent Replace)"),
          badge: "REQ #1",
          latencyMs: 24,
          cumulativeMs: 24,
          status: "normal",
          detail: tBi(
            locale,
            "Server commit biến động số dư trong DB rồi gửi phản hồi HTTP 201/200.",
            "Server commits balance mutation in DB, then sends HTTP 201/200 response.",
          ),
          stateSnapshot: {
            [tBi(locale, "Số giao dịch DB", "DB Ledger Count")]: tBi(locale, "1 lần trừ tiền", "1 charge"),
            [tBi(locale, "Phản hồi", "Response")]: tBi(locale, "Đã commit (đang truyền)", "Committed (in transit)"),
          },
        },
        {
          step: 2,
          from: "API Gateway",
          to: "Client",
          title: tBi(
            locale,
            "Phản hồi 201/200 BỊ RƠI -> Client Timeout thử lại",
            "201/200 Response DROPPED -> Client Retry Timeout",
          ),
          badge: "TIMEOUT",
          latencyMs: 200,
          cumulativeMs: 224,
          status: "error",
          detail: tBi(
            locale,
            "Mạng làm rơi gói phản hồi! Client không thể biết Server đã thực thi hay chưa nên kích hoạt retry.",
            "Network drops the response packet! Client cannot tell if server executed the mutation, so retry fires.",
          ),
          stateSnapshot: {
            [tBi(locale, "Client biết được", "Client Knowledge")]: tBi(locale, "Không rõ", "Unknown"),
            [tBi(locale, "Số giao dịch DB", "Server DB Count")]: tBi(locale, "1 lần trừ tiền", "1 charge"),
          },
        },
        {
          step: 3,
          from: "Client",
          to: "API Gateway",
          title: safeRetry
            ? tBi(
                locale,
                "Retry được chấp nhận -> Trả kết quả đã lưu chống trùng (Chỉ 1 lần trừ tiền)",
                "Retry Accepted -> Deduplicated Cache Return (1 Charge Only)",
              )
            : tBi(
                locale,
                "Retry thực thi lại -> TRỪ TIỀN TRÙNG LẶP (2 lần!)",
                "Retry Executed Again -> DUPLICATE CHARGE (2 Charges!)",
              ),
          badge: safeRetry
            ? tBi(locale, "RETRY AN TOÀN", "SAFE RETRY")
            : tBi(locale, "GHI TRÙNG LẶP", "DUPLICATE MUTATION"),
          latencyMs: 18,
          cumulativeMs: 242,
          status: safeRetry ? "success" : "error",
          detail: safeRetry
            ? restMethod === "PUT"
              ? tBi(
                  locale,
                  "PUT thay thế trạng thái tài nguyên tại /orders/ord-42 giống hệt nhau mà không nhân đôi tác dụng phụ.",
                  "PUT replaces resource state at /orders/ord-42 identically without side-effect duplication.",
                )
              : tBi(
                  locale,
                  "Kho Idempotency nhận diện khóa k-91 và phát lại phản hồi 201 Created đã lưu mà không trừ tiền lại.",
                  "Idempotency store recognizes k-91 and replays stored 201 Created without re-charging.",
                )
            : tBi(
                locale,
                "POST không lũy đẳng khi thiếu Idempotency-Key sẽ tạo thêm bản ghi sổ cái thứ hai!",
                "Non-idempotent POST without an Idempotency-Key creates a second ledger entry!",
              ),
          stateSnapshot: {
            [tBi(locale, "Số lần trừ tiền cuối", "Final DB Charges")]: safeRetry
              ? tBi(locale, "1 (An toàn)", "1 (Safe)")
              : tBi(locale, "2 (VI PHẠM BẤT BIẾN)", "2 (BROKEN INVARIANT)"),
            [tBi(locale, "An toàn lũy đẳng", "Idempotency Safe")]: safeRetry
              ? tBi(locale, "CÓ", "YES")
              : tBi(locale, "KHÔNG", "NO"),
          },
        },
      ];
      return {
        steps: list,
        summaryMetric: [
          { label: tBi(locale, "Phương thức HTTP", "HTTP Method"), value: restMethod },
          {
            label: "Idempotency Key",
            value: idempotencyKeyEnabled
              ? tBi(locale, "Có mặt", "Present")
              : tBi(locale, "Không có", "Absent"),
          },
          {
            label: tBi(locale, "Biến động DB cuối", "DB Final Mutations"),
            value: safeRetry ? "1" : tBi(locale, "2 (Trùng lặp)", "2 (Duplicate)"),
            tone: safeRetry ? "text-success" : "text-danger",
          },
          {
            label: tBi(locale, "Kết quả Retry", "Retry Outcome"),
            value: safeRetry ? tBi(locale, "An toàn", "Safe") : tBi(locale, "Không an toàn", "Unsafe"),
          },
        ],
        challengeMetNow: restMethod === "POST" && idempotencyKeyEnabled && activeStepIndex >= list.length - 1,
        challengeHint: tBi(
          locale,
          "Giữ Method = POST, bật bảo vệ Idempotency-Key và bước qua pha timeout retry để xác nhận chỉ có 1 biến động.",
          "Keep Method = POST, enable Idempotency-Key protection, and step through the retry timeout to confirm 1 mutation.",
        ),
      };
    }

    // websocket-sse-polling
    const modeMap: Record<
      typeof realtimeMode,
      { readonly rpsOverhead: string; readonly direction: string; readonly steps: TimelineStep[] }
    > = {
      short_polling: {
        rpsOverhead: tBi(locale, "Cao (Nhiều lượt Poll 304/200 rỗng)", "High (Many Empty 304/200 Polls)"),
        direction: tBi(locale, "Client chủ động kéo theo chu kỳ", "Client-Pull Timer"),
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: tBi(locale, "GET /messages (Poll #1 -> Rỗng)", "GET /messages (Poll #1 -> Empty)"),
            badge: "HTTP POLL",
            latencyMs: 20,
            cumulativeMs: 20,
            status: "normal",
            detail: tBi(
              locale,
              "Đầy đủ HTTP header được gửi lặp lại mỗi chu kỳ ngay cả khi có 0 sự kiện mới.",
              "Full HTTP headers sent every interval even when 0 events are ready.",
            ),
            stateSnapshot: {
              [tBi(locale, "Chi phí", "Overhead")]: tBi(locale, "Header/RTT cao", "High headers/RTT"),
              [tBi(locale, "Chiều truyền", "Direction")]: "Request -> Response",
            },
          },
          {
            step: 2,
            from: "Client",
            to: "Server",
            title: tBi(locale, "GET /messages (Poll #2 -> Nhận sự kiện trễ)", "GET /messages (Poll #2 -> Event Arrived Late)"),
            badge: tBi(locale, "TRỄ CHU KỲ", "STALE GAP"),
            latencyMs: 1000,
            cumulativeMs: 1020,
            status: "error",
            detail: tBi(
              locale,
              "Độ trễ giao nhận trung bình bằng một nửa chu kỳ poll (~500ms–1000ms).",
              "Average delivery delay equals half the polling interval (~500ms–1000ms).",
            ),
            stateSnapshot: {
              [tBi(locale, "Độ trễ", "Latency")]: tBi(locale, "Tới 1000ms", "Up to 1000ms"),
              [tBi(locale, "Lượt gọi lãng phí", "WastedCalls")]: "90%+",
            },
          },
        ],
      },
      long_polling: {
        rpsOverhead: tBi(locale, "Trung bình (Mở lại Socket mỗi sự kiện)", "Medium (Socket Re-open per Event)"),
        direction: tBi(locale, "Giữ mở HTTP Request", "Held HTTP Request"),
        steps: [
          {
            step: 1,
            from: "Client",
            to: "Server",
            title: tBi(locale, "GET /events (Server giữ mở kết nối)", "GET /events (Server Holds Connection Open)"),
            badge: "HOLD",
            latencyMs: 15,
            cumulativeMs: 15,
            status: "normal",
            detail: tBi(
              locale,
              "Server giữ phản hồi HTTP đến khi có dữ liệu mới hoặc hết timeout.",
              "Server holds HTTP response until new data arrives or timeout.",
            ),
            stateSnapshot: {
              [tBi(locale, "Kết nối mở", "OpenConnections")]: tBi(locale, "Giữ đến khi có sự kiện", "Held until event"),
              [tBi(locale, "Độ trễ", "Latency")]: tBi(locale, "Tức thì khi có sự kiện", "Immediate on event"),
            },
          },
          {
            step: 2,
            from: "Server",
            to: "Client",
            title: tBi(locale, "200 OK Payload -> Client lập tức Re-Poll", "200 OK Payload -> Client Immediately Re-Polls"),
            badge: "PUSH + RECONNECT",
            latencyMs: 12,
            cumulativeMs: 27,
            status: "normal",
            detail: tBi(
              locale,
              "Tránh được poll rỗng, nhưng mỗi thông điệp đều tốn chi phí đóng và thiết lập lại HTTP request.",
              "Avoids empty polls, but every single message incurs request teardown and re-establishment.",
            ),
            stateSnapshot: {
              [tBi(locale, "Chu kỳ kết nối lại", "ReconnectChurn")]: tBi(locale, "1 HTTP req mỗi msg", "1 HTTP req per msg"),
              [tBi(locale, "Chiều truyền", "Direction")]: tBi(locale, "Bán song công", "Half-Duplex"),
            },
          },
        ],
      },
      sse: {
        rpsOverhead: tBi(locale, "Thấp (1 luồng HTTP duy nhất)", "Low (Single HTTP Stream)"),
        direction: tBi(locale, "Server -> Client đẩy 1 chiều", "Server -> Client Push"),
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
            detail: tBi(
              locale,
              "HTTP request chuẩn nâng cấp thành luồng sự kiện UTF-8 dài hạn; hỗ trợ nối tiếp bằng Last-Event-ID.",
              "Standard HTTP request upgrades to long-lived UTF-8 event stream; built-in Last-Event-ID resume.",
            ),
            stateSnapshot: {
              [tBi(locale, "Chiều truyền", "Direction")]: tBi(locale, "Chỉ Server -> Client", "Server -> Client Only"),
              [tBi(locale, "Giao thức", "Protocol")]: tBi(locale, "HTTP chuẩn", "Standard HTTP"),
            },
          },
          {
            step: 2,
            from: "Server",
            to: "Client",
            title: tBi(
              locale,
              "data: {token: 'hello'}\\n\\n (Không cần Re-Poll)",
              "data: {token: 'hello'}\\n\\n (Zero Client Re-Poll)",
            ),
            badge: "PUSH EVENT",
            latencyMs: 10,
            cumulativeMs: 28,
            status: "hit",
            detail: tBi(
              locale,
              "Chi phí khung truyền tối thiểu cho news feed, dashboard và stream token LLM.",
              "Minimal framing overhead for feeds, dashboards, and LLM token streaming.",
            ),
            stateSnapshot: {
              [tBi(locale, "Độ trễ Push", "PushLatency")]: tBi(locale, "10ms 1 chiều", "10ms one-way"),
              [tBi(locale, "Client gửi lên", "ClientSend")]: tBi(locale, "Cần HTTP POST riêng", "Needs separate HTTP POST"),
            },
          },
        ],
      },
      websocket: {
        rpsOverhead: tBi(locale, "Tối thiểu (Frame Header 2–6 Byte)", "Minimal (2–6 Byte Frame Header)"),
        direction: tBi(locale, "Song công toàn phần hai chiều", "Full-Duplex Bidirectional"),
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
            detail: tBi(
              locale,
              "Bắt tay HTTP một lần nâng cấp socket TCP bền vững thành khung song công toàn phần hỗ trợ nhị phân.",
              "One-time HTTP handshake promotes persistent TCP socket into binary-capable full-duplex frames.",
            ),
            stateSnapshot: {
              [tBi(locale, "Trạng thái", "State")]: "FULL-DUPLEX",
              [tBi(locale, "Mã trạng thái", "Status")]: "101 Switching Protocols",
            },
          },
          {
            step: 2,
            from: "Client <-> Server",
            to: tBi(locale, "Hai chiều", "Bidirectional"),
            title: tBi(
              locale,
              "Truyền khung nhị phân/JSON đồng thời hai chiều",
              "Simultaneous Binary/JSON Frames Both Ways",
            ),
            badge: "FULL DUPLEX",
            latencyMs: 8,
            cumulativeMs: 28,
            status: "success",
            detail: tBi(
              locale,
              "Server và Client đẩy dữ liệu đồng thời trên 1 socket mở mà không lặp lại HTTP header.",
              "Server and client push simultaneously over 1 open socket without HTTP header repetition.",
            ),
            stateSnapshot: {
              [tBi(locale, "Khung truyền", "Framing")]: tBi(locale, "header 2–6 byte", "2–6 byte header"),
              [tBi(locale, "Song công", "Duplex")]: tBi(locale, "Hai chiều đồng thời", "Simultaneous Two-Way"),
            },
          },
        ],
      },
    };
    const active = modeMap[realtimeMode];
    return {
      steps: active.steps,
      summaryMetric: [
        { label: tBi(locale, "Chế độ truyền tải", "Transport Mode"), value: realtimeMode.replace("_", " ").toUpperCase(), tone: "text-accent" },
        { label: tBi(locale, "Tính định hướng", "Directionality"), value: active.direction },
        { label: tBi(locale, "Chi phí đường truyền", "Wire Overhead"), value: active.rpsOverhead },
      ],
      challengeMetNow: realtimeMode === "sse" && activeStepIndex >= active.steps.length - 1,
      challengeHint: tBi(
        locale,
        "Chuyển sang SSE (Server-Sent Events) và bước tới khung sự kiện được đẩy để kiểm tra HTTP streaming từ server về client.",
        "Switch to SSE (Server-Sent Events) and step to the pushed event frame to inspect server-to-client HTTP streaming.",
      ),
    };
  }, [
    locale,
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
          <Badge variant="accent">
            {tBi(locale, "Trình khám phá chuỗi giao thức", "Protocol Sequence Explorer")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(locale, "Bước", "Step")} {clampedStepIdx + 1} / {steps.length}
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
            {autoPlaying
              ? tBi(locale, "Tạm dừng", "Pause")
              : tBi(locale, "Tự động chạy", "Animate")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={clampedStepIdx <= 0}
            onClick={() => setActiveStepIndex((p) => Math.max(0, p - 1))}
            className="h-7 px-2"
            aria-label={tBi(locale, "Bước giao thức trước", "Previous protocol step")}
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
            {tBi(locale, "Bước tiếp", "Next Step")}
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
            aria-label={tBi(locale, "Đặt lại các bước", "Reset steps")}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Scenario-Specific Interactive Parameters */}
      <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-background/70 px-3 py-2 text-xs">
        <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-muted-foreground">
          {tBi(locale, "Điều khiển:", "Controls:")}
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
              {tBi(
                locale,
                dnsCacheHit ? "Cache đệ quy: HIT (Nóng)" : "Cache đệ quy: MISS (Lạnh)",
                dnsCacheHit ? "Recursive Cache: HIT (Warm)" : "Recursive Cache: MISS (Cold)",
              )}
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
                {tBi(
                  locale,
                  `Rơi gói UDP: ${dnsUdpDrop ? "BẬT" : "TẮT"}`,
                  `UDP Packet Drop: ${dnsUdpDrop ? "ON" : "OFF"}`,
                )}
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
              {tBi(
                locale,
                `Gây mất gói: ${dropPacket ? "BẬT" : "TẮT"}`,
                `Inject Packet Loss: ${dropPacket ? "ON" : "OFF"}`,
              )}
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
            {tBi(
              locale,
              `Làm rơi SYN-ACK: ${dropPacket ? "BẬT" : "TẮT"}`,
              `Drop SYN-ACK: ${dropPacket ? "ON" : "OFF"}`,
            )}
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
              {tBi(
                locale,
                `Pooled Keep-Alive: ${keepAliveReuse ? "BẬT" : "TẮT"}`,
                `Pooled Keep-Alive: ${keepAliveReuse ? "ON" : "OFF"}`,
              )}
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
            {tBi(
              locale,
              keepAliveReuse ? "Dùng lại Keep-Alive: BẬT (Pooled)" : "Dùng lại Keep-Alive: TẮT (Bắt tay mới)",
              keepAliveReuse ? "Keep-Alive Reuse: ON (Pooled)" : "Keep-Alive Reuse: OFF (Cold Handshake)",
            )}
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
              {tBi(
                locale,
                `Header Idempotency-Key: ${idempotencyKeyEnabled ? "BẬT" : "TẮT"}`,
                `Idempotency-Key Header: ${idempotencyKeyEnabled ? "ON" : "OFF"}`,
              )}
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
              key={s.step}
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
              {challengePassed
                ? tBi(locale, "Kiểm chứng tương tác đã đạt", "Interactive Verification Passed")
                : tBi(locale, "Mục tiêu thử thách tương tác", "Interactive Challenge Goal")}
            </div>
            <p className="mt-0.5 text-[11px]">{challengeHint}</p>
          </div>
        </div>
        {challengePassed && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
      </div>
    </div>
  );
}
