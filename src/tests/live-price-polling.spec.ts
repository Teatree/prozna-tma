import { test, expect } from "@playwright/test";

/**
 * TASK-6: Verify live price polling for collapsed markets.
 * Navigates to a multi-market event and verifies:
 * 1. Batch price API is called
 * 2. Collapsed market buttons show updating prices
 * 3. Network requests are efficient (batched, not per-market)
 */

const EVENT_SLUG = "cs2-mouz-prv-2026-02-14";
const FALLBACK_SLUG = "us-strikes-iran-by";

test.describe("Live price polling for collapsed markets", () => {
  test("batch-prices API is called and prices update", async ({ page }) => {
    // Track batch-prices API calls
    const batchPriceCalls: { url: string; body: string }[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/polymarket/batch-prices")) {
        batchPriceCalls.push({
          url: req.url(),
          body: req.postData() || "",
        });
      }
    });

    // Navigate to event
    let response = await page.goto(`/events/${EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    if (!response || response.status() >= 400) {
      response = await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    // Wait for market elements to load
    await page.waitForSelector("svg.lucide-chevron-down", { timeout: 15000 });

    // Wait for at least one batch-prices call (initial fetch)
    await page.waitForTimeout(3000);
    expect(batchPriceCalls.length).toBeGreaterThanOrEqual(1);

    // Verify the request contains token IDs
    const firstCall = batchPriceCalls[0];
    const body = JSON.parse(firstCall.body);
    expect(body.tokenIds).toBeDefined();
    expect(body.tokenIds.length).toBeGreaterThan(0);

    // Wait for polling interval to fire (8 seconds + buffer)
    await page.waitForTimeout(10000);

    // Should have at least 2 calls (initial + 1 poll)
    expect(batchPriceCalls.length).toBeGreaterThanOrEqual(2);

    // Take screenshot
    await page.screenshot({
      path: ".agent/screenshots/TASK-6-1.png",
      fullPage: false,
    });
  });

  test("collapsed market buttons display prices from polled data", async ({ page }) => {
    const response = await page.goto(`/events/${EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    if (!response || response.status() >= 400) {
      await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    // Wait for markets to load
    await page.waitForSelector("svg.lucide-chevron-down", { timeout: 15000 });

    // Wait for batch prices to load
    await page.waitForTimeout(4000);

    // Find market buttons with price text (e.g. "Yes 53¢" or "Team 53¢")
    // Market buttons have min-w-[140px] and contain text ending in ¢
    const priceButtons = await page.$$eval(
      "button[class*='min-w-']",
      (buttons) =>
        buttons
          .filter((b) => b.textContent?.includes("¢"))
          .map((b) => b.textContent?.trim() || "")
    );

    // Should have price buttons visible
    expect(priceButtons.length).toBeGreaterThan(0);

    // Verify prices are numeric (format: "OutcomeName XX¢" or "OutcomeName XX.X¢")
    for (const btnText of priceButtons) {
      const match = btnText.match(/(\d+\.?\d*)¢/);
      expect(match).toBeTruthy();
      const price = parseFloat(match![1]);
      expect(price).toBeGreaterThanOrEqual(0);
      expect(price).toBeLessThanOrEqual(100);
    }

    // Take screenshot
    await page.screenshot({
      path: ".agent/screenshots/TASK-6-2.png",
      fullPage: false,
    });
  });

  test("no excessive network requests (batched, not per-market)", async ({ page }) => {
    // Track all API calls
    const apiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/polymarket/")) {
        apiCalls.push(req.url());
      }
    });

    const response = await page.goto(`/events/${EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    if (!response || response.status() >= 400) {
      await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    await page.waitForSelector("svg.lucide-chevron-down", { timeout: 15000 });

    // Wait 15 seconds to accumulate polling calls
    await page.waitForTimeout(15000);

    // Count batch-prices calls
    const batchCalls = apiCalls.filter((u) => u.includes("batch-prices"));

    // Should have a reasonable number of batch calls (1-3 in 15s at 8s interval)
    expect(batchCalls.length).toBeGreaterThanOrEqual(1);
    expect(batchCalls.length).toBeLessThanOrEqual(4);

    // No individual per-market price endpoint calls
    const individualPriceCalls = apiCalls.filter(
      (u) => u.includes("/prices") && !u.includes("batch-prices") && !u.includes("prices-history")
    );
    expect(individualPriceCalls.length).toBe(0);
  });
});
