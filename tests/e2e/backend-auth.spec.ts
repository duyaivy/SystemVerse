import { test, expect } from "@playwright/test";

test.describe("Phase 07 Auth Boundaries, Sign-In, Settings Sync & Bilingual Parity", () => {
  test("GET /api/health reports phase 07 and authConfigured boolean", async ({
    request,
  }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = (await res.json()) as {
      status: string;
      phase: string;
      databaseConfigured: boolean;
      authConfigured: boolean;
    };
    expect(body.status).toBe("ok");
    expect(body.phase).toBe("09");
    expect(typeof body.databaseConfigured).toBe("boolean");
    expect(typeof body.authConfigured).toBe("boolean");
  });

  test("Protected /api/v1 endpoints enforce HTTP 401 when unauthenticated", async ({
    request,
  }) => {
    const getAccount = await request.get("/api/v1/account");
    expect(getAccount.status()).toBe(401);

    const getProgress = await request.get("/api/v1/progress");
    expect(getProgress.status()).toBe(401);

    const getArchitectures = await request.get("/api/v1/architectures");
    expect(getArchitectures.status()).toBe(401);

    const postQuiz = await request.post("/api/v1/quizzes", {
      data: { lessonId: "dns-resolution", answers: {} },
    });
    expect(postQuiz.status()).toBe(401);

    const postMigrate = await request.post("/api/v1/guest/migrate", {
      data: { schemaVersion: 1, lessons: [] },
    });
    expect(postMigrate.status()).toBe(401);
  });

  test("/signin renders Vietnamese default with Guest Mode link and switches cleanly to English", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const res = await page.goto("/signin");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(
      page.getByRole("heading", { level: 1, name: /Tài khoản & Đồng bộ Đám mây/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Tiếp tục Chế độ Khách/i }),
    ).toHaveAttribute("href", "/dashboard");

    await page.getByRole("button", { name: "Chuyển ngôn ngữ sang Tiếng Anh" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Account & Cloud Persistence Sign-In/i,
      }),
    ).toBeVisible();

    // Restore default vi
    await page.getByRole("button", { name: "Switch language to Vietnamese" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    expect(pageErrors).toEqual([]);
  });

  test("/settings displays Guest Mode cloud persistence prompt cleanly in vi and en", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(
      page.getByRole("link", { name: /Đăng nhập \/ Đồng bộ/i }),
    ).toBeVisible();
  });

  test("/shared/[invalid-token] renders honest unavailable state without errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const res = await page.goto("/shared/non-existent-share-token-000");
    expect(res?.status()).toBe(200);
    await expect(
      page.getByText("Liên kết Kiến trúc Không khả dụng"),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
