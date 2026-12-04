"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  CloudUpload,
  LogIn,
  LogOut,
  Trash2,
  UserCog,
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
  AchievementDto,
  AuthenticatedUserSummary,
  AuthStatusSummary,
  GuestMigrationSummaryDto,
  UserPreferencesDto,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { useLearningProgressStore } from "@/stores/learningProgressStore";
import { useLocale } from "@/stores/localeStore";

export interface AccountSettingsPanelProps {
  readonly currentUser: AuthenticatedUserSummary | null;
  readonly authStatus: AuthStatusSummary;
  readonly initialPreferences: UserPreferencesDto | null;
  readonly initialAchievements: ReadonlyArray<AchievementDto>;
}

export function AccountSettingsPanel({
  currentUser,
  authStatus,
  initialPreferences,
  initialAchievements,
}: AccountSettingsPanelProps): React.JSX.Element {
  const locale = useLocale();
  const router = useRouter();
  const hydrated = useLearningProgressStore((s) => s.hydrated);
  const progressLessons = useLearningProgressStore((s) => s.lessons);
  const hydrate = useLearningProgressStore((s) => s.hydrate);
  const exportGuestMigrationLessons = useLearningProgressStore(
    (s) => s.exportGuestMigrationLessons,
  );

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const [displayName, setDisplayName] = React.useState(currentUser?.name ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [profileNotice, setProfileNotice] = React.useState<string | null>(null);

  const [migrating, setMigrating] = React.useState(false);
  const [migrationResult, setMigrationResult] =
    React.useState<GuestMigrationSummaryDto | null>(null);
  const [migrationError, setMigrationError] = React.useState<string | null>(null);

  const [confirmDeleteText, setConfirmDeleteText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const guestLessonCount = hydrated ? Object.keys(progressLessons).length : 0;

  const handleSaveProfile = async (
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      const response = await fetch("/api/v1/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: { name: displayName },
          preferences: { locale },
        }),
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: { message?: string } };
        setProfileNotice(
          err.error?.message ??
            tBi(locale, "Không thể cập nhật hồ sơ.", "Failed to update profile."),
        );
      } else {
        setProfileNotice(
          tBi(
            locale,
            "Đã lưu hồ sơ và ngôn ngữ lên PostgreSQL.",
            "Saved profile and language preference to PostgreSQL.",
          ),
        );
        router.refresh();
      }
    } catch {
      setProfileNotice(
        tBi(locale, "Lỗi kết nối máy chủ.", "Network error contacting server."),
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGuestMigration = async (): Promise<void> => {
    setMigrating(true);
    setMigrationError(null);
    try {
      const lessonsPayload = exportGuestMigrationLessons();
      const response = await fetch("/api/v1/guest/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemaVersion: 1,
          lessons: lessonsPayload,
          preferences: {
            locale,
            theme: initialPreferences?.theme ?? "dark",
            reducedMotion: initialPreferences?.reducedMotion ?? false,
            compactDensity: initialPreferences?.compactDensity ?? false,
          },
        }),
      });

      if (!response.ok) {
        const err = (await response.json()) as { error?: { message?: string } };
        setMigrationError(
          err.error?.message ??
            tBi(locale, "Đồng bộ tiến độ thất bại.", "Guest migration failed."),
        );
      } else {
        const data = (await response.json()) as {
          summary: GuestMigrationSummaryDto;
        };
        setMigrationResult(data.summary);
        router.refresh();
      }
    } catch {
      setMigrationError(
        tBi(locale, "Không thể kết nối API đồng bộ.", "Could not reach migration API."),
      );
    } finally {
      setMigrating(false);
    }
  };

  const handleDeleteAccount = async (
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    e.preventDefault();
    if (confirmDeleteText !== "DELETE_MY_ACCOUNT") return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" }),
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: { message?: string } };
        setDeleteError(
          err.error?.message ??
            tBi(locale, "Không thể xóa tài khoản.", "Failed to delete account."),
        );
        setDeleting(false);
        return;
      }
      router.push("/signin");
      router.refresh();
    } catch {
      setDeleteError(
        tBi(locale, "Lỗi kết nối khi xóa tài khoản.", "Network error deleting account."),
      );
      setDeleting(false);
    }
  };

  if (!currentUser) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Tài khoản & Đồng bộ Đám mây",
                  "Account & Cloud Persistence",
                )}
              </span>
            </span>
            <Badge variant="muted">
              {tBi(locale, "Chế độ Khách", "Guest Mode")}
            </Badge>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Bạn đang học ở chế độ Khách. Đăng nhập để đồng bộ tiến độ cục bộ lên PostgreSQL, chấm quiz/thử thách trên máy chủ và chia sẻ kiến trúc.",
              "You are browsing in Guest Mode. Sign in to merge local progress into PostgreSQL, enable server-verified challenges, and share architectures.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background p-3 text-xs">
            <div>
              <div className="font-medium text-foreground">
                {tBi(
                  locale,
                  `Tiến độ Khách hiện có trong trình duyệt: ${guestLessonCount} bài học`,
                  `Browser Guest Progress Detected: ${guestLessonCount} lesson(s)`,
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {authStatus.authReady
                  ? tBi(
                      locale,
                      "Hệ thống xác thực đã sẵn sàng. Sau khi đăng nhập, bạn có thể hợp nhất tiến độ này tại đây.",
                      "Authentication is ready. After signing in, merge your guest progress right here.",
                    )
                  : tBi(
                      locale,
                      "Xem /signin để biết hướng dẫn cấu hình DATABASE_URL và OAuth trong môi trường local.",
                      "Visit /signin for local DATABASE_URL and OAuth setup instructions.",
                    )}
              </div>
            </div>
            <Link
              href="/signin"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tBi(locale, "Đăng nhập / Đồng bộ", "Sign In / Sync")}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const unlockedCount = initialAchievements.filter((a) => a.unlockedAtIso !== null).length;

  return (
    <div className="space-y-4">
      {/* Authenticated Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(locale, "Hồ sơ Tài khoản", "Authenticated Account Profile")}
              </span>
            </span>
            <Badge variant="success">{currentUser.role}</Badge>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Quản lý tên hiển thị, đồng bộ tùy chọn và đăng xuất khỏi phiên Auth.js hiện tại.",
              "Update your display name, sync account preferences, or sign out of your Auth.js session.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="profile-name"
                  className="text-[11px] font-medium text-foreground"
                >
                  {tBi(locale, "Tên hiển thị", "Display Name")}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Email / User ID
                </span>
                <div className="flex h-8 items-center rounded-md border border-border bg-surface-elevated/40 px-2.5 font-mono-tabular text-[11px] text-muted-foreground truncate">
                  {currentUser.email ?? currentUser.id}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" disabled={savingProfile}>
                {savingProfile
                  ? tBi(locale, "Đang lưu...", "Saving...")
                  : tBi(locale, "Lưu Hồ sơ & Ngôn ngữ", "Save Profile & Locale")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void signOut({ callbackUrl: "/signin" })}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {tBi(locale, "Đăng xuất", "Sign Out")}
              </Button>
            </div>
          </form>

          {profileNotice && (
            <p className="text-xs text-accent" role="status">
              {profileNotice}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Explicit Guest Migration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <CloudUpload className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {tBi(
                  locale,
                  "Hợp nhất Tiến độ Khách vào Tài khoản",
                  "Merge Guest Progress into Account",
                )}
              </span>
            </span>
            <Badge variant="muted">
              {tBi(locale, `${guestLessonCount} bài cục bộ`, `${guestLessonCount} local`)}
            </Badge>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Mọi câu trả lời quiz sẽ được máy chủ chấm lại độc lập. Kết quả thử thách từ trình duyệt được đánh dấu chưa xác minh cho tới khi tái lập DES trên máy chủ.",
              "Guest quiz answers are re-graded independently on the server. Browser challenge claims remain unverified until replayed on server DES.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={migrating}
            onClick={() => void handleGuestMigration()}
          >
            <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
            {migrating
              ? tBi(locale, "Đang hợp nhất...", "Merging...")
              : tBi(
                  locale,
                  "Hợp nhất Tiến độ Trình duyệt Hiện tại",
                  "Merge Current Browser Progress",
                )}
          </Button>

          {migrationResult && (
            <div className="flex items-start gap-2 rounded-md border border-success/40 bg-success-muted/10 p-3 text-xs text-foreground">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <div className="space-y-1">
                <div className="font-semibold">
                  {tBi(locale, "Hợp nhất thành công", "Guest Migration Complete")}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {tBi(
                    locale,
                    `Đã hợp nhất ${migrationResult.lessonsMerged} bài học, chấm lại ${migrationResult.quizzesRegraded} bài quiz trên máy chủ, ghi nhận ${migrationResult.challengesRecordedUnverified} thử thách ở trạng thái chưa xác minh.`,
                    `Merged ${migrationResult.lessonsMerged} lesson(s), re-graded ${migrationResult.quizzesRegraded} quiz(zes) on server, recorded ${migrationResult.challengesRecordedUnverified} challenge claim(s) as unverified.`,
                  )}
                </p>
              </div>
            </div>
          )}

          {migrationError && (
            <div className="text-xs text-danger" role="alert">
              {migrationError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Server-Earned Achievements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <Award className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>{tBi(locale, "Thành tựu Xác minh", "Verified Achievements")}</span>
            </span>
            <Badge variant="accent">
              {unlockedCount}/{initialAchievements.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {initialAchievements.map((ach) => {
            const unlocked = ach.unlockedAtIso !== null;
            return (
              <div
                key={ach.code}
                className="flex items-start justify-between gap-2 rounded-md border border-border bg-background p-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-foreground">
                    {locale === "vi" ? ach.titleVi : ach.titleEn}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {locale === "vi" ? ach.descriptionVi : ach.descriptionEn}
                  </p>
                </div>
                <Badge variant={unlocked ? "success" : "muted"} className="shrink-0">
                  {unlocked ? `${ach.points} pt` : tBi(locale, "Chưa mở", "Locked")}
                </Badge>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Account Deletion */}
      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm text-danger">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {tBi(
                locale,
                "Xóa Tài khoản & Toàn bộ Dữ liệu",
                "Delete Account & All Data",
              )}
            </span>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Xóa vĩnh viễn tài khoản, phiên đăng nhập, tiến độ bài học, bài quiz, kiến trúc đã lưu và liên kết chia sẻ. Nhập DELETE_MY_ACCOUNT để xác nhận.",
              "Permanently deletes your user record, sessions, progress, quizzes, saved architectures, and share links. Type DELETE_MY_ACCOUNT to confirm.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeleteAccount} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder="DELETE_MY_ACCOUNT"
              aria-label={tBi(
                locale,
                "Xác nhận xóa tài khoản",
                "Confirm account deletion",
              )}
              className="h-8 w-56 rounded-md border border-border bg-background px-2.5 font-mono-tabular text-xs text-foreground"
            />
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={confirmDeleteText !== "DELETE_MY_ACCOUNT" || deleting}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {deleting
                ? tBi(locale, "Đang xóa...", "Deleting...")
                : tBi(locale, "Xóa Tài khoản Vĩnh viễn", "Delete Account Permanently")}
            </Button>
          </form>
          {deleteError && (
            <p className="mt-2 text-xs text-danger" role="alert">
              {deleteError}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
