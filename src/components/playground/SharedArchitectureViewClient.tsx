"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Eye,
  GitFork,
  Layers,
  Lock,
  Network,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  ApiErrorBody,
  PublicSharedArchitectureDto,
  SavedArchitectureDto,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { serializeArchitectureDocument } from "@/lib/playground/serialization";
import { validateArchitecture } from "@/lib/playground/validator";
import { useLocale } from "@/stores/localeStore";
import {
  PLAYGROUND_GUEST_DRAFT_KEY,
  type PlaygroundGuestDraftPayload,
} from "@/stores/playgroundStore";
import { Playground2DCanvas } from "./Playground2DCanvas";

export interface SharedArchitectureViewClientProps {
  readonly shared: PublicSharedArchitectureDto | null;
}

export function SharedArchitectureViewClient({
  shared,
}: SharedArchitectureViewClientProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();
  const [forkBusy, setForkBusy] = React.useState(false);
  const [forkStatus, setForkStatus] = React.useState<string | null>(null);

  const validation = React.useMemo(
    () => (shared ? validateArchitecture(shared.document) : null),
    [shared],
  );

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

  const handleDuplicate = async (): Promise<void> => {
    if (!shared.allowFork) return;
    setForkBusy(true);
    setForkStatus(null);
    try {
      const res = await fetch(
        `/api/v1/shared/${encodeURIComponent(shared.shareToken)}/duplicate`,
        { method: "POST" },
      );

      if (res.status === 201) {
        const data = (await res.json()) as { architecture: SavedArchitectureDto };
        router.push(`/playground?archId=${encodeURIComponent(data.architecture.id)}`);
        return;
      }

      if (res.status === 401 || res.status === 503) {
        // Guest fallback: clone into local draft and open Playground
        const payload: PlaygroundGuestDraftPayload = {
          schemaVersion: 2,
          savedAtIso: new Date().toISOString(),
          title: `${shared.title} (Copy)`.slice(0, 100),
          description: shared.description,
          document: shared.document,
        };
        window.localStorage.setItem(
          PLAYGROUND_GUEST_DRAFT_KEY,
          JSON.stringify(payload),
        );
        router.push("/playground");
        return;
      }

      const err = (await res.json()) as ApiErrorBody;
      setForkStatus(
        err.error?.message ??
          tBi(locale, "Không thể nhân bản kiến trúc.", "Could not duplicate architecture."),
      );
    } catch {
      setForkStatus(
        tBi(locale, "Lỗi kết nối khi nhân bản.", "Network error while duplicating."),
      );
    } finally {
      setForkBusy(false);
    }
  };

  const handleExportJson = (): void => {
    const json = serializeArchitectureDocument(shared.document, {
      title: shared.title,
      description: shared.description,
    });
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shared-${shared.shareToken.slice(0, 8)}.systemverse.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{shared.visibility}</Badge>
            <Badge variant="muted">v{shared.versionNumber}</Badge>
            <Badge variant={shared.allowFork ? "success" : "muted"}>
              {shared.allowFork
                ? tBi(locale, "Cho phép Nhân bản", "Fork Allowed")
                : tBi(locale, "Chỉ Đọc", "Read-Only")}
            </Badge>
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

        <div className="flex flex-wrap items-center gap-2">
          {shared.allowFork && (
            <Button
              type="button"
              size="sm"
              disabled={forkBusy}
              onClick={() => void handleDuplicate()}
            >
              <GitFork className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {forkBusy
                  ? tBi(locale, "Đang nhân bản...", "Duplicating...")
                  : tBi(locale, "Nhân bản sang Playground", "Duplicate to Playground")}
              </span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleExportJson}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            <span>{tBi(locale, "Tải JSON", "Export JSON")}</span>
          </Button>
          <Link
            href="/playground"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tBi(locale, "Mở Playground", "Open Playground")}</span>
          </Link>
        </div>
      </div>

      {forkStatus && (
        <div className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {forkStatus}
        </div>
      )}

      {shared.description && (
        <p className="rounded-md border border-border bg-surface p-3 text-xs text-muted-foreground">
          {shared.description}
        </p>
      )}

      {/* Read-Only Interactive Topology Preview */}
      <div className="overflow-hidden rounded-md border border-border bg-background h-[420px]">
        <Playground2DCanvas
          document={shared.document}
          snapshot={null}
          selectedNodeIds={[]}
          selectedConnectionId={null}
          editorTool="select"
          connectSourceNodeId={null}
          snapToGrid={false}
          inspectedTraceId={null}
          readOnly
          onSelectNodes={() => undefined}
          onToggleSelectNode={() => undefined}
          onSelectConnection={() => undefined}
          onMoveNodes={() => undefined}
          onConnectNodes={() => undefined}
          onSetConnectSource={() => undefined}
        />
      </div>

      {validation && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="font-medium">
            {validation.validForSimulation
              ? tBi(locale, "Kiến trúc hợp lệ cho mô phỏng DES", "Architecture valid for DES simulation")
              : tBi(locale, "Kiến trúc có lỗi cần lưu ý", "Architecture contains validation errors")}
          </span>
          <Badge variant={validation.errors.length > 0 ? "danger" : "success"}>
            {validation.errors.length} {tBi(locale, "lỗi", "errors")}
          </Badge>
          <Badge variant="warning">
            {validation.suggestions.length} {tBi(locale, "gợi ý", "suggestions")}
          </Badge>
        </div>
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
