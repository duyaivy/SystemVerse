"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  GitBranch,
  History,
  Network,
  RefreshCw,
  RotateCcw,
  ServerCrash,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  EventSourcedOrderProjection,
  OutboxRelayModel,
  SagaOrchestratorModel,
  ServiceDiscoveryRegistry,
  compareRpcProtocols,
  type OrderReadModelState,
  type OutboxWriteMode,
  type OutboxWriteResult,
  type RpcProtocolComparison,
  type SagaExecutionResult,
  type SagaMode,
  type ServiceDiscoveryMode,
  type ServiceDiscoveryResolution,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ServiceInstance = ReturnType<ServiceDiscoveryRegistry["getInstances"]>[number];
type OutboxRow = ReturnType<OutboxRelayModel["getOutboxTable"]>[number];
type OrderEventInput = Parameters<EventSourcedOrderProjection["appendEvent"]>[0];
type StoredOrderEvent = ReturnType<EventSourcedOrderProjection["getEventLog"]>[number];
type RebuildResult = ReturnType<EventSourcedOrderProjection["rebuildFromZero"]>;

export interface MicroservicesPatternVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

const SERVICE_NAME = "orders-api";
const INSTANCE_LEASE_TTL_MS = 6000;

interface ChallengeFooterProps {
  readonly challengePassed: boolean;
  readonly passedTitle: string;
  readonly promptText: string;
}

function ChallengeFooter({
  challengePassed,
  passedTitle,
  promptText,
}: ChallengeFooterProps): React.JSX.Element {
  const locale = useLocale();
  return (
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
            ? passedTitle
            : tBi(locale, "Mục tiêu thử thách tương tác", "Interactive Challenge Goal")}
        </div>
        <p className="text-[11px]">{promptText}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Service Discovery (Client-Side Cache vs Server-Side Active Probing)
// ---------------------------------------------------------------------------

function createInitialRegistry(): ServiceDiscoveryRegistry {
  const registry = new ServiceDiscoveryRegistry();
  registry.register({
    instanceId: "instance-1",
    serviceName: SERVICE_NAME,
    endpoint: "10.0.1.11:8080",
    ttlMs: INSTANCE_LEASE_TTL_MS,
    nowMs: 0,
    healthy: true,
  });
  registry.register({
    instanceId: "instance-2",
    serviceName: SERVICE_NAME,
    endpoint: "10.0.1.12:8080",
    ttlMs: INSTANCE_LEASE_TTL_MS,
    nowMs: 0,
    healthy: true,
  });
  registry.register({
    instanceId: "instance-3",
    serviceName: SERVICE_NAME,
    endpoint: "10.0.1.13:8080",
    ttlMs: INSTANCE_LEASE_TTL_MS,
    nowMs: 0,
    healthy: true,
  });
  // Warm the client-side cache at t=0ms so crashing instance-2 reveals stale hits.
  registry.resolve(SERVICE_NAME, "client_side", 5000, 0);
  return registry;
}

interface ScenarioPanelProps {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

function localizeDiscoveryExplanation(
  res: ServiceDiscoveryResolution,
  ttlMs: number,
  locale: Locale,
): string {
  if (locale === "en") {
    return res.explanation;
  }
  if (res.mode === "server_side") {
    return res.evictedByHealthProbeIds.length > 0
      ? `Kiểm tra sức khỏe chủ động phía server (Active Probe) đã loại ngay ${res.evictedByHealthProbeIds.length} instance bị sập; chỉ định tuyến tới các đích khỏe mạnh.`
      : "Service Discovery phía server đã truy vấn registry trực tiếp và xác minh các instance khỏe mạnh qua active health check.";
  }
  if (res.cacheStatus === "hit") {
    return res.staleRouting
      ? `Client cache HIT (tuổi ${res.cacheAgeMs ?? 0}ms < TTL ${ttlMs}ms): client vẫn định tuyến tới instance đã sập [${res.crashedInstancesReturned.join(", ")}] cho đến khi cache TTL hết hạn.`
      : `Client cache HIT (tuổi ${res.cacheAgeMs ?? 0}ms < TTL ${ttlMs}ms): mọi instance trong cache đều khỏe mạnh.`;
  }
  const cacheLabel = res.cacheStatus === "miss" ? "MISS" : "HẾT HẠN (EXPIRED)";
  return res.staleRouting
    ? `Client cache ${cacheLabel} vừa làm mới từ registry, nhưng lease heartbeat trên registry vẫn chưa hết hạn đối với [${res.crashedInstancesReturned.join(", ")}].`
    : `Client cache ${cacheLabel} đã làm mới sạch sẽ từ registry (${res.instances.length} instance khỏe mạnh).`;
}

function ServiceDiscoveryPanel({
  challengePassed,
  onChallengePassed,
}: ScenarioPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [registry, setRegistry] = React.useState<ServiceDiscoveryRegistry>(() =>
    createInitialRegistry(),
  );
  const [mode, setMode] = React.useState<ServiceDiscoveryMode>("client_side");
  const [clientCacheTtlMs, setClientCacheTtlMs] = React.useState<0 | 5000>(5000);
  const [nowMs, setNowMs] = React.useState<number>(0);
  const [instance2Crashed, setInstance2Crashed] = React.useState<boolean>(false);
  const [instances, setInstances] = React.useState<ReadonlyArray<ServiceInstance>>(() =>
    registry.getInstances(SERVICE_NAME),
  );
  const [resolution, setResolution] = React.useState<ServiceDiscoveryResolution | null>(() =>
    registry.resolve(SERVICE_NAME, "client_side", 5000, 0),
  );

  const syncFromRegistry = React.useCallback(
    (
      targetRegistry: ServiceDiscoveryRegistry,
      nextMode: ServiceDiscoveryMode,
      nextTtl: 0 | 5000,
      nextNowMs: number,
      shouldResolve: boolean,
    ) => {
      if (shouldResolve) {
        const res = targetRegistry.resolve(SERVICE_NAME, nextMode, nextTtl, nextNowMs);
        setResolution(res);
      }
      setInstances(targetRegistry.getInstances(SERVICE_NAME));
      setInstance2Crashed(targetRegistry.isInstanceCrashed("instance-2"));
    },
    [],
  );

  const handleModeChange = (nextMode: ServiceDiscoveryMode): void => {
    setMode(nextMode);
    syncFromRegistry(registry, nextMode, clientCacheTtlMs, nowMs, true);
  };

  const handleTtlChange = (nextTtl: 0 | 5000): void => {
    setClientCacheTtlMs(nextTtl);
    syncFromRegistry(registry, mode, nextTtl, nowMs, true);
  };

  const handleCrashInstance2 = (): void => {
    registry.crashInstance("instance-2");
    syncFromRegistry(registry, mode, clientCacheTtlMs, nowMs, true);
  };

  const handleAdvanceClock = (): void => {
    const nextNow = nowMs + 2000;
    registry.heartbeat("instance-1", nextNow);
    registry.heartbeat("instance-2", nextNow);
    registry.heartbeat("instance-3", nextNow);
    registry.advanceClock(nextNow);
    setNowMs(nextNow);
    syncFromRegistry(registry, mode, clientCacheTtlMs, nextNow, true);
  };

  const handleResolveRoute = (): void => {
    syncFromRegistry(registry, mode, clientCacheTtlMs, nowMs, true);
  };

  const handleReset = (): void => {
    const fresh = createInitialRegistry();
    setRegistry(fresh);
    setMode("client_side");
    setClientCacheTtlMs(5000);
    setNowMs(0);
    setInstance2Crashed(false);
    setInstances(fresh.getInstances(SERVICE_NAME));
    setResolution(fresh.resolve(SERVICE_NAME, "client_side", 5000, 0));
  };

  const staleHit = resolution?.staleRouting ?? false;
  const challengeMetNow =
    instance2Crashed &&
    resolution !== null &&
    !staleHit &&
    resolution.crashedInstancesReturned.length === 0 &&
    resolution.selectedInstance !== null &&
    resolution.selectedInstance.instanceId !== "instance-2" &&
    resolution.instances.length > 0 &&
    resolution.instances.every((inst) => inst.healthy);

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">
            {tBi(
              locale,
              "Service Discovery & Loại bỏ node lỗi",
              "Service Discovery & Health Eviction",
            )}
          </Badge>
          <span className="font-mono-tabular text-[11px] text-muted-foreground">
            t = {(nowMs / 1000).toFixed(1)}s · Lease TTL: {INSTANCE_LEASE_TTL_MS / 1000}s
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={staleHit ? "danger" : "success"}>
            {staleHit
              ? tBi(locale, "staleHit: true (Đích đã sập!)", "staleHit: true (Crashed Target!)")
              : tBi(locale, "staleHit: false (Khỏe mạnh)", "staleHit: false (Healthy)")}
          </Badge>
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
          {tBi(locale, "Chế độ Discovery:", "Discovery Mode:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={mode === "client_side" ? "default" : "outline"}
          onClick={() => handleModeChange("client_side")}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "Client-Side (Có Cache)", "Client-Side (Cached)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "server_side" ? "default" : "outline"}
          onClick={() => handleModeChange("server_side")}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "Server-Side (Active Probe)", "Server-Side (Active Probe)")}
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "TTL Cache phía Client:", "Client Cache TTL:")}
        </span>
        {([0, 5000] as const).map((ttl) => (
          <Button
            key={ttl}
            type="button"
            size="sm"
            variant={clientCacheTtlMs === ttl ? "secondary" : "outline"}
            onClick={() => handleTtlChange(ttl)}
            disabled={mode === "server_side"}
            className="h-6 px-2 text-[11px] font-mono-tabular"
          >
            {ttl}ms
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant={instance2Crashed ? "danger" : "outline"}
          onClick={handleCrashInstance2}
          disabled={instance2Crashed}
          className="h-7 gap-1.5 px-2.5 text-[11px]"
        >
          <ServerCrash className="h-3.5 w-3.5" />
          {instance2Crashed
            ? tBi(locale, "Instance-2 đã sập", "Instance-2 Crashed")
            : tBi(locale, "Làm sập Instance-2", "Crash Instance-2")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleAdvanceClock}
          className="h-7 gap-1.5 px-2.5 text-[11px]"
        >
          <Clock className="h-3.5 w-3.5" />
          {tBi(locale, "Tua đồng hồ (+2s)", "Advance Clock (+2s)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="default"
          onClick={handleResolveRoute}
          className="h-7 gap-1.5 px-2.5 text-[11px]"
        >
          <Network className="h-3.5 w-3.5" />
          {tBi(locale, "Phân giải Route", "Resolve Route")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {instances.map((inst) => {
          const isCrashed = registry.isInstanceCrashed(inst.instanceId);
          const isSelected = resolution?.selectedInstance?.instanceId === inst.instanceId;
          const returnedStale =
            resolution?.crashedInstancesReturned.includes(inst.instanceId) ?? false;
          const evictedByProbe =
            resolution?.evictedByHealthProbeIds.includes(inst.instanceId) ?? false;

          return (
            <div
              key={inst.instanceId}
              className={cn(
                "rounded border p-2.5 font-mono-tabular text-xs space-y-1.5 transition-colors",
                isSelected && isCrashed
                  ? "border-danger bg-danger-muted/15"
                  : isSelected
                    ? "border-success/60 bg-success-muted/10"
                    : isCrashed
                      ? "border-danger/40 bg-background/50 opacity-85"
                      : "border-border bg-background/70",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-foreground">{inst.instanceId}</span>
                {isCrashed ? (
                  <Badge variant="danger">{tBi(locale, "ĐÃ SẬP", "CRASHED")}</Badge>
                ) : inst.healthy ? (
                  <Badge variant="success">{tBi(locale, "KHỎE MẠNH", "HEALTHY")}</Badge>
                ) : (
                  <Badge variant="warning">{tBi(locale, "HẾT HẠN", "EXPIRED")}</Badge>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground">{inst.endpoint}</div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "HB cuối:", "Last HB:")} {(inst.lastHeartbeatMs / 1000).toFixed(1)}s ·{" "}
                {tBi(locale, "Lease registry:", "Registry lease:")}{" "}
                {inst.healthy
                  ? tBi(locale, "còn hạn", "active")
                  : tBi(locale, "đã loại bỏ", "evicted")}
              </div>
              {isSelected && (
                <div className="text-[10px] font-semibold text-accent">
                  {isCrashed
                    ? tBi(
                        locale,
                        "-> BỊ ROUTER CHỌN (TRÚNG NODE ĐÃ SẬP!)",
                        "-> SELECTED BY ROUTER (STALE HIT!)",
                      )
                    : tBi(locale, "-> Đích được chọn", "-> Selected Target")}
                </div>
              )}
              {returnedStale && !isSelected && (
                <div className="text-[10px] text-danger">
                  {tBi(locale, "Vẫn còn trong pool cache của client", "Still in client cache pool")}
                </div>
              )}
              {evictedByProbe && (
                <div className="text-[10px] text-success">
                  {tBi(
                    locale,
                    "Đã bị loại bởi active probe phía server",
                    "Evicted by active server-side probe",
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {resolution && (
        <div className="rounded border border-border bg-background/70 p-3 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
            <span className="text-foreground font-medium">
              {tBi(locale, "Đã chọn:", "Selected:")}{" "}
              {resolution.selectedInstance?.instanceId ?? tBi(locale, "không có", "none")} (
              {resolution.selectedInstance?.endpoint ?? tBi(locale, "không có đích", "no target")})
            </span>
            <span className="text-muted-foreground">
              Cache: {resolution.cacheStatus.toUpperCase()}
              {resolution.cacheAgeMs !== null ? ` (${resolution.cacheAgeMs}ms)` : ""} ·{" "}
              {tBi(locale, "Kích thước pool:", "Pool size:")} {resolution.instances.length}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {localizeDiscoveryExplanation(resolution, clientCacheTtlMs, locale)}
          </p>
        </div>
      )}

      <ChallengeFooter
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách Service Discovery",
          "Service Discovery Challenge Passed",
        )}
        promptText={tBi(
          locale,
          "Làm sập Instance-2 để thấy định tuyến dính cache cũ ở phía client, sau đó chuyển sang Server-Side (Active Probe) (hoặc tua đồng hồ vượt TTL) để resolve() chỉ định tuyến tới các instance khỏe mạnh với staleHit: false.",
          "Crash Instance-2 to observe stale client-side routing, then switch to Server-Side Active Probe (or advance clock past TTL) so resolve() routes only to healthy instances with staleHit: false.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. gRPC (HTTP/2 + Protobuf) vs REST (HTTP/1.1 + JSON)
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

function GrpcVsRestPanel({
  challengePassed,
  onChallengePassed,
}: ScenarioPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [payloadBytes, setPayloadBytes] = React.useState<512 | 4096 | 32768>(4096);
  const [concurrentCalls, setConcurrentCalls] = React.useState<1 | 10 | 40>(1);
  const [streaming, setStreaming] = React.useState<boolean>(false);
  const [browserDirect, setBrowserDirect] = React.useState<boolean>(true);

  const comparison: RpcProtocolComparison = React.useMemo(
    () =>
      compareRpcProtocols({
        payloadBytes,
        concurrentCalls,
        streaming,
        browserDirect,
      }),
    [payloadBytes, concurrentCalls, streaming, browserDirect],
  );

  const challengeMetNow =
    !browserDirect && concurrentCalls >= 10 && streaming;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const restGatewayNote = tBi(
    locale,
    "Trình duyệt hỗ trợ trực tiếp HTTP/1.1 + JSON qua fetch/XHR mà không cần proxy chuyển đổi.",
    comparison.rest.browserGatewayNote,
  );
  const grpcGatewayNote = comparison.grpc.browserProxyRequired
    ? tBi(
        locale,
        "Cần proxy grpc-web (vd: Envoy) hoặc HTTP/JSON transcoding gateway vì API fetch của trình duyệt không phơi bày raw HTTP/2 trailers.",
        comparison.grpc.browserGatewayNote,
      )
    : tBi(
        locale,
        "Kết nối HTTP/2 trực tiếp giữa các service, không cần proxy chuyển đổi.",
        comparison.grpc.browserGatewayNote,
      );

  const preferRestForSimpleBrowser =
    browserDirect && !streaming && concurrentCalls <= 6;
  const localizedRecommendationReason = tBi(
    locale,
    preferRestForSimpleBrowser
      ? "Tải trực tiếp từ trình duyệt với độ đồng thời thấp và không streaming phù hợp với REST/JSON để tránh phức tạp của grpc-web gateway."
      : streaming
        ? "Streaming hai chiều HTTP/2 gốc và khung nhị phân Protobuf gọn nhẹ giúp gRPC vượt trội hơn."
        : concurrentCalls > 6
          ? `Ghép kênh luồng HTTP/2 loại bỏ ${comparison.rest.applicationHolStalls} điểm nghẽn Head-of-Line ở tầng ứng dụng HTTP/1.1 qua ${concurrentCalls} lời gọi đồng thời.`
          : "RPC nội bộ giữa các service hưởng lợi từ hợp đồng .proto chặt chẽ và kích thước payload nhị phân nhỏ hơn.",
    comparison.recommendationReason,
  );
  const localizedAssumption = tBi(
    locale,
    "Ước lượng wire REST dùng hệ số mở rộng văn bản JSON 1.4x + 380B header HTTP/1.1 (420B khi mô phỏng giải pháp streaming thay thế).",
    comparison.modelingAssumptions[0] ?? "",
  );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="accent">gRPC (HTTP/2 + Protobuf) vs REST (HTTP/1.1 + JSON)</Badge>
        </div>
        <Badge variant={comparison.recommendedProtocol === "grpc" ? "success" : "warning"}>
          {tBi(locale, "Khuyên dùng:", "Recommended:")}{" "}
          {comparison.recommendedProtocol.toUpperCase()} ·{" "}
          {tBi(
            locale,
            `tiết kiệm ${comparison.wireByteSavingsPercent}% băng thông`,
            `${comparison.wireByteSavingsPercent}% wire savings`,
          )}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Kích thước Payload:", "Payload Size:")}
        </span>
        {([
          { label: "512B", value: 512 },
          { label: "4KB", value: 4096 },
          { label: "32KB", value: 32768 },
        ] as const).map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={payloadBytes === opt.value ? "default" : "outline"}
            onClick={() => setPayloadBytes(opt.value)}
            className="h-6 px-2 text-[11px] font-mono-tabular"
          >
            {opt.label}
          </Button>
        ))}

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Số lệnh gọi đồng thời:", "Concurrent Calls:")}
        </span>
        {([1, 10, 40] as const).map((count) => (
          <Button
            key={count}
            type="button"
            size="sm"
            variant={concurrentCalls === count ? "secondary" : "outline"}
            onClick={() => setConcurrentCalls(count)}
            className="h-6 px-2 text-[11px] font-mono-tabular"
          >
            {count}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">Streaming:</span>
        <Button
          type="button"
          size="sm"
          variant={!streaming ? "secondary" : "outline"}
          onClick={() => setStreaming(false)}
          className="h-6 px-2.5 text-[11px]"
        >
          OFF
        </Button>
        <Button
          type="button"
          size="sm"
          variant={streaming ? "default" : "outline"}
          onClick={() => setStreaming(true)}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "ON (Hai chiều)", "ON (Bidirectional)")}
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Trình duyệt trực tiếp:", "Browser Direct:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={browserDirect ? "secondary" : "outline"}
          onClick={() => setBrowserDirect(true)}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "ON (Trình duyệt)", "ON (Browser Client)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!browserDirect ? "default" : "outline"}
          onClick={() => setBrowserDirect(false)}
          className="h-6 px-2.5 text-[11px]"
        >
          OFF (Service Mesh)
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">REST (HTTP/1.1 + JSON)</span>
            <Badge
              variant={comparison.rest.applicationHolStalls > 0 ? "danger" : "default"}
            >
              {tBi(locale, "Nghẽn HoL:", "HoL Stalls:")} {comparison.rest.applicationHolStalls}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Wire / Lần gọi", "Wire / Call")}
              </div>
              <div className="font-semibold">{formatBytes(comparison.rest.wireBytesPerCall)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Tổng dung lượng Wire", "Total Wire")}
              </div>
              <div className="font-semibold">{formatBytes(comparison.rest.totalWireBytes)}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "TCP Pool đã mở", "TCP Pool Opened")}
              </div>
              <div className="font-semibold">
                {tBi(
                  locale,
                  `${comparison.rest.connectionsOpened} kết nối (giới hạn 6)`,
                  `${comparison.rest.connectionsOpened} conns (cap 6)`,
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Độ trễ mô hình hóa", "Modeled Latency")}
              </div>
              <div className="font-semibold text-warning">
                {comparison.rest.estimatedLatencyMs} ms
              </div>
            </div>
          </div>
          <div className="text-[11px] text-muted-foreground">
            Streaming:{" "}
            {tBi(
              locale,
              "polling hoặc SSE thay thế",
              comparison.rest.streamingSupport.replace(/_/g, " "),
            )}
          </div>
          <div className="text-[11px] text-muted-foreground">{restGatewayNote}</div>
        </div>

        <div className="rounded border border-accent/40 bg-background/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">gRPC (HTTP/2 + Protobuf)</span>
            <Badge variant="success">
              {tBi(locale, "Nghẽn HoL ứng dụng:", "App HoL Stalls:")}{" "}
              {comparison.grpc.applicationHolStalls}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Wire / Lần gọi", "Wire / Call")}
              </div>
              <div className="font-semibold text-accent">
                {formatBytes(comparison.grpc.wireBytesPerCall)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Tổng dung lượng Wire", "Total Wire")}
              </div>
              <div className="font-semibold text-accent">
                {formatBytes(comparison.grpc.totalWireBytes)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Ghép kênh HTTP/2", "HTTP/2 Multiplex")}
              </div>
              <div className="font-semibold">
                {tBi(
                  locale,
                  `${comparison.grpc.connectionsOpened} kết nối TCP (${concurrentCalls} luồng)`,
                  `${comparison.grpc.connectionsOpened} TCP conn (${concurrentCalls} streams)`,
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Độ trễ mô hình hóa", "Modeled Latency")}
              </div>
              <div className="font-semibold text-success">
                {comparison.grpc.estimatedLatencyMs} ms (Δ {comparison.latencyDeltaMs}ms)
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <Badge variant={comparison.grpc.browserProxyRequired ? "warning" : "success"}>
              {comparison.grpc.browserProxyRequired
                ? tBi(locale, "Cần grpc-web / Envoy Proxy", "Requires grpc-web / Envoy Proxy")
                : tBi(locale, "HTTP/2 Mesh trực tiếp", "Direct Mesh HTTP/2")}
            </Badge>
            {comparison.grpc.tcpTransportHolRisk && (
              <Badge variant="muted">
                {tBi(locale, "Rủi ro TCP HoL trên kết nối chung", "Shared TCP Transport HoL Risk")}
              </Badge>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground">{grpcGatewayNote}</div>
        </div>
      </div>

      <div className="rounded border border-border bg-background/60 p-3 space-y-1 text-xs">
        <div className="font-medium text-foreground">{localizedRecommendationReason}</div>
        <div className="text-[11px] text-muted-foreground">
          {tBi(locale, "Giả định:", "Assumptions:")} {localizedAssumption}
        </div>
      </div>

      <ChallengeFooter
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách gRPC vs REST",
          "gRPC vs REST Challenge Passed",
        )}
        promptText={tBi(
          locale,
          "Cấu hình Service Mesh nội bộ (Trình duyệt trực tiếp: OFF), tăng Số lệnh gọi đồng thời lên >= 10 và bật Streaming: ON để thấy ghép kênh HTTP/2 & đóng khung Protobuf vượt trội hơn HTTP/1.1.",
          "Configure an internal service mesh (Browser Direct: OFF), raise Concurrent Calls to >= 10, and enable Streaming: ON to observe HTTP/2 multiplexing & Protobuf framing outperform HTTP/1.1.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Saga Pattern (Orchestration vs Choreography + Compensation Failure)
// ---------------------------------------------------------------------------

function localizeSagaEventDetail(
  evt: SagaExecutionResult["events"][number],
  mode: SagaMode,
  locale: Locale,
): string {
  if (locale === "en") {
    return evt.detail;
  }
  if (evt.phase === "alert") {
    return "Saga rơi vào COMPENSATION_FAILED với trạng thái bẩn một phần giữa các dịch vụ; cần retry bù trừ idempotent, xử lý DLQ hoặc đối soát thủ công.";
  }
  if (evt.phase === "compensation") {
    return evt.outcome === "failed"
      ? `NGHIÊM TRỌNG: giao dịch bù trừ '${evt.action}' thất bại tại bước ${evt.stepIndex}!`
      : `Bù trừ ngữ nghĩa '${evt.action}' đã hoàn tác bước ${evt.stepIndex}.`;
  }
  if (evt.outcome === "failed") {
    return `${evt.serviceName}.${evt.action} thất bại ở chiều đi tới -> kích hoạt bù trừ ngược.`;
  }
  return mode === "orchestration"
    ? `SagaOrchestrator điều phối ${evt.serviceName}.${evt.action} -> đã commit giao dịch cục bộ.`
    : `${evt.serviceName} tiêu thụ sự kiện trước đó và phát ra '${evt.action}_completed'.`;
}

function SagaPatternPanel({
  challengePassed,
  onChallengePassed,
}: ScenarioPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [mode, setMode] = React.useState<SagaMode>("orchestration");
  const [failStep, setFailStep] = React.useState<"none" | "payment" | "shipping">("none");
  const [failCompensation, setFailCompensation] = React.useState<boolean>(false);

  const result: SagaExecutionResult = React.useMemo(() => {
    const model = new SagaOrchestratorModel({ mode });
    const failAtStep = failStep === "payment" ? 1 : failStep === "shipping" ? 2 : undefined;
    return model.runScenario({
      failAtStep,
      failCompensationAtStep: failCompensation ? 1 : undefined,
    });
  }, [mode, failStep, failCompensation]);

  const challengeMetNow =
    failStep === "shipping" &&
    failCompensation &&
    result.sagaStatus === "COMPENSATION_FAILED";

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const statusBadgeVariant =
    result.sagaStatus === "COMPLETED"
      ? "success"
      : result.sagaStatus === "COMPENSATED"
        ? "warning"
        : "danger";

  const localizedEducationalNote = tBi(
    locale,
    result.sagaStatus === "COMPLETED"
      ? "Toàn bộ các giao dịch ACID cục bộ đều thành công tuần tự; không cần giao dịch bù trừ nào."
      : result.sagaStatus === "COMPENSATION_FAILED"
        ? "Rollback ngữ nghĩa trong Saga KHÔNG phải là Two-Phase Commit (2PC) nguyên tử. Khi bước bù trừ thất bại, các giao dịch cục bộ đã commit trước đó vẫn hiển thị cho tới khi retry idempotent hoặc đối soát thủ công xử lý xong trạng thái bẩn một phần."
        : "Lỗi ở chiều đi tới đã kích hoạt các bước bù trừ ngữ nghĩa theo thứ tự ngược (pivot rollback). Lưu ý rằng trạng thái trung gian đã commit có thể tạm thời bị đọc thấy trước khi bù trừ hoàn tất (không có isolation toàn cục).",
    result.educationalNote,
  );

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "Saga phân tán: Thực thi chiều đi tới & Bù trừ",
            "Distributed Saga: Forward Execution & Compensation",
          )}
        </Badge>
        <Badge variant={statusBadgeVariant}>{result.sagaStatus}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Chế độ điều phối:", "Coordination Mode:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={mode === "orchestration" ? "default" : "outline"}
          onClick={() => setMode("orchestration")}
          className="h-6 px-2.5 text-[11px]"
        >
          Orchestration
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "choreography" ? "default" : "outline"}
          onClick={() => setMode("choreography")}
          className="h-6 px-2.5 text-[11px]"
        >
          Choreography
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Tiêm lỗi chiều đi tới:", "Inject Forward Failure:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={failStep === "none" ? "secondary" : "outline"}
          onClick={() => setFailStep("none")}
          className="h-6 px-2 text-[11px]"
        >
          {tBi(locale, "Không", "None")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={failStep === "payment" ? "danger" : "outline"}
          onClick={() => setFailStep("payment")}
          className="h-6 px-2 text-[11px]"
        >
          {tBi(locale, "Làm lỗi Bước 2 (Payment)", "Fail Step 2 (Payment)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={failStep === "shipping" ? "danger" : "outline"}
          onClick={() => setFailStep("shipping")}
          className="h-6 px-2 text-[11px]"
        >
          {tBi(locale, "Làm lỗi Bước 3 (Shipping)", "Fail Step 3 (Shipping)")}
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(
            locale,
            "Tiêm lỗi bước bù trừ (refund_payment):",
            "Inject Compensation Failure (refund_payment):",
          )}
        </span>
        <Button
          type="button"
          size="sm"
          variant={!failCompensation ? "secondary" : "outline"}
          onClick={() => setFailCompensation(false)}
          className="h-6 px-2 text-[11px]"
        >
          OFF
        </Button>
        <Button
          type="button"
          size="sm"
          variant={failCompensation ? "danger" : "outline"}
          onClick={() => setFailCompensation(true)}
          className="h-6 px-2 text-[11px]"
        >
          ON
        </Button>
      </div>

      {failCompensation && failStep === "payment" && (
        <div className="rounded border border-warning/40 bg-warning-muted/15 px-3 py-1.5 text-[11px] text-warning">
          {tBi(
            locale,
            "Bước 2 (Payment) đã lỗi ở chiều đi tới nên refund_payment không được kích hoạt. Hãy làm lỗi Bước 3 (Shipping) để quan sát refund_payment thất bại khi rollback.",
            "Step 2 (Payment) failed forward, so refund_payment was not triggered. Fail Step 3 (Shipping) to observe refund_payment failing during rollback.",
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3 font-mono-tabular text-xs">
        {result.steps.map((step) => (
          <div
            key={step.stepIndex}
            className={cn(
              "rounded border p-2.5 space-y-1.5",
              step.compensationStatus === "failed"
                ? "border-danger bg-danger-muted/15"
                : step.status === "failed"
                  ? "border-warning bg-warning-muted/10"
                  : step.compensationStatus === "pending_reconciliation"
                    ? "border-danger/50 bg-danger-muted/10"
                    : "border-border bg-background/70",
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-foreground">
                {step.stepIndex + 1}. {step.serviceName}
              </span>
              <Badge
                variant={
                  step.status === "completed"
                    ? "success"
                    : step.status === "failed"
                      ? "danger"
                      : "muted"
                }
              >
                {step.status}
              </Badge>
            </div>
            <div className="text-[11px] text-muted-foreground">
              {tBi(locale, "Đi tới:", "Forward:")}{" "}
              <span className="text-foreground">{step.action}</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="text-muted-foreground">
                {tBi(locale, "Bù trừ:", "Comp:")} {step.compensationAction}
              </span>
              <Badge
                variant={
                  step.compensationStatus === "compensated"
                    ? "warning"
                    : step.compensationStatus === "failed" ||
                        step.compensationStatus === "pending_reconciliation"
                      ? "danger"
                      : "muted"
                }
              >
                {step.compensationStatus}
              </Badge>
            </div>
          </div>
        ))}
      </div>

      {result.sagaStatus === "COMPENSATION_FAILED" && (
        <div className="rounded border border-danger/50 bg-danger-muted/15 p-3 space-y-1 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {tBi(
              locale,
              "COMPENSATION_FAILED — Phát hiện trạng thái bẩn một phần",
              "COMPENSATION_FAILED — Dirty Partial State Detected",
            )}
          </div>
          <p className="text-[11px] text-foreground">
            {tBi(
              locale,
              "Các dịch vụ vẫn đang giữ trạng thái bẩn đã commit:",
              "Dirty services still holding committed state:",
            )}{" "}
            <span className="font-mono-tabular font-semibold">
              {result.dirtyServices.join(", ")}
            </span>
            {tBi(
              locale,
              ". Cần retry bù trừ idempotent, Dead-Letter Queue (DLQ), hoặc đối soát vận hành thủ công.",
              ". Requires idempotent compensation retry, Dead-Letter Queue (DLQ), or manual ops reconciliation.",
            )}
          </p>
        </div>
      )}

      <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-foreground">
          <span className="flex items-center gap-1.5">
            <GitBranch className="h-3.5 w-3.5 text-accent" />
            {tBi(locale, `Nhật ký thực thi (${result.mode})`, `Execution Trace (${result.mode})`)}
          </span>
          <span className="font-mono-tabular text-muted-foreground">
            {result.events.length} {tBi(locale, "sự kiện", "events")}
          </span>
        </div>
        <div className="space-y-1 font-mono-tabular text-[11px]">
          {result.events.map((evt) => (
            <div
              key={evt.sequence}
              className={cn(
                "flex flex-wrap items-baseline gap-2 rounded px-2 py-1",
                evt.phase === "alert"
                  ? "bg-danger-muted/20 text-danger"
                  : evt.outcome === "failed"
                    ? "bg-warning-muted/15 text-warning"
                    : "bg-surface text-muted-foreground",
              )}
            >
              <span className="font-semibold">#{evt.sequence}</span>
              <span className="uppercase text-[10px]">[{evt.phase}]</span>
              <span className="text-foreground">
                {localizeSagaEventDetail(evt, result.mode, locale)}
              </span>
            </div>
          ))}
        </div>
        <p className="pt-1 text-[11px] text-muted-foreground">{localizedEducationalNote}</p>
      </div>

      <ChallengeFooter
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách bù trừ Saga",
          "Saga Compensation Challenge Passed",
        )}
        promptText={tBi(
          locale,
          'Tiêm lỗi chiều đi tới ở "Làm lỗi Bước 3 (Shipping)" để kích hoạt bù trừ ngược, VÀ bật Tiêm lỗi bước bù trừ (refund_payment) sang ON để quan sát COMPENSATION_FAILED.',
          "Inject a forward failure at Step 3 (Shipping) to trigger backward compensation, AND turn Inject Compensation Failure ON (refund_payment) to observe COMPENSATION_FAILED.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Transactional Outbox vs Dual-Write
// ---------------------------------------------------------------------------

function localizeOutboxStepDetail(
  step: OutboxWriteResult["trace"][number],
  res: OutboxWriteResult,
  locale: Locale,
): string {
  if (locale === "en") {
    return step.detail;
  }
  switch (step.action) {
    case "COMMIT orders":
      return `Đã commit ${res.orderId} vào bảng orders.`;
    case "PROCESS_CRASH_BEFORE_BROKER_PUBLISH":
      return "Tiến trình ứng dụng sập sau khi commit DB; sự kiện OrderCreated không bao giờ tới được broker!";
    case "PUBLISH OrderCreated":
      return `Đã phát ${res.eventId} trực tiếp tới message broker.`;
    case "APPLY side effect":
      return `Consumer đã xử lý ${res.eventId} một lần.`;
    case "ATOMIC COMMIT (orders + outbox_events)":
      return `Đã commit ${res.orderId} và dòng outbox ${res.eventId} (status='pending') trong cùng một giao dịch ACID cục bộ.`;
    case "PROCESS_CRASH_RELAY_DISABLED":
      return "Ứng dụng sập sau khi commit DB nguyên tử; sự kiện vẫn được lưu bền vững trong outbox_events ('pending'), chờ relay khôi phục.";
    case "PROCESS_CRASH_AFTER_ATOMIC_COMMIT":
      return "Ứng dụng sập sau ACID commit; dòng outbox_events vẫn an toàn và được relay/CDC nhặt lại khi khởi động lại.";
    case "RELAY_PUBLISH_THEN_CRASH_BEFORE_MARK_SENT":
      return `Relay đã đọc ${res.eventId}, phát tới broker (lượt giao #1), rồi sập trước khi cập nhật status='sent'.`;
    case "RELAY_RETRY_REPUBLISH_AND_MARK_SENT":
      return `Relay khởi động lại, thấy ${res.eventId} vẫn ở 'pending', phát lại (lượt giao #2, at-least-once), và đánh dấu status='sent'.`;
    case "RELAY_PUBLISH_AND_MARK_SENT":
      return `Relay đã đọc/CDC ${res.eventId}, phát tới broker và đánh dấu dòng outbox status='sent'.`;
    default:
      return step.detail.includes("deduplicated") || step.detail.includes("Skipped") || step.detail.includes("already")
        ? `Consumer idempotent đã khử trùng ${res.eventId} (đã xử lý trước đó).`
        : step.detail.includes("duplicate")
          ? `Consumer không idempotent đã áp dụng tác dụng phụ lặp lại cho ${res.eventId}!`
          : `Consumer đã xử lý ${res.eventId}.`;
  }
}

function localizeOutboxExplanation(
  res: OutboxWriteResult,
  consumerIdempotent: boolean,
  locale: Locale,
): string {
  if (locale === "en") {
    return res.explanation;
  }
  if (res.mode === "dual_write") {
    return res.lostEvents > 0
      ? "Lỗi Dual-write: DB đã commit đơn hàng, nhưng tiến trình sập trước khi phát tới broker. Các dịch vụ hạ nguồn không bao giờ biết về đơn hàng (mất 1 sự kiện, trạng thái không nhất quán)."
      : "Dual-write chỉ thành công nhờ không xảy ra sập nguồn hay phân vùng mạng giữa lúc commit DB và phát tới broker.";
  }
  if (res.outboxRowStatus === "pending") {
    return "Outbox đã bảo toàn độ bền dữ liệu qua sự cố sập (0 sự kiện mất), nhưng Relay Retries đang tắt nên consumer hạ nguồn chưa thể hội tụ.";
  }
  if (res.duplicateDeliveries > 0) {
    return consumerIdempotent
      ? "Transactional Outbox đảm bảo giao nhận ít nhất một lần (at-least-once) qua sự cố sập; consumer idempotent đã khử trùng bản giao lặp lại sạch sẽ (kết quả hiệu dụng chính xác một lần)."
      : "Transactional Outbox tránh mất sự kiện nhờ giao nhận at-least-once, nhưng consumer không idempotent đã áp dụng tác dụng phụ lặp lại khi relay thử lại!";
  }
  return "Transactional Outbox đã lưu đơn hàng + sự kiện outbox một cách nguyên tử và giao nhận sạch sẽ.";
}

function TransactionalOutboxPanel({
  challengePassed,
  onChallengePassed,
}: ScenarioPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [model, setModel] = React.useState<OutboxRelayModel>(
    () => new OutboxRelayModel("dual_write"),
  );
  const [mode, setMode] = React.useState<OutboxWriteMode>("dual_write");
  const [crashAfterDbCommit, setCrashAfterDbCommit] = React.useState<boolean>(true);
  const [relayRetriesEnabled, setRelayRetriesEnabled] = React.useState<boolean>(true);
  const [consumerIdempotent, setConsumerIdempotent] = React.useState<boolean>(false);
  const [lastResult, setLastResult] = React.useState<OutboxWriteResult>(() =>
    model.executeOrderWrite({
      mode: "dual_write",
      crashAfterDbCommit: true,
      relayRetriesEnabled: true,
      consumerIdempotent: false,
    }),
  );
  const [outboxRows, setOutboxRows] = React.useState<ReadonlyArray<OutboxRow>>(() =>
    model.getOutboxTable(),
  );

  const runWrite = React.useCallback(
    (
      targetModel: OutboxRelayModel,
      nextMode: OutboxWriteMode,
      nextCrash: boolean,
      nextRetries: boolean,
      nextIdempotent: boolean,
    ) => {
      const res = targetModel.executeOrderWrite({
        mode: nextMode,
        crashAfterDbCommit: nextCrash,
        relayRetriesEnabled: nextRetries,
        consumerIdempotent: nextIdempotent,
      });
      setLastResult(res);
      setOutboxRows(targetModel.getOutboxTable());
    },
    [],
  );

  const handleModeChange = (nextMode: OutboxWriteMode): void => {
    setMode(nextMode);
    runWrite(model, nextMode, crashAfterDbCommit, relayRetriesEnabled, consumerIdempotent);
  };

  const handleCrashToggle = (nextCrash: boolean): void => {
    setCrashAfterDbCommit(nextCrash);
    runWrite(model, mode, nextCrash, relayRetriesEnabled, consumerIdempotent);
  };

  const handleRetriesToggle = (nextRetries: boolean): void => {
    setRelayRetriesEnabled(nextRetries);
    runWrite(model, mode, crashAfterDbCommit, nextRetries, consumerIdempotent);
  };

  const handleIdempotentToggle = (nextIdempotent: boolean): void => {
    setConsumerIdempotent(nextIdempotent);
    runWrite(model, mode, crashAfterDbCommit, relayRetriesEnabled, nextIdempotent);
  };

  const handleReset = (): void => {
    const fresh = new OutboxRelayModel("dual_write");
    setModel(fresh);
    setMode("dual_write");
    setCrashAfterDbCommit(true);
    setRelayRetriesEnabled(true);
    setConsumerIdempotent(false);
    runWrite(fresh, "dual_write", true, true, false);
  };

  const duplicateSideEffects = Math.max(0, lastResult.consumerEffectsApplied - 1);
  const challengeMetNow =
    mode === "transactional_outbox" &&
    crashAfterDbCommit &&
    relayRetriesEnabled &&
    consumerIdempotent &&
    lastResult.lostEvents === 0 &&
    lastResult.stateConsistent &&
    duplicateSideEffects === 0;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">Transactional Outbox vs Dual-Write</Badge>
        <div className="flex items-center gap-2">
          <Badge variant={lastResult.stateConsistent ? "success" : "danger"}>
            {lastResult.stateConsistent
              ? tBi(locale, "DB & Broker nhất quán", "DB & Broker Consistent")
              : tBi(locale, "Trạng thái không nhất quán!", "Inconsistent State!")}
          </Badge>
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
          {tBi(locale, "Mẫu kiến trúc:", "Pattern:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={mode === "dual_write" ? "danger" : "outline"}
          onClick={() => handleModeChange("dual_write")}
          className="h-6 px-2.5 text-[11px]"
        >
          {tBi(locale, "Dual-Write (Phản mẫu)", "Dual-Write (Anti-Pattern)")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "transactional_outbox" ? "default" : "outline"}
          onClick={() => handleModeChange("transactional_outbox")}
          className="h-6 px-2.5 text-[11px]"
        >
          Transactional Outbox
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Sập ngay sau Commit DB:", "Crash After DB Commit:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={!crashAfterDbCommit ? "secondary" : "outline"}
          onClick={() => handleCrashToggle(false)}
          className="h-6 px-2 text-[11px]"
        >
          OFF
        </Button>
        <Button
          type="button"
          size="sm"
          variant={crashAfterDbCommit ? "danger" : "outline"}
          onClick={() => handleCrashToggle(true)}
          className="h-6 px-2 text-[11px]"
        >
          ON
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Relay thử lại:", "Relay Retries:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={relayRetriesEnabled ? "secondary" : "outline"}
          onClick={() => handleRetriesToggle(true)}
          disabled={mode === "dual_write"}
          className="h-6 px-2 text-[11px]"
        >
          ON
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!relayRetriesEnabled ? "secondary" : "outline"}
          onClick={() => handleRetriesToggle(false)}
          disabled={mode === "dual_write"}
          className="h-6 px-2 text-[11px]"
        >
          OFF
        </Button>

        <span className="ml-2 text-muted-foreground">
          {tBi(locale, "Consumer Idempotent:", "Consumer Idempotent:")}
        </span>
        <Button
          type="button"
          size="sm"
          variant={!consumerIdempotent ? "secondary" : "outline"}
          onClick={() => handleIdempotentToggle(false)}
          className="h-6 px-2 text-[11px]"
        >
          OFF
        </Button>
        <Button
          type="button"
          size="sm"
          variant={consumerIdempotent ? "default" : "outline"}
          onClick={() => handleIdempotentToggle(true)}
          className="h-6 px-2 text-[11px]"
        >
          ON
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            runWrite(model, mode, crashAfterDbCommit, relayRetriesEnabled, consumerIdempotent)
          }
          className="ml-auto h-6 gap-1 px-2.5 text-[11px]"
        >
          <Zap className="h-3 w-3" />
          {tBi(locale, "Thực thi ghi đơn hàng", "Execute Order Write")}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tabular text-xs">
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "lostEvents (Mất)", "lostEvents")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              lastResult.lostEvents > 0 ? "text-danger" : "text-success",
            )}
          >
            {lastResult.lostEvents}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "duplicateDeliveries (Giao trùng)", "duplicateDeliveries")}
          </div>
          <div className="text-sm font-semibold text-warning">
            {lastResult.duplicateDeliveries}
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Tác dụng phụ trùng lặp", "Duplicate Side Effects")}
          </div>
          <div
            className={cn(
              "text-sm font-semibold",
              duplicateSideEffects > 0 ? "text-danger" : "text-success",
            )}
          >
            {duplicateSideEffects} ({tBi(locale, "đã lọc trùng:", "deduped:")}{" "}
            {lastResult.deduplicatedCount})
          </div>
        </div>
        <div className="rounded border border-border bg-background/70 p-2.5">
          <div className="text-[10px] text-muted-foreground">
            {tBi(locale, "Trạng thái outbox_events", "outbox_events Status")}
          </div>
          <div className="text-sm font-semibold text-foreground">
            {lastResult.outboxRowStatus.toUpperCase()}
          </div>
        </div>
      </div>

      <div className="rounded border border-border bg-background/70 p-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-foreground">
          <span>
            {tBi(locale, "Nhật ký từng bước thực thi", "Execution Step Trace")} (
            {lastResult.orderId} · {lastResult.eventId})
          </span>
          <span className="font-mono-tabular text-muted-foreground">
            {tBi(locale, "số dòng outbox đã ghi:", "outbox rows logged:")} {outboxRows.length}
          </span>
        </div>
        <div className="space-y-1 font-mono-tabular text-[11px]">
          {lastResult.trace.map((step) => (
            <div
              key={step.step}
              className="flex flex-wrap items-baseline gap-2 rounded bg-surface px-2 py-1"
            >
              <span className="font-semibold text-accent">#{step.step}</span>
              <span className="text-[10px] uppercase text-muted-foreground">
                [{step.actor}]
              </span>
              <span className="font-semibold text-foreground">{step.action}</span>
              <span className="text-muted-foreground">
                {localizeOutboxStepDetail(step, lastResult, locale)}
              </span>
            </div>
          ))}
        </div>
        <p className="pt-1 text-[11px] text-muted-foreground">
          {localizeOutboxExplanation(lastResult, consumerIdempotent, locale)}
        </p>
      </div>

      <ChallengeFooter
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách Transactional Outbox",
          "Transactional Outbox Challenge Passed",
        )}
        promptText={tBi(
          locale,
          "Bật Sập ngay sau Commit DB: ON dưới Transactional Outbox cùng Relay thử lại: ON và Consumer Idempotent: ON để đảm bảo 0 sự kiện mất và 0 tác dụng phụ trùng lặp.",
          "Enable Crash After DB Commit: ON under Transactional Outbox with Relay Retries: ON and Consumer Idempotent: ON to guarantee 0 lost events and 0 duplicate side effects.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. CQRS & Event Sourcing (Append Log vs Lagging Read Projection)
// ---------------------------------------------------------------------------

const DEMO_ORDER_ID = "order-101";
const CATALOG_ITEMS: ReadonlyArray<{ readonly sku: string; readonly priceCents: number }> = [
  { sku: "SKU-KB-01", priceCents: 7900 },
  { sku: "SKU-MS-02", priceCents: 4900 },
  { sku: "SKU-HD-03", priceCents: 12900 },
];

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function CqrsEventSourcingPanel({
  challengePassed,
  onChallengePassed,
}: ScenarioPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [projection, setProjection] = React.useState<EventSourcedOrderProjection>(
    () => new EventSourcedOrderProjection(),
  );
  const [projectionLag, setProjectionLag] = React.useState<0 | 1 | 2>(2);
  const [eventLog, setEventLog] = React.useState<ReadonlyArray<StoredOrderEvent>>([]);
  const [readModel, setReadModel] = React.useState<OrderReadModelState>(() =>
    projection.getReadModel(DEMO_ORDER_ID),
  );
  const [observedLagWithThreeEvents, setObservedLagWithThreeEvents] =
    React.useState<boolean>(false);
  const [lastRebuild, setLastRebuild] = React.useState<RebuildResult | null>(null);

  const syncProjectionState = React.useCallback(
    (
      target: EventSourcedOrderProjection,
      configuredLag: 0 | 1 | 2,
      rebuildInfo: RebuildResult | null,
    ) => {
      const log = target.getEventLog();
      const rm = target.getReadModel(DEMO_ORDER_ID);
      setEventLog(log);
      setReadModel(rm);
      setLastRebuild(rebuildInfo);
      if (configuredLag > 0 && log.length >= 3 && rm.lagEvents > 0) {
        setObservedLagWithThreeEvents(true);
      }
    },
    [],
  );

  const handleAppendEvent = (
    eventType: "OrderCreated" | "ItemAdded" | "PaymentAuthorized" | "OrderShipped",
  ): void => {
    const currentLog = projection.getEventLog();
    const seq = currentLog.length + 1;
    let eventInput: OrderEventInput;

    if (eventType === "OrderCreated") {
      eventInput = {
        type: "OrderCreated",
        orderId: DEMO_ORDER_ID,
        customerId: "cust-42",
      };
    } else if (eventType === "ItemAdded") {
      const item = CATALOG_ITEMS[currentLog.length % CATALOG_ITEMS.length] ?? {
        sku: "SKU-KB-01",
        priceCents: 7900,
      };
      eventInput = {
        type: "ItemAdded",
        orderId: DEMO_ORDER_ID,
        sku: item.sku,
        quantity: 1,
        unitPriceCents: item.priceCents,
      };
    } else if (eventType === "PaymentAuthorized") {
      const totalCents = currentLog.reduce(
        (sum, evt) =>
          evt.type === "ItemAdded" ? sum + evt.quantity * evt.unitPriceCents : sum,
        0,
      );
      eventInput = {
        type: "PaymentAuthorized",
        orderId: DEMO_ORDER_ID,
        paymentId: `pay-${seq}`,
        amountCents: totalCents > 0 ? totalCents : 7900,
      };
    } else {
      eventInput = {
        type: "OrderShipped",
        orderId: DEMO_ORDER_ID,
        trackingNumber: `TRK-900${seq}`,
      };
    }

    projection.appendEvent(eventInput);
    // Project up to configured lag so learners observe eventual consistency lag.
    projection.advanceProjection(projectionLag);
    syncProjectionState(projection, projectionLag, null);
  };

  const handleLagChange = (nextLag: 0 | 1 | 2): void => {
    setProjectionLag(nextLag);
    projection.advanceProjection(nextLag);
    syncProjectionState(projection, nextLag, lastRebuild);
  };

  const handleAdvanceProjection = (): void => {
    const currentLag = projection.getLagEvents();
    if (currentLag <= 0) {
      return;
    }
    projection.advanceProjection(currentLag - 1);
    syncProjectionState(projection, projectionLag, lastRebuild);
  };

  const handleRebuildFromZero = (): void => {
    const rebuild = projection.rebuildFromZero();
    syncProjectionState(projection, projectionLag, rebuild);
  };

  const handleReset = (): void => {
    const fresh = new EventSourcedOrderProjection();
    setProjection(fresh);
    setProjectionLag(2);
    setObservedLagWithThreeEvents(false);
    syncProjectionState(fresh, 2, null);
  };

  const challengeMetNow =
    observedLagWithThreeEvents && eventLog.length >= 3 && readModel.lagEvents === 0;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-md border border-border bg-surface p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Badge variant="accent">
          {tBi(
            locale,
            "CQRS & Event Sourcing: Write Log vs Read Projection",
            "CQRS & Event Sourcing: Write Log vs Read Projection",
          )}
        </Badge>
        <div className="flex items-center gap-2">
          <Badge variant={readModel.lagEvents > 0 ? "warning" : "success"}>
            lagEvents: {readModel.lagEvents}
          </Badge>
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
          {tBi(locale, "Nối thêm Domain Event:", "Append Domain Event:")}
        </span>
        {(
          ["OrderCreated", "ItemAdded", "PaymentAuthorized", "OrderShipped"] as const
        ).map((evtType) => (
          <Button
            key={evtType}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleAppendEvent(evtType)}
            className="h-6 px-2 text-[11px] font-mono-tabular"
          >
            + {evtType}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">
          {tBi(locale, "Độ trễ Projection:", "Projection Lag:")}
        </span>
        {([0, 1, 2] as const).map((lag) => (
          <Button
            key={lag}
            type="button"
            size="sm"
            variant={projectionLag === lag ? "secondary" : "outline"}
            onClick={() => handleLagChange(lag)}
            className="h-6 px-2 text-[11px] font-mono-tabular"
          >
            {lag} {tBi(locale, "sự kiện", lag === 1 ? "event" : "events")}
          </Button>
        ))}

        <Button
          type="button"
          size="sm"
          variant="default"
          onClick={handleAdvanceProjection}
          disabled={readModel.lagEvents === 0}
          className="h-6 gap-1 px-2.5 text-[11px]"
        >
          <ArrowRight className="h-3 w-3" />
          {tBi(locale, "Tiến Projection", "Advance Projection")}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleRebuildFromZero}
          disabled={eventLog.length === 0}
          className="h-6 gap-1 px-2.5 text-[11px]"
        >
          <RefreshCw className="h-3 w-3" />
          {tBi(locale, "Tái dựng Read Model từ Offset 0", "Rebuild Read Model from Offset 0")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
        <div className="rounded border border-border bg-background/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <History className="h-3.5 w-3.5 text-accent" />
              {tBi(locale, "Phía Ghi: Immutable Event Log", "Write Side: Immutable Event Log")}
            </span>
            <span className="font-mono-tabular text-[11px] text-muted-foreground">
              {eventLog.length} {tBi(locale, "sự kiện", "events")}
            </span>
          </div>

          {eventLog.length === 0 ? (
            <div className="rounded border border-dashed border-border p-3 text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Nối thêm các Domain Event ở trên để xây dựng log phía ghi bất biến.",
                "Append domain events above to build the immutable write-side log.",
              )}
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 font-mono-tabular text-[11px]">
              {eventLog.map((evt) => {
                const isProjected = evt.offset <= readModel.appliedOffset;
                return (
                  <div
                    key={evt.offset}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded px-2 py-1",
                      isProjected
                        ? "bg-success-muted/10 text-foreground"
                        : "bg-warning-muted/15 text-warning",
                    )}
                  >
                    <span>
                      @{evt.offset} {evt.type}
                    </span>
                    <Badge variant={isProjected ? "success" : "warning"}>
                      {isProjected
                        ? tBi(locale, "đã chiếu", "projected")
                        : tBi(locale, "đang trễ", "lagging")}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded border border-border bg-background/70 p-3 space-y-2 font-mono-tabular">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-sans font-semibold text-foreground">
              <Database className="h-3.5 w-3.5 text-accent" />
              {tBi(
                locale,
                "Phía Đọc: Materialized Order View",
                "Read Side: Materialized Order View",
              )}
            </span>
            <Badge variant={readModel.lagEvents > 0 ? "warning" : "success"}>
              offset {readModel.appliedOffset} / {Math.max(0, readModel.eventLogLength - 1)}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Trạng thái đơn", "Order Status")}
              </div>
              <div className="font-semibold text-foreground">{readModel.status}</div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Tổng đơn hàng", "Order Total")}
              </div>
              <div className="font-semibold text-accent">
                {formatCents(readModel.totalCents)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Đã ủy quyền thanh toán", "Authorized")}
              </div>
              <div className="font-semibold">
                {formatCents(readModel.authorizedCents)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Mã vận đơn", "Tracking")}
              </div>
              <div className="font-semibold">
                {readModel.trackingNumber ?? "—"}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-muted-foreground">
            {tBi(locale, "Sản phẩm đã chiếu:", "Items projected:")}{" "}
            {readModel.items.length === 0
              ? tBi(locale, "không có", "none")
              : readModel.items.map((it) => `${it.sku} x${it.quantity}`).join(", ")}
          </div>

          {lastRebuild && (
            <div className="flex items-center gap-1.5 rounded bg-success-muted/15 px-2 py-1 text-[11px] text-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {tBi(
                locale,
                `Đã phát lại ${lastRebuild.replayedEventsCount} sự kiện từ offset 0 (checksum ${lastRebuild.deterministicChecksum})`,
                `Replayed ${lastRebuild.replayedEventsCount} events from offset 0 (checksum ${lastRebuild.deterministicChecksum})`,
              )}
            </div>
          )}
        </div>
      </div>

      <ChallengeFooter
        challengePassed={challengePassed}
        passedTitle={tBi(
          locale,
          "Đã vượt qua thử thách CQRS & Event Sourcing",
          "CQRS & Event Sourcing Challenge Passed",
        )}
        promptText={tBi(
          locale,
          'Nối thêm ít nhất 3 Domain Event khi Độ trễ Projection > 0 để quan sát độ trễ mô hình đọc, sau đó nhấn "Tái dựng Read Model từ Offset 0" (hoặc Tiến Projection) cho tới khi lagEvents === 0.',
          "Append at least 3 domain events with Projection Lag > 0 to observe read-model lag, then click Rebuild Read Model from Offset 0 (or advance projection) until lagEvents === 0.",
        )}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component Router
// ---------------------------------------------------------------------------

export function MicroservicesPatternVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: MicroservicesPatternVisualizerProps): React.JSX.Element {
  const locale = useLocale();
  switch (scenarioKey) {
    case "service-discovery":
      return (
        <ServiceDiscoveryPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "grpc-vs-rest":
      return (
        <GrpcVsRestPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "saga-pattern":
      return (
        <SagaPatternPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "transactional-outbox":
      return (
        <TransactionalOutboxPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "cqrs-event-sourcing":
      return (
        <CqrsEventSourcingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="rounded-md border border-border bg-surface p-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Cpu className="h-4 w-4 text-accent" />
            {tBi(locale, "Kịch bản Microservices chưa được hỗ trợ:", "Unsupported Microservices scenario:")}{" "}
            <code>{scenarioKey}</code>
          </div>
        </div>
      );
  }
}
