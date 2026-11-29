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

test.describe("Phase 04 Live DES + 3D Lab Workspace", () => {
  test("runs load-balancer-tail-latency with live DES telemetry, fault injection, request trace, and accessible viewport modes", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const response = await page.goto("/labs/load-balancer-tail-latency");
    expect(response?.status()).toBe(200);

    // 1. Configure routing algorithm = least_connections and 900 (Overload) traffic preset
    const strategySelect = page.getByLabel("Load Balancing Algorithm");
    await strategySelect.selectOption("least_connections");
    await expect(strategySelect).toHaveValue("least_connections");

    await page.getByRole("button", { name: "900 (Overload)" }).click();
    await expect(page.getByText("900 RPS")).toBeVisible();

    // 2. Run simulation and verify live telemetry (In RPS, OK / Total, p95) updates with non-zero counts
    await page.getByRole("button", { name: "Play simulation" }).click();

    const inRpsValue = page
      .getByText("In RPS", { exact: true })
      .locator("..")
      .locator("div");
    const okTotalValue = page
      .getByText("OK / Total", { exact: true })
      .locator("..")
      .locator("div");
    const p95Value = page
      .getByText("p95", { exact: true })
      .locator("..")
      .locator("div");

    await expect(okTotalValue).toHaveText(/^[1-9]\d*\/[1-9]\d*$/);
    await expect(inRpsValue).toHaveText(/^[1-9]\d*\.\d$/);
    await expect(p95Value).toHaveText(/^(?:[1-9]\d*\.\d|0\.[1-9])ms$/);

    await page.getByRole("button", { name: "Pause simulation" }).click();

    // 3. Toggle api-1 UP -> OFF -> UP
    const api1UpButton = page.getByRole("button", { name: "api-1: UP" });
    await expect(api1UpButton).toBeVisible();
    await api1UpButton.click();

    const api1OffButton = page.getByRole("button", { name: "api-1: OFF" });
    await expect(api1OffButton).toBeVisible();
    await api1OffButton.click();

    await expect(page.getByRole("button", { name: "api-1: UP" })).toBeVisible();

    // 4. Open Requests tab and verify Request Lifecycle Trace renders simulated entries
    await page.getByRole("tab", { name: /Requests/i }).click();
    await expect(
      page.getByRole("heading", { name: "Request Lifecycle Trace" }),
    ).toBeVisible();

    const requestsPanel = page.getByRole("tabpanel", { name: /Requests/i });
    await expect(requestsPanel).toContainText(
      /REQUEST_(CREATED|ROUTED|QUEUED|STARTED|SUCCEEDED|FAILED|REJECTED)/,
    );

    // 5. Switch viewport modes: Text -> 2D -> back to 3D (if WebGL enabled) or safe 2D fallback
    const viewportModeGroup = page.getByRole("group", {
      name: "Viewport Display Mode",
    });

    await viewportModeGroup.getByRole("button", { name: "Text" }).click();
    await expect(
      page.getByText("Structured Topology State (Non-WebGL Accessible View)"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Network Links & In-Flight Traffic" }),
    ).toBeVisible();
    const textInspector = page.getByLabel("Textual Topology Inspector View");
    await expect(textInspector).toContainText("Traffic Generator");
    await expect(textInspector).toContainText("L7 Load Balancer");
    await expect(textInspector).toContainText("API Node A");
    await expect(textInspector).toContainText("client-edge");
    await expect(textInspector).toContainText("lb-primary");

    await viewportModeGroup.getByRole("button", { name: "2D" }).click();
    await expect(
      page.getByLabel("Interactive Topology 2D Schematic"),
    ).toBeVisible();

    const mode3dButton = viewportModeGroup.getByRole("button", { name: "3D" });
    if (await mode3dButton.isEnabled()) {
      await mode3dButton.click();
      await expect(
        page.getByLabel("Interactive Topology 2D Schematic"),
      ).toBeHidden();
    } else {
      await expect(page.getByText("WebGL Fallback")).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
