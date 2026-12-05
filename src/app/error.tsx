"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reportClientError } from "@/lib/clientErrorReporting";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export default function RootError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}): React.JSX.Element {
  const locale = useLocale();

  useEffect(() => {
    reportClientError(error, {
      boundary: "root",
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-md border border-danger/30 bg-surface p-6">
        <div className="mb-3 flex items-center gap-2 text-danger">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <h1 className="text-sm font-semibold">
            {tBi(locale, "Lỗi thực thi ngoài dự kiến", "Unexpected Runtime Error")}
          </h1>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Đã xảy ra lỗi khi hiển thị giao diện này. Bạn có thể thử tải lại hoặc quay về trang Tổng quan.",
            "An error occurred while rendering this view. You can retry the render or return to the dashboard.",
          )}
        </p>
        {error.digest ? (
          <p className="font-mono-tabular mb-4 rounded border border-border bg-background px-2.5 py-1.5 text-[11px] text-muted-foreground">
            digest: {error.digest}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <Button onClick={reset} size="sm">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {tBi(locale, "Thử lại", "Retry")}
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-7 items-center rounded-md border border-border px-2.5 text-[11px] font-medium text-foreground hover:bg-surface-elevated"
          >
            {tBi(locale, "Về Tổng quan", "Go to Dashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}
