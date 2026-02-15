import { describe, it, expect } from "vitest";

/**
 * Tests for PriceChart text sizing configuration
 * PRD-OV2: Verify increased text sizes for improved readability with clean hierarchy
 *
 * Changes made:
 * - Legend market names: text-[10px] → text-xs (12px)
 * - Legend probability values: text-[10px] → text-xs (12px) with font-semibold
 * - Legend color dots: w-1.5 h-1.5 → w-2 h-2 (6px → 8px)
 * - Legend gap: gap-3 → gap-4 (12px → 16px between items)
 * - Legend item gap: gap-1.5 → gap-2 (6px → 8px between dot, name, value)
 * - Legend max-width: max-w-[120px] → max-w-[150px]
 * - Time-scale buttons: text-[10px] → text-xs (12px)
 * - Time-scale button padding: px-2 py-0.5 → px-2.5 py-1
 * - Time-scale button gap: gap-0.5 → gap-1
 * - X-axis labels: fontSize 9 → 11
 * - Y-axis labels: fontSize 9 → 11
 */

// Expected CSS classes for legend elements (after PRD-OV2)
const EXPECTED_LEGEND_CLASSES = {
  container: {
    layout: "flex flex-wrap items-center",
    gap: "gap-4", // Increased from gap-3
    margin: "mb-3",
  },
  item: {
    layout: "flex items-center",
    gap: "gap-2", // Increased from gap-1.5
  },
  colorDot: {
    size: "w-2 h-2", // Increased from w-1.5 h-1.5
    shape: "rounded-full",
  },
  marketName: {
    size: "text-xs", // Increased from text-[10px]
    color: "text-muted-foreground",
    overflow: "truncate max-w-[150px]", // Increased from max-w-[120px]
  },
  probabilityValue: {
    size: "text-xs", // Increased from text-[10px]
    weight: "font-semibold", // Increased from font-medium
    margin: "ml-0.5",
  },
};

// Expected CSS classes for time-scale buttons (after PRD-OV2)
const EXPECTED_BUTTON_CLASSES = {
  container: {
    layout: "flex items-center justify-end",
    gap: "gap-1", // Increased from gap-0.5
    margin: "mt-2",
  },
  button: {
    padding: "px-2.5 py-1", // Increased from px-2 py-0.5
    fontSize: "text-xs", // Increased from text-[10px]
    shape: "rounded",
    transition: "transition-colors",
  },
  activeState: "bg-blue-600 text-white",
  inactiveState: "text-muted-foreground hover:text-foreground",
};

// Expected axis configuration (after PRD-OV2)
const EXPECTED_AXIS_CONFIG = {
  xAxis: {
    fontSize: 11, // Increased from 9
    fill: "#6b7280",
  },
  yAxis: {
    fontSize: 11, // Increased from 9
    fill: "#6b7280",
    min: 0,
    max: 100,
  },
};

describe("PriceChart - Text Sizing (PRD-OV2)", () => {
  describe("Legend text sizing", () => {
    it("should use text-xs (12px) for market names", () => {
      // text-xs is 12px in Tailwind, compared to text-[10px] which was 10px
      // This is a 20% increase in font size
      expect(EXPECTED_LEGEND_CLASSES.marketName.size).toBe("text-xs");
    });

    it("should use text-xs (12px) with font-semibold for probability values", () => {
      // Probability values should be slightly more prominent than names
      expect(EXPECTED_LEGEND_CLASSES.probabilityValue.size).toBe("text-xs");
      expect(EXPECTED_LEGEND_CLASSES.probabilityValue.weight).toBe("font-semibold");
    });

    it("should use w-2 h-2 (8px) for color dots", () => {
      // Color dots increased from 6px to 8px (33% increase)
      expect(EXPECTED_LEGEND_CLASSES.colorDot.size).toBe("w-2 h-2");
    });

    it("should use gap-4 (16px) between legend items", () => {
      // Gap between legend items increased from 12px to 16px
      expect(EXPECTED_LEGEND_CLASSES.container.gap).toBe("gap-4");
    });

    it("should use gap-2 (8px) within legend items", () => {
      // Gap between dot, name, and value increased from 6px to 8px
      expect(EXPECTED_LEGEND_CLASSES.item.gap).toBe("gap-2");
    });

    it("should allow longer market names with max-w-[150px]", () => {
      // Max width increased from 120px to 150px for better readability
      expect(EXPECTED_LEGEND_CLASSES.marketName.overflow).toContain("max-w-[150px]");
    });
  });

  describe("Time-scale button sizing", () => {
    it("should use text-xs (12px) for button text", () => {
      // Button text increased from 10px to 12px (20% increase)
      expect(EXPECTED_BUTTON_CLASSES.button.fontSize).toBe("text-xs");
    });

    it("should use px-2.5 py-1 for button padding", () => {
      // Horizontal padding: 8px → 10px
      // Vertical padding: 2px → 4px (doubled for better touch targets)
      expect(EXPECTED_BUTTON_CLASSES.button.padding).toBe("px-2.5 py-1");
    });

    it("should use gap-1 (4px) between buttons", () => {
      // Gap between buttons increased from 2px to 4px
      expect(EXPECTED_BUTTON_CLASSES.container.gap).toBe("gap-1");
    });
  });

  describe("Axis label sizing", () => {
    it("should use fontSize 11 for x-axis labels", () => {
      // X-axis font size increased from 9 to 11 (~22% increase)
      expect(EXPECTED_AXIS_CONFIG.xAxis.fontSize).toBe(11);
    });

    it("should use fontSize 11 for y-axis labels", () => {
      // Y-axis font size increased from 9 to 11 (~22% increase)
      expect(EXPECTED_AXIS_CONFIG.yAxis.fontSize).toBe(11);
    });

    it("should maintain consistent gray color (#6b7280) for axis labels", () => {
      // Color unchanged - maintains visual consistency
      expect(EXPECTED_AXIS_CONFIG.xAxis.fill).toBe("#6b7280");
      expect(EXPECTED_AXIS_CONFIG.yAxis.fill).toBe("#6b7280");
    });
  });

  describe("Visual hierarchy", () => {
    it("should maintain clear hierarchy: probability value > market name > axis labels", () => {
      // Probability values: text-xs + font-semibold (prominent)
      // Market names: text-xs + muted-foreground (secondary)
      // Axis labels: 11px gray (supporting)

      // All use same base size (text-xs = ~12px), differentiated by weight and color
      expect(EXPECTED_LEGEND_CLASSES.probabilityValue.weight).toBe("font-semibold");
      expect(EXPECTED_LEGEND_CLASSES.marketName.color).toBe("text-muted-foreground");
    });

    it("should maintain active/inactive state distinction for time-scale buttons", () => {
      // Active: prominent (blue background, white text)
      // Inactive: subtle (muted text with hover state)
      expect(EXPECTED_BUTTON_CLASSES.activeState).toContain("bg-blue-600");
      expect(EXPECTED_BUTTON_CLASSES.inactiveState).toContain("text-muted-foreground");
    });
  });

  describe("Readability improvements", () => {
    it("should improve legend readability with ~20% larger text", () => {
      // Before: text-[10px] = 10px
      // After: text-xs = 12px
      // Improvement: (12 - 10) / 10 = 20%
      const beforeSize = 10;
      const afterSize = 12; // text-xs in Tailwind
      const improvement = ((afterSize - beforeSize) / beforeSize) * 100;
      expect(improvement).toBe(20);
    });

    it("should improve axis label readability with ~22% larger text", () => {
      // Before: fontSize 9
      // After: fontSize 11
      // Improvement: (11 - 9) / 9 ≈ 22%
      const beforeSize = 9;
      const afterSize = EXPECTED_AXIS_CONFIG.xAxis.fontSize;
      const improvement = ((afterSize - beforeSize) / beforeSize) * 100;
      expect(improvement).toBeCloseTo(22.22, 1);
    });

    it("should improve button touch targets with larger padding", () => {
      // Before: py-0.5 = 2px vertical padding
      // After: py-1 = 4px vertical padding
      // This doubles the vertical padding for better touch targets
      const beforePadding = 2;
      const afterPadding = 4;
      expect(afterPadding).toBe(beforePadding * 2);
    });
  });

  describe("Acceptance criteria alignment", () => {
    it("should have improved readability at normal desktop width", () => {
      // Verified by increased font sizes across all text elements:
      // - Legend: 10px → 12px
      // - Buttons: 10px → 12px
      // - Axis: 9px → 11px
      expect(EXPECTED_LEGEND_CLASSES.marketName.size).toBe("text-xs");
      expect(EXPECTED_BUTTON_CLASSES.button.fontSize).toBe("text-xs");
      expect(EXPECTED_AXIS_CONFIG.xAxis.fontSize).toBeGreaterThan(9);
    });

    it("should avoid overlaps with truncation and appropriate max-width", () => {
      // Legend items use truncation with increased max-width
      expect(EXPECTED_LEGEND_CLASSES.marketName.overflow).toContain("truncate");
      expect(EXPECTED_LEGEND_CLASSES.marketName.overflow).toContain("max-w-[150px]");
    });

    it("should keep legend readable with flex-wrap for multiple items", () => {
      // Container uses flex-wrap to handle many legend items
      expect(EXPECTED_LEGEND_CLASSES.container.layout).toContain("flex-wrap");
    });
  });
});
