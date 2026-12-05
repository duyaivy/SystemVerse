"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Box,
  Clock,
  Cpu,
  Database,
  Flame,
  Layers,
  Lock,
  MessageSquareCode,
  ShieldAlert,
  Target,
  Trophy,
} from "lucide-react";
import { LabWorkspaceClient } from "@/components/lab/LabWorkspaceClient";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { SettingsControlsClient } from "@/components/shared/SettingsControlsClient";
import { AccountSettingsPanel } from "@/components/settings/AccountSettingsPanel";
import { SavedArchitecturesPanel } from "@/components/playground/SavedArchitecturesPanel";
import type {
  AchievementDto,
  AuthenticatedUserSummary,
  AuthStatusSummary,
  UserPreferencesDto,
} from "@/lib/backendContracts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ChaosScenarioFixture } from "@/content/fixtures/curriculum";
import {
  getChallenges,
  getChaosScenarios,
  getInterviewPrompts,
  getLabs,
} from "@/content/fixtures/curriculumVi";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export function PlaygroundViewClient(): React.JSX.Element {
  const locale = useLocale();
  const labs = getLabs(locale);
  const defaultLab = labs[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            {tBi(locale, "Playground Kiến trúc", "Architecture Playground")}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tBi(
              locale,
              "Môi trường sandbox tương tác được nạp sẵn topology chuẩn. Chuyển đổi giữa các preset hoặc kiểm tra giới hạn từng node.",
              "Interactive sandbox preview loaded with a baseline topology. Switch between presets or inspect node limits.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Layers className="h-3 w-3" aria-hidden="true" />
            {tBi(locale, "Mẫu sẵn:", "Presets:")}
          </span>
          {labs.map((preset) => (
            <Link
              key={preset.slug}
              href={`/labs/${preset.slug}`}
              className="inline-flex h-7 items-center gap-1 rounded border border-border bg-surface px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-elevated"
            >
              <span className="font-mono-tabular text-accent">{preset.trackCode}</span>
              <span className="max-w-[140px] truncate">{preset.title}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      <FeatureStatusBanner
        status="preview"
        title={tBi(locale, "Sandbox Preset Nhanh", "Quick Preset Sandbox")}
        description={tBi(
          locale,
          "Môi trường chạy nhanh theo preset mẫu. Dùng trang Playground 3D đầy đủ để kéo-thả node, đấu nối tự do, lưu phiên bản và chia sẻ kiến trúc.",
          "Quick preset runner view. Open the full 3D Architecture Playground for free-form node/edge editing, versioning, and shareable exports.",
        )}
      />

      {defaultLab ? (
        <LabWorkspaceClient
          lab={defaultLab}
          className="min-h-[560px] lg:h-[calc(100vh-15rem)]"
        />
      ) : (
        <EmptyState
          title={tBi(locale, "Không có topology mẫu", "No preset topology available")}
          description={tBi(
            locale,
            "Không thể nạp dữ liệu lab mặc định cho chế độ xem trước Playground.",
            "Unable to load a default lab fixture for the playground preview.",
          )}
        />
      )}

      <SavedArchitecturesPanel activeLab={defaultLab} />
    </div>
  );
}

export function ChallengesViewClient(): React.JSX.Element {
  const locale = useLocale();
  const challenges = getChallenges(locale);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(locale, "Thử thách Thiết kế Hệ thống", "System Design Challenges")}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Giữ vững SLA nghiêm ngặt về độ trễ, tỉ lệ lỗi và tính nhất quán dưới các đợt tăng tải đột biến và suy giảm node.",
            "Hold strict latency, error-rate, and consistency SLAs under synthetic traffic bursts and node degradation.",
          )}
        </p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title={tBi(
          locale,
          "Chế độ Thử thách & Đánh giá Đã hoạt động",
          "Live Interactive Challenges & Verification",
        )}
        description={tBi(
          locale,
          "Chấm điểm SLA tất định bằng DES Engine đang hoạt động trong từng bài Lab (/learn), 12 Case Studies (/case-studies), Chaos Lab (/chaos) và Interview Studio (/interview). Thẻ bên dưới tóm tắt các kịch bản SLA tiêu biểu.",
          "Deterministic DES SLA verification is live across all 96 Labs (/learn), 12 Case Studies (/case-studies), Chaos Lab (/chaos), and Interview Studio (/interview). Cards below highlight flagship SLA drills.",
        )}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {challenges.map((challenge) => {
          const isPreview = challenge.status === "preview";
          return (
            <Card key={challenge.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <DifficultyBadge difficulty={challenge.difficulty} />
                  {isPreview ? (
                    <Badge variant="accent">
                      {tBi(locale, "Xem trước", "Preview")}
                    </Badge>
                  ) : (
                    <Badge variant="muted" className="gap-1">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      {tBi(locale, "Đang phát triển", "Planned")}
                    </Badge>
                  )}
                </div>
                <CardTitle className="flex items-start gap-2 text-sm">
                  <Trophy
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{challenge.title}</span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">
                      {tBi(locale, "Lĩnh vực", "Domain")}
                    </span>
                    <span className="font-medium text-foreground">{challenge.category}</span>
                  </div>
                  <div className="rounded border border-border bg-background p-2.5">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Target className="h-3 w-3 text-accent" aria-hidden="true" />
                      {tBi(locale, "Mục tiêu SLA", "SLA Target")}
                    </div>
                    <div className="font-mono-tabular text-xs font-medium text-foreground">
                      {challenge.slaTarget}
                    </div>
                  </div>
                </div>

                <Link
                  href={`/labs/${challenge.labSlug}`}
                  className="inline-flex h-8 w-full items-center justify-between rounded-md border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <span>
                    {isPreview
                      ? tBi(locale, "Mở Topology Xem trước", "Open Preview Topology")
                      : tBi(locale, "Kiểm tra Topology Nền", "Inspect Underlying Topology")}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function getSeverityBadge(
  severity: ChaosScenarioFixture["severity"],
  locale: Locale,
): { readonly variant: "warning" | "danger"; readonly label: string } {
  switch (severity) {
    case "critical":
      return {
        variant: "danger",
        label: tBi(locale, "Mức Nghiêm trọng", "Critical Severity"),
      };
    case "high":
      return {
        variant: "warning",
        label: tBi(locale, "Mức Cao", "High Severity"),
      };
    case "medium":
      return {
        variant: "warning",
        label: tBi(locale, "Mức Trung bình", "Medium Severity"),
      };
    default: {
      const exhaustive: never = severity;
      return { variant: "warning", label: exhaustive };
    }
  }
}

export function ChaosViewClient(): React.JSX.Element {
  const locale = useLocale();
  const scenarios = getChaosScenarios(locale);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(locale, "Kịch bản Chaos Engineering", "Chaos Engineering Scenarios")}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Các mẫu tiêm lỗi tất định được thiết kế để phơi bày lỗi dây chuyền và rủi ro split-brain.",
            "Deterministic fault-injection templates designed to expose cascading failures and split-brain risks.",
          )}
        </p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title={tBi(
          locale,
          "Trình chạy Chaos Engine & Phỏng vấn Đã sẵn sàng",
          "Live Chaos Runner & Interview Studio",
        )}
        description={tBi(
          locale,
          "Mở Chaos Studio (/chaos) để tiêm lỗi theo timeline tất định hoặc mở Playground (/playground) để thử nghiệm cấu hình tùy chỉnh.",
          "Open Chaos Studio (/chaos) for timeline fault injection and recovery metrics, or inspect target labs directly.",
        )}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {scenarios.map((scenario) => {
          const severityMeta = getSeverityBadge(scenario.severity, locale);
          return (
            <Card key={scenario.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={severityMeta.variant}>{severityMeta.label}</Badge>
                  <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {scenario.faultType}
                  </span>
                </div>
                <CardTitle className="flex items-start gap-2 text-sm">
                  <Flame
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <span>{scenario.title}</span>
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {scenario.description}
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                    <span className="font-mono-tabular">
                      {tBi(locale, "Mục tiêu:", "Target:")} {scenario.targetLabSlug}
                    </span>
                  </div>

                  <Link
                    href={`/labs/${scenario.targetLabSlug}`}
                    className="inline-flex h-8 w-full items-center justify-between rounded-md border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-hover"
                  >
                    <span>
                      {tBi(locale, "Kiểm tra Topology Mục tiêu", "Inspect Target Topology")}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function InterviewViewClient(): React.JSX.Element {
  const locale = useLocale();
  const prompts = getInterviewPrompts(locale);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(locale, "Luyện Phỏng vấn System Design", "System Design Interview Prep")}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Thực hành ước lượng năng lực tải, phân tích điểm nghẽn và đánh đổi kịch bản lỗi qua các đề bài có cấu trúc.",
            "Practice capacity estimation, bottleneck analysis, and failure-mode tradeoffs with structured prompts.",
          )}
        </p>
      </div>

      <FeatureStatusBanner
        status="preview"
        title={tBi(
          locale,
          "System Design Interview Studio (20 Đề bài)",
          "System Design Interview Studio (20 Exercises)",
        )}
        description={tBi(
          locale,
          "Bảng chấm điểm 8 nhóm tiêu chí khách quan, đồng hồ bấm giờ tùy chọn và Playground topology tích hợp đang hoạt động tại /interview.",
          "Interactive 8-category objective rubric scoring, optional timer, and live topology validation are live at /interview.",
        )}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {prompts.map((item) => (
          <Card key={item.id} className="flex flex-col justify-between">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="accent">{item.level}</Badge>
                <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {tBi(locale, `${item.durationMinutes} phút`, `${item.durationMinutes} min`)}
                </span>
              </div>
              <CardTitle className="flex items-start gap-2 text-sm">
                <MessageSquareCode
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>{item.title}</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-muted-foreground">{item.prompt}</p>

                <div className="flex flex-wrap gap-1.5">
                  {item.focusAreas.map((area) => (
                    <span
                      key={area}
                      className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                href="/playground"
                className="inline-flex h-8 w-full items-center justify-between rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
              >
                <span>
                  {tBi(locale, "Thực hành trong Playground", "Practice in Playground")}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export interface SettingsViewClientProps {
  readonly currentUser?: AuthenticatedUserSummary | null;
  readonly authStatus?: AuthStatusSummary;
  readonly initialPreferences?: UserPreferencesDto | null;
  readonly initialAchievements?: ReadonlyArray<AchievementDto>;
}

const DEFAULT_AUTH_STATUS: AuthStatusSummary = {
  databaseConfigured: false,
  authSecretConfigured: false,
  authReady: false,
  providers: { github: false, google: false, devCredentials: false },
};

export function SettingsViewClient({
  currentUser = null,
  authStatus = DEFAULT_AUTH_STATUS,
  initialPreferences = null,
  initialAchievements = [],
}: SettingsViewClientProps = {}): React.JSX.Element {
  const locale = useLocale();

  const subsystemStatuses = [
    {
      id: "auth",
      name: tBi(locale, "Xác thực (Auth.js v5)", "Authentication (Auth.js v5)"),
      statusLabel: authStatus.authReady
        ? currentUser
          ? tBi(locale, "Đã đăng nhập", "Signed In")
          : tBi(locale, "Sẵn sàng", "Ready")
        : tBi(locale, "Chờ cấu hình", "Needs Env"),
      detail: authStatus.authReady
        ? tBi(
            locale,
            "Auth.js v5 đang hoạt động cùng GitHub/Google OAuth hoặc tài khoản local dev.",
            "Auth.js v5 is active with OAuth or local dev credentials configured.",
          )
        : tBi(
            locale,
            "Thêm DATABASE_URL, AUTH_SECRET và OAuth credentials vào .env.local để kích hoạt đăng nhập.",
            "Configure DATABASE_URL, AUTH_SECRET, and OAuth credentials in .env.local to enable sign-in.",
          ),
      icon: Lock,
    },
    {
      id: "db",
      name: tBi(
        locale,
        "Lưu trữ Cơ sở dữ liệu (PostgreSQL + Prisma)",
        "Database Persistence (PostgreSQL + Prisma)",
      ),
      statusLabel: authStatus.databaseConfigured
        ? tBi(locale, "Đã cấu hình", "Configured")
        : tBi(locale, "Khách cục bộ", "Guest Local"),
      detail: authStatus.databaseConfigured
        ? tBi(
            locale,
            "Schema PostgreSQL & Prisma hỗ trợ lưu tiến độ, quiz chấm trên máy chủ, kiến trúc có phiên bản và đồng bộ Khách.",
            "PostgreSQL & Prisma persist progress, server-graded quizzes, versioned architectures, and guest migration.",
          )
        : tBi(
            locale,
            "DATABASE_URL chưa được cấu hình — nền tảng vận hành mượt mà ở Chế độ Khách qua localStorage.",
            "DATABASE_URL is not configured — the platform operates seamlessly in Guest Mode via localStorage.",
          ),
      icon: Database,
    },
    {
      id: "des",
      name: tBi(
        locale,
        "Engine Mô phỏng Sự kiện Rời rạc (Web Worker)",
        "Discrete-Event Simulation Engine (Web Worker)",
      ),
      statusLabel: tBi(locale, "Hoạt động", "Active"),
      detail: tBi(
        locale,
        "Vòng lặp DES tất định theo seed và hàng đợi gói tin chạy trực tiếp trong Web Worker và tái lập xác minh trên máy chủ.",
        "Seeded DES tick loop and deterministic packet queues execute live in a Web Worker and replay on the server.",
      ),
      icon: Cpu,
    },
    {
      id: "r3f",
      name: tBi(
        locale,
        "Trình dựng Topology 3D (R3F / Three.js)",
        "3D Spatial Topology Renderer (R3F / Three.js)",
      ),
      statusLabel: tBi(locale, "Hoạt động", "Active"),
      detail: tBi(
        locale,
        "Cảnh 3D isometric tương tác hiển thị trạng thái node và gói tin tách biệt hoàn toàn khỏi logic mô phỏng.",
        "Interactive 3D isometric node/packet visualization renders immutable simulation snapshots.",
      ),
      icon: Box,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight">
            {tBi(locale, "Cài đặt Workspace", "Workspace Settings")}
          </h1>
          <Link
            href="/privacy"
            className="text-xs font-medium text-accent hover:underline"
          >
            {tBi(locale, "Quyền riêng tư & Dữ liệu", "Privacy & Data Policy")}
          </Link>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Quản lý giao diện, ngôn ngữ hiển thị, đồng bộ tài khoản PostgreSQL và kiểm tra trạng thái sẵn sàng của hệ thống.",
            "Manage appearance, display language, PostgreSQL account sync, and review subsystem readiness.",
          )}
        </p>
      </div>

      <AccountSettingsPanel
        currentUser={currentUser}
        authStatus={authStatus}
        initialPreferences={initialPreferences}
        initialAchievements={initialAchievements}
      />

      <SettingsControlsClient
        isAuthenticated={Boolean(currentUser)}
        initialReducedMotion={initialPreferences?.reducedMotion ?? false}
        initialCompactDensity={initialPreferences?.compactDensity ?? false}
      />

      {/* Honest System Status */}
      <Card>
        <CardHeader>
          <CardTitle>
            {tBi(locale, "Trạng thái Sẵn sàng Hệ thống Con", "Platform Subsystem Readiness")}
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Trạng thái minh bạch của các phân hệ cốt lõi trong SystemVerse.",
              "Transparent status of core SystemVerse domains in the active runtime.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {subsystemStatuses.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-md border border-border bg-background p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-foreground">{item.name}</span>
                  </div>
                  <Badge variant="muted" className="shrink-0">
                    {item.statusLabel}
                  </Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{item.detail}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
