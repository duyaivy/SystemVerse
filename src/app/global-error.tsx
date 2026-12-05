"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportClientError } from "@/lib/clientErrorReporting";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}): React.JSX.Element {
  const locale = useLocale();

  useEffect(() => {
    reportClientError(error, {
      boundary: "global",
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-[#0a0c10] text-[#e6edf3] antialiased">
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="w-full max-w-md rounded-md border border-red-500/30 bg-[#12161f] p-6">
            <h1 className="mb-2 text-sm font-semibold text-red-400">
              {tBi(
                locale,
                "Lỗi Khởi tạo Ứng dụng Ngoài dự kiến",
                "Unexpected Application Shell Error",
              )}
            </h1>
            <p className="mb-4 text-xs leading-relaxed text-[#9aa4b2]">
              {tBi(
                locale,
                "Ứng dụng gặp lỗi nghiêm trọng khi kết xuất bố cục gốc. Bạn có thể thử tải lại hoặc quay về trang chủ.",
                "The application encountered a critical error while rendering the root shell. You can retry or return to the landing page.",
              )}
            </p>
            {error.digest ? (
              <p className="mb-4 rounded border border-white/10 bg-[#0a0c10] px-2.5 py-1.5 font-mono text-[11px] text-[#9aa4b2]">
                digest: {error.digest}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-8 items-center rounded-md bg-[#38bdf8] px-3 text-xs font-semibold text-[#0a0c10] hover:opacity-90"
              >
                {tBi(locale, "Thử lại", "Retry")}
              </button>
              <Link
                href="/"
                className="inline-flex h-8 items-center rounded-md border border-white/15 px-3 text-xs font-medium text-[#e6edf3] hover:bg-white/5"
              >
                {tBi(locale, "Về Trang chủ", "Return Home")}
              </Link>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
