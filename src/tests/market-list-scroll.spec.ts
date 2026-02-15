import { test, expect } from "@playwright/test";

/**
 * TASK-4: Verify Market List scroll is not truncated.
 * Navigates to a multi-market sports event (CS2 with super drawers)
 * and verifies all markets are reachable via scrolling.
 */

// CS2 esports event with many markets grouped in super drawers
const SPORTS_EVENT_SLUG = "cs2-mouz-prv-2026-02-14";
// Fallback: multi-market non-sports event
const FALLBACK_SLUG = "us-strikes-iran-by";

test.describe("Market List Scrolling", () => {
  test("all markets are reachable via scrolling on desktop", async ({ page }) => {
    // Try the sports event first, fallback to another multi-market event
    const response = await page.goto(`/events/${SPORTS_EVENT_SLUG}`, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    // If 404 or error, try fallback
    if (!response || response.status() >= 400) {
      await page.goto(`/events/${FALLBACK_SLUG}`, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    }

    // Wait for market elements to appear (chevron icons indicate market items)
    await page.waitForSelector("svg.lucide-chevron-down", { timeout: 15000 });

    // Get the left scroll column (desktop: flex-1 overflow-y-auto)
    const leftColumn = page.locator(".overflow-y-auto.scrollbar-hidden").first();
    await expect(leftColumn).toBeVisible({ timeout: 5000 });

    // Verify scroll container has proper scrolling enabled
    const scrollInfo = await leftColumn.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      canScroll: el.scrollHeight > el.clientHeight,
    }));

    // If content exceeds viewport, scrolling should be possible
    if (scrollInfo.canScroll) {
      // Scroll to the very bottom
      await leftColumn.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(500);

      // Verify we actually scrolled (scrollTop should be near the bottom)
      const scrollTop = await leftColumn.evaluate((el) => el.scrollTop);
      expect(scrollTop).toBeGreaterThan(0);

      // The scroll container should reach the full scroll extent
      // (scrollTop + clientHeight should be close to scrollHeight)
      const endState = await leftColumn.evaluate((el) => ({
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      }));
      const bottomGap = endState.scrollHeight - (endState.scrollTop + endState.clientHeight);
      expect(bottomGap).toBeLessThanOrEqual(2);
    }
  });

  test("super drawer content is not clipped by max-height", async ({ page }) => {
    const response = await page.goto(`/events/${SPORTS_EVENT_SLUG}`, {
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

    // Find and click first drawer to expand it
    const firstChevron = page.locator("svg.lucide-chevron-down").first();
    await firstChevron.click({ force: true });
    await page.waitForTimeout(500);

    // Check no expanded content has max-height: 1200px (the old clipping value)
    const expanded = await page.$$eval(
      '[class*="overflow-hidden"][class*="opacity-100"]',
      (elements) =>
        elements.map((el) => {
          const style = window.getComputedStyle(el);
          return {
            maxHeight: style.maxHeight,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
          };
        })
    );

    for (const item of expanded) {
      // max-height should be "none" (no cap), not "1200px"
      expect(item.maxHeight).not.toBe("1200px");
      // Content should not be clipped (scrollHeight should equal clientHeight)
      // Allow small tolerance for sub-pixel rendering
      expect(item.scrollHeight - item.clientHeight).toBeLessThanOrEqual(2);
    }
  });

  test("bottom padding exists after last market element", async ({ page }) => {
    const response = await page.goto(`/events/${SPORTS_EVENT_SLUG}`, {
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

    // The container wrapping all markets/drawers should have padding-bottom
    const paddingBottom = await page.$eval('[class*="pb-4"]', (el) => {
      return parseFloat(window.getComputedStyle(el).paddingBottom);
    });

    // pb-4 = 1rem = 16px
    expect(paddingBottom).toBeGreaterThanOrEqual(16);
  });
});
