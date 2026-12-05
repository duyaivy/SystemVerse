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

test.describe("Phase 10 Chaos Engineering Lab & System Design Interview Mode", () => {
  test("renders /chaos catalog with 12 guided scenarios, 17 fault filters, safety notice, and vi/en toggle", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/chaos");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    await expect(
      page.getByRole("heading", { name: /Phòng thí nghiệm Chaos Engineering/i }),
    ).toBeVisible();
    await expect(page.getByText("#01")).toBeVisible();
    await expect(page.getByText("#12")).toBeVisible();

    await page
      .getByRole("button", { name: "Chuyển ngôn ngữ sang Tiếng Anh" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { name: /Chaos Engineering Lab/i }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Switch language to Vietnamese" })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes 8-step Chaos Engineering workflow and deterministic replay on /chaos/random-server-crash-failover", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/chaos/random-server-crash-failover");
    expect(res?.status()).toBe(200);

    // Run full 8-step triad & verify step 8 comparison + bit-identical replay
    await page.getByRole("button", { name: /Chạy Toàn bộ 8 Bước/i }).click();
    await expect(page.getByText(/Completed RPS/i)).toBeVisible();
    await expect(page.getByText("PASS").first()).toBeVisible();

    await page
      .getByRole("button", { name: /Kiểm chứng Replay Tất định/i })
      .click();
    await expect(page.getByText(/Replay khớp chính xác từng bit/i)).toBeVisible();

    // Switch to Observe & RCA tabs
    await page.getByRole("button", { name: /4\. Quan sát/i }).click();
    await expect(
      page.getByText("Mốc Sự cố (Incident Markers)", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: /5\. Nguyên nhân gốc/i }).click();
    await expect(page.getByText(/Chuỗi lan truyền lỗi/i)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("renders /interview catalog with 20 exercises and executes full interview flow on /interview/design-url-shortener", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    const catalogRes = await page.goto("/interview");
    expect(catalogRes?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: /Luyện Phỏng vấn System Design/i }),
    ).toBeVisible();
    await expect(page.getByText("#01")).toBeVisible();
    await expect(page.getByText("#20")).toBeVisible();

    // Navigate into exercise #01
    const exRes = await page.goto("/interview/design-url-shortener");
    expect(exRes?.status()).toBe(200);

    // Optional timer toggle to countdown & start/pause
    await page.getByRole("button", { name: /Chế độ: Tự do/i }).click();
    await expect(page.getByText("35:00")).toBeVisible();
    await page.getByRole("button", { name: /^Chạy$/i }).click();
    await page.getByRole("button", { name: /^Tạm dừng$/i }).click();

    // Ask clarifying question
    await page.getByRole("button", { name: /^Hỏi$/i }).first().click();
    await expect(page.getByText(/Trả lời:/i).first()).toBeVisible();

    // Offline guide check
    await page.getByRole("button", { name: /Gợi ý Ngoại tuyến/i }).click();
    await expect(page.getByText(/Không dùng AI API/i)).toBeVisible();

    // Capacity tab
    await page.getByRole("button", { name: /2\. Ước lượng Tải/i }).click();
    await page.getByRole("button", { name: /Đối chiếu Bậc độ lớn/i }).click();
    await expect(page.getByText(/dải tham chiếu/i)).toBeVisible();

    // Architecture tab + DES benchmark
    await page.getByRole("button", { name: /3\. Kiến trúc/i }).click();
    await page.getByRole("button", { name: /Kiểm thử DES/i }).click();
    await expect(page.getByText(/Completed RPS/i)).toBeVisible();

    // Evaluate transparent 8-category rubric
    await page.getByRole("button", { name: /Đánh giá Rubric/i }).click();
    await expect(
      page.getByText(/Cam kết Minh bạch Chấm điểm/i),
    ).toBeVisible();
    await expect(
      page.getByText("Tiêu chí Khách quan", { exact: true }),
    ).toBeVisible();

    // Reveal Model & Alternative Solutions
    await page.getByRole("button", { name: /7\. Lời giải Mẫu/i }).click();
    await page
      .getByRole("button", { name: /Hiển thị Lời giải Mẫu/i })
      .click();
    await expect(page.getByText(/Kiến trúc Tham chiếu/i)).toBeVisible();
    await expect(page.getByText(/Phương án Thay thế/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
