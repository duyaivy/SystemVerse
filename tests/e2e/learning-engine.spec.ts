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

test.describe("Phase 04 & Phase 05 Learning Engine (64 Interactive Labs)", () => {
  test("displays 64 systems labs across 8 tracks on /learn and filters by track, visualization mode, and query", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn");
    expect(res?.status()).toBe(200);

    await expect(page.getByText(/96 Systems Engineering Labs · Local Guest Progress/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Internet and Networking", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Scaling and Load Balancing", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Caching", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Database Fundamentals", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Messaging and Event Streaming", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Distributed Data", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Microservices", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Reliability and Resilience", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Distributed Algorithms and Storage", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Security and Authentication", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Observability and Infrastructure", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Large-scale Architecture", exact: true })).toBeVisible();

    const searchInput = page.getByPlaceholder(/Search 96 interactive labs/i);
    await searchInput.fill("Consistent Hashing");
    await expect(page.getByRole("link", { name: /Consistent Hashing/i })).toBeVisible();

    await searchInput.fill("Saga Pattern");
    await expect(page.getByRole("link", { name: /Saga Pattern/i })).toBeVisible();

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

  test("executes Phase 05 Track 05-08 interactive visualizers & live DES resilience controls", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    // Track 05: Kafka Partitions interactive partition scaling
    const kafkaRes = await page.goto("/learn/messaging-and-event-streaming/kafka-partitions");
    expect(kafkaRes?.status()).toBe(200);
    await expect(page.getByText("Kafka Partitions & Ordering").first()).toBeVisible();
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.getByRole("button", { name: /Send Batch/i }).click();
    await expect(page.getByText(/Challenge Passed/i)).toBeVisible();

    // Track 06: CAP Theorem interactive partition disconnect
    const capRes = await page.goto("/learn/distributed-data/cap-theorem");
    expect(capRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Disconnect Network Regions/i }).click();
    await page.getByRole("button", { name: /AP —/i }).click();
    await page.getByRole("button", { name: /CP —/i }).click();
    await expect(page.getByText(/CAP Partition Trade-Off Challenge Passed/i)).toBeVisible();

    // Track 07: Saga Pattern compensation & compensation failure
    const sagaRes = await page.goto("/learn/microservices/saga-pattern");
    expect(sagaRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Fail Step 3/i }).click();
    await page.getByRole("button", { name: "ON", exact: true }).click();
    await expect(page.getByText(/COMPENSATION_FAILED/i).first()).toBeVisible();
    await expect(page.getByText(/Saga Compensation Challenge Passed/i)).toBeVisible();

    // Track 08: Circuit Breaker live DES worker toggle & playback
    const cbRes = await page.goto("/learn/reliability-and-resilience/circuit-breaker");
    expect(cbRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Circuit Breaker: OFF/i }).click();
    await expect(page.getByRole("button", { name: /Circuit Breaker: ON/i })).toBeVisible();
    await page.getByRole("button", { name: "Play simulation" }).click();
    await expect(page.getByTitle("Simulated Virtual Time")).not.toContainText("(0ms)");
    await page.getByRole("button", { name: "Pause simulation" }).click();

    // Track 12 (Phase 06): Multi-tenancy & Tenant Isolation interactive BOLA + noisy-neighbor challenge
    const mtRes = await page.goto("/learn/large-scale-architecture/multi-tenancy-and-tenant-isolation");
    expect(mtRes?.status()).toBe(200);
    await expect(page.getByText("Multi-tenancy and Tenant Isolation").first()).toBeVisible();
    await page.getByRole("button", { name: /Test Cross-Tenant BOLA Read/i }).click();
    await page.getByRole("button", { name: /Tenant A: 250 RPS/i }).click();
    await page.getByRole("button", { name: /DB Row-Level Security \(RLS\)/i }).click();
    await page.getByRole("button", { name: /Per-Tenant Quota \+ Bulkhead/i }).click();
    await expect(
      page.getByText(/Challenge Complete: Cross-Tenant Authorization & Noisy-Neighbor Isolation Verified/i),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
