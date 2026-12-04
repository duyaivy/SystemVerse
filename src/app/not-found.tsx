"use client";

import Link from "next/link";
import { Terminal } from "lucide-react";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export default function NotFound(): React.JSX.Element {
  const locale = useLocale();

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-md border border-border bg-surface p-6">
        <div className="mb-2 flex items-center gap-2 text-accent">
          <Terminal className="h-4 w-4" aria-hidden="true" />
          <span className="font-mono-tabular text-xs font-semibold">HTTP 404</span>
        </div>
        <h1 className="mb-2 text-base font-semibold tracking-tight">
          {tBi(locale, "Không tìm thấy đường dẫn", "Route Not Found")}
        </h1>
        <p className="mb-5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Slug track, bài học hoặc phòng lab bạn yêu cầu không tồn tại trong hệ thống hiện tại.",
            "The requested track, lesson, or lab slug does not exist in the current registry.",
          )}
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            {tBi(locale, "Mở Tổng quan", "Open Dashboard")}
          </Link>
          <Link
            href="/"
            className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            {tBi(locale, "Trang chủ", "Landing Page")}
          </Link>
        </div>
      </div>
    </div>
  );
}
