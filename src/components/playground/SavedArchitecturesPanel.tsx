"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  History,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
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
import {
  ArchitectureDocumentSchema,
  type ArchitectureDocument,
  type ArchitectureVersionDto,
  type SavedArchitectureDto,
  type SharedArchitectureDto,
} from "@/lib/backendContracts";
import type { LabFixture } from "@/content/fixtures/curriculum";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface SavedArchitecturesPanelProps {
  readonly activeLab?: LabFixture;
}

function buildStarterDocFromLab(lab: LabFixture | undefined): ArchitectureDocument {
  if (!lab || lab.nodes.length === 0) {
    return {
      schemaVersion: 1,
      presetKey: "client-server-baseline",
      nodes: [
        {
          id: "client-1",
          kind: "client",
          label: "Browser Client",
          position: { x: 15, y: 50 },
        },
        {
          id: "api-1",
          kind: "app_server",
          label: "API Service",
          position: { x: 50, y: 50 },
        },
        {
          id: "db-1",
          kind: "database",
          label: "Primary Postgres",
          position: { x: 85, y: 50 },
        },
      ],
      connections: [
        { id: "c1", sourceId: "client-1", targetId: "api-1", baseLatencyMs: 5 },
        { id: "c2", sourceId: "api-1", targetId: "db-1", baseLatencyMs: 8 },
      ],
      simulationConfig: { seed: 4201, rps: 80, durationMs: 5000 },
    };
  }

  const mapKind = (
    k: LabFixture["nodes"][number]["kind"],
  ): ArchitectureDocument["nodes"][number]["kind"] => {
    switch (k) {
      case "client":
        return "client";
      case "load-balancer":
        return "load_balancer";
      case "cache":
        return "cache";
      case "database":
        return "database";
      case "queue":
        return "message_queue";
      case "service":
      default:
        return "app_server";
    }
  };

  return {
    schemaVersion: 1,
    presetKey: lab.slug,
    nodes: lab.nodes.map((n) => ({
      id: n.id,
      kind: mapKind(n.kind),
      label: n.label,
      position: { x: n.x, y: n.y },
      config: {
        maxConcurrency: n.config.maxConcurrency,
        timeoutMs: n.config.timeoutMs,
        replicas: n.config.replicas,
      },
    })),
    connections: lab.edges.map((e) => ({
      id: e.id,
      sourceId: e.from,
      targetId: e.to,
      baseLatencyMs: e.latencyMs,
    })),
    simulationConfig: {
      seed: lab.defaultSeed,
      rps: 80,
      durationMs: 5000,
    },
  };
}

export function SavedArchitecturesPanel({
  activeLab,
}: SavedArchitecturesPanelProps): React.JSX.Element {
  const locale = useLocale();
  const [authState, setAuthState] = React.useState<
    "loading" | "guest" | "authenticated"
  >("loading");
  const [architectures, setArchitectures] = React.useState<
    ReadonlyArray<SavedArchitectureDto>
  >([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [versions, setVersions] = React.useState<
    ReadonlyArray<ArchitectureVersionDto>
  >([]);
  const [shares, setShares] = React.useState<
    ReadonlyArray<SharedArchitectureDto>
  >([]);
  const [title, setTitle] = React.useState(
    activeLab ? `${activeLab.title} Snapshot` : "Custom System Topology",
  );
  const [description, setDescription] = React.useState("");
  const [rawJson, setRawJson] = React.useState(() =>
    JSON.stringify(buildStarterDocFromLab(activeLab), null, 2),
  );
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const loadList = React.useCallback(async () => {
    try {
      const response = await fetch("/api/v1/architectures");
      if (response.status === 401 || response.status === 503) {
        setAuthState("guest");
        return;
      }
      if (!response.ok) {
        setAuthState("guest");
        return;
      }
      const data = (await response.json()) as {
        architectures: SavedArchitectureDto[];
      };
      setAuthState("authenticated");
      setArchitectures(data.architectures);
    } catch {
      setAuthState("guest");
    }
  }, []);

  React.useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetails = async (id: string): Promise<void> => {
    setSelectedId(id);
    setErrorMsg(null);
    const [verRes, shareRes] = await Promise.all([
      fetch(`/api/v1/architectures/${id}/versions`),
      fetch(`/api/v1/architectures/${id}/shares`),
    ]);
    if (verRes.ok) {
      const verData = (await verRes.json()) as {
        versions: ArchitectureVersionDto[];
      };
      setVersions(verData.versions);
    }
    if (shareRes.ok) {
      const shareData = (await shareRes.json()) as {
        shares: SharedArchitectureDto[];
      };
      setShares(shareData.shares);
    }
  };

  const handleSaveNew = async (
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    let parsedDoc: ArchitectureDocument;
    try {
      parsedDoc = ArchitectureDocumentSchema.parse(JSON.parse(rawJson));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tBi(locale, "Tài liệu JSON kiến trúc không hợp lệ.", "Invalid architecture JSON document."),
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/v1/architectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category: "playground",
          sourceLessonId: activeLab?.slug ?? null,
          visibility: "PRIVATE",
          changeSummary: "Saved from Playground",
          document: parsedDoc,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: { message?: string } };
        setErrorMsg(err.error?.message ?? "Save failed.");
        return;
      }
      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      setStatusMsg(
        tBi(
          locale,
          `Đã lưu kiến trúc "${data.architecture.title}" (v${data.architecture.currentVersion}).`,
          `Saved "${data.architecture.title}" (v${data.architecture.currentVersion}).`,
        ),
      );
      await loadList();
      await loadDetails(data.architecture.id);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShare = async (archId: string): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/architectures/${archId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: "UNLISTED", allowFork: true }),
      });
      if (res.ok) {
        await loadDetails(archId);
        setStatusMsg(
          tBi(
            locale,
            "Đã tạo liên kết chia sẻ không công khai mới.",
            "Created new unlisted share link.",
          ),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreVersion = async (
    archId: string,
    versionNumber: number,
  ): Promise<void> => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/v1/architectures/${archId}/versions/${versionNumber}/restore`,
        { method: "POST" },
      );
      if (res.ok) {
        await loadList();
        await loadDetails(archId);
        setStatusMsg(
          tBi(
            locale,
            `Đã khôi phục thành phiên bản mới từ v${versionNumber}.`,
            `Restored snapshot from v${versionNumber} as a new version.`,
          ),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArch = async (archId: string): Promise<void> => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/architectures/${archId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (selectedId === archId) {
          setSelectedId(null);
          setVersions([]);
          setShares([]);
        }
        await loadList();
      }
    } finally {
      setBusy(false);
    }
  };

  if (authState === "loading") {
    return (
      <Card>
        <CardContent className="py-4 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Đang kiểm tra phiên lưu trữ kiến trúc...",
            "Checking cloud architecture workspace...",
          )}
        </CardContent>
      </Card>
    );
  }

  if (authState === "guest") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <Save className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Lưu trữ Kiến trúc & Lịch sử Phiên bản",
                  "Saved Architectures & Version History",
                )}
              </span>
            </span>
            <Badge variant="muted" className="gap-1">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {tBi(locale, "Chế độ Khách", "Guest Mode")}
            </Badge>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Đăng nhập để lưu tài liệu topology JSON có kiểm tra schema Zod, theo dõi lịch sử phiên bản và tạo liên kết chia sẻ /shared/[token].",
              "Sign in to save Zod-validated topology documents, track version history, and publish /shared/[token] links.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/signin"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground hover:bg-surface-hover"
          >
            <span>
              {tBi(locale, "Đăng nhập để lưu Kiến trúc", "Sign In to Save Architectures")}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2">
            <Save className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>
              {tBi(
                locale,
                "Kho Kiến trúc PostgreSQL & Chia sẻ",
                "Saved Architectures & Share Links",
              )}
            </span>
          </span>
          <Badge variant="accent">
            {architectures.length}{" "}
            {tBi(locale, "bản thiết kế", "saved")}
          </Badge>
        </CardTitle>
        <CardDescription>
          {tBi(
            locale,
            "Kiểm tra cấu trúc topology bằng Zod trước khi lưu, tạo snapshot phiên bản bất biến và quản lý quyền chia sẻ.",
            "Validate topology documents with Zod, maintain immutable version history, and manage share visibility.",
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleSaveNew} className="space-y-3 rounded-md border border-border bg-background p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tBi(locale, "Tên kiến trúc...", "Architecture title...")}
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            />
            <input
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tBi(locale, "Mô tả ngắn (tùy chọn)...", "Short description (optional)...")}
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            />
          </div>

          <textarea
            rows={5}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            aria-label={tBi(
              locale,
              "Tài liệu JSON kiến trúc",
              "Architecture JSON document",
            )}
            className="w-full rounded-md border border-border bg-surface p-2 font-mono-tabular text-[11px] text-foreground"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {tBi(locale, "Lưu Kiến trúc Mới", "Save New Architecture")}
            </Button>
            {statusMsg && <span className="text-xs text-success">{statusMsg}</span>}
            {errorMsg && <span className="text-xs text-danger">{errorMsg}</span>}
          </div>
        </form>

        {architectures.length > 0 && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              {architectures.map((arch) => (
                <div
                  key={arch.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-background p-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void loadDetails(arch.id)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="font-semibold text-foreground truncate">
                      {arch.title}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-muted-foreground">
                      v{arch.currentVersion} · {arch.visibility} ·{" "}
                      {arch.latestDocument.nodes.length}{" "}
                      {tBi(locale, "node", "nodes")}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCreateShare(arch.id)}
                      title={tBi(locale, "Tạo liên kết chia sẻ", "Create share link")}
                    >
                      <Share2 className="h-3 w-3" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDeleteArch(arch.id)}
                      title={tBi(locale, "Xóa kiến trúc", "Delete architecture")}
                    >
                      <Trash2 className="h-3 w-3 text-danger" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {selectedId && (
              <div className="space-y-3 rounded-md border border-border bg-background p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold">
                  <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>
                    {tBi(locale, "Lịch sử Phiên bản", "Version History")} ({versions.length})
                  </span>
                </div>
                <div className="space-y-1.5">
                  {versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-[11px] font-medium">
                          v{ver.versionNumber} · {ver.changeSummary}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void handleRestoreVersion(selectedId, ver.versionNumber)
                        }
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        {tBi(locale, "Khôi phục", "Restore")}
                      </Button>
                    </div>
                  ))}
                </div>

                {shares.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <div className="font-semibold">
                      {tBi(locale, "Liên kết Chia sẻ", "Share Links")}
                    </div>
                    {shares.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2 py-1.5"
                      >
                        <Link
                          href={`/shared/${s.shareToken}`}
                          className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-accent hover:underline truncate"
                        >
                          <span>/shared/{s.shareToken}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </Link>
                        <Badge variant={s.revokedAtIso ? "danger" : "success"}>
                          {s.revokedAtIso
                            ? tBi(locale, "Đã thu hồi", "Revoked")
                            : s.visibility}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
