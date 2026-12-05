import "server-only";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL_RANK: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|database_url|direct_url|dsn|email|session/i;
const MAX_REDACTION_DEPTH = 8;

function resolveConfiguredLogLevel(): LogLevel {
  const raw = process.env.LOG_LEVEL;
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return "info";
}

function shouldEmit(level: LogLevel): boolean {
  if (process.env.NODE_ENV === "test" && level !== "error") {
    return false;
  }
  const configured = resolveConfiguredLogLevel();
  return LOG_LEVEL_RANK[level] >= LOG_LEVEL_RANK[configured];
}

/**
 * Recursively strips/redacts sensitive keys from structured log metadata so
 * credentials, connection strings, tokens, and PII never reach server logs.
 */
export function sanitizeLogMeta(
  value: unknown,
  depth = 0,
): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (depth >= MAX_REDACTION_DEPTH) {
    return "[Truncated]";
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogMeta(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeLogMeta(
          (value as Record<string, unknown>)[key],
          depth + 1,
        );
      }
    }
    return out;
  }
  return String(value);
}

function writeStructuredLog(
  level: LogLevel,
  event: string,
  meta?: Readonly<Record<string, unknown>>,
): void {
  if (!shouldEmit(level)) {
    return;
  }

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    service: "systemverse",
    event,
  };

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = sanitizeLogMeta(meta);
  }

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function logDebug(
  event: string,
  meta?: Readonly<Record<string, unknown>>,
): void {
  writeStructuredLog("debug", event, meta);
}

export function logInfo(
  event: string,
  meta?: Readonly<Record<string, unknown>>,
): void {
  writeStructuredLog("info", event, meta);
}

export function logWarn(
  event: string,
  meta?: Readonly<Record<string, unknown>>,
): void {
  writeStructuredLog("warn", event, meta);
}

export function logError(
  event: string,
  meta?: Readonly<Record<string, unknown>>,
): void {
  writeStructuredLog("error", event, meta);
}
