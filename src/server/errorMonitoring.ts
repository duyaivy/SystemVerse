import "server-only";
import { logError, sanitizeLogMeta } from "@/server/logger";

export interface ErrorMonitoringContext {
  readonly route?: string;
  readonly requestId?: string;
  readonly component?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface ErrorMonitoringReporter {
  captureException(error: unknown, context?: ErrorMonitoringContext): void;
}

const defaultServerReporter: ErrorMonitoringReporter = {
  captureException(error: unknown, context?: ErrorMonitoringContext): void {
    const normalized =
      error instanceof Error
        ? { name: error.name, message: error.message }
        : { name: "UnknownError", message: String(error) };

    logError("server.unhandled_exception", {
      error: normalized,
      route: context?.route,
      requestId: context?.requestId,
      component: context?.component,
      metadata: context?.metadata ? sanitizeLogMeta(context.metadata) : undefined,
    });
  },
};

let activeReporter: ErrorMonitoringReporter = defaultServerReporter;

/**
 * Registers an external error monitoring adapter (e.g., Sentry or OpenTelemetry)
 * without coupling core application routes to a specific paid vendor.
 */
export function registerErrorMonitoringReporter(
  reporter: ErrorMonitoringReporter,
): void {
  activeReporter = reporter;
}

export function resetErrorMonitoringReporter(): void {
  activeReporter = defaultServerReporter;
}

export function reportServerError(
  error: unknown,
  context?: ErrorMonitoringContext,
): void {
  try {
    activeReporter.captureException(error, context);
  } catch {
    // Error reporting must never crash request handling.
  }
}
