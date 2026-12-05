"use client";

import * as React from "react";
import {
  AlertTriangle,
  Box,
  Boxes,
  Cable,
  Camera,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileText,
  Grid,
  LayoutGrid,
  MousePointer,
  Network,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  SquareDashed,
  StepForward,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { SimulationStatus } from "@/engine/types";
import type { Locale } from "@/lib/i18n";
import { tBi } from "@/lib/i18n";
import { PLAYGROUND_TEMPLATES } from "@/lib/playground/templates";
import { cn } from "@/lib/utils";
import type { ViewportMode } from "@/scene/types";
import { useLocale } from "@/stores/localeStore";
import type { AutosaveStatus } from "@/stores/playgroundStore";

export interface PlaygroundToolbarProps {
  readonly status: SimulationStatus;
  readonly speed: number;
  readonly seed: number | string;
  readonly viewMode: ViewportMode;
  readonly editorTool: "select" | "connect";
  readonly snapToGrid: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly selectedCount: number;
  readonly validForSimulation: boolean;
  readonly errorCount: number;
  readonly autosaveStatus: AutosaveStatus;
  readonly isDirty: boolean;
  readonly activeTitle: string;
  readonly onTitleChange: (title: string) => void;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly onStepMs: (ms: number) => void;
  readonly onStepEvent: () => void;
  readonly onResetSim: () => void;
  readonly onSpeedChange: (speed: number) => void;
  readonly onSeedChange: (seed: string) => void;
  readonly onViewModeChange: (mode: ViewportMode) => void;
  readonly onEditorToolChange: (tool: "select" | "connect") => void;
  readonly onToggleSnapToGrid: () => void;
  readonly onAutoLayout: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onDuplicateSelected: () => void;
  readonly onDeleteSelected: () => void;
  readonly onGroupSelected: (kind: "region" | "cluster") => void;
  readonly onSelectTemplate: (templateId: string) => void;
  readonly onResetArchitecture: () => void;
  readonly onExportJson: () => void;
  readonly onOpenImport: () => void;
  readonly onExportPng: () => void;
  readonly onTogglePersistenceDrawer: () => void;
}

const SPEED_OPTIONS: ReadonlyArray<number> = [0.25, 0.5, 1, 2, 4, 8];

function getSimStatusMeta(
  status: SimulationStatus,
  locale: Locale,
): {
  readonly label: string;
  readonly variant: "muted" | "success" | "warning" | "accent";
} {
  switch (status) {
    case "running":
      return {
        label: tBi(locale, "Đang chạy", "Running"),
        variant: "success",
      };
    case "paused":
      return {
        label: tBi(locale, "Tạm dừng", "Paused"),
        variant: "warning",
      };
    case "completed":
      return {
        label: tBi(locale, "Hoàn tất", "Completed"),
        variant: "accent",
      };
    case "idle":
    default:
      return {
        label: tBi(locale, "Sẵn sàng", "Idle"),
        variant: "muted",
      };
  }
}

function getAutosaveMeta(
  autosaveStatus: AutosaveStatus,
  isDirty: boolean,
  locale: Locale,
): {
  readonly label: string;
  readonly variant: "muted" | "success" | "warning" | "danger" | "accent";
} {
  if (autosaveStatus === "saving") {
    return {
      label: tBi(locale, "Đang lưu...", "Saving..."),
      variant: "accent",
    };
  }
  if (autosaveStatus === "conflict") {
    return {
      label: tBi(locale, "Xung đột phiên bản", "Version conflict"),
      variant: "danger",
    };
  }
  if (autosaveStatus === "error") {
    return {
      label: tBi(locale, "Lỗi lưu", "Save error"),
      variant: "danger",
    };
  }
  if (isDirty) {
    return {
      label: tBi(locale, "Chưa lưu", "Unsaved"),
      variant: "warning",
    };
  }
  if (autosaveStatus === "saved") {
    return {
      label: tBi(locale, "Đã lưu", "Saved"),
      variant: "success",
    };
  }
  return {
    label: tBi(locale, "Bản nháp", "Draft"),
    variant: "muted",
  };
}

export const PlaygroundToolbar = React.memo(function PlaygroundToolbar({
  status,
  speed,
  seed,
  viewMode,
  editorTool,
  snapToGrid,
  canUndo,
  canRedo,
  selectedCount,
  validForSimulation,
  errorCount,
  autosaveStatus,
  isDirty,
  activeTitle,
  onTitleChange,
  onPlay,
  onPause,
  onStepMs,
  onStepEvent,
  onResetSim,
  onSpeedChange,
  onSeedChange,
  onViewModeChange,
  onEditorToolChange,
  onToggleSnapToGrid,
  onAutoLayout,
  onUndo,
  onRedo,
  onDuplicateSelected,
  onDeleteSelected,
  onGroupSelected,
  onSelectTemplate,
  onResetArchitecture,
  onExportJson,
  onOpenImport,
  onExportPng,
  onTogglePersistenceDrawer,
}: PlaygroundToolbarProps): React.JSX.Element {
  const locale = useLocale();
  const isRunning = status === "running";
  const pngDisabled = viewMode === "text";
  const selectionDisabled = selectedCount === 0;

  const simMeta = getSimStatusMeta(status, locale);
  const saveMeta = getAutosaveMeta(autosaveStatus, isDirty, locale);

  const pngTooltip = pngDisabled
    ? tBi(
        locale,
        "Xuất PNG chỉ hỗ trợ cho chế độ xem 3D và 2D.",
        "PNG export is supported for 3D and 2D views only.",
      )
    : tBi(
        locale,
        "Xuất ảnh PNG từ khung nhìn hiện tại",
        "Export PNG image from current viewport",
      );

  const playTooltip = !validForSimulation
    ? tBi(
        locale,
        `Cần sửa ${errorCount} lỗi kiến trúc trước khi chạy mô phỏng`,
        `Fix ${errorCount} architecture error(s) before running simulation`,
      )
    : isRunning
      ? tBi(locale, "Tạm dừng mô phỏng (Space)", "Pause simulation (Space)")
      : tBi(locale, "Chạy mô phỏng (Space)", "Run simulation (Space)");

  const selectionRequiredTip = tBi(
    locale,
    "Chọn ít nhất 1 thành phần trước",
    "Select at least 1 component first",
  );

  return (
    <header
      aria-label={tBi(
        locale,
        "Thanh công cụ Playground",
        "Playground toolbar",
      )}
      className="flex flex-col border-b border-border bg-surface text-foreground"
    >
      {/* Row 1: Title, Status Badges, Templates, Import/Export & Cloud Drawer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Input
            type="text"
            value={activeTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label={tBi(locale, "Tên kiến trúc", "Architecture title")}
            placeholder={tBi(
              locale,
              "Đặt tên kiến trúc...",
              "Architecture title...",
            )}
            className="h-7 w-44 text-xs font-medium sm:w-56"
          />

          <Badge
            variant={validForSimulation && errorCount === 0 ? "success" : "danger"}
            title={
              validForSimulation && errorCount === 0
                ? tBi(
                    locale,
                    "Kiến trúc hợp lệ để chạy mô phỏng",
                    "Architecture is valid for simulation",
                  )
                : tBi(
                    locale,
                    `${errorCount} lỗi cấu trúc cần xử lý`,
                    `${errorCount} structural validation error(s)`,
                  )
            }
          >
            {validForSimulation && errorCount === 0 ? (
              <>
                <CheckCircle2 className="h-3 w-3" />
                {tBi(locale, "Hợp lệ", "Valid")}
              </>
            ) : (
              <>
                <AlertTriangle className="h-3 w-3" />
                {errorCount} {tBi(locale, "lỗi", "errors")}
              </>
            )}
          </Badge>

          <Badge variant={simMeta.variant}>{simMeta.label}</Badge>
          <Badge variant={saveMeta.variant}>{saveMeta.label}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label={tBi(locale, "Nạp mẫu kiến trúc", "Load architecture template")}
            title={tBi(locale, "Nạp mẫu kiến trúc có sẵn", "Load preset architecture template")}
            value=""
            onChange={(e) => {
              if (e.target.value) {
                onSelectTemplate(e.target.value);
              }
            }}
            className="h-7 max-w-[170px] cursor-pointer rounded-md border border-border bg-background px-2 text-[11px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="" disabled>
              {tBi(locale, "Nạp mẫu nhanh...", "Load template...")}
            </option>
            {PLAYGROUND_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tBi(locale, tpl.titleVi, tpl.titleEn)}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetArchitecture}
            title={tBi(
              locale,
              "Đặt lại kiến trúc về mẫu tối giản",
              "Reset architecture to minimal starter",
            )}
            aria-label={tBi(
              locale,
              "Đặt lại kiến trúc",
              "Reset architecture",
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">
              {tBi(locale, "Làm mới", "Reset Doc")}
            </span>
          </Button>

          <Separator orientation="vertical" className="hidden h-4 sm:block" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenImport}
            title={tBi(locale, "Nhập kiến trúc từ JSON", "Import architecture JSON")}
            aria-label={tBi(locale, "Nhập JSON", "Import JSON")}
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {tBi(locale, "Nhập JSON", "Import")}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportJson}
            title={tBi(locale, "Xuất kiến trúc ra JSON", "Export architecture JSON")}
            aria-label={tBi(locale, "Xuất JSON", "Export JSON")}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">JSON</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pngDisabled}
            onClick={onExportPng}
            title={pngTooltip}
            aria-label={pngTooltip}
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">PNG</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onTogglePersistenceDrawer}
            title={tBi(
              locale,
              "Mở ngăn Lưu trữ, Lịch sử phiên bản & Chia sẻ",
              "Open Save, Version History & Share drawer",
            )}
            aria-label={tBi(
              locale,
              "Lưu và Chia sẻ kiến trúc",
              "Save and Share architecture",
            )}
          >
            <Cloud className="h-3.5 w-3.5 text-accent" />
            <span>{tBi(locale, "Lưu & Chia sẻ", "Save & Share")}</span>
          </Button>
        </div>
      </div>

      <Separator />

      {/* Row 2: Simulation Transport, Editor Tools, Selection Actions & View Mode */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-elevated/40 px-3 py-1.5">
        {/* Simulation Transport Group */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isRunning ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onPause}
              title={playTooltip}
              aria-label={playTooltip}
            >
              <Pause className="h-3.5 w-3.5 text-warning" />
              <span>{tBi(locale, "Tạm dừng", "Pause")}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!validForSimulation}
              onClick={onPlay}
              title={playTooltip}
              aria-label={playTooltip}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{tBi(locale, "Chạy", "Play")}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!validForSimulation || isRunning}
            onClick={() => onStepMs(100)}
            title={tBi(
              locale,
              "Bước tiếp 100ms thời gian mô phỏng (Right Arrow)",
              "Step forward 100ms simulation time (Right Arrow)",
            )}
            aria-label={tBi(locale, "Bước +100ms", "Step +100ms")}
            className="font-mono"
          >
            +100ms
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!validForSimulation || isRunning}
            onClick={() => onStepMs(1000)}
            title={tBi(
              locale,
              "Bước tiếp 1000ms (1 giây) thời gian mô phỏng",
              "Step forward 1000ms (1s) simulation time",
            )}
            aria-label={tBi(locale, "Bước +1s", "Step +1s")}
            className="hidden font-mono sm:inline-flex"
          >
            +1s
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!validForSimulation || isRunning}
            onClick={onStepEvent}
            title={tBi(
              locale,
              "Thực thi 1 sự kiện rời rạc tiếp theo (.)",
              "Advance 1 discrete simulation event (.)",
            )}
            aria-label={tBi(locale, "Bước 1 sự kiện", "Step 1 event")}
          >
            <StepForward className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">
              {tBi(locale, "1 sự kiện", "1 evt")}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!validForSimulation}
            onClick={onResetSim}
            title={tBi(
              locale,
              "Đặt lại trạng thái mô phỏng về t=0 (R)",
              "Reset simulation state to t=0 (R)",
            )}
            aria-label={tBi(locale, "Đặt lại mô phỏng", "Reset simulation")}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>

          <div className="flex items-center gap-1">
            <label
              htmlFor="pg-sim-speed"
              className="sr-only"
            >
              {tBi(locale, "Tốc độ mô phỏng", "Simulation speed")}
            </label>
            <select
              id="pg-sim-speed"
              value={String(speed)}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              title={tBi(locale, "Tốc độ phát mô phỏng", "Simulation playback speed")}
              aria-label={tBi(locale, "Tốc độ mô phỏng", "Simulation speed")}
              className="h-7 cursor-pointer rounded-md border border-border bg-background px-1.5 font-mono text-[11px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {SPEED_OPTIONS.map((opt) => (
                <option key={opt} value={String(opt)}>
                  {opt}x
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <label
              htmlFor="pg-sim-seed"
              className="hidden text-[11px] text-muted-foreground sm:inline"
            >
              Seed
            </label>
            <Input
              id="pg-sim-seed"
              type="text"
              value={String(seed)}
              onChange={(e) => onSeedChange(e.target.value)}
              title={tBi(
                locale,
                "Seed PRNG tất định cho mô phỏng (giữ nguyên kết quả giữa các lần chạy)",
                "Deterministic PRNG seed for reproducible runs",
              )}
              aria-label={tBi(locale, "Seed mô phỏng", "Simulation seed")}
              className="h-7 w-20 font-mono text-[11px]"
            />
          </div>
        </div>

        {/* Editor Tools & Selection Actions */}
        <div className="flex flex-wrap items-center gap-1">
          <div
            role="group"
            aria-label={tBi(locale, "Công cụ vẽ", "Editor tool")}
            className="inline-flex rounded-md border border-border bg-background p-0.5"
          >
            <Button
              type="button"
              variant={editorTool === "select" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onEditorToolChange("select")}
              aria-pressed={editorTool === "select"}
              title={tBi(
                locale,
                "Công cụ Chọn & Di chuyển (V)",
                "Select & Move tool (V)",
              )}
              aria-label={tBi(locale, "Công cụ Chọn (V)", "Select tool (V)")}
              className="h-6 px-2"
            >
              <MousePointer className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {tBi(locale, "Chọn", "Select")}
              </span>
            </Button>
            <Button
              type="button"
              variant={editorTool === "connect" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onEditorToolChange("connect")}
              aria-pressed={editorTool === "connect"}
              title={tBi(
                locale,
                "Công cụ Kết nối giữa 2 thành phần (C)",
                "Connect two components tool (C)",
              )}
              aria-label={tBi(locale, "Công cụ Kết nối (C)", "Connect tool (C)")}
              className="h-6 px-2"
            >
              <Cable className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {tBi(locale, "Kết nối", "Connect")}
              </span>
            </Button>
          </div>

          <Button
            type="button"
            variant={snapToGrid ? "secondary" : "ghost"}
            size="sm"
            onClick={onToggleSnapToGrid}
            aria-pressed={snapToGrid}
            title={tBi(
              locale,
              "Bật/tắt căn lưới tọa độ (G)",
              "Toggle snap to grid (G)",
            )}
            aria-label={tBi(locale, "Căn lưới (G)", "Snap to grid (G)")}
            className="h-7 px-2"
          >
            <Grid className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onAutoLayout}
            title={tBi(
              locale,
              "Tự động sắp xếp bố cục đồ thị (L)",
              "Auto-layout topology graph (L)",
            )}
            aria-label={tBi(locale, "Tự động sắp xếp (L)", "Auto layout (L)")}
            className="h-7 px-2"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </Button>

          <Separator orientation="vertical" className="mx-0.5 h-4" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canUndo}
            onClick={onUndo}
            title={tBi(locale, "Hoàn tác (Ctrl/Cmd+Z)", "Undo (Ctrl/Cmd+Z)")}
            aria-label={tBi(locale, "Hoàn tác (Ctrl/Cmd+Z)", "Undo (Ctrl/Cmd+Z)")}
            className="h-7 px-2"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canRedo}
            onClick={onRedo}
            title={tBi(
              locale,
              "Làm lại (Ctrl/Cmd+Shift+Z)",
              "Redo (Ctrl/Cmd+Shift+Z)",
            )}
            aria-label={tBi(
              locale,
              "Làm lại (Ctrl/Cmd+Shift+Z)",
              "Redo (Ctrl/Cmd+Shift+Z)",
            )}
            className="h-7 px-2"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </Button>

          <Separator orientation="vertical" className="mx-0.5 h-4" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectionDisabled}
            onClick={onDuplicateSelected}
            title={
              selectionDisabled
                ? selectionRequiredTip
                : tBi(
                    locale,
                    "Nhân bản thành phần đang chọn (Ctrl/Cmd+D)",
                    "Duplicate selected components (Ctrl/Cmd+D)",
                  )
            }
            aria-label={tBi(
              locale,
              "Nhân bản vùng chọn (Ctrl/Cmd+D)",
              "Duplicate selection (Ctrl/Cmd+D)",
            )}
            className="h-7 px-2"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectionDisabled}
            onClick={() => onGroupSelected("region")}
            title={
              selectionDisabled
                ? selectionRequiredTip
                : tBi(
                    locale,
                    "Nhóm các thành phần đang chọn vào Region",
                    "Group selected components into a Region",
                  )
            }
            aria-label={tBi(
              locale,
              "Nhóm thành Region",
              "Group into Region",
            )}
            className="h-7 px-2"
          >
            <SquareDashed className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectionDisabled}
            onClick={() => onGroupSelected("cluster")}
            title={
              selectionDisabled
                ? selectionRequiredTip
                : tBi(
                    locale,
                    "Nhóm các thành phần đang chọn vào Cluster",
                    "Group selected components into a Cluster",
                  )
            }
            aria-label={tBi(
              locale,
              "Nhóm thành Cluster",
              "Group into Cluster",
            )}
            className="h-7 px-2"
          >
            <Boxes className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectionDisabled}
            onClick={onDeleteSelected}
            title={
              selectionDisabled
                ? selectionRequiredTip
                : tBi(
                    locale,
                    "Xóa thành phần đang chọn (Delete / Backspace)",
                    "Delete selected items (Delete / Backspace)",
                  )
            }
            aria-label={tBi(
              locale,
              "Xóa vùng chọn (Delete)",
              "Delete selection (Delete)",
            )}
            className={cn(
              "h-7 px-2",
              !selectionDisabled && "hover:text-danger",
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* View Mode Switcher */}
        <div
          role="group"
          aria-label={tBi(locale, "Chế độ hiển thị", "Viewport view mode")}
          className="inline-flex rounded-md border border-border bg-background p-0.5"
        >
          <Button
            type="button"
            variant={viewMode === "3d" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("3d")}
            aria-pressed={viewMode === "3d"}
            title={tBi(locale, "Chế độ 3D (Phím 1)", "3D Viewport (Key 1)")}
            aria-label={tBi(locale, "Chế độ 3D", "3D View")}
            className="h-6 px-2"
          >
            <Box className="h-3.5 w-3.5" />
            <span>3D</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === "2d" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("2d")}
            aria-pressed={viewMode === "2d"}
            title={tBi(
              locale,
              "Sơ đồ kiến trúc 2D (Phím 2)",
              "2D Architecture Diagram (Key 2)",
            )}
            aria-label={tBi(locale, "Chế độ 2D", "2D View")}
            className="h-6 px-2"
          >
            <Network className="h-3.5 w-3.5" />
            <span>2D</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === "text" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange("text")}
            aria-pressed={viewMode === "text"}
            title={tBi(
              locale,
              "Chế độ Văn bản / Bảng cấu trúc (Phím 3)",
              "Text / Structured Table View (Key 3)",
            )}
            aria-label={tBi(locale, "Chế độ Văn bản", "Text View")}
            className="h-6 px-2"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{tBi(locale, "Văn bản", "Text")}</span>
          </Button>
        </div>
      </div>
    </header>
  );
});
