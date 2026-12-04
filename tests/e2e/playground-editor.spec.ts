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

test.describe("Phase 08 Architecture Playground Interactive Sandbox", () => {
  test("loads /playground in Vietnamese default, switches to English, supports 2D editing, undo/redo, validation, live simulation, traces, baseline compare, and guest draft persistence", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    const res = await page.goto("/playground");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    // 1. Switch to 2D view mode cleanly
    await page.getByRole("button", { name: "Chế độ 2D" }).click();
    await expect(page.getByText("Sẵn sàng Mô phỏng")).toBeVisible();

    // 2. Add a new component from Component Palette -> triggers validation suggestion (unreachable)
    const palette = page.getByRole("complementary", {
      name: "Bảng thành phần kiến trúc",
      exact: true,
    });
    await expect(palette).toBeVisible();
    await palette.getByRole("button", { name: /Background Worker/i }).click();

    // Newly added node appears in inspector and persists in guest draft
    const inspectorAside = page.getByRole("complementary", {
      name: "Trình kiểm tra & Xác thực",
    });
    await expect(inspectorAside.locator("input[type='text']").first()).toHaveValue(
      /Worker Pool/i,
    );

    // 3. Check Validation tab shows suggestions for the newly added unlinked worker
    await inspectorAside.getByRole("button", { name: /Kiểm tra/i }).click();
    await expect(
      inspectorAside.getByText(/Phát hiện node chưa nhận được lưu lượng/i),
    ).toBeVisible();

    // 4. Undo removes the unlinked worker; Redo brings it back
    await page.getByRole("button", { name: "Hoàn tác (Ctrl/Cmd+Z)" }).click();
    await expect(
      inspectorAside.getByText(/Phát hiện node chưa nhận được lưu lượng/i),
    ).toBeHidden();

    await page.getByRole("button", { name: "Làm lại (Ctrl/Cmd+Shift+Z)" }).click();
    await expect(
      inspectorAside.getByText(/Phát hiện node chưa nhận được lưu lượng/i),
    ).toBeVisible();

    // Remove the unlinked worker via Undo so topology stays clean
    await page.getByRole("button", { name: "Hoàn tác (Ctrl/Cmd+Z)" }).click();

    // 5. Auto-layout & Bilingual Switch (vi -> en -> vi)
    await page.getByRole("button", { name: "Tự động sắp xếp (L)" }).click();

    await page.getByRole("button", { name: "Chuyển ngôn ngữ sang Tiếng Anh" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByText("Sim Ready")).toBeVisible();

    // 6. Run live simulation (Play -> Pause -> Step +100ms) and inspect live metrics & traces
    await page.getByRole("button", { name: /Run simulation/i }).click();
    await expect(page.getByText(/T\+0\.[1-9]\ds|T\+[1-9]\.\d\ds/)).toBeVisible({
      timeout: 5000,
    });
    await page.getByRole("button", { name: /Pause simulation/i }).click();

    await page.getByRole("button", { name: "Step +100ms" }).click();

    // Switch to Request Traces sub-tab
    await page.getByRole("tab", { name: /Request Traces/i }).click();
    await expect(page.getByText(/req-1\b/i)).toBeVisible();

    // Switch to Baseline Compare sub-tab and capture deterministic baseline
    await page.getByRole("tab", { name: /Baseline Compare/i }).click();
    await page.getByRole("button", { name: /Capture Baseline|Chụp Baseline/i }).click();
    await expect(page.getByText(/Completed RPS|RPS hoàn thành/i).first()).toBeVisible();

    // 7. Reload page -> guest draft title persists from localStorage with 0 errors
    const titleInput = page.getByRole("textbox", { name: "Architecture title" });
    await titleInput.fill("E2E Custom Architecture");
    // Trigger draft save via adding a component in English mode
    const enPalette = page.getByRole("complementary", {
      name: "Architecture component palette",
      exact: true,
    });
    await enPalette.getByRole("button", { name: "Add Workers", exact: true }).click();
    await page.reload();

    await expect(
      page.getByRole("textbox", { name: /Architecture title|Tên kiến trúc/i }),
    ).toHaveValue("E2E Custom Architecture");

    // Restore Vietnamese locale for clean state
    await page.getByRole("button", { name: "Switch language to Vietnamese" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
