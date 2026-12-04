"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Layers, Lock, Network } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PublicSharedArchitectureDto } from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface SharedArchitectureViewClientProps {
  readonly shared: PublicSharedArchitectureDto | null;
}

export function SharedArchitectureViewClient({
  shared,
}: SharedArchitectureViewClientProps): React.JSX.Element {
  const locale = useLocale();

  if (!shared) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-warning" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Liên kết Kiến trúc Không khả dụng",
                  "Shared Architecture Unavailable",
                )}
              </span>
            </CardTitle>
            <CardDescription>
              {tBi(
                locale,
                "Liên kết chia sẻ này không tồn tại, đang ở chế độ riêng tư, đã hết hạn hoặc bị tác giả thu hồi.",
                "This share link does not exist, is marked private, has expired, or was revoked by its author.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/playground"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {tBi(locale, "Quay lại Playground", "Back to Playground")}
              </span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{shared.visibility}</Badge>
            <Badge variant="muted">v{shared.versionNumber}</Badge>
            <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Eye className="h-3 w-3" aria-hidden="true" />
              {shared.viewCount} {tBi(locale, "lượt xem", "views")}
            </span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{shared.title}</h1>
          <p className="text-xs text-muted-foreground">
            {tBi(
              locale,
              `Tác giả: ${shared.authorDisplayName} · Danh mục: ${shared.category}`,
              `Author: ${shared.authorDisplayName} · Category: ${shared.category}`,
            )}
          </p>
        </div>

        <Link
          href="/playground"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tBi(locale, "Mở Playground", "Open Playground")}</span>
        </Link>
      </div>

      {shared.description && (
        <p className="rounded-md border border-border bg-surface p-3 text-xs text-muted-foreground">
          {shared.description}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(locale, "Các Node Thành phần", "Topology Nodes")} (
                {shared.document.nodes.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {shared.document.nodes.map((node) => (
              <div
                key={node.id}
                className="flex items-center justify-between rounded border border-border bg-background px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">{node.label}</div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    id: {node.id}
                  </div>
                </div>
                <Badge variant="muted">{node.kind}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Network className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(locale, "Kết nối Mạng", "Network Connections")} (
                {shared.document.connections.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {shared.document.connections.map((conn) => (
              <div
                key={conn.id}
                className="flex items-center justify-between rounded border border-border bg-background px-3 py-2 font-mono-tabular text-[11px]"
              >
                <span>
                  {conn.sourceId} → {conn.targetId}
                </span>
                <span className="text-muted-foreground">
                  {conn.baseLatencyMs ?? 0}ms
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
