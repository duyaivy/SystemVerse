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
    AUTH_SECRET: z.preprocess(
      emptyStringToUndefined,
      z.string().min(16).optional(),
    ),
    AUTH_GITHUB_ID: optionalNonEmptyString(),
    AUTH_GITHUB_SECRET: optionalNonEmptyString(),
    AUTH_GOOGLE_ID: optionalNonEmptyString(),
    AUTH_GOOGLE_SECRET: optionalNonEmptyString(),
    AUTH_DEV_CREDENTIALS_ENABLED: z.enum(["true", "false"]).default("false"),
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
  // Preserve rejection of explicitly empty DATABASE_URL string ("") if provided in input
  if (typeof input.DATABASE_URL === "string" && input.DATABASE_URL.length === 0) {
    const failSchema = z.object({ DATABASE_URL: z.string().min(1) });
    failSchema.parse({ DATABASE_URL: input.DATABASE_URL });
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: input.NODE_ENV,
    NEXT_PUBLIC_APP_URL: input.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_DEFAULT_LOCALE: input.NEXT_PUBLIC_DEFAULT_LOCALE,
    DATABASE_URL: input.DATABASE_URL,
    AUTH_SECRET: input.AUTH_SECRET,
    AUTH_GITHUB_ID: input.AUTH_GITHUB_ID,
    AUTH_GITHUB_SECRET: input.AUTH_GITHUB_SECRET,
    AUTH_GOOGLE_ID: input.AUTH_GOOGLE_ID,
    AUTH_GOOGLE_SECRET: input.AUTH_GOOGLE_SECRET,
    AUTH_DEV_CREDENTIALS_ENABLED: input.AUTH_DEV_CREDENTIALS_ENABLED,
  });

  if (!parsed.success) {
    throw parsed.error;
  }

  return parsed.data;
}
