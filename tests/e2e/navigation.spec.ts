import { test, expect, type Page } from "@playwright/test";

const PHASE_01_ROUTES = [
  "/",
  "/dashboard",
  "/learn",
  "/learn/networking-request-lifecycle",
  "/learn/networking-request-lifecycle/load-balancing-algorithms",
  "/labs",
  "/labs/load-balancer-tail-latency",
  "/playground",
  "/challenges",
  "/chaos",
  "/interview",
  "/settings",
] as const;

function attachErrorCollectors(page: Page): {
  pageErrors: string[];
  hydrationErrors: string[];
} {
  const pageErrors: string[] = [];
  const hydrationErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/hydration|did not match|server rendered html/i.test(text)) {
        hydrationErrors.push(text);
      }
    }
  });

  return { pageErrors, hydrationErrors };
}

test.describe("Phase 01 API, Routing, and Interactive Shell (Bilingual VI Default)", () => {
  test("GET /api/health returns HTTP 200 with expected service metadata and default vi locale", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as {
      status: string;
      service: string;
      phase: string;
      environment: string;
      locale: string;
      databaseConfigured: boolean;
    };
    expect(payload.status).toBe("ok");
    expect(payload.service).toBe("systemverse");
    expect(payload.phase).toBe("09");
    expect(["development", "test", "production"]).toContain(payload.environment);
    expect(["vi", "en"]).toContain(payload.locale);
    expect(typeof payload.databaseConfigured).toBe("boolean");
  });

  test("Landing page / renders Vietnamese hero, 12-track roadmap, lab preview cards, and CTA links", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    const heroHeading = page.getByRole("heading", { level: 1 });
    await expect(heroHeading).toContainText("Học Hệ Thống.");
    await expect(heroHeading).toContainText("Xây Hệ Thống.");
    await expect(heroHeading).toContainText("Phá Hệ Thống.");

    await expect(
      page.getByText("96 Phòng Lab Tương tác · 12 Case Study Thực tế"),
    ).toBeVisible();
    await expect(page.getByText("Mạng máy tính & Vòng đời Request")).toBeVisible();
    await expect(page.getByText("Độ trễ đuôi Load Balancer & Health Check")).toBeVisible();

    await expect(page.getByRole("link", { name: /Mở Lab Tương tác/i })).toHaveAttribute(
      "href",
      "/labs/load-balancer-tail-latency",
    );
    await expect(page.getByRole("link", { name: /Khám phá 12 Track/i })).toHaveAttribute(
      "href",
      "/learn",
    );
    await expect(page.getByRole("link", { name: /Vào Dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard",
    );

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  for (const route of PHASE_01_ROUTES) {
    test(`Route ${route} loads with HTTP 200 and zero runtime or hydration errors`, async ({
      page,
    }) => {
      const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
      const response = await page.goto(route);

      expect(response?.status()).toBe(200);
      await expect(page.locator("body")).not.toBeEmpty();
      expect(pageErrors).toEqual([]);
      expect(hydrationErrors).toEqual([]);
    });
  }

  test("Lab workspace /labs/load-balancer-tail-latency supports clock controls, node inspection, and tabs", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    await page.goto("/labs/load-balancer-tail-latency");

    const clockContainer = page.getByTitle("Thời gian ảo mô phỏng");
    await expect(clockContainer).toContainText("T+0.00s");
    await expect(clockContainer).toContainText("(0ms)");

    // Play -> advances clock -> Pause -> stops advancing
    await page.getByRole("button", { name: "Chạy mô phỏng" }).click();
    await expect(clockContainer).not.toContainText("(0ms)");
    await page.getByRole("button", { name: "Tạm dừng mô phỏng" }).click();

    const pausedText = await clockContainer.textContent();
    await page.waitForTimeout(150);
    expect(await clockContainer.textContent()).toBe(pausedText);

    // Extract current ms and verify Step advances +50ms
    const pausedMsMatch = pausedText?.match(/\((\d+)ms\)/);
    expect(pausedMsMatch).not.toBeNull();
    const pausedMs = Number(pausedMsMatch?.[1] ?? 0);

    await page.getByRole("button", { name: "Tiến thêm 50 mili-giây" }).click();
    await expect(clockContainer).toContainText(`(${pausedMs + 50}ms)`);

    // Reset returns to T+0.00s (0ms)
    await page.getByRole("button", { name: "Đặt lại đồng hồ mô phỏng" }).click();
    await expect(clockContainer).toContainText("T+0.00s");
    await expect(clockContainer).toContainText("(0ms)");

    // Clicking a topology node updates NodeInspectorPanel
    await page.getByRole("button", { name: /API Node B \(GC Pause\)/i }).click();
    const inspector = page.getByRole("complementary", {
      name: "Trình kiểm tra cho API Node B (Tạm dừng GC)",
    });
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText("ID: api-2");

    // Switching tabs reveals Objectives and Limitations content
    await page.getByRole("tab", { name: /Mục tiêu/i }).click();
    await expect(page.getByText("Mục tiêu kiểm chứng Lab")).toBeVisible();
    await expect(page.getByText("Giữ độ trễ p95 của cụm dưới 80ms")).toBeVisible();

    await page.getByRole("tab", { name: /Giới hạn/i }).click();
    await expect(page.getByText("Tính trung thực & Giới hạn mô hình")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("Command Palette opens via keyboard shortcut on /dashboard, filters results, and closes on Escape", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    await page.goto("/dashboard");

    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Bảng lệnh" });
    await expect(dialog).toBeVisible();

    const input = dialog.getByPlaceholder("Tìm lệnh, lộ trình, phòng lab, bài học...");
    await input.fill("Load Balancer");
    await expect(dialog.getByRole("option").first()).toContainText(/Load Balanc|Cân bằng tải/i);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("Mobile viewport (390x844) on /dashboard opens navigation drawer without horizontal overflow", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    await page.getByRole("button", { name: "Mở menu điều hướng" }).click();
    const navDrawer = page.getByRole("complementary", { name: "Điều hướng chính" });
    await expect(navDrawer).toBeVisible();

    const box = await navDrawer.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);

    await page.getByRole("button", { name: "Đóng điều hướng" }).click();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("Bilingual language switching on /settings updates UI immediately, persists across reload, and switches back to vi", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const response = await page.goto("/settings");
    expect(response?.status()).toBe(200);

    // 1. Default Vietnamese UI and html[lang="vi"]
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
      page.getByRole("heading", { level: 1, name: "Cài đặt Workspace" }),
    ).toBeVisible();

    // 2. Click English selector -> immediate update without reload
    await page.getByRole("button", { name: /English.*locale:\s*en/i }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: "Workspace Settings" }),
    ).toBeVisible();

    // 3. Reload /settings -> English persists from localStorage with zero errors
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: "Workspace Settings" }),
    ).toBeVisible();

    // 4. Switch back to Tiếng Việt -> returns immediately
    await page.getByRole("button", { name: /Tiếng Việt.*locale:\s*vi/i }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
      page.getByRole("heading", { level: 1, name: "Cài đặt Workspace" }),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
