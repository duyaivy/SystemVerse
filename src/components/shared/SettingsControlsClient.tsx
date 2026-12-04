"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Globe, MonitorCog, Moon, Sparkles, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SUPPORTED_LOCALES, tBi } from "@/lib/i18n";
import { useLocaleStore } from "@/stores/localeStore";
import { cn } from "@/lib/utils";

export interface SettingsControlsClientProps {
  readonly isAuthenticated?: boolean;
  readonly initialReducedMotion?: boolean;
  readonly initialCompactDensity?: boolean;
}

export function SettingsControlsClient({
  isAuthenticated = false,
  initialReducedMotion = false,
  initialCompactDensity = false,
}: SettingsControlsClientProps = {}): React.JSX.Element {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [reducedMotionPreview, setReducedMotionPreview] = React.useState(
    initialReducedMotion,
  );
  const [compactDensityPreview, setCompactDensityPreview] = React.useState(
    initialCompactDensity,
  );

  const syncPreferences = (patch: Record<string, unknown>): void => {
    if (!isAuthenticated) return;
    void fetch("/api/v1/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: patch }),
    }).catch(() => undefined);
  };

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? (resolvedTheme ?? "dark") : null;

  return (
    <div className="space-y-4">
      {/* Appearance & Theme */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{tBi(locale, "Giao diện & Chủ đề", "Theme & Appearance")}</span>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Chuyển đổi giữa Chế độ Tối (mặc định cho bảng điều khiển kỹ thuật) và Chế độ Sáng. Lưu cục bộ trên trình duyệt của bạn.",
              "Switch between Dark (default engineering console) and Light mode. Stored locally in your browser.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={currentTheme === "dark" ? "default" : "outline"}
            size="sm"
              onClick={() => {
                setTheme("dark");
                syncPreferences({ theme: "dark" });
              }}
              aria-pressed={currentTheme === "dark"}
              disabled={!mounted}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              {tBi(locale, "Chế độ Tối", "Dark Mode")}
            </Button>
            <Button
              type="button"
              variant={currentTheme === "light" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setTheme("light");
                syncPreferences({ theme: "light" });
              }}
            aria-pressed={currentTheme === "light"}
            disabled={!mounted}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Chế độ Sáng", "Light Mode")}
          </Button>
          <span className="font-mono-tabular ml-auto text-[11px] text-muted-foreground">
            {tBi(locale, "Đang dùng:", "Active:")}{" "}
            {mounted
              ? currentTheme === "light"
                ? tBi(locale, "Chế độ Sáng", "light")
                : tBi(locale, "Chế độ Tối", "dark")
              : tBi(locale, "đang khởi tạo...", "initializing...")}
          </span>
        </CardContent>
      </Card>

      {/* Local Workspace Preview Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MonitorCog className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>
              {tBi(
                locale,
                "Tùy chọn không gian làm việc (Xem trước cục bộ)",
                "Workspace Preferences (Local Preview)",
              )}
            </span>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Xem trước các tùy chọn giao diện cục bộ. Đồng bộ hồ sơ người dùng với PostgreSQL đang được phát triển theo lộ trình.",
              "Preview UI preferences locally. Persistence to PostgreSQL user profiles is part of the platform roadmap.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-background p-3">
            <div>
              <div className="text-xs font-medium text-foreground">
                {tBi(locale, "Giảm chuyển động (Reduced Motion)", "Reduced Motion Preference")}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  "Giảm thiểu hiệu ứng chuyển cảnh và xung gói tin trong chế độ mô phỏng.",
                  "Minimize transition animations and packet pulse effects in simulation views.",
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reducedMotionPreview}
              aria-label={tBi(
                locale,
                "Bật/tắt chế độ giảm chuyển động",
                "Toggle reduced motion preview",
              )}
              onClick={() =>
                setReducedMotionPreview((prev) => {
                  const next = !prev;
                  syncPreferences({ reducedMotion: next });
                  return next;
                })
              }
              className={cn(
                "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                reducedMotionPreview
                  ? "border-accent bg-accent"
                  : "border-border bg-surface-elevated",
              )}
            >
              <span
                className={cn(
                  "h-4 w-4 rounded-full bg-background transition-transform",
                  reducedMotionPreview ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-background p-3">
            <div>
              <div className="text-xs font-medium text-foreground">
                {tBi(locale, "Mật độ Telemetry thu gọn", "Compact Telemetry Density")}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  "Ưu tiên khoảng cách bảng kiểm tra gọn hơn và các hàng chỉ số dày đặc hơn.",
                  "Prefer tighter inspector spacing and denser tabular metric rows.",
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={compactDensityPreview}
              aria-label={tBi(
                locale,
                "Bật/tắt mật độ telemetry thu gọn",
                "Toggle compact telemetry density preview",
              )}
              onClick={() =>
                setCompactDensityPreview((prev) => {
                  const next = !prev;
                  syncPreferences({ compactDensity: next });
                  return next;
                })
              }
              className={cn(
                "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                compactDensityPreview
                  ? "border-accent bg-accent"
                  : "border-border bg-surface-elevated",
              )}
            >
              <span
                className={cn(
                  "h-4 w-4 rounded-full bg-background transition-transform",
                  compactDensityPreview ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            <span>
              {tBi(
                locale,
                "Lưu ý: Các nút gạt trên chỉ cập nhật trạng thái phiên cục bộ trên trình duyệt.",
                "Note: Toggles above update local session state only.",
              )}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Localization */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{tBi(locale, "Ngôn ngữ & Bản địa hóa", "Language & Localization")}</span>
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Mặc định Tiếng Việt (vi) và cho phép chuyển đổi trực tiếp sang English (en) trên toàn bộ giao diện và bài học.",
              "Vietnamese (vi) is default with live switching to English (en) across the UI and curriculum.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUPPORTED_LOCALES.map((item) => {
            const isActive = locale === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLocale(item.code);
                  syncPreferences({ locale: item.code });
                }}
                aria-pressed={isActive}
                className={cn(
                  "flex items-center justify-between rounded-md border p-3 text-left text-xs transition-colors cursor-pointer",
                  isActive
                    ? "border-accent bg-accent-muted/20 text-foreground"
                    : "border-border bg-background/60 text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                <div>
                  <div className="font-medium">{item.label}</div>
                  <div className="font-mono-tabular text-[10px] text-muted-foreground">
                    locale: {item.code}
                  </div>
                </div>
                <Badge variant={isActive ? "success" : "muted"}>
                  {isActive ? tBi(locale, "Đang dùng", "Active") : tBi(locale, "Sẵn sàng", "Available")}
                </Badge>
              </button>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
