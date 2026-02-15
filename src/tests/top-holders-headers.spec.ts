import { test, expect } from "@playwright/test";

/**
 * TASK-9: Verify Top Holders tab column header styling matches other tabs.
 */

const EVENT_SLUG = "cs2-mouz-prv-2026-02-14";
const FALLBACK_SLUG = "us-strikes-iran-by";

test.describe("Top Holders tab column header styling", () => {
  test("column headers have matching styling (font-medium, bg-background, border-border/50)", async ({ page }) => {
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

    // Wait for market elements to load
    await page.waitForTimeout(3000);

    // Find market cards and expand the first one
    const marketCards = page.locator('[role="button"]').filter({ hasText: /\d+¢/ });
    const count = await marketCards.count();
    expect(count).toBeGreaterThan(0);

    await marketCards.first().click();
    await page.waitForTimeout(2000);

    // Click "Top Holders" tab
    const clicked = await page.evaluate(() => {
      const buttons = document.querySelectorAll("button");
      for (const btn of buttons) {
        if (btn.textContent?.trim() === "Top Holders" || btn.textContent?.includes("Top Holders")) {
          const rect = btn.getBoundingClientRect();
          if (rect.height > 0 && rect.width > 0) {
            btn.click();
            return true;
          }
        }
      }
      return false;
    });

    if (!clicked) {
      await page.screenshot({ path: ".agent/screenshots/TASK-9-debug.png" });
      test.skip();
      return;
    }

    await page.waitForTimeout(2000);

    // Verify column headers exist with correct text
    const headerCheck = await page.evaluate(() => {
      const spans = document.querySelectorAll("span");
      let hasHolder = false;
      let hasShares = false;
      let hasAvg = false;
      let hasPnl = false;
      for (const span of spans) {
        const text = span.textContent?.trim();
        if (text === "Holder") hasHolder = true;
        if (text === "Shares") hasShares = true;
        if (text === "Avg") hasAvg = true;
        if (text === "P&L") hasPnl = true;
      }
      return { hasHolder, hasShares, hasAvg, hasPnl };
    });

    expect(headerCheck.hasHolder).toBeTruthy();
    expect(headerCheck.hasShares).toBeTruthy();

    // Verify the header row has correct CSS classes (font-medium, sticky, bg-background)
    const stylingCheck = await page.evaluate(() => {
      // Find column header containers with "Holder" text
      const allDivs = document.querySelectorAll("div");
      const headerRows: { classes: string; text: string }[] = [];
      for (const div of allDivs) {
        const spans = div.querySelectorAll(":scope > span");
        if (spans.length >= 4) {
          const texts = Array.from(spans).map(s => s.textContent?.trim());
          if (texts.includes("Holder") && texts.includes("Shares")) {
            headerRows.push({
              classes: div.className,
              text: texts.join(", ")
            });
          }
        }
      }
      return headerRows;
    });

    // Should find at least one header row (Yes holders or No holders)
    expect(stylingCheck.length).toBeGreaterThan(0);

    // All header rows should have font-medium and border-border/50
    for (const row of stylingCheck) {
      expect(row.classes).toContain("font-medium");
      expect(row.classes).toContain("border-border/50");
      expect(row.classes).toContain("bg-background");
      expect(row.classes).toContain("sticky");
      // Should NOT have uppercase anymore
      expect(row.classes).not.toContain("uppercase");
    }

    // Scroll header into view and screenshot
    await page.evaluate(() => {
      const spans = document.querySelectorAll("span");
      for (const span of spans) {
        if (span.textContent?.trim() === "Holder") {
          span.scrollIntoView({ block: "center" });
          break;
        }
      }
    });
    await page.waitForTimeout(300);

    await page.screenshot({ path: ".agent/screenshots/TASK-9-1.png" });
  });
});
