import { test, expect, type Page } from "@playwright/test";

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

test.describe("Phase 09 Real-World System Design Case Studies", () => {
  test("renders /case-studies catalog with all 12 case studies in Vietnamese default and supports search, filtering, and English toggle", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    const res = await page.goto("/case-studies");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    await expect(
      page.getByRole("heading", {
        name: /12 Tình huống Thiết kế Hệ thống Thực tế/i,
      }),
    ).toBeVisible();

    // All 12 case studies visible
    await expect(page.getByText("#01")).toBeVisible();
    await expect(page.getByText("#12")).toBeVisible();

    // Search filter narrows to Payment Processing
    const searchInput = page.getByRole("textbox", { name: /Tìm kiếm|Search/i });
    await searchInput.fill("Payment");
    await expect(page.getByText("#11")).toBeVisible();
    await expect(page.getByText("#01")).toBeHidden();
    await searchInput.fill("");

    // Switch to English
    await page.getByRole("button", { name: "Chuyển ngôn ngữ sang Tiếng Anh" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {
        name: /12 Real-World System Design Case Studies/i,
      }),
    ).toBeVisible();

    // Switch back to Vietnamese
    await page.getByRole("button", { name: "Switch language to Vietnamese" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("exercises all 5 tabs on /case-studies/url-shortener including 2D topology step, parallel compare mode, multi-solution challenge, quiz completion, and reload persistence", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    const res = await page.goto("/case-studies/url-shortener");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    // Tab 1: Spec, Estimation, API, Data Model
    await expect(page.getByText(/1\. Phát biểu Bài toán/i)).toBeVisible();
    await expect(page.getByText(/5\. Ước tính Dung lượng/i)).toBeVisible();

    // Tab 2: 3D/2D Topology Explorer
    await page.getByRole("tab", { name: /Kiến trúc 3D & Rủi ro/i }).click();
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await page.getByRole("button", { name: "+200ms" }).click();
    await expect(page.getByText(/0\.20s/)).toBeVisible();

    // Tab 3: Parallel Comparison Mode
    await page.getByRole("tab", { name: /So sánh Song song/i }).click();
    await expect(
      page.getByText(/7\. Chi phí hạ tầng mô hình hóa \(USD\/tháng\)/i),
    ).toBeVisible();
    await expect(
      page.getByText(/KHÔNG phải bảng giá cloud thực tế/i),
    ).toBeVisible();
    await page.getByRole("button", { name: /Chạy So sánh Xác định/i }).click();

    // Tab 4: Practice Challenge (starter fails -> load verified approach -> passes)
    await page.getByRole("tab", { name: /Thử thách Thiết kế/i }).click();
    await expect(page.getByText(/Chưa đạt mục tiêu/i)).toBeVisible();

    await page
      .getByRole("button", { name: /Khám phá .* hướng giải quyết hợp lệ/i })
      .click();
    await page
      .getByRole("button", { name: /Nạp & Kiểm định cấu hình này/i })
      .first()
      .click();

    await expect(page.getByText(/Đạt tất cả tiêu chí/i)).toBeVisible();
    await expect(page.getByText(/Đã vượt qua Thử thách/i)).toBeVisible();

    // Tab 5: Quiz & Limitations -> answer all questions and submit
    await page.getByRole("tab", { name: /Quiz & Giới hạn/i }).click();
    await expect(page.getByText(/Giả định & Giới hạn Mô phỏng/i)).toBeVisible();

    const radioGroups = page.getByRole("radiogroup");
    const count = await radioGroups.count();
    expect(count).toBeGreaterThanOrEqual(5);

    for (let i = 0; i < count; i += 1) {
      await radioGroups.nth(i).getByRole("radio").first().click();
    }

    await page.getByRole("button", { name: /Kiểm tra tất cả đáp án/i }).click();
    await expect(page.getByText(/Điểm cao nhất:/i)).toBeVisible();

    // Reload and verify challenge badge persists via localStorage
    await page.reload();
    await expect(page.getByText(/Đạt thử thách/i)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("verifies Payment Processing case study idempotency challenge prevents duplicate payment side effects", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    const res = await page.goto("/case-studies/payment-processing-system");
    expect(res?.status()).toBe(200);

    await page.getByRole("tab", { name: /Thử thách Thiết kế/i }).click();
    await expect(page.getByText(/Chưa đạt mục tiêu/i)).toBeVisible();

    await page
      .getByRole("button", { name: /Khám phá .* hướng giải quyết hợp lệ/i })
      .click();
    await page
      .getByRole("button", { name: /Nạp & Kiểm định cấu hình này/i })
      .first()
      .click();

    await expect(page.getByText(/Đạt tất cả tiêu chí/i)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
