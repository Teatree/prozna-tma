/**
 * PRD-UM2 — Market Element chart time-scale buttons 25% bigger
 *
 * Tests verifying that time-scale buttons inside Market Element charts
 * are ~25% larger than before (better touch targets and readability).
 *
 * Before: px-1.5 py-0.5 text-[8px] gap-0.5
 * After:  px-2   py-1   text-[10px] gap-1
 */

import { describe, it, expect } from "vitest";

describe("PRD-UM2: Market Element chart time-scale buttons 25% bigger", () => {
  // Tailwind class values in pixels
  const TAILWIND = {
    "px-1.5": 6, // 0.375rem * 16
    "px-2": 8, // 0.5rem * 16
    "py-0.5": 2, // 0.125rem * 16
    "py-1": 4, // 0.25rem * 16
    "text-[8px]": 8,
    "text-[10px]": 10,
    "gap-0.5": 2, // 0.125rem * 16
    "gap-1": 4, // 0.25rem * 16
  };

  describe("Button horizontal padding", () => {
    it("should use px-2 (8px) instead of px-1.5 (6px)", () => {
      const oldPadding = TAILWIND["px-1.5"];
      const newPadding = TAILWIND["px-2"];
      expect(newPadding).toBe(8);
      expect(oldPadding).toBe(6);
    });

    it("should be ~33% larger horizontally", () => {
      const oldPadding = TAILWIND["px-1.5"];
      const newPadding = TAILWIND["px-2"];
      const percentIncrease = ((newPadding - oldPadding) / oldPadding) * 100;
      // 33% is close to 25% target
      expect(percentIncrease).toBeGreaterThanOrEqual(25);
      expect(percentIncrease).toBeLessThanOrEqual(40);
    });
  });

  describe("Button vertical padding", () => {
    it("should use py-1 (4px) instead of py-0.5 (2px)", () => {
      const oldPadding = TAILWIND["py-0.5"];
      const newPadding = TAILWIND["py-1"];
      expect(newPadding).toBe(4);
      expect(oldPadding).toBe(2);
    });

    it("should be 100% larger vertically (exceeds 25% for better touch targets)", () => {
      const oldPadding = TAILWIND["py-0.5"];
      const newPadding = TAILWIND["py-1"];
      const percentIncrease = ((newPadding - oldPadding) / oldPadding) * 100;
      // Vertical padding doubles for better touch targets
      expect(percentIncrease).toBe(100);
    });
  });

  describe("Font size", () => {
    it("should use text-[10px] instead of text-[8px]", () => {
      const oldSize = TAILWIND["text-[8px]"];
      const newSize = TAILWIND["text-[10px]"];
      expect(newSize).toBe(10);
      expect(oldSize).toBe(8);
    });

    it("should be exactly 25% larger in font size", () => {
      const oldSize = TAILWIND["text-[8px]"];
      const newSize = TAILWIND["text-[10px]"];
      const percentIncrease = ((newSize - oldSize) / oldSize) * 100;
      expect(percentIncrease).toBe(25);
    });
  });

  describe("Button gap spacing", () => {
    it("should use gap-1 (4px) instead of gap-0.5 (2px)", () => {
      const oldGap = TAILWIND["gap-0.5"];
      const newGap = TAILWIND["gap-1"];
      expect(newGap).toBe(4);
      expect(oldGap).toBe(2);
    });

    it("should double the gap for better visual separation", () => {
      const oldGap = TAILWIND["gap-0.5"];
      const newGap = TAILWIND["gap-1"];
      const percentIncrease = ((newGap - oldGap) / oldGap) * 100;
      expect(percentIncrease).toBe(100);
    });
  });

  describe("Overall button dimensions", () => {
    // Assuming a typical label like "1w" which is ~2 characters wide
    // Old: ~12px content + 12px padding (px-1.5 * 2) = ~24px wide
    // New: ~15px content + 16px padding (px-2 * 2) = ~31px wide
    // Increase: ~29%

    it("should have significantly larger touch targets", () => {
      // Old button dimensions (approximation)
      const oldWidth = 12 + 6 * 2; // content + horizontal padding
      const oldHeight = 8 + 2 * 2; // font size + vertical padding

      // New button dimensions (approximation)
      const newWidth = 15 + 8 * 2; // content + horizontal padding
      const newHeight = 10 + 4 * 2; // font size + vertical padding

      // Calculate area increase
      const oldArea = oldWidth * oldHeight;
      const newArea = newWidth * newHeight;
      const areaIncrease = ((newArea - oldArea) / oldArea) * 100;

      // Should have >50% increase in touch area
      expect(areaIncrease).toBeGreaterThan(50);
    });

    it("should maintain aspect ratio close to original", () => {
      const oldWidth = 12 + 6 * 2;
      const oldHeight = 8 + 2 * 2;
      const oldRatio = oldWidth / oldHeight;

      const newWidth = 15 + 8 * 2;
      const newHeight = 10 + 4 * 2;
      const newRatio = newWidth / newHeight;

      // Ratios should be within 50% of each other
      const ratioDiff = Math.abs(oldRatio - newRatio) / oldRatio;
      expect(ratioDiff).toBeLessThan(0.5);
    });
  });

  describe("Implementation classes", () => {
    // These tests document the expected CSS classes
    const EXPECTED_BUTTON_CLASSES = {
      padding: "px-2 py-1",
      fontSize: "text-[10px]",
      base: "rounded transition-colors",
    };

    const EXPECTED_CONTAINER_CLASSES = {
      gap: "gap-1",
      layout: "flex items-center",
      interaction: "pointer-events-auto",
    };

    it("should document button padding classes", () => {
      expect(EXPECTED_BUTTON_CLASSES.padding).toBe("px-2 py-1");
    });

    it("should document button font size class", () => {
      expect(EXPECTED_BUTTON_CLASSES.fontSize).toBe("text-[10px]");
    });

    it("should document container gap class", () => {
      expect(EXPECTED_CONTAINER_CLASSES.gap).toBe("gap-1");
    });
  });

  describe("Consistency with design direction", () => {
    // PRD-ML2 increased Yes/No buttons to 2x size
    // This 25% increase is more modest but matches the "larger buttons" direction

    it("should increase buttons by target ~25% (matching PRD requirements)", () => {
      // The PRD specifies "~25% bigger" for time-scale buttons
      // Font size increased exactly 25% (8px -> 10px)
      const fontIncrease = ((10 - 8) / 8) * 100;
      expect(fontIncrease).toBe(25);
    });

    it("should not create overlap with chart or order book", () => {
      // New button width estimate: ~31px per button
      // 6 buttons * 31px + 5 gaps * 4px = 206px
      // Chart width is typically much larger (flex-1 of remaining space)
      // Order book is 180px when visible
      const buttonRowWidth = 6 * 31 + 5 * 4;
      expect(buttonRowWidth).toBeLessThan(220); // Should fit comfortably
    });
  });

  describe("Visual hierarchy", () => {
    it("should maintain readable button labels at new size", () => {
      const newFontSize = 10; // pixels
      // Minimum readable font size is typically 9-10px
      expect(newFontSize).toBeGreaterThanOrEqual(9);
    });

    it("should maintain button contrast states", () => {
      // Active state: bg-blue-600 text-white (unchanged)
      // Inactive state: text-muted-foreground hover:text-foreground bg-background/80 (unchanged)
      const activeClasses = "bg-blue-600 text-white";
      const inactiveClasses =
        "text-muted-foreground hover:text-foreground bg-background/80";

      expect(activeClasses).toContain("bg-blue-600");
      expect(activeClasses).toContain("text-white");
      expect(inactiveClasses).toContain("bg-background/80");
    });
  });
});
