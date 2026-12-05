"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Github,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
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
  AuthenticatedUserSummary,
  AuthStatusSummary,
} from "@/lib/backendContracts";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export interface SignInClientProps {
  readonly currentUser: AuthenticatedUserSummary | null;
  readonly authStatus: AuthStatusSummary;
  readonly callbackUrl?: string;
}

export function sanitizeCallbackUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== "string") {
    return "/settings";
  }
  const trimmed = rawUrl.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return "/settings";
  }
  return trimmed;
}

export function SignInClient({
  currentUser,
  authStatus,
  callbackUrl = "/settings",
}: SignInClientProps): React.JSX.Element {
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);
  const locale = useLocale();
  const router = useRouter();
  const [devEmail, setDevEmail] = React.useState("learner@systemverse.local");
  const [devName, setDevName] = React.useState("SystemVerse Learner");
  const [submitting, setSubmitting] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleOAuthSignIn = async (provider: "github" | "google"): Promise<void> => {
    setErrorMessage(null);
    setSubmitting(provider);
    try {
      await signIn(provider, { callbackUrl: safeCallbackUrl });
    } catch {
      setErrorMessage(
        tBi(
          locale,
          "Không thể khởi tạo phiên đăng nhập OAuth. Vui lòng kiểm tra cấu hình biến môi trường.",
          "Unable to initiate OAuth sign-in. Please verify environment configuration.",
        ),
      );
      setSubmitting(null);
    }
  };

  const handleDevCredentialsSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting("dev-credentials");
    try {
      const result = await signIn("dev-credentials", {
        email: devEmail,
        name: devName,
        redirect: false,
      });
      if (result?.error) {
        setErrorMessage(
          tBi(
            locale,
            "Đăng nhập local thất bại. Kiểm tra PostgreSQL và biến AUTH_DEV_CREDENTIALS_ENABLED.",
            "Local dev sign-in failed. Check PostgreSQL and AUTH_DEV_CREDENTIALS_ENABLED.",
          ),
        );
        setSubmitting(null);
        return;
      }
      router.push(safeCallbackUrl);
      router.refresh();
    } catch {
      setErrorMessage(
        tBi(
          locale,
          "Lỗi kết nối khi đăng nhập local development.",
          "Connection error during local development sign-in.",
        ),
      );
      setSubmitting(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            {tBi(
              locale,
              "Tài khoản & Đồng bộ Đám mây",
              "Account & Cloud Persistence Sign-In",
            )}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tBi(
              locale,
              "Đăng nhập để đồng bộ tiến độ 96 bài lab, kết quả quiz chấm trên máy chủ, kiến trúc có phiên bản và liên kết chia sẻ.",
              "Sign in to sync 96-lab progress, server-graded quizzes, versioned architectures, and shareable links.",
            )}
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
        >
          <span>
            {tBi(locale, "Tiếp tục Chế độ Khách", "Continue in Guest Mode")}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        </Link>
      </div>

      {currentUser ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-success" aria-hidden="true" />
              <span>
                {tBi(locale, "Bạn đang đăng nhập", "You Are Signed In")}
              </span>
            </CardTitle>
            <CardDescription>
              {tBi(
                locale,
                "Phiên làm việc Auth.js đang hoạt động. Bạn có thể quản lý hồ sơ và hợp nhất tiến độ Khách trong Cài đặt.",
                "Active Auth.js session detected. Manage your profile and merge local guest progress in Settings.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border border-border bg-background p-3 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {currentUser.name ?? tBi(locale, "Người học SystemVerse", "SystemVerse Learner")}
              </div>
              <div className="font-mono-tabular text-[11px] text-muted-foreground">
                {currentUser.email ?? currentUser.id} · role: {currentUser.role}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/settings"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
              >
                <span>
                  {tBi(locale, "Mở Cài đặt & Đồng bộ Khách", "Open Settings & Guest Sync")}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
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
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(locale, "Đăng nhập qua OAuth", "OAuth Providers")}
                </span>
              </CardTitle>
              <CardDescription>
                {tBi(
                  locale,
                  "Sử dụng Auth.js v5 kết nối trực tiếp với PostgreSQL qua Prisma Adapter.",
                  "Powered by Auth.js v5 backed by PostgreSQL via Prisma Adapter.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                disabled={!authStatus.providers.github || !authStatus.authReady || submitting !== null}
                onClick={() => void handleOAuthSignIn("github")}
              >
                <span className="inline-flex items-center gap-2">
                  <Github className="h-4 w-4" aria-hidden="true" />
                  {tBi(locale, "Tiếp tục với GitHub", "Continue with GitHub")}
                </span>
                <Badge variant={authStatus.providers.github ? "success" : "muted"}>
                  {authStatus.providers.github
                    ? tBi(locale, "Sẵn sàng", "Enabled")
                    : tBi(locale, "Chưa cấu hình", "Not Set")}
                </Badge>
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                disabled={!authStatus.providers.google || !authStatus.authReady || submitting !== null}
                onClick={() => void handleOAuthSignIn("google")}
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  {tBi(locale, "Tiếp tục với Google", "Continue with Google")}
                </span>
                <Badge variant={authStatus.providers.google ? "success" : "muted"}>
                  {authStatus.providers.google
                    ? tBi(locale, "Sẵn sàng", "Enabled")
                    : tBi(locale, "Chưa cấu hình", "Not Set")}
                </Badge>
              </Button>

              {!authStatus.providers.github && !authStatus.providers.google && (
                <div className="rounded-md border border-border bg-background p-3 text-[11px] leading-relaxed text-muted-foreground space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Database className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>
                      {tBi(
                        locale,
                        "Hướng dẫn cấu hình Local OAuth",
                        "Local OAuth Setup Instructions",
                      )}
                    </span>
                  </div>
                  <p>
                    {tBi(
                      locale,
                      "Chưa phát hiện OAuth credentials trong .env. Sao chép .env.example sang .env.local, chạy docker compose up -d và điền DATABASE_URL, AUTH_SECRET, AUTH_GITHUB_ID/SECRET hoặc AUTH_GOOGLE_ID/SECRET.",
                      "No OAuth credentials detected in environment. Copy .env.example to .env.local, start PostgreSQL with docker compose up -d, and set DATABASE_URL, AUTH_SECRET, AUTH_GITHUB_ID/SECRET or AUTH_GOOGLE_ID/SECRET.",
                    )}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {tBi(
                    locale,
                    "Chế độ Khách & Tài khoản Dev Local",
                    "Guest Mode & Local Dev Fallback",
                  )}
                </span>
              </CardTitle>
              <CardDescription>
                {tBi(
                  locale,
                  "Bạn luôn có thể học toàn bộ 96 bài lab và chạy mô phỏng 3D mà không cần đăng nhập.",
                  "You can freely explore all 96 labs and run 3D simulations without creating an account.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {authStatus.providers.devCredentials && authStatus.databaseConfigured ? (
                <form onSubmit={handleDevCredentialsSubmit} className="space-y-2.5">
                  <div className="rounded border border-warning/40 bg-warning-muted/10 px-2.5 py-1.5 text-[11px] text-warning">
                    {tBi(
                      locale,
                      "Chế độ Local Dev Credentials đang bật (chỉ dùng cho môi trường dev).",
                      "Local Dev Credentials enabled (strictly disabled in production).",
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="dev-email" className="text-[11px] font-medium text-foreground">
                      Email
                    </label>
                    <input
                      id="dev-email"
                      type="email"
                      required
                      value={devEmail}
                      onChange={(e) => setDevEmail(e.target.value)}
                      className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="dev-name" className="text-[11px] font-medium text-foreground">
                      {tBi(locale, "Tên hiển thị", "Display Name")}
                    </label>
                    <input
                      id="dev-name"
                      type="text"
                      required
                      value={devName}
                      onChange={(e) => setDevName(e.target.value)}
                      className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    disabled={submitting !== null}
                  >
                    {submitting === "dev-credentials"
                      ? tBi(locale, "Đang đăng nhập...", "Signing in...")
                      : tBi(locale, "Đăng nhập Local Dev", "Sign In (Local Dev)")}
                  </Button>
                </form>
              ) : (
                <div className="rounded-md border border-border bg-background p-3 text-[11px] leading-relaxed text-muted-foreground space-y-2">
                  <p>
                    {tBi(
                      locale,
                      "Ở chế độ Khách, tiến độ 96 bài lab và tùy chọn ngôn ngữ được lưu an toàn trong localStorage trình duyệt. Sau khi đăng nhập sau này, bạn có thể hợp nhất tiến độ Khách lên PostgreSQL chỉ với một thao tác.",
                      "In Guest Mode, progress across 96 labs and display preferences stay locally in your browser. Once you sign in later, you can merge your guest progress into PostgreSQL explicitly.",
                    )}
                  </p>
                  <p className="font-mono-tabular text-[10px] text-muted-foreground">
                    {tBi(
                      locale,
                      "Muốn thử luồng đăng nhập local không cần OAuth? Đặt AUTH_DEV_CREDENTIALS_ENABLED=true trong .env.local (NODE_ENV=development).",
                      "Need local auth testing without OAuth keys? Set AUTH_DEV_CREDENTIALS_ENABLED=true in .env.local (NODE_ENV=development).",
                    )}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-danger/40 bg-danger-muted/15 px-3 py-2 text-xs text-danger"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
