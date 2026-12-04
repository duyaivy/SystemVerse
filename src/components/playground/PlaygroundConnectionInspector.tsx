"use client";

import * as React from "react";
import {
  Activity,
  ArrowRight,
  Info,
  Link2,
  Link2Off,
  Trash2,
} from "lucide-react";
import type { EdgeSnapshot } from "@/engine/types";
import type {
  ArchitectureConnectionDoc,
  ArchitectureNodeDoc,
  ConnectionProtocol,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PlaygroundConnectionInspectorProps {
  readonly connection: ArchitectureConnectionDoc | null;
  readonly sourceNode: ArchitectureNodeDoc | null;
  readonly targetNode: ArchitectureNodeDoc | null;
  readonly edgeSnapshot: EdgeSnapshot | null;
  readonly onUpdateConnection: (
    connectionId: string,
    patch: Partial<
      Pick<
        ArchitectureConnectionDoc,
        | "baseLatencyMs"
        | "jitterMs"
        | "maxInFlight"
        | "packetLossRate"
        | "weight"
        | "enabled"
        | "protocol"
        | "label"
      >
    >,
  ) => void;
  readonly onDeleteConnection: (connectionId: string) => void;
}

const INPUT_CLS =
  "h-7 w-full rounded border border-border bg-surface-elevated px-2 text-xs text-foreground focus:border-accent focus:outline-none";
const SELECT_CLS =
  "h-7 w-full rounded border border-border bg-surface-elevated px-2 text-xs text-foreground focus:border-accent focus:outline-none";
const LABEL_CLS = "block text-[11px] font-medium text-muted-foreground mb-1";

const PROTOCOLS: ReadonlyArray<{
  readonly value: ConnectionProtocol;
  readonly label: string;
}> = [
  { value: "http", label: "HTTP / REST" },
  { value: "grpc", label: "gRPC" },
  { value: "tcp", label: "TCP" },
  { value: "amqp", label: "AMQP / Queue" },
  { value: "sql", label: "SQL Wire" },
  { value: "cache", label: "Cache / RESP" },
  { value: "dns", label: "DNS" },
];

function clampNumber(
  raw: string,
  min: number,
  max: number,
  integer: boolean,
): number | null {
  if (raw.trim() === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  const bounded = Math.min(max, Math.max(min, parsed));
  return integer ? Math.round(bounded) : Math.round(bounded * 100) / 100;
}

export function PlaygroundConnectionInspector({
  connection,
  sourceNode,
  targetNode,
  edgeSnapshot,
  onUpdateConnection,
  onDeleteConnection,
}: PlaygroundConnectionInspectorProps): React.JSX.Element {
  const locale = useLocale();
  const [labelDraft, setLabelDraft] = React.useState<string>(
    connection?.label ?? "",
  );
  const [maxInFlightDraft, setMaxInFlightDraft] = React.useState<string>(
    connection?.maxInFlight !== undefined ? String(connection.maxInFlight) : "",
  );

  React.useEffect(() => {
    setLabelDraft(connection?.label ?? "");
    setMaxInFlightDraft(
      connection?.maxInFlight !== undefined ? String(connection.maxInFlight) : "",
    );
  }, [connection?.id, connection?.label, connection?.maxInFlight]);

  if (!connection) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-surface/50 p-6 text-center">
        <Info className="h-5 w-5 text-muted-foreground" />
        <p className="text-xs font-medium text-foreground">
          {tBi(locale, "Chưa chọn kết nối", "No connection selected")}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {tBi(
            locale,
            "Nhấp vào một đường nối giữa hai thành phần để cấu hình độ trễ, mất gói hoặc chia cắt mạng.",
            "Select a link between two nodes to configure latency, packet loss, or network partitions.",
          )}
        </p>
      </div>
    );
  }

  const isEnabled = connection.enabled !== false;
  const protocol = connection.protocol ?? "http";
  const baseLatencyMs = connection.baseLatencyMs ?? 5;
  const jitterMs = connection.jitterMs ?? 0;
  const packetLossPct = Math.round((connection.packetLossRate ?? 0) * 100);
  const weight = connection.weight ?? 1;

  const update = (
    patch: Partial<
      Pick<
        ArchitectureConnectionDoc,
        | "baseLatencyMs"
        | "jitterMs"
        | "maxInFlight"
        | "packetLossRate"
        | "weight"
        | "enabled"
        | "protocol"
        | "label"
      >
    >,
  ): void => {
    onUpdateConnection(connection.id, patch);
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="rounded-md border border-border bg-surface/90 p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="accent">{protocol.toUpperCase()}</Badge>
              <Badge variant={isEnabled ? "success" : "danger"}>
                {isEnabled
                  ? tBi(locale, "Đang nối", "Active Link")
                  : tBi(locale, "Bị chia cắt", "Partitioned")}
              </Badge>
            </div>
            <p className="font-mono text-[10px] text-muted-foreground truncate">
              id: {connection.id}
            </p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-danger hover:bg-danger-muted hover:text-danger shrink-0"
            title={tBi(locale, "Xóa kết nối", "Delete connection")}
            aria-label={tBi(locale, "Xóa kết nối", "Delete connection")}
            onClick={() => onDeleteConnection(connection.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex items-center gap-1.5 rounded border border-border/70 bg-surface-elevated/60 px-2.5 py-1.5 text-xs">
          <span className="truncate font-medium text-foreground">
            {sourceNode ? sourceNode.label : connection.sourceId}
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="truncate font-medium text-foreground">
            {targetNode ? targetNode.label : connection.targetId}
          </span>
        </div>

        <Button
          variant={isEnabled ? "danger" : "secondary"}
          size="sm"
          className="w-full"
          onClick={() => update({ enabled: !isEnabled })}
        >
          {isEnabled ? (
            <>
              <Link2Off className="h-3.5 w-3.5" />
              {tBi(locale, "Chia cắt đường truyền (Partition)", "Partition Link")}
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5 text-success" />
              {tBi(locale, "Khôi phục kết nối", "Enable / Restore Link")}
            </>
          )}
        </Button>
      </div>

      {/* Live Edge Telemetry */}
      <section className="rounded-md border border-border bg-surface/80 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-accent" />
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tBi(locale, "Lưu lượng trên kết nối", "Live Link Telemetry")}
            </h4>
          </div>
          {edgeSnapshot && edgeSnapshot.effectiveLatencyMultiplier > 1 ? (
            <Badge variant="warning">
              {edgeSnapshot.effectiveLatencyMultiplier}x{" "}
              {tBi(locale, "trễ", "lat")}
            </Badge>
          ) : null}
        </div>

        {edgeSnapshot ? (
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Đang truyền", "In-Flight")}
              </div>
              <div className="font-mono font-semibold text-foreground">
                {edgeSnapshot.inFlightCount}
                {edgeSnapshot.maxInFlight !== null
                  ? `/${edgeSnapshot.maxInFlight}`
                  : ""}
              </div>
            </div>
            <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Đã chuyển", "Transferred")}
              </div>
              <div className="font-mono font-semibold text-success">
                {edgeSnapshot.totalTransferred}
              </div>
            </div>
            <div className="rounded border border-border/70 bg-surface-elevated/60 px-2 py-1">
              <div className="text-[10px] text-muted-foreground">
                {tBi(locale, "Bị rớt", "Dropped")}
              </div>
              <div className="font-mono font-semibold text-danger">
                {edgeSnapshot.totalDropped}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-muted-foreground italic">
            {tBi(
              locale,
              "Khởi chạy mô phỏng để xem lưu lượng thời gian thực trên kết nối này.",
              "Start the simulation to observe live traffic across this link.",
            )}
          </p>
        )}
      </section>

      {/* Network Parameters */}
      <section className="rounded-md border border-border bg-surface/80 p-3 space-y-2.5">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {tBi(locale, "Tham số mạng & định tuyến", "Network & Routing Parameters")}
        </h4>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Giao thức", "Protocol")}
            </label>
            <select
              className={SELECT_CLS}
              value={protocol}
              onChange={(e) =>
                update({ protocol: e.target.value as ConnectionProtocol })
              }
            >
              {PROTOCOLS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Nhãn kết nối", "Label")}
            </label>
            <input
              type="text"
              maxLength={64}
              placeholder={tBi(locale, "Tùy chọn", "Optional")}
              className={INPUT_CLS}
              value={labelDraft}
              onChange={(e) => {
                const next = e.target.value;
                setLabelDraft(next);
                const trimmed = next.trim();
                update({ label: trimmed.length > 0 ? trimmed : undefined });
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Độ trễ cơ sở", "Base Latency")}{" "}
              <span className="text-[10px] opacity-75">(ms)</span>
            </label>
            <input
              type="number"
              className={INPUT_CLS}
              value={baseLatencyMs}
              min={0}
              max={60000}
              step={0.5}
              onChange={(e) => {
                const next = clampNumber(e.target.value, 0, 60000, false);
                if (next !== null) update({ baseLatencyMs: next });
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Biến động (Jitter)", "Jitter")}{" "}
              <span className="text-[10px] opacity-75">(ms)</span>
            </label>
            <input
              type="number"
              className={INPUT_CLS}
              value={jitterMs}
              min={0}
              max={10000}
              step={0.5}
              onChange={(e) => {
                const next = clampNumber(e.target.value, 0, 10000, false);
                if (next !== null) update({ jitterMs: next });
              }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-medium text-muted-foreground">
              {tBi(locale, "Tỉ lệ mất gói (Packet Loss)", "Packet Loss Rate")}
            </span>
            <span className="font-mono text-foreground">{packetLossPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            className="w-full accent-[var(--sv-accent)]"
            value={packetLossPct}
            onChange={(e) => {
              const pct = clampNumber(e.target.value, 0, 100, true);
              if (pct !== null) {
                update({ packetLossRate: pct / 100 });
              }
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Giới hạn In-Flight", "Max In-Flight")}
            </label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder={tBi(locale, "Không giới hạn", "Unlimited")}
              value={maxInFlightDraft}
              min={1}
              max={100000}
              onChange={(e) => {
                const raw = e.target.value;
                setMaxInFlightDraft(raw);
                if (raw.trim() === "") {
                  update({ maxInFlight: undefined });
                  return;
                }
                const next = clampNumber(raw, 1, 100000, true);
                if (next !== null) {
                  update({ maxInFlight: next });
                }
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>
              {tBi(locale, "Trọng số cạnh", "Edge Weight")}
            </label>
            <input
              type="number"
              className={INPUT_CLS}
              value={weight}
              min={1}
              max={100}
              onChange={(e) => {
                const next = clampNumber(e.target.value, 1, 100, true);
                if (next !== null) update({ weight: next });
              }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
