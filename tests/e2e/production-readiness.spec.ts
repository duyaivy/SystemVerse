import { expect, test } from "@playwright/test";

test.describe("Phase 12 Production Readiness: SEO, Privacy, Headers & Accessibility", () => {
  test("serves robots.txt, sitemap.xml, and opengraph-image cleanly", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsBody = await robotsRes.text();
    expect(robotsBody).toContain("Disallow: /api/");
    expect(robotsBody).toContain("Disallow: /signin");
    expect(robotsBody).toContain("Disallow: /settings");
    expect(robotsBody).toContain("Disallow: /shared/");
    expect(robotsBody).toContain("Sitemap:");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/learn");
    expect(sitemapXml).toContain("/case-studies");
    expect(sitemapXml).toContain("/chaos");
    expect(sitemapXml).toContain("/interview");
    expect(sitemapXml).toContain("/privacy");
    expect(sitemapXml).not.toContain("/signin");
    expect(sitemapXml).not.toContain("/settings");

    const ogRes = await request.get("/opengraph-image");
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()["content-type"]).toContain("image/png");
  });

  test("renders /privacy cleanly in Vietnamese default and English with Settings link", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const res = await page.goto("/privacy");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
      page.getByRole("heading", { level: 1, name: /Quyền riêng tư/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Mở Cài đặt Tài khoản/i }),
    ).toHaveAttribute("href", "/settings");

    await page.getByRole("button", { name: "Chuyển ngôn ngữ sang Tiếng Anh" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: /Privacy & Data Handling/i }),
    ).toBeVisible();

    // Restore vi default
    await page.getByRole("button", { name: "Switch language to Vietnamese" }).click();
    expect(pageErrors).toEqual([]);
  });

  test("applies hardened security headers and skip-to-content accessibility link on landing", async ({
    page,
  }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    const headers = res?.headers() ?? {};
    expect(headers["x-dns-prefetch-control"]).toBe("off");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin-allow-popups");

    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toHaveCount(1);
    await expect(page.locator("#main-content")).toHaveCount(1);
  });
});
