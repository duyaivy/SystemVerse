"use client";

import * as React from "react";
import {
  Activity,
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  FileStack,
  Gauge,
  Globe,
  HardDrive,
  Layers,
  ListOrdered,
  Network,
  Plus,
  Route,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SquareDashed,
  Users,
  Waypoints,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PlaygroundComponentKind } from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import {
  COMPONENT_CATALOG,
  COMPONENT_CATEGORY_LABELS,
  GROUP_CATALOG,
  type ComponentCatalogItem,
  type ComponentCategoryId,
  type GroupCatalogItem,
} from "@/lib/playground/catalog";
import { PLAYGROUND_TEMPLATES } from "@/lib/playground/templates";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";

export interface PlaygroundComponentPaletteProps {
  readonly selectedCount: number;
  readonly onAddComponent: (kind: PlaygroundComponentKind) => void;
  readonly onCreateGroup: (kind: "region" | "cluster") => void;
  readonly onSelectTemplate: (templateId: string) => void;
  readonly className?: string;
}

const COMPONENT_CATEGORIES: ReadonlyArray<Exclude<ComponentCategoryId, "organization">> = [
  "edge",
  "compute",
  "data",
  "async",
  "resilience",
  "external",
];

const COMPONENT_ICON_MAP: Readonly<Record<PlaygroundComponentKind, LucideIcon>> = {
  client: Users,
  dns: Globe,
  cdn: Zap,
  reverse_proxy: Route,
  load_balancer: Waypoints,
  api_gateway: Network,
  app_server: Server,
  microservice: Cpu,
  search_service: Search,
  sql_database: Database,
  nosql_database: FileStack,
  database_replica: Layers,
  cache: Activity,
  object_storage: HardDrive,
  message_broker: ListOrdered,
  worker: Box,
  rate_limiter: Gauge,
  circuit_breaker: ShieldAlert,
  external_service: ShieldCheck,
};

function matchesQuery(
  query: string,
  fields: ReadonlyArray<string>,
): boolean {
  if (!query) return true;
  return fields.some((field) => field.toLowerCase().includes(query));
}

export const PlaygroundComponentPalette = React.memo(function PlaygroundComponentPalette({
  selectedCount,
  onAddComponent,
  onCreateGroup,
  onSelectTemplate,
  className,
}: PlaygroundComponentPaletteProps): React.JSX.Element {
  const locale = useLocale();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [templatesExpanded, setTemplatesExpanded] = React.useState(true);
  const [collapsedCategories, setCollapsedCategories] = React.useState<
    Readonly<Partial<Record<ComponentCategoryId, boolean>>>
  >({});

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredByCategory = React.useMemo(() => {
    const groups = new Map<
      Exclude<ComponentCategoryId, "organization">,
      ComponentCatalogItem[]
    >();
    for (const cat of COMPONENT_CATEGORIES) {
      groups.set(cat, []);
    }
    for (const item of COMPONENT_CATALOG) {
      const matched = matchesQuery(normalizedQuery, [
        item.labelVi,
        item.labelEn,
        item.shortDescVi,
        item.shortDescEn,
        item.shortCode,
        item.kind,
      ]);
      if (matched) {
        const list = groups.get(item.category);
        if (list) {
          list.push(item);
        }
      }
    }
    return groups;
  }, [normalizedQuery]);

  const filteredGroups = React.useMemo((): ReadonlyArray<GroupCatalogItem> => {
    return GROUP_CATALOG.filter((item) =>
      matchesQuery(normalizedQuery, [
        item.labelVi,
        item.labelEn,
        item.shortDescVi,
        item.shortDescEn,
        item.kind,
      ]),
    );
  }, [normalizedQuery]);

  const totalMatchingItems = React.useMemo(() => {
    let count = filteredGroups.length;
    for (const items of filteredByCategory.values()) {
      count += items.length;
    }
    return count;
  }, [filteredByCategory, filteredGroups.length]);

  const toggleCategory = (category: ComponentCategoryId): void => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const handleDragStart = (
    e: React.DragEvent<HTMLButtonElement>,
    kind: PlaygroundComponentKind,
  ): void => {
    e.dataTransfer.setData(
      "application/x-systemverse-component",
      JSON.stringify({ kind }),
    );
    e.dataTransfer.effectAllowed = "copy";
  };

  const groupDisabled = selectedCount === 0;
  const groupDisabledReason = tBi(
    locale,
    "Chọn ít nhất 1 thành phần trên canvas trước khi tạo Region hoặc Cluster.",
    "Select at least 1 component on the canvas first to create a Region or Cluster.",
  );

  return (
    <aside
      aria-label={tBi(
        locale,
        "Bảng thành phần kiến trúc",
        "Architecture component palette",
      )}
      className={cn(
        "flex h-full flex-col overflow-hidden border-r border-border bg-surface text-foreground",
        className,
      )}
    >
      {/* Header + Search */}
      <div className="shrink-0 border-b border-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Boxes className="h-4 w-4 text-accent" />
            <h2 className="text-xs font-semibold tracking-tight uppercase text-foreground">
              {tBi(locale, "Thành phần", "Components")}
            </h2>
          </div>
          <Badge variant="muted" className="font-mono text-[10px]">
            {COMPONENT_CATALOG.length + GROUP_CATALOG.length}
          </Badge>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tBi(
              locale,
              "Tìm component (VD: Cache, LB, Broker)...",
              "Search components (e.g. Cache, LB, Broker)...",
            )}
            aria-label={tBi(
              locale,
              "Tìm kiếm thành phần kiến trúc",
              "Search architecture components",
            )}
            className="h-8 pr-7 pl-8 text-xs"
          />
          {searchQuery.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={tBi(locale, "Xóa từ khóa tìm kiếm", "Clear search")}
              title={tBi(locale, "Xóa tìm kiếm", "Clear search")}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
          {tBi(
            locale,
            "Nhấp để thêm nhanh hoặc kéo thả vào khung 3D/2D.",
            "Click to add or drag & drop onto the 3D/2D canvas.",
          )}
        </p>
      </div>

      {/* Scrollable Palette Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-2.5">
        {totalMatchingItems === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-surface-elevated/40 p-4 text-center">
            <p className="text-xs font-medium text-foreground">
              {tBi(
                locale,
                "Không tìm thấy thành phần phù hợp",
                "No matching components found",
              )}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Thử tìm theo tên tiếng Việt, tiếng Anh hoặc mã viết tắt (SQL, CDN, MQ).",
                "Try searching by Vietnamese/English name or short code (SQL, CDN, MQ).",
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2.5"
              onClick={() => setSearchQuery("")}
            >
              {tBi(locale, "Đặt lại tìm kiếm", "Reset search")}
            </Button>
          </div>
        ) : (
          <>
            {COMPONENT_CATEGORIES.map((category) => {
              const items = filteredByCategory.get(category) ?? [];
              if (items.length === 0) return null;
              const label = COMPONENT_CATEGORY_LABELS[category];
              const isCollapsed =
                normalizedQuery.length === 0 && Boolean(collapsedCategories[category]);

              return (
                <section key={category} aria-label={tBi(locale, label.vi, label.en)}>
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    aria-expanded={!isCollapsed}
                    className="mb-1.5 flex w-full items-center justify-between rounded px-1 py-0.5 text-left text-[11px] font-semibold tracking-wide uppercase text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  >
                    <span className="flex items-center gap-1">
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      {tBi(locale, label.vi, label.en)}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {items.length}
                    </span>
                  </button>

                  {!isCollapsed ? (
                    <div className="space-y-1">
                      {items.map((item) => {
                        const Icon = COMPONENT_ICON_MAP[item.kind];
                        const itemLabel = tBi(locale, item.labelVi, item.labelEn);
                        const itemDesc = tBi(
                          locale,
                          item.shortDescVi,
                          item.shortDescEn,
                        );
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            draggable
                            onDragStart={(e) => handleDragStart(e, item.kind)}
                            onClick={() => onAddComponent(item.kind)}
                            title={`${itemLabel} — ${itemDesc}`}
                            aria-label={`${tBi(locale, "Thêm", "Add")} ${itemLabel}`}
                            className="group flex w-full cursor-grab items-start gap-2 rounded-md border border-border/70 bg-surface-elevated/50 p-2 text-left transition-colors hover:border-accent/60 hover:bg-surface-hover active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <span
                              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border/80 bg-background"
                              style={{ color: item.accentHex }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="truncate text-xs font-medium text-foreground">
                                  {itemLabel}
                                </span>
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-semibold leading-none"
                                  style={{
                                    backgroundColor: `${item.accentHex}20`,
                                    color: item.accentHex,
                                  }}
                                >
                                  {item.shortCode}
                                </span>
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                                {itemDesc}
                              </p>
                            </div>
                            <Plus className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })}

            {/* Group / Organization Catalog (Region & Cluster) */}
            {filteredGroups.length > 0 ? (
              <section
                aria-label={tBi(
                  locale,
                  COMPONENT_CATEGORY_LABELS.organization.vi,
                  COMPONENT_CATEGORY_LABELS.organization.en,
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleCategory("organization")}
                  aria-expanded={
                    normalizedQuery.length > 0 || !collapsedCategories.organization
                  }
                  className="mb-1.5 flex w-full items-center justify-between rounded px-1 py-0.5 text-left text-[11px] font-semibold tracking-wide uppercase text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                >
                  <span className="flex items-center gap-1">
                    {normalizedQuery.length === 0 &&
                    collapsedCategories.organization ? (
                      <ChevronRight className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    {tBi(
                      locale,
                      COMPONENT_CATEGORY_LABELS.organization.vi,
                      COMPONENT_CATEGORY_LABELS.organization.en,
                    )}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {filteredGroups.length}
                  </span>
                </button>

                {normalizedQuery.length > 0 || !collapsedCategories.organization ? (
                  <div className="space-y-1">
                    {filteredGroups.map((group) => {
                      const GroupIcon =
                        group.kind === "region" ? SquareDashed : Boxes;
                      const groupLabel = tBi(locale, group.labelVi, group.labelEn);
                      const groupDesc = tBi(
                        locale,
                        group.shortDescVi,
                        group.shortDescEn,
                      );
                      return (
                        <button
                          key={group.kind}
                          type="button"
                          disabled={groupDisabled}
                          onClick={() => onCreateGroup(group.kind)}
                          title={
                            groupDisabled
                              ? groupDisabledReason
                              : `${groupLabel} — ${groupDesc}`
                          }
                          aria-label={
                            groupDisabled
                              ? `${groupLabel} (${groupDisabledReason})`
                              : `${tBi(locale, "Tạo nhóm", "Create group")} ${groupLabel}`
                          }
                          className={cn(
                            "flex w-full items-start gap-2 rounded-md border border-border/70 bg-surface-elevated/50 p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                            groupDisabled
                              ? "cursor-not-allowed opacity-50"
                              : "cursor-pointer hover:border-accent/60 hover:bg-surface-hover",
                          )}
                        >
                          <span
                            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border/80 bg-background"
                            style={{ color: group.defaultColorHex }}
                          >
                            <GroupIcon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-medium text-foreground">
                                {groupLabel}
                              </span>
                              <Badge
                                variant="muted"
                                className="font-mono text-[9px]"
                              >
                                {group.kind === "region" ? "REG" : "CLU"}
                              </Badge>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                              {groupDisabled ? groupDisabledReason : groupDesc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            ) : null}
          </>
        )}

        {/* Compact Templates Quick-Picker */}
        <section
          aria-label={tBi(locale, "Mẫu kiến trúc nhanh", "Architecture templates")}
          className="border-t border-border pt-2.5"
        >
          <button
            type="button"
            onClick={() => setTemplatesExpanded((prev) => !prev)}
            aria-expanded={templatesExpanded}
            className="mb-1.5 flex w-full items-center justify-between rounded px-1 py-0.5 text-left text-[11px] font-semibold tracking-wide uppercase text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              {templatesExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <Sparkles className="h-3 w-3 text-accent" />
              {tBi(locale, "Mẫu kiến trúc", "Templates")}
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">
              {PLAYGROUND_TEMPLATES.length}
            </span>
          </button>

          {templatesExpanded ? (
            <div className="space-y-1">
              {PLAYGROUND_TEMPLATES.map((tpl) => {
                const title = tBi(locale, tpl.titleVi, tpl.titleEn);
                const desc = tBi(locale, tpl.descriptionVi, tpl.descriptionEn);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    title={`${title} — ${desc}`}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border/70 bg-background/70 px-2 py-1.5 text-left transition-colors hover:border-accent/60 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-medium text-foreground">
                        {title}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {desc}
                      </div>
                    </div>
                    <Badge variant="muted" className="shrink-0 font-mono text-[9px]">
                      {tpl.document.nodes.length}n
                    </Badge>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>
      </div>
    </aside>
  );
});
