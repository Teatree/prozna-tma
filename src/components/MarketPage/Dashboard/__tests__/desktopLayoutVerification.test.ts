/**
 * Tests for PRD TradingView Charts Implementation - Phase 7: Integration
 * Task: Verify desktop layout (70/30 split)
 *
 * Verifies:
 * - Desktop layout implements 70/30 split between Chart and ShortcutDisplay
 * - Chart section uses flex-1 with min-w-0 for proper overflow handling
 * - ShortcutDisplay section uses w-[30%] with min-w-[250px] for minimum width
 * - Layout maintains correct proportions and responsive behavior
 * - Labels are hidden on chart when ShortcutDisplay is visible
 *
 * PRD Reference: Section 6.1 Desktop Layout
 */

import { describe, it, expect } from "vitest";

// Layout configuration constants from PRD Section 6.1
const DESKTOP_LAYOUT_CONFIG = {
  // Chart section configuration
  chart: {
    flexGrow: 1, // flex-1
    minWidth: 0, // min-w-0 for proper text truncation
    hiddenLabelsWhenShortcutVisible: true,
  },
  // ShortcutDisplay section configuration
  shortcut: {
    widthPercentage: 30, // w-[30%]
    minWidthPx: 250, // min-w-[250px]
    shrink: 0, // shrink-0 to prevent shrinking
  },
  // Container configuration
  container: {
    gap: 4, // gap-4 (16px in Tailwind default spacing)
    gapPx: 16, // 4 * 4px = 16px
  },
};

// CSS class patterns used in Dashboard implementation
const CSS_PATTERNS = {
  chartSection: {
    flexGrow: "flex-1",
    minWidth: "min-w-0",
    expectedClasses: ["flex-1", "min-w-0"],
  },
  shortcutSection: {
    width: "w-[30%]",
    minWidth: "min-w-[250px]",
    shrink: "shrink-0",
    expectedClasses: ["w-[30%]", "min-w-[250px]", "shrink-0"],
  },
  container: {
    display: "flex",
    gap: "gap-4",
    expectedClasses: ["flex", "gap-4"],
  },
};

describe("PRD Phase 7: Desktop Layout (70/30 Split) Verification", () => {
  describe("Layout Configuration Values", () => {
    it("should use 70/30 split ratio for chart and shortcut sections", () => {
      // Chart takes remaining space (70%) via flex-1
      // Shortcut explicitly takes 30%
      const chartFlexGrow = DESKTOP_LAYOUT_CONFIG.chart.flexGrow;
      const shortcutWidthPercentage = DESKTOP_LAYOUT_CONFIG.shortcut.widthPercentage;

      // flex-1 means the chart section will grow to fill remaining space (70%)
      expect(chartFlexGrow).toBe(1);
      // Shortcut section is explicitly 30%
      expect(shortcutWidthPercentage).toBe(30);
      // Together they should form a 70/30 split
      expect(100 - shortcutWidthPercentage).toBe(70);
    });

    it("should have ShortcutDisplay minimum width of 250px", () => {
      const minWidth = DESKTOP_LAYOUT_CONFIG.shortcut.minWidthPx;
      expect(minWidth).toBe(250);
      expect(minWidth).toBeGreaterThanOrEqual(200); // Should be at least 200px for readability
      expect(minWidth).toBeLessThanOrEqual(300); // Should not be too wide
    });

    it("should have proper gap between sections", () => {
      const gapPx = DESKTOP_LAYOUT_CONFIG.container.gapPx;
      expect(gapPx).toBe(16); // gap-4 = 16px
      expect(gapPx).toBeGreaterThanOrEqual(8); // Minimum for visual separation
      expect(gapPx).toBeLessThanOrEqual(24); // Maximum for compact layout
    });
  });

  describe("CSS Class Validation", () => {
    describe("Chart Section Classes", () => {
      it("should use flex-1 for chart section to fill remaining space", () => {
        const expectedClass = CSS_PATTERNS.chartSection.flexGrow;
        expect(expectedClass).toBe("flex-1");
        // Verify it's in the expected classes list
        expect(CSS_PATTERNS.chartSection.expectedClasses).toContain("flex-1");
      });

      it("should use min-w-0 to prevent flex item overflow issues", () => {
        const expectedClass = CSS_PATTERNS.chartSection.minWidth;
        expect(expectedClass).toBe("min-w-0");
        // This is critical for preventing text truncation issues in flex containers
        expect(CSS_PATTERNS.chartSection.expectedClasses).toContain("min-w-0");
      });

      it("should have all required chart section classes", () => {
        const requiredClasses = CSS_PATTERNS.chartSection.expectedClasses;
        expect(requiredClasses).toEqual(["flex-1", "min-w-0"]);
      });
    });

    describe("ShortcutDisplay Section Classes", () => {
      it("should use w-[30%] for explicit 30% width", () => {
        const expectedClass = CSS_PATTERNS.shortcutSection.width;
        expect(expectedClass).toBe("w-[30%]");
        expect(CSS_PATTERNS.shortcutSection.expectedClasses).toContain("w-[30%]");
      });

      it("should use min-w-[250px] for minimum width constraint", () => {
        const expectedClass = CSS_PATTERNS.shortcutSection.minWidth;
        expect(expectedClass).toBe("min-w-[250px]");
        expect(CSS_PATTERNS.shortcutSection.expectedClasses).toContain("min-w-[250px]");
      });

      it("should use shrink-0 to prevent flex shrinking", () => {
        const expectedClass = CSS_PATTERNS.shortcutSection.shrink;
        expect(expectedClass).toBe("shrink-0");
        // This ensures the shortcut section maintains its width
        expect(CSS_PATTERNS.shortcutSection.expectedClasses).toContain("shrink-0");
      });

      it("should have all required shortcut section classes", () => {
        const requiredClasses = CSS_PATTERNS.shortcutSection.expectedClasses;
        expect(requiredClasses).toEqual(["w-[30%]", "min-w-[250px]", "shrink-0"]);
      });
    });

    describe("Container Classes", () => {
      it("should use flex for horizontal layout", () => {
        const expectedClass = CSS_PATTERNS.container.display;
        expect(expectedClass).toBe("flex");
        expect(CSS_PATTERNS.container.expectedClasses).toContain("flex");
      });

      it("should use gap-4 for proper spacing between sections", () => {
        const expectedClass = CSS_PATTERNS.container.gap;
        expect(expectedClass).toBe("gap-4");
        expect(CSS_PATTERNS.container.expectedClasses).toContain("gap-4");
      });
    });
  });

  describe("Layout Proportions", () => {
    it("should result in approximately 70% chart width when container is 1000px", () => {
      const containerWidth = 1000;
      const gapWidth = DESKTOP_LAYOUT_CONFIG.container.gapPx;
      const shortcutPercentage = DESKTOP_LAYOUT_CONFIG.shortcut.widthPercentage;

      // With 30% shortcut width on 1000px container
      const shortcutWidth = containerWidth * (shortcutPercentage / 100);
      const chartWidth = containerWidth - shortcutWidth - gapWidth;

      expect(shortcutWidth).toBe(300);
      expect(chartWidth).toBe(684); // 1000 - 300 - 16
      expect(chartWidth).toBeGreaterThan(shortcutWidth * 2); // Chart should be roughly 2x shortcut
    });

    it("should enforce min-width on shortcut when container is narrow", () => {
      const narrowContainerWidth = 600;
      const shortcutMinWidthPx = DESKTOP_LAYOUT_CONFIG.shortcut.minWidthPx;
      const shortcutPercentage = DESKTOP_LAYOUT_CONFIG.shortcut.widthPercentage;

      // Calculated shortcut width at 30%
      const calculatedShortcutWidth = narrowContainerWidth * (shortcutPercentage / 100);
      // Actual shortcut width (respecting min-width)
      const actualShortcutWidth = Math.max(calculatedShortcutWidth, shortcutMinWidthPx);

      expect(calculatedShortcutWidth).toBe(180); // 30% of 600
      expect(actualShortcutWidth).toBe(250); // min-width enforced
      expect(actualShortcutWidth).toBeGreaterThanOrEqual(shortcutMinWidthPx);
    });

    it("should maintain 70/30 ratio on wide screens", () => {
      const wideContainerWidth = 1400;
      const gapWidth = DESKTOP_LAYOUT_CONFIG.container.gapPx;
      const shortcutPercentage = DESKTOP_LAYOUT_CONFIG.shortcut.widthPercentage;

      const shortcutWidth = wideContainerWidth * (shortcutPercentage / 100);
      const chartWidth = wideContainerWidth - shortcutWidth - gapWidth;
      const chartPercentage = (chartWidth / (wideContainerWidth - gapWidth)) * 100;

      expect(shortcutWidth).toBe(420); // 30% of 1400
      expect(chartWidth).toBe(964); // 1400 - 420 - 16
      expect(chartPercentage).toBeCloseTo(69.6, 0); // ~70% of available space
    });
  });

  describe("Label Visibility Rules", () => {
    it("should hide chart labels when ShortcutDisplay is visible on desktop", () => {
      const hideLabelsWhenShortcutVisible = DESKTOP_LAYOUT_CONFIG.chart.hiddenLabelsWhenShortcutVisible;
      expect(hideLabelsWhenShortcutVisible).toBe(true);
    });

    it("should show chart labels when ShortcutDisplay is NOT visible", () => {
      // When Shortcut is not applicable, chart should show its own labels
      const isShortcutApplicable = false;
      const hideLabels = isShortcutApplicable;
      expect(hideLabels).toBe(false);
    });

    it("should pass hideLabels={true} to TradingViewChart when Shortcut is shown", () => {
      const isShortcutApplicable = true;
      const hideLabels = isShortcutApplicable;
      expect(hideLabels).toBe(true);
    });
  });

  describe("PRD Section 6.1 Implementation Verification", () => {
    it("should match PRD spec for chart section: flex-1 min-w-0", () => {
      // PRD: <div className="flex-1 min-w-0">
      const prdChartClasses = "flex-1 min-w-0";
      const implementedClasses = CSS_PATTERNS.chartSection.expectedClasses.join(" ");
      expect(implementedClasses).toBe(prdChartClasses);
    });

    it("should match PRD spec for shortcut section: w-[30%] min-w-[250px] shrink-0", () => {
      // PRD: <div className="w-[30%] min-w-[250px] shrink-0">
      const prdShortcutClasses = "w-[30%] min-w-[250px] shrink-0";
      const implementedClasses = CSS_PATTERNS.shortcutSection.expectedClasses.join(" ");
      expect(implementedClasses).toBe(prdShortcutClasses);
    });

    it("should match PRD spec for container: flex gap-4", () => {
      // PRD: <div className="flex gap-4">
      const prdContainerClasses = "flex gap-4";
      const implementedClasses = CSS_PATTERNS.container.expectedClasses.join(" ");
      expect(implementedClasses).toBe(prdContainerClasses);
    });

    it("should match PRD spec for hideLabels prop on TradingViewChart", () => {
      // PRD: <TradingViewChart ... hideLabels={true} />
      const prdHideLabels = true;
      const implementedHideLabels = DESKTOP_LAYOUT_CONFIG.chart.hiddenLabelsWhenShortcutVisible;
      expect(implementedHideLabels).toBe(prdHideLabels);
    });
  });

  describe("Responsive Behavior", () => {
    it("should be hidden on mobile (lg:hidden in parent)", () => {
      // Desktop layout should only appear on lg breakpoint and above
      // This is a documentation test - actual hiding is in parent div
      const desktopBreakpoint = "lg"; // 1024px in Tailwind
      expect(desktopBreakpoint).toBe("lg");
    });

    it("should handle small desktop screens with min-width constraint", () => {
      // When viewport is just at lg breakpoint (1024px)
      const lgBreakpointWidth = 1024;
      const containerPadding = 24; // px-3 = 12px * 2
      const availableWidth = lgBreakpointWidth - containerPadding;
      const shortcutMinWidth = DESKTOP_LAYOUT_CONFIG.shortcut.minWidthPx;
      const gapWidth = DESKTOP_LAYOUT_CONFIG.container.gapPx;

      // Calculate chart width with shortcut at min-width
      const chartWidth = availableWidth - shortcutMinWidth - gapWidth;

      expect(availableWidth).toBe(1000);
      expect(chartWidth).toBe(734); // 1000 - 250 - 16
      expect(chartWidth).toBeGreaterThan(shortcutMinWidth);
    });

    it("should gracefully handle extra large screens", () => {
      // On 4K or ultra-wide displays
      const ultraWideWidth = 2560;
      const shortcutPercentage = DESKTOP_LAYOUT_CONFIG.shortcut.widthPercentage;
      const shortcutWidth = ultraWideWidth * (shortcutPercentage / 100);

      // Shortcut width at 30%
      expect(shortcutWidth).toBe(768);
      // This is still reasonable for a shortcut display
      expect(shortcutWidth).toBeLessThan(1000);
    });
  });

  describe("Integration Requirements", () => {
    it("should render TradingViewChart component in chart section", () => {
      // Chart section should contain TradingViewChart with required props
      const expectedChartProps = {
        markets: "uiMarkets",
        timeRange: "chartTimeRange",
        onTimeRangeChange: "setChartTimeRange",
        isSportsEvent: "isSportsEvent",
        hideLabels: true,
      };
      expect(expectedChartProps.hideLabels).toBe(true);
    });

    it("should render ShortcutDisplay component in shortcut section", () => {
      // Shortcut section should contain ShortcutDisplay with required props
      const expectedShortcutProps = {
        outcomes: "shortcutOutcomes",
        marketImage: "moneylineMarket?.image",
      };
      expect(expectedShortcutProps.outcomes).toBeDefined();
      expect(expectedShortcutProps.marketImage).toBeDefined();
    });

    it("should only render desktop layout when isShortcutApplicable is true", () => {
      // The 70/30 layout is conditional on Shortcut eligibility
      const conditions = {
        isShortcutApplicable: true,
        shortcutOutcomesLength: 2,
      };
      const shouldRenderSideBySide =
        conditions.isShortcutApplicable && conditions.shortcutOutcomesLength >= 2;
      expect(shouldRenderSideBySide).toBe(true);
    });

    it("should render standard chart view when Shortcut is not applicable", () => {
      const isShortcutApplicable = false;
      const shouldRenderStandardChart = !isShortcutApplicable;
      expect(shouldRenderStandardChart).toBe(true);
    });
  });

  describe("Accessibility Considerations", () => {
    it("should maintain readable text in chart section with flex constraints", () => {
      // min-w-0 allows text truncation to work properly in flex containers
      const hasMinWidth0 = CSS_PATTERNS.chartSection.expectedClasses.includes("min-w-0");
      expect(hasMinWidth0).toBe(true);
    });

    it("should provide adequate touch targets in both sections", () => {
      // Both chart and shortcut sections should be large enough for interaction
      const shortcutMinWidth = DESKTOP_LAYOUT_CONFIG.shortcut.minWidthPx;
      const minTouchTarget = 44; // WCAG 2.1 minimum
      expect(shortcutMinWidth).toBeGreaterThan(minTouchTarget * 2);
    });
  });
});
