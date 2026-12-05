import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET as getHealth } from "@/app/api/health/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import {
  registerErrorMonitoringReporter,
  reportServerError,
  resetErrorMonitoringReporter,
} from "@/server/errorMonitoring";
import { handleRouteError, RateLimitError } from "@/server/errors";
import { sanitizeLogMeta } from "@/server/logger";
import {
  enforceRateLimit,
  resetRateLimiterForTests,
  setRateLimitStore,
  type RateLimitStore,
} from "@/server/rateLimit";

afterEach(() => {
  resetErrorMonitoringReporter();
  resetRateLimiterForTests();
});

describe("Phase 12 Production Readiness, Observability & SEO Contracts", () => {
  it("GET /api/health returns minimal non-sensitive payload with no-store cache headers", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");

    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("ok");
    expect(body.service).toBe("systemverse");
    expect(typeof body.timestamp).toBe("string");

    // Must never leak internal deployment/config fields
    expect(body).not.toHaveProperty("environment");
    expect(body).not.toHaveProperty("phase");
    expect(body).not.toHaveProperty("databaseConfigured");
    expect(body).not.toHaveProperty("authConfigured");
    expect(body).not.toHaveProperty("DATABASE_URL");
    expect(body).not.toHaveProperty("AUTH_SECRET");
  });

  it("sanitizeLogMeta recursively redacts sensitive keys across nested structures", () => {
    const sanitized = sanitizeLogMeta({
      route: "/api/v1/account",
      password: "raw-password",
      database_url: "postgresql://secret",
      nested: {
        authorization: "Bearer abc",
        email: "user@example.com",
        safeCount: 42,
      },
      items: [{ token: "tok-123", status: "ok" }],
    }) as Record<string, unknown>;

    expect(sanitized.route).toBe("/api/v1/account");
    expect(sanitized.password).toBe("[REDACTED]");
    expect(sanitized.database_url).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).authorization).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).email).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).safeCount).toBe(42);
    expect(
      ((sanitized.items as Array<Record<string, unknown>>)[0] ?? {}).token,
    ).toBe("[REDACTED]");
  });

  it("reports unexpected 500 server errors to the error monitoring hook without exposing stack traces", async () => {
    const captureException = vi.fn();
    registerErrorMonitoringReporter({ captureException });

    const response = handleRouteError(new Error("Internal DB connection exploded"), {
      route: "/api/v1/architectures",
      requestId: "req-123",
    });

    expect(response.status).toBe(500);
    expect(captureException).toHaveBeenCalledTimes(1);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).not.toContain("exploded");

    reportServerError("non-error-value", { component: "test" });
    expect(captureException).toHaveBeenCalledTimes(2);
  });

  it("rate limiter supports pluggable external RateLimitStore adapters", () => {
    const customStore: RateLimitStore = {
      consume: vi
        .fn()
        .mockReturnValueOnce({ allowed: true, retryAfterSeconds: 0, remaining: 0 })
        .mockReturnValueOnce({ allowed: false, retryAfterSeconds: 12, remaining: 0 }),
    };

    setRateLimitStore(customStore);
    expect(() => enforceRateLimit("user:1", 1, 60_000, 1000)).not.toThrow();
    expect(() => enforceRateLimit("user:1", 1, 60_000, 1001)).toThrow(RateLimitError);
  });

  it("robots() and sitemap() expose public curriculum routes and exclude private/auth/api paths", () => {
    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules)
      ? robotsConfig.rules[0]
      : robotsConfig.rules;

    expect(rules?.allow).toBe("/");
    expect(rules?.disallow).toEqual(["/api/", "/signin", "/settings", "/shared/"]);
    expect(robotsConfig.sitemap).toMatch(/\/sitemap\.xml$/);

    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith("/learn"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/privacy"))).toBe(true);
    expect(urls.some((u) => u.endsWith(`/learn/${FUNDAMENTAL_LESSON_NAV_INDEX[0]?.trackSlug}/${FUNDAMENTAL_LESSON_NAV_INDEX[0]?.slug}`))).toBe(true);
    expect(urls.some((u) => u.endsWith(`/case-studies/${CASE_STUDY_NAV_INDEX[0]?.slug}`))).toBe(true);
    expect(urls.some((u) => u.endsWith(`/chaos/${CHAOS_SCENARIO_NAV_INDEX[0]?.slug}`))).toBe(true);
    expect(urls.some((u) => u.endsWith(`/interview/${INTERVIEW_EXERCISE_NAV_INDEX[0]?.slug}`))).toBe(true);

    // Ensure private/auth/api routes never appear in sitemap
    for (const url of urls) {
      const pathname = new URL(url).pathname;
      expect(pathname).not.toMatch(/^\/(api|signin|settings|shared)(\/|$)/);
    }
  });
});
