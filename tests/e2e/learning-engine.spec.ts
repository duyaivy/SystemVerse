import { expect, test, type Page } from "@playwright/test";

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

test.describe("Phase 04 Learning Engine & 32 Fundamental Labs", () => {
  test("displays 32 fundamental labs on /learn and filters by track, visualization mode, and query", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn");
    expect(res?.status()).toBe(200);

    await expect(page.getByText("32 Fundamental Systems Labs · Local Guest Progress")).toBeVisible();
    await expect(page.getByRole("link", { name: "Internet and Networking", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Scaling and Load Balancing", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Caching", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Database Fundamentals", exact: true })).toBeVisible();

    const searchInput = page.getByPlaceholder(/Search 32 fundamental labs/i);
    await searchInput.fill("Consistent Hashing");
    await expect(page.getByRole("link", { name: /Consistent Hashing/i })).toBeVisible();

    await searchInput.fill("");
    await page.getByRole("button", { name: "Step Explorer" }).click();
    await expect(page.getByText(/DNS Resolution/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes interactive ProtocolTimelineVisualizer & persists Quiz + Challenge progress on DNS Resolution", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn/internet-and-networking/dns-resolution");
    expect(res?.status()).toBe(200);

    // Toggle Recursive Cache HIT -> satisfies challenge immediately at step 1
    await page.getByRole("button", { name: /Recursive Cache: MISS/i }).click();
    await expect(page.getByText("Interactive Verification Passed")).toBeVisible();

    // Open Guided Steps tab & mark step 1 done
    await page.getByRole("tab", { name: /Guided Steps & Experiments/i }).click();
    await page.getByRole("button", { name: "Mark Done" }).first().click();

    // Open Challenge & Quiz tab, answer all 5 questions and submit
    await page.getByRole("tab", { name: /Challenge & Quiz/i }).click();
    await expect(page.getByText("Knowledge Check (5 Questions)")).toBeVisible();

    const radioGroups = page.getByRole("radiogroup");
    const count = await radioGroups.count();
    expect(count).toBe(5);
    for (let i = 0; i < count; i += 1) {
      await radioGroups.nth(i).getByRole("radio").first().click();
    }
    await page.getByRole("button", { name: "Check All Answers" }).click();
    await expect(page.getByText(/Best Score: \d+ \/ 5/)).toBeVisible();

    // Reload and confirm challenge status persists from localStorage without hydration errors
    await page.reload();
    await expect(page.getByText("Interactive Verification Passed")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes Consistent Hashing ring visualizer challenge in Track 02", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn/scaling-and-load-balancing/consistent-hashing");
    expect(res?.status()).toBe(200);

    await page.getByRole("button", { name: /Add Shard/i }).click();
    await page.getByRole("button", { name: "16", exact: true }).click();
    await expect(page.getByText("Ring Rebalance Challenge Passed")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes live DES Cache Stampede lesson simulation and storage/transaction visualizers", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    // Live DES Cache Stampede lesson
    const cacheRes = await page.goto("/learn/caching/cache-stampede-and-penetration");
    expect(cacheRes?.status()).toBe(200);

    await page.getByRole("button", { name: /Singleflight: OFF/i }).click();
    await expect(page.getByRole("button", { name: /Singleflight: ON/i })).toBeVisible();
    await page.getByRole("button", { name: "Play simulation" }).click();
    await expect(page.getByTitle("Simulated Virtual Time")).not.toContainText("(0ms)");
    await page.getByRole("button", { name: "Pause simulation" }).click();

    // Track 04 B-Tree vs Hash interactive challenge
    const btreeRes = await page.goto("/learn/database-fundamentals/btree-vs-hash-index");
    expect(btreeRes?.status()).toBe(200);
    await expect(page.getByText(/NO \(Fallback\)/i)).toBeVisible();
    await page.getByRole("button", { name: "B-Tree", exact: true }).click();
    await expect(page.getByText("Index Selection Challenge Passed")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
