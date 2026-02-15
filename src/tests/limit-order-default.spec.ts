import { test, expect } from "@playwright/test";

/**
 * TASK-10: Verify Limit Order defaults to Shares input mode.
 * When switching from Market to Limit, the input should show "Shares" not "Amount".
 */

const EVENT_SLUG = "cs2-mouz-prv-2026-02-14";
const FALLBACK_SLUG = "us-strikes-iran-by";

test.describe("TASK-10: Limit Order defaults to Shares", () => {
  test("switching to Limit order shows Shares mode by default", async ({ page }) => {
    // Navigate to a market event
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

    // Wait for page to fully render
    await page.waitForTimeout(5000);

    // The trading interface is on the right side.
    // In Market mode, the amount toggle button shows "Amount".
    // Verify "Amount" is visible initially (Market order default)
    const amountButton = page.getByRole("button", { name: "Amount" });
    await expect(amountButton).toBeVisible({ timeout: 5000 });

    // Click the first order type dropdown trigger (data-slot="select-trigger")
    // There may be multiple on the page (sidebar + expanded market)
    const selectTrigger = page.locator('[data-slot="select-trigger"]').filter({ hasText: /market/i }).first();
    await expect(selectTrigger).toBeVisible({ timeout: 5000 });
    await selectTrigger.click();
    await page.waitForTimeout(500);

    // Click the "Limit" option in the dropdown
    const limitItem = page.locator('[data-slot="select-item"]').filter({ hasText: /Limit/i });
    await limitItem.click();
    await page.waitForTimeout(500);

    // After switching to Limit, the toggle should display "Shares" (not "Amount")
    const sharesLabel = page.getByRole("button", { name: "Shares" });
    await expect(sharesLabel).toBeVisible({ timeout: 3000 });

    // Take screenshot showing Limit mode with Shares default
    await page.screenshot({ path: ".agent/screenshots/TASK-10-1.png", fullPage: false });
  });
});
