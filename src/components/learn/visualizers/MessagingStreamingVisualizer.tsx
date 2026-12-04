"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CopyCheck,
  Inbox,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Split,
} from "lucide-react";
import {
  MESSAGING_MODEL_ASSUMPTIONS_NOTE,
  PartitionedTopicBroker,
  RabbitMqExchangeRouter,
  evaluatePubSubFanout,
  fnv1a32,
  type DeliverySemanticsMode,
  type ExchangeBinding,
  type ExchangeType,
  type TopicBrokerSnapshot,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MESSAGING_MODEL_ASSUMPTIONS_NOTE_VI =
  "Mô hình giáo dục trên bộ nhớ về log phân vùng & định tuyến exchange (KHÔNG phải Kafka hay RabbitMQ thực tế). " +
  "Giả định log tuần tự trên một broker đơn lẻ không nén đĩa, không sao chép ISR hay đóng gói khung mạng. " +
  "'effectively_once_scoped' mô hình hóa chuỗi producer idempotent và commit offset + trạng thái nguyên tử strictly " +
  "trong ranh giới broker + transactional state-store; không thể ngăn tác dụng phụ lặp lại ở HTTP hoặc API bên thứ ba.";

export interface MessagingStreamingVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

interface ChallengeBannerProps {
  readonly challengePassed: boolean;
  readonly passedTitle: string;
  readonly pendingTitle: string;
  readonly description: string;
}

function ChallengeBanner({
  challengePassed,
  passedTitle,
  pendingTitle,
  description,
}: ChallengeBannerProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded border px-3 py-2 text-xs",
        challengePassed
          ? "border-success/40 bg-success-muted/15 text-foreground"
          : "border-warning/35 bg-warning-muted/10 text-muted-foreground",
      )}
    >
      {challengePassed ? (
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      )}
      <div>
        <div className="font-medium text-foreground">
          {challengePassed ? passedTitle : pendingTitle}
        </div>
        <p className="text-[11px]">{description}</p>
      </div>
    </div>
  );
}

// ============================================================================
// 1. Publish-Subscribe vs Competing Consumers
// ============================================================================

const SUBSCRIBER_GROUPS = ["Billing", "Inventory", "Analytics"] as const;
type PubSubMode = "competing_queue" | "pub_sub_fanout";

function PublishSubscribeScenario({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [mode, setMode] = React.useState<PubSubMode>("competing_queue");
  const [batchCount, setBatchCount] = React.useState<4 | 8 | 12>(4);
  const [competingOffset, setCompetingOffset] = React.useState<number>(0);
  const [groupOffsets, setGroupOffsets] = React.useState<Record<(typeof SUBSCRIBER_GROUPS)[number], number>>({
    Billing: 0,
    Inventory: 0,
    Analytics: 0,
  });
  const [hasRunFanoutDelivery, setHasRunFanoutDelivery] = React.useState<boolean>(false);

  const subscriberGroups = mode === "competing_queue" ? 1 : SUBSCRIBER_GROUPS.length;
  const consumersPerGroup = mode === "competing_queue" ? 3 : 2;

  const comparison = React.useMemo(
    () => evaluatePubSubFanout(subscriberGroups, consumersPerGroup, batchCount),
    [subscriberGroups, consumersPerGroup, batchCount],
  );

  const challengeMetNow =
    mode === "pub_sub_fanout" && subscriberGroups >= 3 && hasRunFanoutDelivery;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const handleDeliverBatch = (): void => {
    if (mode === "competing_queue") {
      setCompetingOffset((prev) => prev + batchCount);
      return;
    }
    setGroupOffsets((prev) => ({
      Billing: prev.Billing + batchCount,
      Inventory: prev.Inventory + batchCount,
      Analytics: prev.Analytics + batchCount,
    }));
    setHasRunFanoutDelivery(true);
  };

  const handleReset = (): void => {
    setCompetingOffset(0);
    setGroupOffsets({ Billing: 0, Inventory: 0, Analytics: 0 });
    setHasRunFanoutDelivery(false);
  };

  const localizedSummary = tBi(
    locale,
    `Point-to-Point chỉ giao mỗi tin nhắn trong ${comparison.messageCount} tin nhắn đúng một lần (${comparison.pointToPointTotalDeliveries} lượt giao qua ${comparison.totalConsumers} consumer cạnh tranh). Pub/Sub fan-out mỗi tin nhắn tới tất cả ${comparison.subscriberGroups} nhóm subscriber độc lập (${comparison.pubSubTotalDeliveries} tổng lượt giao, ${comparison.pubSubDeliveriesPerGroup} tin mỗi nhóm qua ${comparison.consumersPerGroup} consumer cạnh tranh).`,
    comparison.summary,
  );
  const localizedAssumptions = tBi(
    locale,
    "So sánh công suất mang tính giáo dục với giả định tải phân bổ đều giữa các consumer cạnh tranh và không lọc tin nhắn theo nhóm.",
    comparison.assumptionsNote,
  );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(locale, "Competing Queue vs Pub/Sub Fan-Out", "Competing Queue vs Pub/Sub Fan-Out")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {mode === "competing_queue"
              ? tBi(locale, "1 Nhóm dùng chung · 3 Workers", "1 Shared Group · 3 Workers")
              : tBi(locale, "3 Nhóm độc lập · 2 Workers/Nhóm", "3 Independent Groups · 2 Workers/Group")}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-6 gap-1 px-2 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Chế độ Topology:", "Topology Mode:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={mode === "competing_queue" ? "default" : "outline"}
          onClick={() => setMode("competing_queue")}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "Competing Queue (1 Nhóm)", "Competing Queue (1 Group)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "pub_sub_fanout" ? "default" : "outline"}
          onClick={() => setMode("pub_sub_fanout")}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "Pub/Sub Fan-Out (3 Nhóm)", "Pub/Sub Fan-Out (3 Groups)")}
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Batch Producer:", "Producer Batch:")}
        </span>
        {([4, 8, 12] as const).map((count) => (
          <Button
            key={count}
            type="button"
            size="sm"
            variant={batchCount === count ? "secondary" : "outline"}
            onClick={() => setBatchCount(count)}
            className="h-6 px-2 font-mono-tabular text-[11px]"
          >
            {count} {tBi(locale, "tin", "msgs")}
          </Button>
        ))}

        <Button
          type="button"
          size="sm"
          variant="default"
          onClick={handleDeliverBatch}
          className="ml-auto h-7 gap-1 px-3 text-[11px]"
        >
          <Play className="h-3 w-3" />
          {tBi(locale, "Phát & Giao Batch", "Publish & Deliver Batch")}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Số nhóm Subscriber", "Subscriber Groups")}
          </div>
          <div className="text-sm font-semibold text-foreground">{comparison.subscriberGroups}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tổng Consumer", "Total Consumers")}
          </div>
          <div className="text-sm font-semibold text-foreground">{comparison.totalConsumers}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Lượt giao / Batch", "Deliveries / Batch")}
          </div>
          <div className="text-sm font-semibold text-accent">
            {mode === "competing_queue"
              ? comparison.pointToPointTotalDeliveries
              : comparison.pubSubTotalDeliveries}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Hệ số khuếch đại Fan-Out", "Fan-Out Amplification")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              mode === "pub_sub_fanout" ? "text-success" : "text-muted-foreground",
            )}
          >
            {comparison.fanoutAmplificationFactor}x
          </div>
        </div>
      </div>

      {mode === "competing_queue" ? (
        <div className="rounded border border-border bg-background/70 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">
              {tBi(locale, "Hàng đợi dùng chung: order-tasks-q", "Shared Queue: order-tasks-q")}
            </span>
            <Badge variant="muted" className="font-mono-tabular">
              {tBi(locale, "Offset dùng chung:", "Shared Offset:")} {competingOffset}
            </Badge>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {tBi(
              locale,
              `Worker 1, 2 và 3 cạnh tranh cùng một luồng. Mỗi tin nhắn chỉ được xử lý tổng cộng một lần (trung bình ${comparison.pointToPointDeliveriesPerConsumer} tin/worker mỗi batch), nên các team hạ nguồn độc lập không thể cùng nhận mọi sự kiện.`,
              `Workers 1, 2, and 3 compete for the same stream. Each message is processed once total (${comparison.pointToPointDeliveriesPerConsumer} avg/worker per batch), so independent downstream teams cannot each receive every event.`,
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {SUBSCRIBER_GROUPS.map((group) => {
            const offset = groupOffsets[group];
            return (
              <div
                key={group}
                className="rounded border border-border bg-background/70 p-3 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {tBi(locale, `Nhóm ${group}`, `${group} Group`)}
                  </span>
                  <Badge variant={offset > 0 ? "success" : "muted"} className="font-mono-tabular">
                    Offset: {offset}
                  </Badge>
                </div>
                <div className="font-mono-tabular text-[11px] text-muted-foreground">
                  {tBi(
                    locale,
                    `2 consumer cạnh tranh · ${comparison.pubSubDeliveriesPerGroup} tin/batch`,
                    `2 competing consumers · ${comparison.pubSubDeliveriesPerGroup} msgs/batch`,
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={offset === 0}
                  onClick={() =>
                    setGroupOffsets((prev) => ({
                      ...prev,
                      [group]: 0,
                    }))
                  }
                  className="h-5 px-1.5 text-[10px]"
                >
                  {tBi(locale, "Phát lại từ Offset 0", "Replay from Offset 0")}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded border border-border bg-background/60 p-2.5 text-[11px] text-muted-foreground space-y-1">
        <p className="text-foreground/90">{localizedSummary}</p>
        <p className="text-[10px] italic">{localizedAssumptions}</p>
      </div>

      <ChallengeBanner
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách Pub/Sub Fan-Out",
          "Pub/Sub Fan-Out Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Fan-Out tới 3 nhóm Subscriber độc lập",
          "Challenge: Fan Out to 3 Independent Subscriber Groups",
        )}
        description={tBi(
          locale,
          'Chuyển sang chế độ "Pub/Sub Fan-Out (3 Nhóm)" (Billing, Inventory, Analytics) và nhấn "Phát & Giao Batch" để kiểm chứng khuếch đại 3x với offset độc lập cho từng nhóm.',
          "Switch to Pub/Sub Fan-Out (Billing, Inventory, Analytics) and click Publish & Deliver Batch to verify 3x fan-out with independent per-group offsets.",
        )}
      />
    </div>
  );
}

// ============================================================================
// 2. RabbitMQ Exchange Routing
// ============================================================================

const EXCHANGE_BINDINGS: ReadonlyArray<ExchangeBinding> = [
  {
    queueId: "eu-orders-q",
    bindingKey: "order.eu.*",
    headers: { region: "eu", kind: "order" },
    matchAllHeaders: true,
  },
  {
    queueId: "all-orders-q",
    bindingKey: "order.#",
    headers: { kind: "order" },
    matchAllHeaders: true,
  },
  {
    queueId: "us-paid-q",
    bindingKey: "order.us.paid",
    headers: { region: "us", status: "paid" },
    matchAllHeaders: true,
  },
  {
    queueId: "audit-login-q",
    bindingKey: "audit.login",
    headers: { kind: "audit" },
    matchAllHeaders: true,
  },
  {
    queueId: "failed-alerts-q",
    bindingKey: "*.failed",
    headers: { severity: "high" },
    matchAllHeaders: true,
  },
];

const ROUTING_KEY_PRESETS = [
  "order.eu.created",
  "order.us.paid",
  "audit.login",
  "payment.failed",
] as const;

type RoutingKeyPreset = (typeof ROUTING_KEY_PRESETS)[number];

const HEADER_PRESETS: Record<
  RoutingKeyPreset,
  { readonly label: string; readonly headers: Readonly<Record<string, string>> }
> = {
  "order.eu.created": {
    label: "region=eu, kind=order",
    headers: { region: "eu", kind: "order" },
  },
  "order.us.paid": {
    label: "region=us, kind=order, status=paid",
    headers: { region: "us", kind: "order", status: "paid" },
  },
  "audit.login": {
    label: "kind=audit",
    headers: { kind: "audit" },
  },
  "payment.failed": {
    label: "severity=high",
    headers: { severity: "high" },
  },
};

function RabbitMqRoutingScenario({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const [exchangeType, setExchangeType] = React.useState<ExchangeType>("direct");
  const [routingKey, setRoutingKey] = React.useState<RoutingKeyPreset>("order.us.paid");

  const activeHeaders = HEADER_PRESETS[routingKey].headers;

  const routingResult = React.useMemo(
    () =>
      RabbitMqExchangeRouter.routeMessage(
        exchangeType,
        routingKey,
        EXCHANGE_BINDINGS,
        activeHeaders,
      ),
    [exchangeType, routingKey, activeHeaders],
  );

  const challengeMetNow =
    exchangeType === "topic" &&
    routingKey === "order.eu.created" &&
    routingResult.matchedQueues.includes("eu-orders-q") &&
    routingResult.matchedQueues.includes("all-orders-q");

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const localizedRuleSummary = routingResult.unroutable
    ? tBi(
        locale,
        `Exchange (${exchangeType}) không tìm thấy binding khớp với routingKey="${routingKey}"; tin nhắn không thể định tuyến (unroutable).`,
        routingResult.ruleSummary,
      )
    : exchangeType === "fanout"
      ? tBi(
          locale,
          `Fanout exchange phát tán tin nhắn tới toàn bộ ${routingResult.matchedQueues.length} hàng đợi đã gắn kết: ${routingResult.matchedQueues.join(", ")}.`,
          routingResult.ruleSummary,
        )
      : exchangeType === "direct"
        ? tBi(
            locale,
            `Direct exchange khớp chính xác bindingKey="${routingKey}" tới ${routingResult.matchedQueues.length} hàng đợi: ${routingResult.matchedQueues.join(", ")}.`,
            routingResult.ruleSummary,
          )
        : exchangeType === "topic"
          ? tBi(
              locale,
              `Topic exchange khớp routingKey="${routingKey}" (* = 1 từ, # = 0+ từ) tới ${routingResult.matchedQueues.length} hàng đợi: ${routingResult.matchedQueues.join(", ")}.`,
              routingResult.ruleSummary,
            )
          : tBi(
              locale,
              `Headers exchange khớp thuộc tính tin nhắn tới ${routingResult.matchedQueues.length} hàng đợi: ${routingResult.matchedQueues.join(", ")}.`,
              routingResult.ruleSummary,
            );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(locale, "Bộ định tuyến Exchange kiểu AMQP", "AMQP-Style Exchange Router")}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            Direct · Fanout · Topic (*, #) · Headers
          </span>
        </div>
        <Badge variant={routingResult.unroutable ? "danger" : "success"}>
          {routingResult.unroutable
            ? tBi(locale, "Không định tuyến được (0 Queue)", "Unroutable (0 Queues)")
            : tBi(
                locale,
                `Khớp ${routingResult.matchedQueues.length} Queue`,
                `${routingResult.matchedQueues.length} Queue(s) Matched`,
              )}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Loại Exchange:", "Exchange Type:")}
        </span>
        {(["direct", "fanout", "topic", "headers"] as const).map((ex) => (
          <Button
            key={ex}
            type="button"
            size="sm"
            variant={exchangeType === ex ? "default" : "outline"}
            onClick={() => setExchangeType(ex)}
            className="h-6 px-2.5 text-[11px] uppercase"
          >
            {ex}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {exchangeType === "headers"
            ? tBi(locale, "Mẫu Message Headers:", "Message Headers Preset:")
            : tBi(locale, "Routing Key:", "Routing Key:")}
        </span>
        {ROUTING_KEY_PRESETS.map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={routingKey === key ? "secondary" : "outline"}
            onClick={() => setRoutingKey(key)}
            className="h-6 px-2 font-mono-tabular text-[11px]"
          >
            {exchangeType === "headers" ? HEADER_PRESETS[key].label : key}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-medium text-muted-foreground">
          {tBi(
            locale,
            "Đánh giá Exchange Bindings & Queue trực tiếp",
            "Live Exchange Bindings & Queue Evaluation",
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 font-mono-tabular text-[11px]">
          {EXCHANGE_BINDINGS.map((binding) => {
            const matched = routingResult.matchedQueues.includes(binding.queueId);
            const headerEntries = Object.entries(binding.headers ?? {})
              .map(([k, v]) => `${k}=${v}`)
              .join(", ");
            return (
              <div
                key={binding.queueId}
                className={cn(
                  "rounded border p-2.5 space-y-1 transition-colors",
                  matched
                    ? "border-success/50 bg-success-muted/15 text-foreground"
                    : "border-border bg-background/60 text-muted-foreground opacity-75",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{binding.queueId}</span>
                  <Badge variant={matched ? "success" : "muted"}>
                    {matched ? tBi(locale, "ĐÃ ĐỊNH TUYẾN", "ROUTED") : tBi(locale, "BỎ QUA", "SKIP")}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {exchangeType === "headers" ? "headers: " : "bindingKey: "}
                  </span>
                  <span className="text-accent">
                    {exchangeType === "headers"
                      ? `{ ${headerEntries} }`
                      : exchangeType === "fanout"
                        ? tBi(locale, "* (fanout bỏ qua key)", "* (ignored by fanout)")
                        : binding.bindingKey}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded border border-border bg-background/70 p-3 space-y-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Split className="h-3.5 w-3.5 text-accent" />
          {tBi(locale, "Kết luận định tuyến", "Router Verdict")}
        </div>
        <p className="text-muted-foreground">{localizedRuleSummary}</p>
        <p className="text-[10px] italic text-muted-foreground">
          {tBi(locale, MESSAGING_MODEL_ASSUMPTIONS_NOTE_VI, MESSAGING_MODEL_ASSUMPTIONS_NOTE)}
        </p>
      </div>

      <ChallengeBanner
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách định tuyến Topic Wildcard",
          "Topic Wildcard Routing Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Khớp mẫu Topic tới nhiều Queue",
          "Challenge: Multi-Queue Topic Pattern Match",
        )}
        description={tBi(
          locale,
          'Chọn exchange "topic" và định tuyến "order.eu.created" để cả eu-orders-q (order.eu.*) lẫn all-orders-q (order.#) cùng nhận tin nhắn.',
          'Select the "topic" exchange and route "order.eu.created" so both eu-orders-q (order.eu.*) and all-orders-q (order.#) receive the message.',
        )}
      />
    </div>
  );
}

// ============================================================================
// 3. Kafka Partitions & Ordering
// ============================================================================

interface GlobalOrderEntry {
  readonly seq: number;
  readonly key: string;
  readonly partition: number;
  readonly offset: number;
}

function createKafkaPartitionsBroker(partitionCount: number): PartitionedTopicBroker {
  return new PartitionedTopicBroker({
    topic: "orders-events",
    partitionCount,
    maxPartitionQueueDepth: 200,
  });
}

function KafkaPartitionsScenario({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const brokerRef = React.useRef<PartitionedTopicBroker | null>(null);
  const simTimeRef = React.useRef<number>(1000);
  const seqRef = React.useRef<number>(0);

  const [snapshot, setSnapshot] = React.useState<TopicBrokerSnapshot>(() =>
    createKafkaPartitionsBroker(1).getSnapshot(),
  );
  const [globalTrace, setGlobalTrace] = React.useState<ReadonlyArray<GlobalOrderEntry>>([]);

  const getBroker = (): PartitionedTopicBroker => {
    if (brokerRef.current === null) {
      brokerRef.current = createKafkaPartitionsBroker(snapshot.partitionCount);
    }
    return brokerRef.current;
  };

  const totalPublished = snapshot.partitions.reduce((sum, p) => sum + p.logLength, 0);
  const nonEmptyPartitions = snapshot.partitions.filter((p) => p.logLength > 0).length;

  const challengeMetNow =
    snapshot.partitionCount >= 3 && totalPublished >= 6 && nonEmptyPartitions >= 2;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const handlePartitionCountChange = (count: number): void => {
    const broker = getBroker();
    broker.setPartitionCount(count, []);
    setSnapshot(broker.getSnapshot());
  };

  const publishKeys = (keys: ReadonlyArray<string>): void => {
    const broker = getBroker();
    const added: GlobalOrderEntry[] = [];
    for (const key of keys) {
      simTimeRef.current += 10;
      seqRef.current += 1;
      const result = broker.publish(key, `evt-${seqRef.current}`, simTimeRef.current);
      if (result.accepted && result.offset !== null) {
        added.push({
          seq: seqRef.current,
          key,
          partition: result.partition,
          offset: result.offset,
        });
      }
    }
    setSnapshot(broker.getSnapshot());
    setGlobalTrace((prev) => [...prev, ...added].slice(-12));
  };

  const handleReset = (): void => {
    simTimeRef.current = 1000;
    seqRef.current = 0;
    const fresh = createKafkaPartitionsBroker(snapshot.partitionCount);
    brokerRef.current = fresh;
    setSnapshot(fresh.getSnapshot());
    setGlobalTrace([]);
  };

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Log chỉ nối thêm phân vùng (Định tuyến Key FNV-1a)",
              "Partitioned Append-Only Log (FNV-1a Key Routing)",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(
              locale,
              `${snapshot.partitionCount} Partition · Tổng ${totalPublished} tin nhắn`,
              `${snapshot.partitionCount} Partition(s) · ${totalPublished} Total Messages`,
            )}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-6 gap-1 px-2 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Số Partition:", "Partition Count:")}
        </span>
        {([1, 2, 3, 4] as const).map((count) => (
          <Button
            key={count}
            type="button"
            size="sm"
            variant={snapshot.partitionCount === count ? "default" : "outline"}
            onClick={() => handlePartitionCountChange(count)}
            className="h-6 px-2.5 font-mono-tabular text-[11px]"
          >
            {count}
          </Button>
        ))}

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Sự kiện theo Key:", "Keyed Events:")}
        </span>
        {(["order-A", "order-B", "order-C"] as const).map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => publishKeys([key])}
            className="h-6 px-2 font-mono-tabular text-[11px]"
          >
            + {key} (P{fnv1a32(key) % snapshot.partitionCount})
          </Button>
        ))}

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            publishKeys(["order-A", "order-B", "order-C", "order-A", "order-B", "order-C"])
          }
          className="ml-auto h-7 gap-1 px-3 text-[11px]"
        >
          <Layers className="h-3 w-3" />
          {tBi(locale, "Gửi Batch (Theo Key)", "Send Batch (Keyed)")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4">
        {snapshot.partitions.map((partition) => (
          <div
            key={partition.partitionId}
            className="rounded border border-border bg-background/70 p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between font-mono-tabular text-xs">
              <span className="font-semibold text-foreground">
                Partition {partition.partitionId}
              </span>
              <Badge variant={partition.logLength > 0 ? "accent" : "muted"}>
                len={partition.logLength}
              </Badge>
            </div>

            {partition.recentLogOffsets.length === 0 ? (
              <div className="rounded border border-dashed border-border/70 px-2 py-3 text-center text-[11px] text-muted-foreground">
                {tBi(locale, "Log chỉ nối thêm đang trống", "Empty append-only log")}
              </div>
            ) : (
              <div className="space-y-1 font-mono-tabular text-[11px]">
                {partition.recentLogOffsets.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded border border-border/70 bg-surface-elevated/70 px-2 py-1"
                  >
                    <span className="text-muted-foreground">off:{entry.offset}</span>
                    <span className="font-medium text-accent">{entry.key || "round-robin"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {globalTrace.length > 0 && (
        <div className="rounded border border-border bg-background/60 p-2.5 space-y-1.5 text-[11px]">
          <div className="font-semibold text-foreground">
            {tBi(
              locale,
              "Thứ tự đến toàn cục khi Publish (Xen kẽ giữa các Partition, FIFO nghiêm ngặt trong từng Partition)",
              "Global Publish Arrival Sequence (Interleaves Across Partitions, Strict FIFO Within Each Partition)",
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular">
            {globalTrace.map((item) => (
              <span
                key={`${item.seq}-${item.partition}-${item.offset}`}
                className="inline-flex items-center gap-1 rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px]"
              >
                #{item.seq} {item.key}
                <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
                <span className="text-accent">
                  P{item.partition}@{item.offset}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="text-[10px] italic text-muted-foreground">
        {tBi(locale, MESSAGING_MODEL_ASSUMPTIONS_NOTE_VI, MESSAGING_MODEL_ASSUMPTIONS_NOTE)}
      </p>

      <ChallengeBanner
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách thứ tự phân vùng",
          "Partitioned Ordering Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Mở rộng Partition & Kiểm chứng Log FIFO theo Key",
          "Challenge: Scale Partitions & Verify Per-Key FIFO Logs",
        )}
        description={tBi(
          locale,
          'Tăng "Số Partition" lên 3 hoặc 4 và phát ít nhất 6 tin nhắn có key qua nhiều partition (ví dụ nhấn "Gửi Batch (Theo Key)").',
          "Increase Partition Count to 3 or 4 and publish at least 6 keyed messages across multiple partitions (e.g. via Send Batch (Keyed)).",
        )}
      />
    </div>
  );
}

// ============================================================================
// 4. Consumer Groups, Rebalancing & Offset Lag
// ============================================================================

function buildConsumerIds(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `consumer-${idx + 1}`);
}

function createConsumerGroupBroker(
  partitionCount: number,
  consumerCount: number,
): PartitionedTopicBroker {
  const broker = new PartitionedTopicBroker({
    topic: "clickstream-events",
    partitionCount,
    maxPartitionQueueDepth: 500,
  });
  broker.rebalanceConsumerGroup(buildConsumerIds(consumerCount));
  return broker;
}

function ConsumerGroupsOffsetsScenario({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const brokerRef = React.useRef<PartitionedTopicBroker | null>(null);
  const simTimeRef = React.useRef<number>(2000);
  const seqRef = React.useRef<number>(0);
  const slowCursorRef = React.useRef<number>(0);

  const [consumerCount, setConsumerCount] = React.useState<number>(4);
  const [consumerSpeed, setConsumerSpeed] = React.useState<"fast" | "slow">("fast");
  const [snapshot, setSnapshot] = React.useState<TopicBrokerSnapshot>(() =>
    createConsumerGroupBroker(3, 4).getSnapshot(),
  );

  const getBroker = (): PartitionedTopicBroker => {
    if (brokerRef.current === null) {
      brokerRef.current = createConsumerGroupBroker(snapshot.partitionCount, consumerCount);
    }
    return brokerRef.current;
  };

  const totalProduced = snapshot.partitions.reduce((sum, p) => sum + p.producedOffset, 0);
  const consumerIds = buildConsumerIds(consumerCount);
  const idleConsumers = consumerIds.filter(
    (id) => (snapshot.assignments[id]?.length ?? 0) === 0,
  ).length;

  const challengeMetNow =
    consumerCount === snapshot.partitionCount && totalProduced >= 6 && snapshot.totalLag === 0;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const handlePartitionChange = (nextPartitions: number): void => {
    const broker = getBroker();
    broker.setPartitionCount(nextPartitions, buildConsumerIds(consumerCount));
    setSnapshot(broker.getSnapshot());
  };

  const handleConsumerCountChange = (nextConsumers: number): void => {
    const broker = getBroker();
    setConsumerCount(nextConsumers);
    broker.rebalanceConsumerGroup(buildConsumerIds(nextConsumers));
    setSnapshot(broker.getSnapshot());
  };

  const handleProduceSix = (): void => {
    const broker = getBroker();
    for (let i = 0; i < 6; i += 1) {
      simTimeRef.current += 10;
      seqRef.current += 1;
      broker.publish("", `click-${seqRef.current}`, simTimeRef.current);
    }
    setSnapshot(broker.getSnapshot());
  };

  const handlePollNext = (): void => {
    const broker = getBroker();
    const ids = buildConsumerIds(consumerCount);
    if (consumerSpeed === "slow") {
      // Slow consumer mode drains 1 message across the group per step
      for (let step = 0; step < ids.length; step += 1) {
        const idx = (slowCursorRef.current + step) % ids.length;
        const cId = ids[idx];
        if (cId === undefined) {
          continue;
        }
        simTimeRef.current += 15;
        const polled = broker.pollNext(cId, simTimeRef.current);
        if (polled !== null) {
          broker.ack(polled.messageId);
          slowCursorRef.current = (idx + 1) % ids.length;
          break;
        }
      }
    } else {
      // Fast mode lets every active consumer poll & commit up to 2 messages in parallel
      for (let round = 0; round < 2; round += 1) {
        for (const cId of ids) {
          simTimeRef.current += 5;
          const polled = broker.pollNext(cId, simTimeRef.current);
          if (polled !== null) {
            broker.ack(polled.messageId);
          }
        }
      }
    }
    setSnapshot(broker.getSnapshot());
  };

  const handleDrainAll = (): void => {
    const broker = getBroker();
    const ids = buildConsumerIds(consumerCount);
    for (let guard = 0; guard < 500; guard += 1) {
      let progressed = false;
      for (const cId of ids) {
        simTimeRef.current += 5;
        const polled = broker.pollNext(cId, simTimeRef.current);
        if (polled !== null) {
          broker.ack(polled.messageId);
          progressed = true;
        }
      }
      if (!progressed || broker.getSnapshot().totalLag === 0) {
        break;
      }
    }
    setSnapshot(broker.getSnapshot());
  };

  const handleReset = (): void => {
    simTimeRef.current = 2000;
    seqRef.current = 0;
    slowCursorRef.current = 0;
    const fresh = createConsumerGroupBroker(snapshot.partitionCount, consumerCount);
    brokerRef.current = fresh;
    setSnapshot(fresh.getSnapshot());
  };

  const speedLabel = (spd: "fast" | "slow"): string =>
    spd === "fast" ? tBi(locale, "Nhanh", "fast") : tBi(locale, "Chậm", "slow");

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Rebalance Consumer Group & Offset Lag",
              "Consumer Group Rebalance & Offset Lag",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            {tBi(
              locale,
              `${snapshot.partitionCount} Partitions · ${consumerCount} Consumers · Lag ${snapshot.totalLag}`,
              `${snapshot.partitionCount} Partitions · ${consumerCount} Consumers · Lag ${snapshot.totalLag}`,
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {idleConsumers > 0 && (
            <Badge variant="warning">
              {tBi(
                locale,
                `${idleConsumers} Consumer rảnh`,
                `${idleConsumers} Idle Consumer(s)`,
              )}
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleReset}
            className="h-6 gap-1 px-2 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Số Partition:", "Partitions:")}
        </span>
        {([2, 3, 4] as const).map((p) => (
          <Button
            key={p}
            type="button"
            size="sm"
            variant={snapshot.partitionCount === p ? "default" : "outline"}
            onClick={() => handlePartitionChange(p)}
            className="h-6 px-2 font-mono-tabular text-[11px]"
          >
            {p}
          </Button>
        ))}

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Consumer trong Group:", "Consumers in Group:")}
        </span>
        {([1, 2, 3, 4, 5] as const).map((c) => (
          <Button
            key={c}
            type="button"
            size="sm"
            variant={consumerCount === c ? "default" : "outline"}
            onClick={() => handleConsumerCountChange(c)}
            className="h-6 px-2 font-mono-tabular text-[11px]"
          >
            {c}
          </Button>
        ))}

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Tốc độ Consumer:", "Consumer Speed:")}
        </span>
        {(["fast", "slow"] as const).map((spd) => (
          <Button
            key={spd}
            type="button"
            size="sm"
            variant={consumerSpeed === spd ? "secondary" : "outline"}
            onClick={() => setConsumerSpeed(spd)}
            className="h-6 px-2 text-[11px] capitalize"
          >
            {speedLabel(spd)}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleProduceSix}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <Inbox className="h-3 w-3" />
          {tBi(locale, "+6 Tin nhắn (Produce)", "+6 Msgs (Produce)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={snapshot.totalLag === 0}
          onClick={handlePollNext}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <Play className="h-3 w-3" />
          {tBi(
            locale,
            `Poll tiếp (${speedLabel(consumerSpeed)})`,
            `Poll Next (${consumerSpeed})`,
          )}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={snapshot.totalLag === 0}
          onClick={handleDrainAll}
          className="h-7 px-2.5 text-[11px]"
        >
          {tBi(locale, "Xả hết Lag", "Drain All Lag")}
        </Button>

        <div className="ml-auto flex items-center gap-3 font-mono-tabular text-[11px]">
          <span className="text-muted-foreground">
            {tBi(locale, "Đã phát:", "Produced:")}{" "}
            <strong className="text-foreground">{totalProduced}</strong>
          </span>
          <span className="text-muted-foreground">
            {tBi(locale, "Đã commit:", "Committed:")}{" "}
            <strong className="text-success">{snapshot.ackCount}</strong>
          </span>
          <span className="text-muted-foreground">
            {tBi(locale, "Tổng Lag:", "Total Lag:")}{" "}
            <strong className={snapshot.totalLag > 0 ? "text-warning" : "text-success"}>
              {snapshot.totalLag}
            </strong>
          </span>
        </div>
      </div>

      {/* Consumer Ownership Cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5 font-mono-tabular text-[11px]">
        {consumerIds.map((cId) => {
          const owned = snapshot.assignments[cId] ?? [];
          const isIdle = owned.length === 0;
          return (
            <div
              key={cId}
              className={cn(
                "rounded border p-2.5 space-y-1",
                isIdle
                  ? "border-warning/40 bg-warning-muted/10 text-warning"
                  : "border-border bg-background/70 text-foreground",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold">{cId}</span>
                <Badge variant={isIdle ? "warning" : "success"}>
                  {isIdle ? tBi(locale, "RẢNH", "IDLE") : tBi(locale, "HOẠT ĐỘNG", "ACTIVE")}
                </Badge>
              </div>
              <div className="text-[10px] text-muted-foreground">
                {isIdle
                  ? tBi(
                      locale,
                      "Không có partition (consumers > partitions)",
                      "No partitions (consumers > partitions)",
                    )
                  : `${tBi(locale, "Sở hữu:", "Owns:")} ${owned.map((p) => `P${p}`).join(", ")}`}
              </div>
            </div>
          );
        })}
      </div>

      {/* Partition Offset & Lag */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 font-mono-tabular text-xs">
        {snapshot.partitions.map((p) => (
          <div key={p.partitionId} className="rounded border border-border bg-background/70 p-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Partition {p.partitionId}</span>
              <span className="text-[10px] text-accent">
                {p.ownerConsumerId ?? tBi(locale, "chưa gán", "unassigned")}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>
                {tBi(locale, "Đã phát:", "Produced:")} {p.producedOffset}
              </span>
              <span>
                {tBi(locale, "Đã commit:", "Committed:")} {p.committedOffset}
              </span>
            </div>
            <div className="text-[11px]">
              <span className="text-muted-foreground">Lag: </span>
              <span className={cn("font-semibold", p.lag > 0 ? "text-warning" : "text-success")}>
                {p.lag}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[10px] italic text-muted-foreground">
        {tBi(locale, MESSAGING_MODEL_ASSUMPTIONS_NOTE_VI, MESSAGING_MODEL_ASSUMPTIONS_NOTE)}
      </p>

      <ChallengeBanner
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách cân bằng Consumer Group",
          "Balanced Consumer Group Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: Sở hữu Partition 1:1 & Offset Lag bằng 0",
          "Challenge: 1:1 Partition Ownership & Zero Consumer Lag",
        )}
        description={tBi(
          locale,
          'Điều chỉnh "Consumer trong Group" bằng với số Partition (ví dụ 3 consumer cho 3 partition, 0 rảnh), phát ít nhất 6 tin nhắn (+6 Tin nhắn) và xả lag về 0.',
          "Match Consumers in Group to Partition Count (e.g. 3 consumers for 3 partitions, 0 idle), produce at least 6 messages (+6 Msgs), and drain consumer lag to 0.",
        )}
      />
    </div>
  );
}

// ============================================================================
// 5. Delivery Semantics & Scoped Effectively-Once Notice
// ============================================================================

function createDeliverySemanticsBroker(mode: DeliverySemanticsMode): PartitionedTopicBroker {
  const broker = new PartitionedTopicBroker({
    topic: "payment-events",
    partitionCount: 1,
    maxDeliveryAttempts: 3,
    deliverySemantics: mode,
  });
  broker.rebalanceConsumerGroup(["worker-1"]);
  return broker;
}

type DeliveryEventNote =
  | { readonly kind: "ready" }
  | { readonly kind: "mode_changed"; readonly mode: DeliverySemanticsMode }
  | { readonly kind: "empty_poll"; readonly autoAckId?: string; readonly totalLag: number }
  | {
      readonly kind: "redelivered";
      readonly autoAckId?: string;
      readonly messageId: string;
      readonly attempts: number;
      readonly potentialDuplicate: boolean;
    }
  | {
      readonly kind: "delivered";
      readonly autoAckId?: string;
      readonly messageId: string;
      readonly attempts: number;
    }
  | { readonly kind: "acked"; readonly messageId: string; readonly offset: number }
  | { readonly kind: "crash_lost"; readonly messageId: string }
  | { readonly kind: "crash_dlq"; readonly messageId: string; readonly attempts: number }
  | { readonly kind: "crash_requeued"; readonly messageId: string; readonly attempts: number }
  | { readonly kind: "reset" };

function formatDeliveryEventNote(note: DeliveryEventNote, locale: Locale): string {
  switch (note.kind) {
    case "ready":
      return tBi(
        locale,
        'Sẵn sàng. Nhấn "Phát & Giao tin" để gửi một tin nhắn, sau đó chọn "Ack giao nhận" hoặc "Giả lập sập Consumer trước Ack".',
        "Ready. Produce & deliver a message, then either Ack or Simulate Consumer Crash Before Ack.",
      );
    case "mode_changed":
      return tBi(
        locale,
        `Đã chuyển deliverySemantics của broker sang "${note.mode}".`,
        `Switched broker deliverySemantics to "${note.mode}".`,
      );
    case "empty_poll": {
      const prefix = note.autoAckId
        ? tBi(locale, `Đã tự động Ack tin trước ${note.autoAckId}. `, `Auto-acked prior ${note.autoAckId}. `)
        : "";
      return tBi(
        locale,
        `${prefix}Không có tin nhắn khả dụng để poll (totalLag=${note.totalLag}).`,
        `${prefix}No message available to poll (totalLag=${note.totalLag}).`,
      );
    }
    case "redelivered": {
      const prefix = note.autoAckId
        ? tBi(locale, `Đã tự động Ack tin trước ${note.autoAckId}. `, `Auto-acked prior ${note.autoAckId}. `)
        : "";
      return tBi(
        locale,
        `${prefix}Đã giao lại ${note.messageId} (lần #${note.attempts}, potentialDuplicate=${String(note.potentialDuplicate)}).`,
        `${prefix}Redelivered ${note.messageId} (attempt #${note.attempts}, potentialDuplicate=${String(note.potentialDuplicate)}).`,
      );
    }
    case "delivered": {
      const prefix = note.autoAckId
        ? tBi(locale, `Đã tự động Ack tin trước ${note.autoAckId}. `, `Auto-acked prior ${note.autoAckId}. `)
        : "";
      return tBi(
        locale,
        `${prefix}Đã giao ${note.messageId} (lần #${note.attempts}) tới worker-1 [in-flight].`,
        `${prefix}Delivered ${note.messageId} (attempt #${note.attempts}) to worker-1 [in-flight].`,
      );
    }
    case "acked":
      return tBi(
        locale,
        `Đã commit ACK cho ${note.messageId} tại offset ${note.offset}.`,
        `Committed ACK for ${note.messageId} at offset ${note.offset}.`,
      );
    case "crash_lost":
      return tBi(
        locale,
        `Worker sập trước khi xử lý xong ${note.messageId}. Offset đã được commit trước -> tin nhắn BỊ MẤT.`,
        `Worker crashed before processing ${note.messageId}. Offset was pre-committed -> message LOST.`,
      );
    case "crash_dlq":
      return tBi(
        locale,
        `Worker sập ${note.attempts} lần với ${note.messageId} -> đã chuyển sang DLQ!`,
        `Worker crashed ${note.attempts} times on ${note.messageId} -> routed to DLQ!`,
      );
    case "crash_requeued":
      return tBi(
        locale,
        `Worker sập trước ACK với ${note.messageId} (lần ${note.attempts}) -> đã đưa lại vào hàng đợi! Nhấn "Phát & Giao tin" để quan sát giao lại.`,
        `Worker crashed before ACK on ${note.messageId} (attempt ${note.attempts}) -> re-queued! Click Produce & Deliver to observe redelivery.`,
      );
    case "reset":
      return tBi(locale, "Đã đặt lại broker.", "Broker reset.");
  }
}

function DeliverySemanticsScenario({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const brokerRef = React.useRef<PartitionedTopicBroker | null>(null);
  const simTimeRef = React.useRef<number>(3000);
  const seqRef = React.useRef<number>(0);

  const [semanticsMode, setSemanticsMode] =
    React.useState<DeliverySemanticsMode>("at_least_once");
  const [snapshot, setSnapshot] = React.useState<TopicBrokerSnapshot>(() =>
    createDeliverySemanticsBroker("at_least_once").getSnapshot(),
  );
  const [eventNote, setEventNote] = React.useState<DeliveryEventNote>({ kind: "ready" });
  const [hasObservedAtLeastOnceDup, setHasObservedAtLeastOnceDup] =
    React.useState<boolean>(false);
  const [hasCompletedScopedAck, setHasCompletedScopedAck] = React.useState<boolean>(false);

  const getBroker = (): PartitionedTopicBroker => {
    if (brokerRef.current === null) {
      brokerRef.current = createDeliverySemanticsBroker(semanticsMode);
    }
    return brokerRef.current;
  };

  const challengeMetNow = hasObservedAtLeastOnceDup && hasCompletedScopedAck;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const syncSnapshot = (broker: PartitionedTopicBroker, mode: DeliverySemanticsMode): TopicBrokerSnapshot => {
    const next = broker.getSnapshot();
    setSnapshot(next);
    if (mode === "at_least_once" && next.duplicateDeliveries >= 1) {
      setHasObservedAtLeastOnceDup(true);
    }
    if (mode === "effectively_once_scoped" && next.ackCount >= 1) {
      setHasCompletedScopedAck(true);
    }
    return next;
  };

  const handleModeChange = (nextMode: DeliverySemanticsMode): void => {
    setSemanticsMode(nextMode);
    simTimeRef.current = 3000;
    seqRef.current = 0;
    const fresh = createDeliverySemanticsBroker(nextMode);
    brokerRef.current = fresh;
    setSnapshot(fresh.getSnapshot());
    setEventNote({ kind: "mode_changed", mode: nextMode });
  };

  const handleProduceAndDeliver = (): void => {
    const broker = getBroker();
    const currentSnap = broker.getSnapshot();
    const existingInFlight = currentSnap.inFlightMessages[0];
    let autoAckId: string | undefined;

    if (existingInFlight !== undefined) {
      broker.ack(existingInFlight.messageId);
      autoAckId = existingInFlight.messageId;
    }

    const p0 = broker.getSnapshot().partitions[0];
    const hasPendingRedelivery = p0?.pendingRedelivery ?? false;

    if (!hasPendingRedelivery) {
      simTimeRef.current += 10;
      seqRef.current += 1;
      broker.publish("payment-1", `charge-${seqRef.current}`, simTimeRef.current, {
        producerId: "checkout-api",
        producerSeq: seqRef.current,
      });
    }

    simTimeRef.current += 10;
    const polled = broker.pollNext("worker-1", simTimeRef.current);
    const nextSnap = syncSnapshot(broker, semanticsMode);

    if (polled === null) {
      setEventNote({ kind: "empty_poll", autoAckId, totalLag: nextSnap.totalLag });
    } else if (polled.isRedelivery) {
      setEventNote({
        kind: "redelivered",
        autoAckId,
        messageId: polled.messageId,
        attempts: polled.attempts,
        potentialDuplicate: polled.potentialDuplicate,
      });
    } else {
      setEventNote({
        kind: "delivered",
        autoAckId,
        messageId: polled.messageId,
        attempts: polled.attempts,
      });
    }
  };

  const handleAckInFlight = (): void => {
    const broker = getBroker();
    const inFlight = broker.getSnapshot().inFlightMessages[0];
    if (inFlight === undefined) {
      return;
    }
    const res = broker.ack(inFlight.messageId);
    syncSnapshot(broker, semanticsMode);
    if (res.acked) {
      setEventNote({ kind: "acked", messageId: inFlight.messageId, offset: res.offset ?? 0 });
    }
  };

  const handleSimulateCrash = (): void => {
    const broker = getBroker();
    const inFlight = broker.getSnapshot().inFlightMessages[0];
    if (inFlight === undefined) {
      return;
    }
    simTimeRef.current += 20;
    const nack = broker.nackOrTimeout(inFlight.messageId, simTimeRef.current);
    syncSnapshot(broker, semanticsMode);
    if (nack.status === "lost") {
      setEventNote({ kind: "crash_lost", messageId: inFlight.messageId });
    } else if (nack.status === "dlq") {
      setEventNote({
        kind: "crash_dlq",
        messageId: inFlight.messageId,
        attempts: nack.attempts ?? 3,
      });
    } else {
      setEventNote({
        kind: "crash_requeued",
        messageId: inFlight.messageId,
        attempts: nack.attempts ?? 1,
      });
    }
  };

  const handleReset = (): void => {
    simTimeRef.current = 3000;
    seqRef.current = 0;
    const fresh = createDeliverySemanticsBroker(semanticsMode);
    brokerRef.current = fresh;
    setSnapshot(fresh.getSnapshot());
    setHasObservedAtLeastOnceDup(false);
    setHasCompletedScopedAck(false);
    setEventNote({ kind: "reset" });
  };

  const inFlight = snapshot.inFlightMessages[0];

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Ngữ nghĩa giao nhận & Khôi phục sau sập",
              "Delivery Semantics & Crash Recovery",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            maxDeliveryAttempts = {snapshot.maxDeliveryAttempts}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          className="h-6 gap-1 px-2 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Ngữ nghĩa giao nhận:", "Delivery Semantics:")}
        </span>
        {(["at_most_once", "at_least_once", "effectively_once_scoped"] as const).map((mode) => (
          <Button
            key={mode}
            type="button"
            size="sm"
            variant={semanticsMode === mode ? "default" : "outline"}
            onClick={() => handleModeChange(mode)}
            className="h-6 px-2.5 text-[11px]"
          >
            {mode === "at_most_once"
              ? "At-Most-Once"
              : mode === "at_least_once"
                ? "At-Least-Once"
                : tBi(locale, "Effectively-Once (Phạm vi hẹp)", "Effectively-Once (Scoped)")}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant="default"
          onClick={handleProduceAndDeliver}
          className="h-7 gap-1 px-3 text-[11px]"
        >
          <Play className="h-3 w-3" />
          {tBi(locale, "Phát & Giao tin", "Produce & Deliver")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={inFlight === undefined}
          onClick={handleAckInFlight}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <CopyCheck className="h-3 w-3" />
          {tBi(locale, "Ack giao nhận", "Ack Delivery")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          disabled={inFlight === undefined}
          onClick={handleSimulateCrash}
          className="h-7 gap-1 px-2.5 text-[11px]"
        >
          <Skull className="h-3 w-3" />
          {tBi(
            locale,
            "Giả lập sập Consumer trước Ack",
            "Simulate Consumer Crash Before Ack",
          )}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "ackCount (Đã Ack)", "ackCount")}
          </div>
          <div className="text-sm font-semibold text-success">{snapshot.ackCount}</div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "duplicateDeliveries (Giao trùng)", "duplicateDeliveries")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.duplicateDeliveries > 0 ? "text-warning" : "text-foreground",
            )}
          >
            {snapshot.duplicateDeliveries}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "lostMessages (Bị mất)", "lostMessages")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.lostMessages > 0 ? "text-danger" : "text-foreground",
            )}
          >
            {snapshot.lostMessages}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "dlqMessages (Vào DLQ)", "dlqMessages")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              snapshot.dlqMessages.length > 0 ? "text-danger" : "text-foreground",
            )}
          >
            {snapshot.dlqMessages.length}
          </div>
        </div>
      </div>

      <div className="rounded border border-border bg-background/70 p-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-foreground">
            {tBi(locale, "Nhật ký thực thi", "Execution Trace")}
          </span>
          <Badge variant={inFlight !== undefined ? "warning" : "muted"} className="font-mono-tabular">
            {inFlight !== undefined
              ? tBi(
                  locale,
                  `Đang xử lý: ${inFlight.messageId} (lần ${inFlight.attempts})`,
                  `In-Flight: ${inFlight.messageId} (attempt ${inFlight.attempts})`,
                )
              : tBi(locale, "Không có tin In-Flight", "No In-Flight Message")}
          </Badge>
        </div>
        <p className="text-muted-foreground">{formatDeliveryEventNote(eventNote, locale)}</p>
        {snapshot.dlqMessages.length > 0 && (
          <div className="mt-2 rounded border border-danger/35 bg-danger-muted/10 p-2 font-mono-tabular text-[11px] text-danger">
            DLQ ({snapshot.dlqMessages.length}):{" "}
            {snapshot.dlqMessages.map((m) => `${m.id} [${m.reason}]`).join(" · ")}
          </div>
        )}
      </div>

      {semanticsMode === "effectively_once_scoped" && (
        <div className="flex items-start gap-2 rounded border border-warning/45 bg-warning-muted/15 px-3 py-2 text-xs text-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              {tBi(
                locale,
                "Cảnh báo ranh giới phạm vi: Effectively-Once KHÔNG mang tính toàn cục qua API ngoài",
                "Scope Boundary Warning: Effectively-Once Is NOT Global Across External APIs",
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {tBi(
                locale,
                '"effectively_once_scoped" chỉ đảm bảo khử trùng chuỗi và commit offset + trạng thái nguyên tử bên trong ranh giới broker + transactional state-store. Mọi HTTP webhook, email hay API thanh toán bên thứ ba vẫn cần idempotency key ở phía consumer.',
                '"effectively_once_scoped" guarantees deduplicated sequences and atomic offset + state commits strictly inside the broker + transactional state-store boundary. Arbitrary external HTTP webhooks, emails, or third-party payment APIs still require consumer-side idempotency keys.',
              )}
            </p>
          </div>
        </div>
      )}

      <div className="rounded border border-border bg-background/60 p-2.5 text-[10px] italic text-muted-foreground">
        {tBi(locale, MESSAGING_MODEL_ASSUMPTIONS_NOTE_VI, MESSAGING_MODEL_ASSUMPTIONS_NOTE)}
      </div>

      <ChallengeBanner
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách ngữ nghĩa giao nhận",
          "Delivery Semantics Challenge Passed",
        )}
        pendingTitle={tBi(
          locale,
          "Thử thách: So sánh giao trùng At-Least-Once với Effectively-Once phạm vi hẹp",
          "Challenge: Compare At-Least-Once Duplicates vs Scoped Effectively-Once",
        )}
        description={
          hasObservedAtLeastOnceDup
            ? tBi(
                locale,
                'Đã hoàn thành Bước 1 (đã quan sát tin trùng ở at_least_once). Giờ hãy chuyển sang "Effectively-Once (Phạm vi hẹp)", xem cảnh báo phạm vi và hoàn tất một lượt giao có Ack.',
                'Step 1 complete (at_least_once duplicate observed). Now switch to "Effectively-Once (Scoped)", inspect the scope warning, and complete an acked delivery.',
              )
            : tBi(
                locale,
                '1) Ở "At-Least-Once", nhấn Phát & Giao tin -> Giả lập sập Consumer trước Ack -> Phát & Giao tin để thấy duplicateDeliveries >= 1. 2) Chuyển sang "Effectively-Once (Phạm vi hẹp)" và hoàn tất một lượt Ack.',
                '1) In "At-Least-Once", click Produce & Deliver -> Simulate Consumer Crash Before Ack -> Produce & Deliver to observe duplicateDeliveries >= 1. 2) Switch to "Effectively-Once (Scoped)" and complete an acked delivery.',
              )
        }
      />
    </div>
  );
}

// ============================================================================
// Main Router Component
// ============================================================================

export function MessagingStreamingVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: MessagingStreamingVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  switch (scenarioKey) {
    case "publish-subscribe":
      return (
        <PublishSubscribeScenario
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "rabbitmq-routing":
      return (
        <RabbitMqRoutingScenario
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "kafka-partitions":
      return (
        <KafkaPartitionsScenario
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "consumer-groups-offsets":
      return (
        <ConsumerGroupsOffsetsScenario
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "delivery-semantics":
      return (
        <DeliverySemanticsScenario
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="rounded-md border border-border bg-surface p-4 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Không có kịch bản trực quan nhắn tin nào được đăng ký cho",
            "No messaging visualizer scenario registered for",
          )}{" "}
          <span className="font-mono-tabular text-foreground">{scenarioKey}</span>.
        </div>
      );
  }
}
