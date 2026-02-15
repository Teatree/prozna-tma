import { test, expect } from "@playwright/test";

/**
 * TASK-7: Verify clicking market outcome buttons does not swap prices.
 * Tests that button prices remain stable when selecting different outcomes.
 */

const EVENT_SLUG = "cs2-mouz-prv-2026-02-14";
const FALLBACK_SLUG = "us-strikes-iran-by";

test.describe("Price swap bug fix", () => {
  test("clicking outcome buttons does not change displayed prices", async ({ page }) => {
    // Navigate to event with named outcomes
    let response = await page.goto(`/events/${EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    if (!response || response.status() !== 200) {
      response = await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    // Wait for market buttons to render
    await page.waitForTimeout(3000);

    // Find all market outcome buttons (they contain a price ending with ¢)
    const buttons = page.locator("button").filter({ hasText: /\d+¢/ });
    const buttonCount = await buttons.count();
    expect(buttonCount).toBeGreaterThanOrEqual(2);

    // Get the first two buttons (Yes/No pair for first market)
    const yesButton = buttons.nth(0);
    const noButton = buttons.nth(1);

    // Record initial prices
    const initialYesText = await yesButton.textContent();
    const initialNoText = await noButton.textContent();
    expect(initialYesText).toBeTruthy();
    expect(initialNoText).toBeTruthy();

    // Extract price values
    const yesPriceMatch = initialYesText!.match(/(\d+\.?\d*)¢/);
    const noPriceMatch = initialNoText!.match(/(\d+\.?\d*)¢/);
    expect(yesPriceMatch).toBeTruthy();
    expect(noPriceMatch).toBeTruthy();
    const initialYesPrice = parseFloat(yesPriceMatch![1]);
    const initialNoPrice = parseFloat(noPriceMatch![1]);

    // Click the No button
    await noButton.click();
    await page.waitForTimeout(500);

    // Prices should NOT have swapped
    const afterClickYesText = await yesButton.textContent();
    const afterClickNoText = await noButton.textContent();
    const afterYesPriceMatch = afterClickYesText!.match(/(\d+\.?\d*)¢/);
    const afterNoPriceMatch = afterClickNoText!.match(/(\d+\.?\d*)¢/);
    const afterYesPrice = parseFloat(afterYesPriceMatch![1]);
    const afterNoPrice = parseFloat(afterNoPriceMatch![1]);

    // Prices should be the same (within 2¢ tolerance for live updates)
    expect(Math.abs(afterYesPrice - initialYesPrice)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterNoPrice - initialNoPrice)).toBeLessThanOrEqual(2);

    // Prices should NOT have swapped (yes ≠ old no, no ≠ old yes)
    // Only check if prices were different to begin with
    if (Math.abs(initialYesPrice - initialNoPrice) > 3) {
      expect(Math.abs(afterYesPrice - initialNoPrice)).toBeGreaterThan(2);
      expect(Math.abs(afterNoPrice - initialYesPrice)).toBeGreaterThan(2);
    }
  });

  test("clicking Yes then No rapidly does not cause price flicker", async ({ page }) => {
    let response = await page.goto(`/events/${EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    if (!response || response.status() !== 200) {
      response = await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    await page.waitForTimeout(3000);

    const buttons = page.locator("button").filter({ hasText: /\d+¢/ });
    const yesButton = buttons.nth(0);
    const noButton = buttons.nth(1);

    // Record initial prices
    const initialYesText = await yesButton.textContent();
    const initialNoText = await noButton.textContent();

    // Click rapidly: Yes → No → Yes → No
    await yesButton.click();
    await page.waitForTimeout(100);
    await noButton.click();
    await page.waitForTimeout(100);
    await yesButton.click();
    await page.waitForTimeout(100);
    await noButton.click();
    await page.waitForTimeout(500);

    // After rapid clicking, prices should still be close to initial
    const finalYesText = await yesButton.textContent();
    const finalNoText = await noButton.textContent();

    const initialYesPrice = parseFloat(initialYesText!.match(/(\d+\.?\d*)¢/)![1]);
    const initialNoPrice = parseFloat(initialNoText!.match(/(\d+\.?\d*)¢/)![1]);
    const finalYesPrice = parseFloat(finalYesText!.match(/(\d+\.?\d*)¢/)![1]);
    const finalNoPrice = parseFloat(finalNoText!.match(/(\d+\.?\d*)¢/)![1]);

    // Within 2¢ tolerance
    expect(Math.abs(finalYesPrice - initialYesPrice)).toBeLessThanOrEqual(2);
    expect(Math.abs(finalNoPrice - initialNoPrice)).toBeLessThanOrEqual(2);
  });
});
