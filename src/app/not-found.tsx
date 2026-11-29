import Link from "next/link";
import { Terminal } from "lucide-react";

export default function NotFound(): React.JSX.Element {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-md border border-border bg-surface p-6">
        <div className="mb-2 flex items-center gap-2 text-accent">
          <Terminal className="h-4 w-4" aria-hidden="true" />
          <span className="font-mono-tabular text-xs font-semibold">HTTP 404</span>
        </div>
        <h1 className="mb-2 text-base font-semibold tracking-tight">Route Not Found</h1>
        <p className="mb-5 text-xs text-muted-foreground">
          The requested track, lesson, or lab slug does not exist in the current Phase 01 fixture
          registry.
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:opacity-90"
          >
            Open Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}
