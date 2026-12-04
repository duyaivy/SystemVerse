"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Database,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DomainEventKind, SimulationDomainEvent } from "@/engine/types";
import { tBi } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface PlaygroundEventLogProps {
  readonly events: ReadonlyArray<SimulationDomainEvent>;
  readonly droppedEventsCount: number;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onInspectTrace: (requestId: string) => void;
}

type EventCategoryFilter = "all" | "errors" | "resilience" | "cache" | "traffic";

const ERROR_KINDS = new Set<DomainEventKind>([
  "REQUEST_FAILED",
  "REQUEST_REJECTED",
  "REQUEST_TIMED_OUT",
  "REQUEST_CANCELLED",
  "NODE_FAILED",
  "DUPLICATE_SIDE_EFFECT",
  "MESSAGE_DLQ_ROUTED",
]);

const RESILIENCE_KINDS = new Set<DomainEventKind>([
  "BACKPRESSURE_TRIGGERED",
  "RATE_LIMITED",
  "CIRCUIT_BREAKER_STATE_CHANGED",
  "RETRY_ATTEMPTED",
  "IDEMPOTENCY_REPLAYED",
  "LOAD_SHED",
  "FAULT_APPLIED",
  "HEALTH_CHECK_UPDATED",
  "NODE_RECOVERED",
]);

const CACHE_KINDS = new Set<DomainEventKind>([
  "CACHE_HIT",
  "CACHE_MISS",
  "CACHE_EVICTED",
  "CACHE_EXPIRED",
  "REPLICA_LAG_STALE_READ",
]);

function getEventCategory(
  kind: DomainEventKind,
): Exclude<EventCategoryFilter, "all"> {
  if (ERROR_KINDS.has(kind)) return "errors";
  if (RESILIENCE_KINDS.has(kind)) return "resilience";
  if (CACHE_KINDS.has(kind)) return "cache";
  return "traffic";
}

function getEventBadgeVariant(
  kind: DomainEventKind,
): NonNullable<BadgeProps["variant"]> {
  if (ERROR_KINDS.has(kind)) return "danger";
  if (kind === "REQUEST_SUCCEEDED" || kind === "NODE_RECOVERED" || kind === "CACHE_HIT") {
    return "success";
  }
  if (RESILIENCE_KINDS.has(kind) || kind === "CACHE_EVICTED" || kind === "REPLICA_LAG_STALE_READ") {
    return "warning";
  }
  if (CACHE_KINDS.has(kind) || kind === "DNS_QUERY" || kind === "CONNECTION_STATE") {
    return "accent";
  }
  return "muted";
}

export function PlaygroundEventLog({
  events,
  droppedEventsCount,
  onSelectNode,
  onInspectTrace,
}: PlaygroundEventLogProps): React.JSX.Element {
  const locale = useLocale();
  const [category, setCategory] = React.useState<EventCategoryFilter>("all");
  const [searchQuery, setSearchQuery] = React.useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const categoryCounts = React.useMemo(() => {
    const counts = {
      all: events.length,
      errors: 0,
      resilience: 0,
      cache: 0,
      traffic: 0,
    };
    for (const ev of events) {
      const cat = getEventCategory(ev.kind);
      counts[cat] += 1;
    }
    return counts;
  }, [events]);

  const filteredNewestFirst = React.useMemo(() => {
    const out: SimulationDomainEvent[] = [];
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i];
      if (!ev) continue;
      if (category !== "all" && getEventCategory(ev.kind) !== category) {
        continue;
      }
      if (normalizedQuery.length > 0) {
        const haystack = [
          ev.kind,
          ev.message,
          ev.nodeId ?? "",
          ev.edgeId ?? "",
          ev.requestId ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          continue;
        }
      }
      out.push(ev);
    }
    return out;
  }, [events, category, normalizedQuery]);

  const filters: ReadonlyArray<{
    readonly key: EventCategoryFilter;
    readonly label: string;
    readonly icon: React.ReactNode;
  }> = [
    {
      key: "all",
      label: tBi(locale, "Tất cả", "All"),
      icon: <Activity className="h-3 w-3" aria-hidden="true" />,
    },
    {
      key: "errors",
      label: tBi(locale, "Lỗi", "Errors"),
      icon: <AlertTriangle className="h-3 w-3" aria-hidden="true" />,
    },
    {
      key: "resilience",
      label: tBi(locale, "Khả dụng", "Resilience"),
      icon: <ShieldAlert className="h-3 w-3" aria-hidden="true" />,
    },
    {
      key: "cache",
      label: tBi(locale, "Cache & DB", "Cache"),
      icon: <Database className="h-3 w-3" aria-hidden="true" />,
    },
    {
      key: "traffic",
      label: tBi(locale, "Lưu lượng", "Traffic"),
      icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
    },
  ];

  return (
    <div className="flex h-full flex-col gap-2.5">
      {/* Header + Dropped counter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground">
            {tBi(locale, "Nhật ký Sự kiện DES", "DES Event Stream")}
          </span>
          <Badge variant="default" className="font-mono-tabular">
            {filteredNewestFirst.length} / {events.length}
          </Badge>
        </div>

        {droppedEventsCount > 0 && (
          <Badge
            variant="warning"
            className="font-mono-tabular"
            title={tBi(
              locale,
              "Số sự kiện cũ hơn đã bị cắt bớt do giới hạn bộ đệm.",
              "Older events trimmed due to ring buffer cap.",
            )}
          >
            {tBi(
              locale,
              `Đã lược bỏ ${droppedEventsCount} sự kiện`,
              `${droppedEventsCount} trimmed`,
            )}
          </Badge>
        )}
      </div>

      {/* Category filter pills */}
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={tBi(locale, "Lọc loại sự kiện", "Filter event categories")}>
        {filters.map((f) => {
          const active = category === f.key;
          const count = categoryCounts[f.key];
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(f.key)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                active
                  ? "border-accent bg-accent-muted text-accent"
                  : "border-border bg-background text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
              )}
            >
              {f.icon}
              <span>{f.label}</span>
              <span className="font-mono-tabular text-[10px] opacity-80">
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={tBi(
            locale,
            "Tìm theo loại sự kiện, nodeId, requestId hoặc nội dung...",
            "Search by kind, nodeId, requestId, or message...",
          )}
          aria-label={tBi(
            locale,
            "Tìm kiếm nhật ký sự kiện",
            "Search event log",
          )}
          className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {searchQuery.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setSearchQuery("")}
            aria-label={tBi(locale, "Xóa từ khóa", "Clear search")}
            className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </Button>
        )}
      </div>

      {/* Event list */}
      {filteredNewestFirst.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed border-border bg-background/60 p-6 text-center">
          <Activity
            className="mb-2 h-5 w-5 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-foreground">
            {events.length === 0
              ? tBi(
                  locale,
                  "Chưa có sự kiện mô phỏng nào.",
                  "No simulation events recorded yet.",
                )
              : tBi(
                  locale,
                  "Không có sự kiện nào khớp bộ lọc hiện tại.",
                  "No events match the current filter.",
                )}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {events.length === 0
              ? tBi(
                  locale,
                  "Nhấn Chạy hoặc Từng bước để quan sát luồng sự kiện tất định.",
                  "Press Play or Step to observe deterministic DES events.",
                )
              : tBi(
                  locale,
                  "Thử đổi danh mục hoặc xóa từ khóa tìm kiếm.",
                  "Try switching categories or clearing the search query.",
                )}
          </p>
        </div>
      ) : (
        <ul
          className="flex-1 space-y-1.5 overflow-y-auto pr-1"
          aria-label={tBi(locale, "Danh sách sự kiện", "Event list")}
        >
          {filteredNewestFirst.map((ev) => {
            const badgeVariant = getEventBadgeVariant(ev.kind);
            return (
              <li
                key={ev.id}
                className="rounded-md border border-border bg-background p-2 text-xs transition-colors hover:border-border-strong"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono-tabular text-[11px] font-semibold text-accent">
                      T+{Math.round(ev.timestampMs)}ms
                    </span>
                    <Badge variant={badgeVariant} className="font-mono-tabular text-[10px]">
                      {ev.kind}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {ev.nodeId && (
                      <button
                        type="button"
                        onClick={() => onSelectNode(ev.nodeId!)}
                        title={tBi(
                          locale,
                          `Chọn node ${ev.nodeId}`,
                          `Select node ${ev.nodeId}`,
                        )}
                        className="inline-flex items-center rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-foreground transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        node:{ev.nodeId}
                      </button>
                    )}
                    {ev.requestId && (
                      <button
                        type="button"
                        onClick={() => onInspectTrace(ev.requestId!)}
                        title={tBi(
                          locale,
                          `Xem trace của request ${ev.requestId}`,
                          `Inspect trace for request ${ev.requestId}`,
                        )}
                        className="inline-flex items-center rounded border border-accent/30 bg-accent-muted px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-accent transition-colors hover:bg-accent hover:text-accent-foreground cursor-pointer"
                      >
                        req:{ev.requestId}
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-1 text-[11px] leading-relaxed text-foreground/90">
                  {ev.message}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
