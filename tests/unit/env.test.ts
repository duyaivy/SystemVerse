import { describe, it, expect, vi } from "vitest";
import { ZodError } from "zod";

vi.mock("server-only", () => ({}));

import { getProductionReadinessChecks, validateEnvObject } from "@/server/env";

describe("Server environment validation (validateEnvObject)", () => {
  it("applies default values when optional variables are omitted", () => {
    const parsed = validateEnvObject({});

    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(parsed.NEXT_PUBLIC_DEFAULT_LOCALE).toBe("vi");
    expect(parsed.DATABASE_URL).toBeUndefined();
    expect(parsed.AUTH_SECRET).toBeUndefined();
  });

  it("accepts explicit en and vi values for NEXT_PUBLIC_DEFAULT_LOCALE", () => {
    const parsedEn = validateEnvObject({ NEXT_PUBLIC_DEFAULT_LOCALE: "en" });
    const parsedVi = validateEnvObject({ NEXT_PUBLIC_DEFAULT_LOCALE: "vi" });

    expect(parsedEn.NEXT_PUBLIC_DEFAULT_LOCALE).toBe("en");
    expect(parsedVi.NEXT_PUBLIC_DEFAULT_LOCALE).toBe("vi");
  });

  it("accepts production configuration and vi locale", () => {
    const parsed = validateEnvObject({
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://systemverse.dev",
      NEXT_PUBLIC_DEFAULT_LOCALE: "vi",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/systemverse",
      AUTH_SECRET: "super-secret-token-value-1234",
    });

    expect(parsed.NODE_ENV).toBe("production");
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("https://systemverse.dev");
    expect(parsed.NEXT_PUBLIC_DEFAULT_LOCALE).toBe("vi");
    expect(parsed.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/systemverse");
    expect(parsed.AUTH_SECRET).toBe("super-secret-token-value-1234");
  });

  it("throws ZodError for invalid NODE_ENV", () => {
    expect(() => validateEnvObject({ NODE_ENV: "staging" })).toThrow(ZodError);
  });

  it("throws ZodError for invalid NEXT_PUBLIC_APP_URL", () => {
    expect(() => validateEnvObject({ NEXT_PUBLIC_APP_URL: "not-a-valid-url" })).toThrow(
      ZodError,
    );
  });

  it("throws ZodError for unsupported NEXT_PUBLIC_DEFAULT_LOCALE", () => {
    expect(() => validateEnvObject({ NEXT_PUBLIC_DEFAULT_LOCALE: "fr" })).toThrow(ZodError);
  });

  it("throws ZodError for empty DATABASE_URL", () => {
    expect(() => validateEnvObject({ DATABASE_URL: "" })).toThrow(ZodError);
  });

  it("throws ZodError when AUTH_SECRET is shorter than 16 characters", () => {
    expect(() => validateEnvObject({ AUTH_SECRET: "short-secret" })).toThrow(ZodError);
  });

  it("throws ZodError when AUTH_DEV_CREDENTIALS_ENABLED is true in production", () => {
    expect(() =>
      validateEnvObject({
        NODE_ENV: "production",
        AUTH_DEV_CREDENTIALS_ENABLED: "true",
      }),
    ).toThrow(ZodError);
  });

  it("throws ZodError when OAuth provider ID is provided without secret", () => {
    expect(() =>
      validateEnvObject({
        AUTH_GITHUB_ID: "only-client-id",
      }),
    ).toThrow(ZodError);

    expect(() =>
      validateEnvObject({
        AUTH_GOOGLE_SECRET: "only-client-secret",
      }),
    ).toThrow(ZodError);
  });

  it("accepts complete OAuth provider pairs and local dev credentials outside production", () => {
    const parsed = validateEnvObject({
      NODE_ENV: "development",
      AUTH_GITHUB_ID: "gh-id",
      AUTH_GITHUB_SECRET: "gh-secret",
      AUTH_DEV_CREDENTIALS_ENABLED: "true",
    });
    expect(parsed.AUTH_GITHUB_ID).toBe("gh-id");
    expect(parsed.AUTH_DEV_CREDENTIALS_ENABLED).toBe("true");
  });

  it("rejects empty DIRECT_URL and validates LOG_LEVEL and ERROR_MONITORING_DSN", () => {
    expect(() => validateEnvObject({ DIRECT_URL: "" })).toThrow(ZodError);
    expect(() => validateEnvObject({ LOG_LEVEL: "verbose" })).toThrow(ZodError);

    const parsed = validateEnvObject({
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://systemverse.example.com",
      DATABASE_URL: "postgresql://pooler:pass@db.example.com:6543/systemverse?pgbouncer=true",
      DIRECT_URL: "postgresql://direct:pass@db.example.com:5432/systemverse",
      AUTH_SECRET: "super-secret-token-value-1234567890",
      AUTH_GITHUB_ID: "gh-id",
      AUTH_GITHUB_SECRET: "gh-secret",
      LOG_LEVEL: "warn",
      ERROR_MONITORING_DSN: "https://ingest.example.com/123",
    });

    expect(parsed.DIRECT_URL).toContain("5432");
    expect(parsed.LOG_LEVEL).toBe("warn");
    expect(parsed.ERROR_MONITORING_DSN).toBe("https://ingest.example.com/123");

    const checks = getProductionReadinessChecks(parsed);
    expect(checks.readyForCloudAuth).toBe(true);
    expect(checks.hasDirectUrl).toBe(true);
    expect(checks.devCredentialsDisabled).toBe(true);
    expect(checks.hasHttpsAppUrl).toBe(true);
    expect(checks.warnings).toEqual([]);
  });
});
