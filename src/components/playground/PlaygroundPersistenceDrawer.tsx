"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FolderOpen,
  GitFork,
  History,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ZodError } from "zod";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  ApiErrorBody,
  ArchitectureDocument,
  ArchitectureVersionDto,
  ArchitectureVisibilityType,
  SavedArchitectureDto,
  SharedArchitectureDto,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import {
  MAX_IMPORT_JSON_BYTES,
  parseUntrustedArchitectureJson,
  serializeArchitectureDocument,
  type MigrationResult,
} from "@/lib/playground/serialization";
import { cn } from "@/lib/utils";
import { useLocale } from "@/stores/localeStore";
import type { AutosaveStatus } from "@/stores/playgroundStore";

export interface PlaygroundPersistenceDrawerProps {
  readonly open: boolean;
  readonly document: ArchitectureDocument;
  readonly activeArchId: string | null;
  readonly activeTitle: string;
  readonly activeDescription: string;
  readonly activeVisibility: ArchitectureVisibilityType;
  readonly serverVersion: number | null;
  readonly isDirty: boolean;
  readonly autosaveEnabled: boolean;
  readonly autosaveStatus: AutosaveStatus;
  readonly conflictServerVersion: number | null;
  readonly lastSavedAtIso: string | null;
  readonly importModalOpen: boolean;
  readonly onClose: () => void;
  readonly onCloseImportModal: () => void;
  readonly onMetaChange: (patch: {
    readonly title?: string;
    readonly description?: string;
    readonly visibility?: ArchitectureVisibilityType;
  }) => void;
  readonly onLoadArchitecture: (arch: SavedArchitectureDto) => void;
  readonly onMarkSaved: (arch: SavedArchitectureDto) => void;
  readonly onClearBinding: () => void;
  readonly onClearGuestDraft: () => void;
  readonly onToggleAutosave: (enabled: boolean) => void;
  readonly onSetAutosaveState: (patch: {
    readonly status?: AutosaveStatus;
    readonly conflictServerVersion?: number | null;
    readonly lastSavedAtIso?: string | null;
    readonly isDirty?: boolean;
  }) => void;
  readonly onImportDocument: (
    doc: ArchitectureDocument,
    notes: ReadonlyArray<string>,
  ) => void;
}

type DrawerTab = "cloud" | "versions" | "shares";

function formatShortIso(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function parseServerVersionFromConflictMsg(message: string): number | null {
  const match = /server is at v(\d+)/i.exec(message);
  if (!match || !match[1]) return null;
  const num = Number(match[1]);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function formatImportErrors(err: unknown): string[] {
  if (err instanceof ZodError) {
    return err.issues.map((issue) => {
      const pathStr = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${pathStr}: ${issue.message}`;
    });
  }
  if (err instanceof Error) {
    return [err.message];
  }
  return ["Unknown JSON validation error."];
}

function buildCopyTitle(baseTitle: string): string {
  const trimmed = baseTitle.trim() || "Architecture";
  const suffix = " (Copy)";
  if (trimmed.length + suffix.length <= 100) {
    return `${trimmed}${suffix}`;
  }
  return `${trimmed.slice(0, 100 - suffix.length)}${suffix}`;
}

export function PlaygroundPersistenceDrawer({
  open,
  document: currentDoc,
  activeArchId,
  activeTitle,
  activeDescription,
  activeVisibility,
  serverVersion,
  isDirty,
  autosaveEnabled,
  autosaveStatus,
  conflictServerVersion,
  lastSavedAtIso,
  importModalOpen,
  onClose,
  onCloseImportModal,
  onMetaChange,
  onLoadArchitecture,
  onMarkSaved,
  onClearBinding,
  onClearGuestDraft,
  onToggleAutosave,
  onSetAutosaveState,
  onImportDocument,
}: PlaygroundPersistenceDrawerProps): React.JSX.Element {
  const locale = useLocale();

  const [authState, setAuthState] = React.useState<
    "loading" | "guest" | "authenticated"
  >("loading");
  const [architectures, setArchitectures] = React.useState<
    ReadonlyArray<SavedArchitectureDto>
  >([]);
  const [inspectedArchId, setInspectedArchId] = React.useState<string | null>(
    null,
  );
  const [versions, setVersions] = React.useState<
    ReadonlyArray<ArchitectureVersionDto>
  >([]);
  const [shares, setShares] = React.useState<
    ReadonlyArray<SharedArchitectureDto>
  >([]);
  const [activeTab, setActiveTab] = React.useState<DrawerTab>("cloud");
  const [changeSummary, setChangeSummary] = React.useState("");
  const [shareVisibility, setShareVisibility] = React.useState<
    "UNLISTED" | "PUBLIC"
  >("UNLISTED");
  const [shareAllowFork, setShareAllowFork] = React.useState(true);
  const [copiedShareId, setCopiedShareId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [feedbackMsg, setFeedbackMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [guestDraftCleared, setGuestDraftCleared] = React.useState(false);

  // Untrusted JSON import modal state
  const [importText, setImportText] = React.useState("");
  const [importPreview, setImportPreview] =
    React.useState<MigrationResult | null>(null);
  const [importErrors, setImportErrors] = React.useState<ReadonlyArray<string>>(
    [],
  );
  const importModalRef = React.useRef<HTMLDivElement>(null);
  const importTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const prevImportFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!importModalOpen) {
      if (prevImportFocusRef.current) {
        prevImportFocusRef.current.focus();
        prevImportFocusRef.current = null;
      }
      return;
    }
    prevImportFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = setTimeout(() => {
      importTextareaRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseImportModal();
      } else if (e.key === "Tab" && importModalRef.current) {
        const focusables = importModalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [importModalOpen, onCloseImportModal]);

  const effectiveInspectId = inspectedArchId ?? activeArchId;

  const loadArchitectures = React.useCallback(async (): Promise<void> => {
    try {
      const response = await fetch("/api/v1/architectures");
      if (response.status === 401 || response.status === 503 || !response.ok) {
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

  const loadArchDetails = React.useCallback(
    async (archId: string): Promise<void> => {
      setInspectedArchId(archId);
      try {
        const [verRes, shareRes] = await Promise.all([
          fetch(`/api/v1/architectures/${archId}/versions`),
          fetch(`/api/v1/architectures/${archId}/shares`),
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
      } catch {
        // Ignore transient detail fetch failures
      }
    },
    [],
  );

  React.useEffect(() => {
    void loadArchitectures();
  }, [loadArchitectures]);

  React.useEffect(() => {
    if (open) {
      void loadArchitectures();
      if (effectiveInspectId && authState === "authenticated") {
        void loadArchDetails(effectiveInspectId);
      }
    }
  }, [open, effectiveInspectId, authState, loadArchitectures, loadArchDetails]);

  // Debounced cloud autosave when bound to an existing cloud architecture
  React.useEffect(() => {
    if (
      authState !== "authenticated" ||
      !activeArchId ||
      !autosaveEnabled ||
      !isDirty ||
      autosaveStatus === "conflict" ||
      serverVersion === null ||
      activeTitle.trim().length < 2
    ) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        onSetAutosaveState({ status: "saving" });
        try {
          const res = await fetch(`/api/v1/architectures/${activeArchId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              title: activeTitle.trim(),
              description: activeDescription.trim(),
              visibility: activeVisibility,
              changeSummary: "Autosaved from Playground",
              expectedVersion: serverVersion,
              document: currentDoc,
            }),
          });

          if (controller.signal.aborted) return;

          if (res.status === 409) {
            const errBody = (await res.json()) as ApiErrorBody;
            let remoteVer = parseServerVersionFromConflictMsg(
              errBody.error?.message ?? "",
            );
            if (remoteVer === null) {
              const latestRes = await fetch(
                `/api/v1/architectures/${activeArchId}`,
                { signal: controller.signal },
              );
              if (latestRes.ok) {
                const latestData = (await latestRes.json()) as {
                  architecture: SavedArchitectureDto;
                };
                remoteVer = latestData.architecture.currentVersion;
              }
            }
            onSetAutosaveState({
              status: "conflict",
              conflictServerVersion: remoteVer,
            });
            return;
          }

          if (!res.ok) {
            onSetAutosaveState({ status: "error" });
            return;
          }

          const data = (await res.json()) as {
            architecture: SavedArchitectureDto;
          };
          onMarkSaved(data.architecture);
        } catch {
          if (!controller.signal.aborted) {
            onSetAutosaveState({ status: "error" });
          }
        }
      })();
    }, 2500);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    authState,
    activeArchId,
    autosaveEnabled,
    isDirty,
    autosaveStatus,
    serverVersion,
    activeTitle,
    activeDescription,
    activeVisibility,
    currentDoc,
    onMarkSaved,
    onSetAutosaveState,
  ]);

  const handleSaveNew = async (): Promise<void> => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    const trimmedTitle = activeTitle.trim();
    if (trimmedTitle.length < 2) {
      setErrorMsg(
        tBi(
          locale,
          "Tên kiến trúc cần tối thiểu 2 ký tự.",
          "Architecture title must be at least 2 characters.",
        ),
      );
      return;
    }

    setBusy(true);
    onSetAutosaveState({ status: "saving" });
    try {
      const res = await fetch("/api/v1/architectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: activeDescription.trim(),
          category: "playground",
          visibility: activeVisibility,
          changeSummary:
            changeSummary.trim() ||
            tBi(locale, "Bản lưu từ Playground", "Saved from Playground"),
          document: currentDoc,
        }),
      });

      if (!res.ok) {
        const err = (await res.json()) as Partial<ApiErrorBody>;
        setErrorMsg(
          err.error?.message ??
            tBi(locale, "Không thể lưu kiến trúc mới.", "Failed to save new architecture."),
        );
        onSetAutosaveState({ status: "error" });
        return;
      }

      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      onMarkSaved(data.architecture);
      setChangeSummary("");
      setFeedbackMsg(
        tBi(
          locale,
          `Đã lưu kiến trúc mới "${data.architecture.title}" (v${data.architecture.currentVersion}).`,
          `Saved new architecture "${data.architecture.title}" (v${data.architecture.currentVersion}).`,
        ),
      );
      await loadArchitectures();
      await loadArchDetails(data.architecture.id);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVersion = async (forceWithoutExpected = false): Promise<void> => {
    if (!activeArchId) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    const trimmedTitle = activeTitle.trim();
    if (trimmedTitle.length < 2) {
      setErrorMsg(
        tBi(
          locale,
          "Tên kiến trúc cần tối thiểu 2 ký tự.",
          "Architecture title must be at least 2 characters.",
        ),
      );
      return;
    }

    setBusy(true);
    onSetAutosaveState({ status: "saving" });
    try {
      const res = await fetch(`/api/v1/architectures/${activeArchId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: activeDescription.trim(),
          visibility: activeVisibility,
          changeSummary:
            changeSummary.trim() ||
            (forceWithoutExpected
              ? "Force saved after conflict"
              : "Updated from Playground"),
          ...(forceWithoutExpected || serverVersion === null
            ? {}
            : { expectedVersion: serverVersion }),
          document: currentDoc,
        }),
      });

      if (res.status === 409) {
        const errBody = (await res.json()) as Partial<ApiErrorBody>;
        let remoteVer = parseServerVersionFromConflictMsg(
          errBody.error?.message ?? "",
        );
        if (remoteVer === null) {
          const latestRes = await fetch(`/api/v1/architectures/${activeArchId}`);
          if (latestRes.ok) {
            const latestData = (await latestRes.json()) as {
              architecture: SavedArchitectureDto;
            };
            remoteVer = latestData.architecture.currentVersion;
          }
        }
        onSetAutosaveState({
          status: "conflict",
          conflictServerVersion: remoteVer,
        });
        setErrorMsg(
          tBi(
            locale,
            `Xung đột phiên bản: server đang ở v${remoteVer ?? "?"}. Hãy chọn cách xử lý bên dưới.`,
            `Version conflict: server is at v${remoteVer ?? "?"}. Choose a resolution option below.`,
          ),
        );
        return;
      }

      if (!res.ok) {
        const err = (await res.json()) as Partial<ApiErrorBody>;
        setErrorMsg(
          err.error?.message ??
            tBi(locale, "Không thể cập nhật phiên bản.", "Failed to save new version."),
        );
        onSetAutosaveState({ status: "error" });
        return;
      }

      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      onMarkSaved(data.architecture);
      setChangeSummary("");
      setFeedbackMsg(
        tBi(
          locale,
          `Đã lưu phiên bản v${data.architecture.currentVersion}.`,
          `Saved version v${data.architecture.currentVersion}.`,
        ),
      );
      await loadArchitectures();
      await loadArchDetails(data.architecture.id);
    } finally {
      setBusy(false);
    }
  };

  const handleReloadServerVersion = async (): Promise<void> => {
    if (!activeArchId) return;
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/v1/architectures/${activeArchId}`);
      if (!res.ok) {
        setErrorMsg(
          tBi(
            locale,
            "Không thể tải lại phiên bản từ server.",
            "Failed to reload architecture from server.",
          ),
        );
        return;
      }
      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      onLoadArchitecture(data.architecture);
      setFeedbackMsg(
        tBi(
          locale,
          `Đã tải lại phiên bản server v${data.architecture.currentVersion}.`,
          `Reloaded server version v${data.architecture.currentVersion}.`,
        ),
      );
      await loadArchitectures();
      await loadArchDetails(data.architecture.id);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsNewCopy = async (): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    onSetAutosaveState({ status: "saving" });
    try {
      const res = await fetch("/api/v1/architectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: buildCopyTitle(activeTitle),
          description: activeDescription.trim(),
          category: "playground",
          visibility: "PRIVATE",
          changeSummary: "Saved as copy after version conflict",
          document: currentDoc,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as Partial<ApiErrorBody>;
        setErrorMsg(
          err.error?.message ??
            tBi(locale, "Không thể tạo bản sao mới.", "Failed to save as new copy."),
        );
        onSetAutosaveState({ status: "error" });
        return;
      }
      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      onMarkSaved(data.architecture);
      setFeedbackMsg(
        tBi(
          locale,
          `Đã lưu thành bản sao mới "${data.architecture.title}".`,
          `Saved as new copy "${data.architecture.title}".`,
        ),
      );
      await loadArchitectures();
      await loadArchDetails(data.architecture.id);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArchitecture = async (archId: string): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/v1/architectures/${archId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setErrorMsg(
          tBi(locale, "Không thể xóa kiến trúc.", "Failed to delete architecture."),
        );
        return;
      }
      if (archId === activeArchId) {
        onClearBinding();
      }
      if (inspectedArchId === archId) {
        setInspectedArchId(null);
        setVersions([]);
        setShares([]);
      }
      setFeedbackMsg(
        tBi(locale, "Đã xóa kiến trúc khỏi Cloud.", "Deleted architecture from cloud."),
      );
      await loadArchitectures();
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreVersion = async (
    archId: string,
    versionNumber: number,
  ): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/v1/architectures/${archId}/versions/${versionNumber}/restore`,
        { method: "POST" },
      );
      if (!res.ok) {
        setErrorMsg(
          tBi(locale, "Khôi phục phiên bản thất bại.", "Failed to restore version."),
        );
        return;
      }
      const data = (await res.json()) as { architecture: SavedArchitectureDto };
      if (archId === activeArchId) {
        onLoadArchitecture(data.architecture);
      }
      setFeedbackMsg(
        tBi(
          locale,
          `Đã khôi phục v${versionNumber} thành phiên bản mới v${data.architecture.currentVersion}.`,
          `Restored v${versionNumber} as new version v${data.architecture.currentVersion}.`,
        ),
      );
      await loadArchitectures();
      await loadArchDetails(archId);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShare = async (archId: string): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/v1/architectures/${archId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visibility: shareVisibility,
          allowFork: shareAllowFork,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as Partial<ApiErrorBody>;
        setErrorMsg(
          err.error?.message ??
            tBi(locale, "Không thể tạo liên kết chia sẻ.", "Failed to create share link."),
        );
        return;
      }
      setFeedbackMsg(
        tBi(locale, "Đã tạo liên kết chia sẻ mới.", "Created new share link."),
      );
      await loadArchitectures();
      await loadArchDetails(archId);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateShare = async (
    shareId: string,
    patch: { readonly allowFork?: boolean; readonly revoked?: boolean },
  ): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/shares/${shareId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        setErrorMsg(
          tBi(locale, "Cập nhật liên kết chia sẻ thất bại.", "Failed to update share link."),
        );
        return;
      }
      const data = (await res.json()) as { share: SharedArchitectureDto };
      setShares((prev) =>
        prev.map((s) => (s.id === data.share.id ? data.share : s)),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyShareUrl = async (share: SharedArchitectureDto): Promise<void> => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/shared/${share.shareToken}`
        : `/shared/${share.shareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShareId(share.id);
      setTimeout(() => {
        setCopiedShareId((prev) => (prev === share.id ? null : prev));
      }, 2000);
    } catch {
      setFeedbackMsg(url);
    }
  };

  const handleExportCurrentJson = (): void => {
    const json = serializeArchitectureDocument(currentDoc, {
      title: activeTitle,
      description: activeDescription,
    });
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    const safeName = (activeTitle.trim() || "systemverse-architecture")
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-");
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleValidateImport = (raw: string): void => {
    setImportText(raw);
    if (raw.trim().length === 0) {
      setImportPreview(null);
      setImportErrors([]);
      return;
    }
    try {
      const parsed = parseUntrustedArchitectureJson(raw);
      setImportPreview(parsed);
      setImportErrors([]);
    } catch (err) {
      setImportPreview(null);
      setImportErrors(formatImportErrors(err));
    }
  };

  const handleImportFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_JSON_BYTES) {
      setImportPreview(null);
      setImportErrors([
        tBi(
          locale,
          `Tệp JSON vượt quá giới hạn ${Math.round(MAX_IMPORT_JSON_BYTES / 1024)} KB.`,
          `JSON file exceeds ${Math.round(MAX_IMPORT_JSON_BYTES / 1024)} KB limit.`,
        ),
      ]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      handleValidateImport(content);
    };
    reader.readAsText(file);
  };

  const handleApplyImport = (): void => {
    if (!importPreview) return;
    onImportDocument(importPreview.document, importPreview.migrationNotes);
    setImportText("");
    setImportPreview(null);
    setImportErrors([]);
    onCloseImportModal();
  };

  if (!open && !importModalOpen) {
    return <></>;
  }

  const autosaveBadge: {
    readonly variant: NonNullable<BadgeProps["variant"]>;
    readonly label: string;
  } = (() => {
    if (autosaveStatus === "conflict") {
      return {
        variant: "danger",
        label: tBi(locale, "Xung đột phiên bản", "Version Conflict"),
      };
    }
    if (autosaveStatus === "saving") {
      return {
        variant: "accent",
        label: tBi(locale, "Đang lưu...", "Saving..."),
      };
    }
    if (autosaveStatus === "error") {
      return {
        variant: "danger",
        label: tBi(locale, "Lỗi đồng bộ", "Sync Error"),
      };
    }
    if (isDirty) {
      return {
        variant: "warning",
        label: tBi(locale, "Chưa lưu thay đổi", "Unsaved Changes"),
      };
    }
    if (autosaveStatus === "saved" && activeArchId) {
      return {
        variant: "success",
        label: tBi(locale, "Đã đồng bộ Cloud", "Cloud Synced"),
      };
    }
    return {
      variant: "muted",
      label: tBi(locale, "Bản nháp cục bộ", "Local Draft"),
    };
  })();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={tBi(
            locale,
            "Quản lý Lưu trữ & Phiên bản Kiến trúc",
            "Architecture Persistence & Cloud Sync",
          )}
        >
          <button
            type="button"
            aria-label={tBi(locale, "Đóng ngăn lưu trữ", "Close drawer")}
            onClick={onClose}
            className="flex-1 cursor-default bg-transparent"
          />

          <aside className="flex h-full w-full max-w-xl flex-col border-l border-border bg-surface text-foreground shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Cloud className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <h2 className="truncate text-sm font-semibold">
                    {tBi(
                      locale,
                      "Lưu trữ, Phiên bản & Chia sẻ",
                      "Persistence, Versions & Sharing",
                    )}
                  </h2>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={autosaveBadge.variant}>
                    {autosaveBadge.label}
                  </Badge>
                  {serverVersion !== null && (
                    <Badge variant="default" className="font-mono-tabular">
                      v{serverVersion}
                    </Badge>
                  )}
                  {lastSavedAtIso && (
                    <span className="font-mono-tabular text-[10px] text-muted-foreground">
                      {formatShortIso(lastSavedAtIso)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportCurrentJson}
                  title={tBi(locale, "Xuất JSON", "Export JSON")}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {tBi(locale, "Xuất JSON", "Export")}
                  </span>
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={onClose}
                  aria-label={tBi(locale, "Đóng", "Close")}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Metadata Editor */}
              <section className="space-y-2.5 rounded-md border border-border bg-background p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {tBi(locale, "Thông tin Kiến trúc", "Architecture Metadata")}
                  </span>
                  {activeArchId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={onClearBinding}
                    >
                      <CloudOff className="h-3 w-3" aria-hidden="true" />
                      {tBi(locale, "Ngắt liên kết Cloud", "Detach Cloud")}
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="pg-arch-title"
                      className="mb-1 block text-[11px] text-muted-foreground"
                    >
                      {tBi(locale, "Tiêu đề", "Title")}
                    </label>
                    <input
                      id="pg-arch-title"
                      type="text"
                      maxLength={100}
                      value={activeTitle}
                      onChange={(e) => onMetaChange({ title: e.target.value })}
                      className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pg-arch-visibility"
                      className="mb-1 block text-[11px] text-muted-foreground"
                    >
                      {tBi(locale, "Chế độ hiển thị", "Visibility")}
                    </label>
                    <select
                      id="pg-arch-visibility"
                      value={activeVisibility}
                      onChange={(e) =>
                        onMetaChange({
                          visibility: e.target
                            .value as ArchitectureVisibilityType,
                        })
                      }
                      className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs text-foreground"
                    >
                      <option value="PRIVATE">
                        {tBi(locale, "PRIVATE (Riêng tư)", "PRIVATE")}
                      </option>
                      <option value="UNLISTED">
                        {tBi(locale, "UNLISTED (Có link)", "UNLISTED")}
                      </option>
                      <option value="PUBLIC">
                        {tBi(locale, "PUBLIC (Công khai)", "PUBLIC")}
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pg-arch-desc"
                    className="mb-1 block text-[11px] text-muted-foreground"
                  >
                    {tBi(locale, "Mô tả", "Description")}
                  </label>
                  <input
                    id="pg-arch-desc"
                    type="text"
                    maxLength={500}
                    value={activeDescription}
                    onChange={(e) =>
                      onMetaChange({ description: e.target.value })
                    }
                    placeholder={tBi(
                      locale,
                      "Ghi chú mục tiêu thiết kế hoặc giả định...",
                      "Notes on design goals or assumptions...",
                    )}
                    className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autosaveEnabled}
                      onChange={(e) => onToggleAutosave(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                    />
                    <span>
                      {tBi(
                        locale,
                        "Tự động đồng bộ Cloud khi đã gắn kiến trúc",
                        "Auto-sync cloud versions when bound",
                      )}
                    </span>
                  </label>

                  <span className="font-mono-tabular text-[10px] text-muted-foreground">
                    {currentDoc.nodes.length} {tBi(locale, "node", "nodes")} ·{" "}
                    {currentDoc.connections.length}{" "}
                    {tBi(locale, "kết nối", "edges")}
                  </span>
                </div>
              </section>

              {/* 409 Conflict Resolution Banner */}
              {(autosaveStatus === "conflict" ||
                conflictServerVersion !== null) &&
                activeArchId && (
                  <section
                    role="alert"
                    className="space-y-2.5 rounded-md border border-danger/50 bg-danger-muted/50 p-3 text-xs"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="font-semibold text-foreground">
                          {tBi(
                            locale,
                            "Phát hiện xung đột phiên bản (HTTP 409 Conflict)",
                            "Version Conflict Detected (HTTP 409)",
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-foreground/85">
                          {tBi(
                            locale,
                            `Bản cục bộ dựa trên v${serverVersion ?? "?"}, nhưng server đã cập nhật lên v${conflictServerVersion ?? "?"}. Hãy chọn cách xử lý:`,
                            `Your local edits were based on v${serverVersion ?? "?"}, while the server is now at v${conflictServerVersion ?? "?"}. Choose how to resolve:`,
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleReloadServerVersion()}
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        {tBi(
                          locale,
                          "Tải lại phiên bản Server",
                          "Reload Server Version",
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => void handleSaveVersion(true)}
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        {tBi(
                          locale,
                          "Ghi đè thành phiên bản mới",
                          "Force Save as New Version",
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleSaveAsNewCopy()}
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        {tBi(
                          locale,
                          "Lưu thành bản sao mới",
                          "Save as New Copy",
                        )}
                      </Button>
                    </div>
                  </section>
                )}

              {feedbackMsg && (
                <div className="rounded-md border border-success/40 bg-success-muted/40 px-3 py-2 text-xs text-success">
                  {feedbackMsg}
                </div>
              )}
              {errorMsg && (
                <div className="rounded-md border border-danger/40 bg-danger-muted/40 px-3 py-2 text-xs text-danger">
                  {errorMsg}
                </div>
              )}

              {/* Auth State: Loading / Guest / Authenticated */}
              {authState === "loading" && (
                <div className="rounded-md border border-border bg-background p-4 text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Đang kiểm tra phiên đăng nhập & kho Cloud...",
                    "Checking authentication & cloud workspace...",
                  )}
                </div>
              )}

              {authState === "guest" && (
                <section className="space-y-3 rounded-md border border-border bg-background p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
                      <span>
                        {tBi(
                          locale,
                          "Chế độ Khách — Lưu nháp cục bộ",
                          "Guest Mode — Local Draft Autosave",
                        )}
                      </span>
                    </div>
                    <Badge variant="muted">localStorage</Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {tBi(
                      locale,
                      "Mọi chỉnh sửa trên canvas được tự động lưu tạm vào trình duyệt (localStorage). Đăng nhập để lưu lên PostgreSQL Cloud, quản lý lịch sử phiên bản bất biến và tạo liên kết chia sẻ /shared/[token].",
                      "Your canvas edits automatically autosave to browser localStorage. Sign in to persist architectures to PostgreSQL Cloud, browse immutable version history, and publish /shared/[token] links.",
                    )}
                  </p>

                  {guestDraftCleared && (
                    <div className="rounded border border-success/40 bg-success-muted/40 px-2.5 py-1.5 text-[11px] text-success">
                      {tBi(
                        locale,
                        "Đã xóa bản nháp cục bộ và đặt lại canvas mặc định.",
                        "Cleared local guest draft and reset to starter topology.",
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/signin"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
                    >
                      <span>
                        {tBi(
                          locale,
                          "Đăng nhập để lưu Cloud",
                          "Sign In for Cloud Save",
                        )}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClearGuestDraft();
                        setGuestDraftCleared(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                      {tBi(locale, "Xóa bản nháp cục bộ", "Clear Local Draft")}
                    </Button>
                  </div>
                </section>
              )}

              {authState === "authenticated" && (
                <>
                  {/* Cloud Save Controls */}
                  <section className="space-y-2.5 rounded-md border border-border bg-background p-3">
                    <div className="text-xs font-semibold text-foreground">
                      {tBi(locale, "Lưu lên PostgreSQL Cloud", "Save to Cloud")}
                    </div>
                    <input
                      type="text"
                      maxLength={240}
                      value={changeSummary}
                      onChange={(e) => setChangeSummary(e.target.value)}
                      placeholder={tBi(
                        locale,
                        "Ghi chú thay đổi cho phiên bản này (tùy chọn)...",
                        "Change summary for this version (optional)...",
                      )}
                      className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {activeArchId && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleSaveVersion(false)}
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          {tBi(
                            locale,
                            `Lưu Phiên bản (từ v${serverVersion ?? "?"})`,
                            `Save Version (from v${serverVersion ?? "?"})`,
                          )}
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant={activeArchId ? "secondary" : "default"}
                        disabled={busy}
                        onClick={() => void handleSaveNew()}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {tBi(locale, "Lưu Kiến trúc Mới", "Save as New")}
                      </Button>
                    </div>
                  </section>

                  {/* Sub-tabs: Cloud List / Version History / Share Links */}
                  <div
                    className="flex items-center gap-1 border-b border-border pb-2"
                    role="tablist"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "cloud"}
                      onClick={() => setActiveTab("cloud")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                        activeTab === "cloud"
                          ? "bg-accent-muted text-accent"
                          : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                      )}
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Danh sách", "Saved")} ({architectures.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "versions"}
                      onClick={() => setActiveTab("versions")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                        activeTab === "versions"
                          ? "bg-accent-muted text-accent"
                          : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                      )}
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Phiên bản", "Versions")} ({versions.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "shares"}
                      onClick={() => setActiveTab("shares")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                        activeTab === "shares"
                          ? "bg-accent-muted text-accent"
                          : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                      )}
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {tBi(locale, "Chia sẻ", "Shares")} ({shares.length})
                    </button>
                  </div>

                  {/* Tab 1: Saved Architectures */}
                  {activeTab === "cloud" && (
                    <div className="space-y-2">
                      {architectures.length === 0 ? (
                        <div className="rounded-md border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                          {tBi(
                            locale,
                            "Chưa có kiến trúc nào được lưu trên Cloud.",
                            "No cloud architectures saved yet.",
                          )}
                        </div>
                      ) : (
                        architectures.map((arch) => {
                          const isBound = arch.id === activeArchId;
                          const isInspected = arch.id === effectiveInspectId;
                          return (
                            <div
                              key={arch.id}
                              className={cn(
                                "rounded-md border bg-background p-2.5 text-xs",
                                isBound
                                  ? "border-accent/60"
                                  : isInspected
                                    ? "border-border-strong"
                                    : "border-border",
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate font-semibold text-foreground">
                                      {arch.title}
                                    </span>
                                    {isBound && (
                                      <Badge variant="accent">
                                        {tBi(locale, "Đang mở", "Active")}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="mt-0.5 font-mono-tabular text-[10px] text-muted-foreground">
                                    v{arch.currentVersion} · {arch.visibility} ·{" "}
                                    {arch.latestDocument.nodes.length}{" "}
                                    {tBi(locale, "node", "nodes")} ·{" "}
                                    {formatShortIso(arch.updatedAtIso)}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      onLoadArchitecture(arch);
                                      void loadArchDetails(arch.id);
                                      setFeedbackMsg(
                                        tBi(
                                          locale,
                                          `Đã nạp "${arch.title}" (v${arch.currentVersion}) vào editor.`,
                                          `Loaded "${arch.title}" (v${arch.currentVersion}) into editor.`,
                                        ),
                                      );
                                    }}
                                  >
                                    {tBi(locale, "Nạp", "Load")}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      void loadArchDetails(arch.id);
                                      setActiveTab("versions");
                                    }}
                                    title={tBi(
                                      locale,
                                      "Xem phiên bản & chia sẻ",
                                      "Inspect versions & shares",
                                    )}
                                  >
                                    <History className="h-3 w-3" aria-hidden="true" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleDeleteArchitecture(arch.id)
                                    }
                                    title={tBi(locale, "Xóa", "Delete")}
                                  >
                                    <Trash2
                                      className="h-3 w-3 text-danger"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* Tab 2: Version History */}
                  {activeTab === "versions" && (
                    <div className="space-y-2">
                      {!effectiveInspectId ? (
                        <div className="rounded-md border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                          {tBi(
                            locale,
                            "Lưu hoặc chọn một kiến trúc để xem lịch sử phiên bản.",
                            "Save or select an architecture to view its version history.",
                          )}
                        </div>
                      ) : versions.length === 0 ? (
                        <div className="rounded-md border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                          {tBi(
                            locale,
                            "Chưa có dữ liệu phiên bản.",
                            "No version snapshots found.",
                          )}
                        </div>
                      ) : (
                        versions.map((ver) => (
                          <div
                            key={ver.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background p-2.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  variant="default"
                                  className="font-mono-tabular"
                                >
                                  v{ver.versionNumber}
                                </Badge>
                                <span className="truncate font-medium text-foreground">
                                  {ver.changeSummary}
                                </span>
                              </div>
                              <div className="mt-1 font-mono-tabular text-[10px] text-muted-foreground">
                                {formatShortIso(ver.createdAtIso)} ·{" "}
                                {ver.checksum.slice(0, 8)}
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  onImportDocument(ver.document, [
                                    tBi(
                                      locale,
                                      `Đã nạp bản chụp v${ver.versionNumber} vào canvas (chưa ghi đè trên server).`,
                                      `Loaded snapshot v${ver.versionNumber} into canvas (server unchanged).`,
                                    ),
                                  ]);
                                }}
                              >
                                {tBi(locale, "Nạp Canvas", "Load to Canvas")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={busy}
                                onClick={() =>
                                  void handleRestoreVersion(
                                    effectiveInspectId,
                                    ver.versionNumber,
                                  )
                                }
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                {tBi(locale, "Khôi phục", "Restore")}
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Tab 3: Share Links */}
                  {activeTab === "shares" && (
                    <div className="space-y-3">
                      {!effectiveInspectId ? (
                        <div className="rounded-md border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                          {tBi(
                            locale,
                            "Lưu hoặc chọn một kiến trúc để quản lý liên kết chia sẻ.",
                            "Save or select an architecture to manage share links.",
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2 rounded-md border border-border bg-background p-3 text-xs">
                            <div className="font-semibold text-foreground">
                              {tBi(
                                locale,
                                "Tạo liên kết chia sẻ mới",
                                "Create New Share Link",
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              <select
                                aria-label={tBi(
                                  locale,
                                  "Quyền xem liên kết chia sẻ",
                                  "Share link visibility",
                                )}
                                value={shareVisibility}
                                onChange={(e) =>
                                  setShareVisibility(
                                    e.target.value as "UNLISTED" | "PUBLIC",
                                  )
                                }
                                className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-foreground"
                              >
                                <option value="UNLISTED">UNLISTED</option>
                                <option value="PUBLIC">PUBLIC</option>
                              </select>

                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={shareAllowFork}
                                  onChange={(e) =>
                                    setShareAllowFork(e.target.checked)
                                  }
                                  className="h-3.5 w-3.5 rounded border-border accent-accent"
                                />
                                <span>
                                  {tBi(
                                    locale,
                                    "Cho phép Fork / Sao chép",
                                    "Allow Fork",
                                  )}
                                </span>
                              </label>

                              <Button
                                type="button"
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void handleCreateShare(effectiveInspectId)
                                }
                              >
                                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                {tBi(locale, "Tạo Link", "Create Share Link")}
                              </Button>
                            </div>
                          </div>

                          {shares.length === 0 ? (
                            <div className="rounded-md border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                              {tBi(
                                locale,
                                "Chưa có liên kết chia sẻ nào.",
                                "No share links created yet.",
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {shares.map((s) => {
                                const isRevoked = Boolean(s.revokedAtIso);
                                return (
                                  <div
                                    key={s.id}
                                    className="space-y-2 rounded-md border border-border bg-background p-2.5 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <Link
                                        href={`/shared/${s.shareToken}`}
                                        target="_blank"
                                        className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-accent hover:underline"
                                      >
                                        <span>/shared/{s.shareToken}</span>
                                        <ExternalLink
                                          className="h-3 w-3 shrink-0"
                                          aria-hidden="true"
                                        />
                                      </Link>

                                      <div className="flex items-center gap-1">
                                        <Badge
                                          variant={
                                            isRevoked ? "danger" : "success"
                                          }
                                        >
                                          {isRevoked
                                            ? tBi(locale, "Đã thu hồi", "Revoked")
                                            : s.visibility}
                                        </Badge>
                                        <Badge
                                          variant="muted"
                                          className="font-mono-tabular"
                                        >
                                          {s.viewCount}{" "}
                                          {tBi(locale, "lượt xem", "views")}
                                        </Badge>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => void handleCopyShareUrl(s)}
                                      >
                                        {copiedShareId === s.id ? (
                                          <>
                                            <Check
                                              className="h-3 w-3 text-success"
                                              aria-hidden="true"
                                            />
                                            {tBi(locale, "Đã chép", "Copied")}
                                          </>
                                        ) : (
                                          <>
                                            <Copy
                                              className="h-3 w-3"
                                              aria-hidden="true"
                                            />
                                            {tBi(locale, "Sao chép URL", "Copy URL")}
                                          </>
                                        )}
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        disabled={busy}
                                        onClick={() =>
                                          void handleUpdateShare(s.id, {
                                            allowFork: !s.allowFork,
                                          })
                                        }
                                      >
                                        <GitFork
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        {s.allowFork
                                          ? tBi(locale, "Fork: Bật", "Fork: On")
                                          : tBi(locale, "Fork: Tắt", "Fork: Off")}
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        variant={isRevoked ? "outline" : "ghost"}
                                        disabled={busy}
                                        onClick={() =>
                                          void handleUpdateShare(s.id, {
                                            revoked: !isRevoked,
                                          })
                                        }
                                      >
                                        <ShieldAlert
                                          className={cn(
                                            "h-3 w-3",
                                            !isRevoked && "text-danger",
                                          )}
                                          aria-hidden="true"
                                        />
                                        {isRevoked
                                          ? tBi(locale, "Khôi phục Link", "Restore Link")
                                          : tBi(locale, "Thu hồi", "Revoke")}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Untrusted JSON Import Modal */}
      {importModalOpen && (
        <div
          ref={importModalRef}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={tBi(
            locale,
            "Nhập Kiến trúc từ JSON",
            "Import Architecture JSON",
          )}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-border bg-surface text-foreground shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <FileJson className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="text-sm font-semibold">
                  {tBi(
                    locale,
                    "Nhập Tài liệu Kiến trúc JSON (Kiểm tra Schema Zod)",
                    "Import Architecture JSON (Zod Schema Validated)",
                  )}
                </h3>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onCloseImportModal}
                aria-label={tBi(locale, "Đóng", "Close")}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background p-2.5">
                <span className="text-muted-foreground">
                  {tBi(
                    locale,
                    `Tải tệp .json (tối đa ${Math.round(MAX_IMPORT_JSON_BYTES / 1024)} KB) hoặc dán nội dung bên dưới.`,
                    `Upload a .json file (max ${Math.round(MAX_IMPORT_JSON_BYTES / 1024)} KB) or paste JSON below.`,
                  )}
                </span>
                <label className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 text-[11px] font-medium text-foreground hover:bg-surface-hover cursor-pointer">
                  <Upload className="h-3 w-3 text-accent" aria-hidden="true" />
                  <span>{tBi(locale, "Chọn tệp .json", "Choose .json File")}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              <textarea
                ref={importTextareaRef}
                rows={10}
                value={importText}
                onChange={(e) => handleValidateImport(e.target.value)}
                placeholder='{ "schemaVersion": 2, "nodes": [...], "connections": [...] }'
                aria-label={tBi(
                  locale,
                  "Nội dung JSON kiến trúc",
                  "Architecture JSON payload",
                )}
                className="w-full rounded-md border border-border bg-background p-3 font-mono-tabular text-[11px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />

              {importErrors.length > 0 && (
                <div
                  role="alert"
                  className="space-y-1 rounded-md border border-danger/50 bg-danger-muted/50 p-3"
                >
                  <div className="font-semibold text-danger">
                    {tBi(
                      locale,
                      "Lỗi kiểm tra JSON / Schema Zod:",
                      "JSON / Zod Validation Errors:",
                    )}
                  </div>
                  <ul className="list-disc space-y-0.5 pl-4 font-mono-tabular text-[11px] text-foreground">
                    {importErrors.map((err, idx) => (
                      <li key={`${idx}-${err.slice(0, 16)}`}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {importPreview && (
                <div className="space-y-2 rounded-md border border-success/40 bg-success-muted/35 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-success">
                      {tBi(
                        locale,
                        "JSON hợp lệ — Sẵn sàng nạp vào Canvas",
                        "Valid Architecture Document — Ready to Apply",
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="default" className="font-mono-tabular">
                        {importPreview.document.nodes.length}{" "}
                        {tBi(locale, "node", "nodes")}
                      </Badge>
                      <Badge variant="accent" className="font-mono-tabular">
                        {importPreview.document.connections.length}{" "}
                        {tBi(locale, "kết nối", "edges")}
                      </Badge>
                      <Badge variant="muted" className="font-mono-tabular">
                        v{importPreview.migratedFromVersion} → v
                        {importPreview.document.schemaVersion}
                      </Badge>
                    </div>
                  </div>

                  {importPreview.migrationNotes.length > 0 && (
                    <div className="space-y-1 border-t border-border/60 pt-2">
                      <div className="text-[11px] font-medium text-foreground">
                        {tBi(
                          locale,
                          "Ghi chú nâng cấp schema:",
                          "Schema Migration Notes:",
                        )}
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                        {importPreview.migrationNotes.map((note, idx) => (
                          <li key={`${idx}-${note.slice(0, 16)}`}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCloseImportModal}
              >
                {tBi(locale, "Hủy", "Cancel")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!importPreview}
                onClick={handleApplyImport}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Áp dụng vào Canvas", "Apply to Canvas")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
