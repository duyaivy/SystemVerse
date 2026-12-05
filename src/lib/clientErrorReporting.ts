export interface ClientErrorContext {
  readonly boundary: "root" | "platform" | "global";
  readonly digest?: string;
}

export interface ClientErrorReporter {
  captureException(error: Error & { digest?: string }, context: ClientErrorContext): void;
}

const defaultClientReporter: ClientErrorReporter = {
  captureException(error, context): void {
    if (process.env.NODE_ENV !== "test") {
      console.error(`[systemverse:${context.boundary}]`, error);
    }
  },
};

let activeClientReporter: ClientErrorReporter = defaultClientReporter;

/**
 * Extension seam for optional opt-in client error monitoring (e.g., Sentry browser SDK).
 * By default, zero third-party telemetry is transmitted.
 */
export function registerClientErrorReporter(reporter: ClientErrorReporter): void {
  activeClientReporter = reporter;
}

export function resetClientErrorReporter(): void {
  activeClientReporter = defaultClientReporter;
}

export function reportClientError(
  error: Error & { digest?: string },
  context: ClientErrorContext,
): void {
  try {
    activeClientReporter.captureException(error, context);
  } catch {
    // Boundary error reporting must never throw during fallback rendering.
  }
}
