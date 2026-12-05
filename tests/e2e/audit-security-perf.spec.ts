import { expect, test, type Page } from "@playwright/test";

function attachErrorCollectors(page: Page): {
  pageErrors: string[];
  cspErrors: string[];
} {
  const pageErrors: string[] = [];
  const cspErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/content security policy|csp/i.test(text)) {
        cspErrors.push(text);
      }
    }
  });

  return { pageErrors, cspErrors };
}

test.describe("Phase 11 Security Headers, CSP & Client Frame-Time Benchmark", () => {
  test("verifies strict security headers on root and learn routes and zero CSP violations across core routes", async ({
    page,
  }) => {
    const { pageErrors, cspErrors } = attachErrorCollectors(page);

    for (const route of ["/", "/learn", "/dashboard", "/playground", "/chaos", "/interview"]) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      const headers = res?.headers() ?? {};

      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["content-security-policy"]).toContain("default-src 'self'");
      expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    }

    expect(pageErrors).toEqual([]);
    expect(cspErrors).toEqual([]);
  });

  test("samples Chromium rAF frame times on /playground and /labs/load-balancer-tail-latency", async ({
    page,
  }) => {
    const { pageErrors, cspErrors } = attachErrorCollectors(page);
    const routes = ["/playground", "/labs/load-balancer-tail-latency"];
    const results: Array<{
      route: string;
      frames: number;
      avgFps: number;
      p50FrameMs: number;
      p95FrameMs: number;
    }> = [];

    for (const route of routes) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await page.waitForLoadState("networkidle");

      // Sample ~1,200ms of real Chromium requestAnimationFrame deltas
      const sample = await page.evaluate(async () => {
        return new Promise<{
          frames: number;
          avgFps: number;
          p50FrameMs: number;
          p95FrameMs: number;
        }>((resolve) => {
          const deltas: number[] = [];
          let last = performance.now();
          const start = last;

          function step(now: number) {
            const dt = now - last;
            if (dt > 0) deltas.push(dt);
            last = now;
            if (now - start >= 1200) {
              const sorted = [...deltas].sort((a, b) => a - b);
              const totalMs = sorted.reduce((acc, v) => acc + v, 0);
              const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 16.7;
              const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 16.7;
              const avgFps = totalMs > 0 ? (sorted.length * 1000) / totalMs : 0;
              resolve({
                frames: sorted.length,
                avgFps: Number(avgFps.toFixed(1)),
                p50FrameMs: Number(p50.toFixed(2)),
                p95FrameMs: Number(p95.toFixed(2)),
              });
              return;
            }
            requestAnimationFrame(step);
          }

          requestAnimationFrame(step);
        });
      });

      results.push({ route, ...sample });
      expect(sample.frames).toBeGreaterThan(5);
    }

    console.log("CHROMIUM_PERF_TELEMETRY=" + JSON.stringify(results));
    expect(pageErrors).toEqual([]);
    expect(cspErrors).toEqual([]);
  });
});
