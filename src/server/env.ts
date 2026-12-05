import "server-only";
import { z } from "zod";

const emptyStringToUndefined = (value: unknown): unknown => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
};

const optionalNonEmptyString = () =>
  z.preprocess(emptyStringToUndefined, z.string().min(1).optional());

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
    NEXT_PUBLIC_DEFAULT_LOCALE: z.enum(["en", "vi"]).default("vi"),
    DATABASE_URL: optionalNonEmptyString().refine(
      (val) => val === undefined || val.length > 0,
      "DATABASE_URL cannot be empty",
    ),
    DIRECT_URL: optionalNonEmptyString().refine(
      (val) => val === undefined || val.length > 0,
      "DIRECT_URL cannot be empty",
    ),
    AUTH_SECRET: z.preprocess(
      emptyStringToUndefined,
      z.string().min(16).optional(),
    ),
    AUTH_GITHUB_ID: optionalNonEmptyString(),
    AUTH_GITHUB_SECRET: optionalNonEmptyString(),
    AUTH_GOOGLE_ID: optionalNonEmptyString(),
    AUTH_GOOGLE_SECRET: optionalNonEmptyString(),
    AUTH_DEV_CREDENTIALS_ENABLED: z.enum(["true", "false"]).default("false"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    ERROR_MONITORING_DSN: optionalNonEmptyString(),
  })
  .superRefine((data, ctx) => {
    // Reject empty string explicitly passed in process.env when tests check DATABASE_URL: ""
    if (Boolean(data.AUTH_GITHUB_ID) !== Boolean(data.AUTH_GITHUB_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_GITHUB_ID"],
        message: "AUTH_GITHUB_ID and AUTH_GITHUB_SECRET must both be set together.",
      });
    }
    if (Boolean(data.AUTH_GOOGLE_ID) !== Boolean(data.AUTH_GOOGLE_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_GOOGLE_ID"],
        message: "AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET must both be set together.",
      });
    }
    if (data.NODE_ENV === "production" && data.AUTH_DEV_CREDENTIALS_ENABLED === "true") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_DEV_CREDENTIALS_ENABLED"],
        message: "AUTH_DEV_CREDENTIALS_ENABLED cannot be true in production.",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function resetServerEnvCache(): void {
  cachedEnv = null;
}

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  cachedEnv = validateEnvObject(process.env);
  return cachedEnv;
}

export function validateEnvObject(input: Record<string, string | undefined>): ServerEnv {
  // Preserve rejection of explicitly empty DATABASE_URL / DIRECT_URL strings ("")
  if (typeof input.DATABASE_URL === "string" && input.DATABASE_URL.length === 0) {
    const failSchema = z.object({ DATABASE_URL: z.string().min(1) });
    failSchema.parse({ DATABASE_URL: input.DATABASE_URL });
  }
  if (typeof input.DIRECT_URL === "string" && input.DIRECT_URL.length === 0) {
    const failSchema = z.object({ DIRECT_URL: z.string().min(1) });
    failSchema.parse({ DIRECT_URL: input.DIRECT_URL });
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: input.NODE_ENV,
    NEXT_PUBLIC_APP_URL: input.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_DEFAULT_LOCALE: input.NEXT_PUBLIC_DEFAULT_LOCALE,
    DATABASE_URL: input.DATABASE_URL,
    DIRECT_URL: input.DIRECT_URL,
    AUTH_SECRET: input.AUTH_SECRET,
    AUTH_GITHUB_ID: input.AUTH_GITHUB_ID,
    AUTH_GITHUB_SECRET: input.AUTH_GITHUB_SECRET,
    AUTH_GOOGLE_ID: input.AUTH_GOOGLE_ID,
    AUTH_GOOGLE_SECRET: input.AUTH_GOOGLE_SECRET,
    AUTH_DEV_CREDENTIALS_ENABLED: input.AUTH_DEV_CREDENTIALS_ENABLED,
    LOG_LEVEL: input.LOG_LEVEL,
    ERROR_MONITORING_DSN: input.ERROR_MONITORING_DSN,
  });

  if (!parsed.success) {
    throw parsed.error;
  }

  return parsed.data;
}

export interface ProductionReadinessCheckResult {
  readonly readyForCloudAuth: boolean;
  readonly hasDirectUrl: boolean;
  readonly devCredentialsDisabled: boolean;
  readonly hasHttpsAppUrl: boolean;
  readonly warnings: readonly string[];
}

export function getProductionReadinessChecks(
  env: ServerEnv,
): ProductionReadinessCheckResult {
  const warnings: string[] = [];
  const hasDatabase = Boolean(env.DATABASE_URL);
  const hasSecret = Boolean(env.AUTH_SECRET && env.AUTH_SECRET.length >= 32);
  const hasOAuth =
    Boolean(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET) ||
    Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const hasDirectUrl = Boolean(env.DIRECT_URL);
  const devCredentialsDisabled = env.AUTH_DEV_CREDENTIALS_ENABLED === "false";
  const hasHttpsAppUrl = env.NEXT_PUBLIC_APP_URL.startsWith("https://");

  if (!hasDatabase) {
    warnings.push("DATABASE_URL is not configured; persistence routes operate in degraded/503 mode.");
  }
  if (!hasDirectUrl) {
    warnings.push("DIRECT_URL is not configured; Prisma migrations require a direct unpooled connection in pooled setups.");
  }
  if (!hasSecret) {
    warnings.push("AUTH_SECRET should be at least 32 characters in production.");
  }
  if (!hasOAuth) {
    warnings.push("No OAuth provider (GitHub or Google) is configured.");
  }
  if (!hasHttpsAppUrl) {
    warnings.push("NEXT_PUBLIC_APP_URL does not use HTTPS.");
  }

  return {
    readyForCloudAuth: hasDatabase && hasSecret && hasOAuth && devCredentialsDisabled,
    hasDirectUrl,
    devCredentialsDisabled,
    hasHttpsAppUrl,
    warnings,
  };
}
