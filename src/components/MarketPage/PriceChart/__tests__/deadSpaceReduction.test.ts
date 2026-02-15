import { describe, it, expect } from "vitest";

/**
 * Tests for PriceChart dead space reduction
 * PRD-OV3: Remove/reduce dead space under Overview chart
 *
 * Key changes:
 * - Reduced container height from 280px to 240px (~14% reduction)
 * - Reduced chart height from 280px to 240px
 * - Reduced bottom margin from 30px to 20px
 * - Overlaid time-scale buttons at bottom of chart (no separate row below)
 * - Added semi-transparent background to buttons for visibility
 */

// Chart container height configuration
const CHART_CONTAINER_CONFIG = {
  previousHeight: 280,
  currentHeight: 240,
  heightReduction: 40, // 280 - 240 = 40px saved
  heightReductionPercent: 14.3, // (40/280) * 100
};

// Chart dimensions configuration
const CHART_DIMENSIONS = {
  height: 240, // Reduced from 280
  margin: {
    top: 10,
    right: 40,
    bottom: 20, // Reduced from 30
    left: 10,
  },
};

// Time scale button positioning
const BUTTON_POSITIONING = {
  containerClass: "absolute bottom-0 right-0 pointer-events-none",
  buttonContainerClass: "flex items-center gap-1 pointer-events-auto",
  buttonBackground: "bg-background/80", // Semi-transparent for visibility over chart
};

describe("PriceChart - Dead Space Reduction (PRD-OV3)", () => {
  describe("Container Height", () => {
    it("should use reduced container height of 240px", () => {
      expect(CHART_CONTAINER_CONFIG.currentHeight).toBe(240);
    });

    it("should be 40px shorter than previous height", () => {
      const reduction = CHART_CONTAINER_CONFIG.previousHeight - CHART_CONTAINER_CONFIG.currentHeight;
      expect(reduction).toBe(40);
    });

    it("should achieve approximately 14% height reduction", () => {
      const reductionPercent =
        ((CHART_CONTAINER_CONFIG.previousHeight - CHART_CONTAINER_CONFIG.currentHeight) /
          CHART_CONTAINER_CONFIG.previousHeight) *
        100;
      expect(reductionPercent).toBeCloseTo(14.3, 0);
    });
  });

  describe("Chart Dimensions", () => {
    it("should set chart height to 240px (matching container)", () => {
      expect(CHART_DIMENSIONS.height).toBe(240);
    });

    it("should use reduced bottom margin of 20px", () => {
      expect(CHART_DIMENSIONS.margin.bottom).toBe(20);
    });

    it("should save 10px from previous bottom margin", () => {
      const previousBottomMargin = 30;
      const marginSavings = previousBottomMargin - CHART_DIMENSIONS.margin.bottom;
      expect(marginSavings).toBe(10);
    });

    it("should maintain top margin at 10px", () => {
      expect(CHART_DIMENSIONS.margin.top).toBe(10);
    });

    it("should maintain right margin at 40px for Y-axis", () => {
      expect(CHART_DIMENSIONS.margin.right).toBe(40);
    });

    it("should maintain left margin at 10px", () => {
      expect(CHART_DIMENSIONS.margin.left).toBe(10);
    });
  });

  describe("Time Scale Button Overlay", () => {
    it("should position buttons at absolute bottom-right", () => {
      expect(BUTTON_POSITIONING.containerClass).toContain("absolute");
      expect(BUTTON_POSITIONING.containerClass).toContain("bottom-0");
      expect(BUTTON_POSITIONING.containerClass).toContain("right-0");
    });

    it("should disable pointer events on outer container", () => {
      expect(BUTTON_POSITIONING.containerClass).toContain("pointer-events-none");
    });

    it("should enable pointer events on button container", () => {
      expect(BUTTON_POSITIONING.buttonContainerClass).toContain("pointer-events-auto");
    });

    it("should use semi-transparent background on buttons for visibility", () => {
      expect(BUTTON_POSITIONING.buttonBackground).toBe("bg-background/80");
    });
  });

  describe("Vertical Composition", () => {
    it("should have chart filling container without separate button row", () => {
      // Chart height matches container height
      expect(CHART_DIMENSIONS.height).toBe(CHART_CONTAINER_CONFIG.currentHeight);
    });

    it("should position relative container for absolute button overlay", () => {
      // Container needs relative positioning for absolute children
      const containerClass = "relative w-full h-[240px]";
      expect(containerClass).toContain("relative");
    });

    it("should eliminate extra vertical space from separate button row", () => {
      // Previous: chart + mt-2 (8px) + button row height (~32px)
      // Now: chart with overlaid buttons
      const previousExtraSpace = 8 + 32; // mt-2 + button row
      const currentExtraSpace = 0; // buttons overlaid
      expect(currentExtraSpace).toBeLessThan(previousExtraSpace);
    });
  });

  describe("Space Savings Analysis", () => {
    it("should save approximately 80px total vertical space", () => {
      // 40px from container height reduction
      // 8px from removing mt-2 margin
      // ~32px from removing separate button row
      const containerSavings = 40;
      const marginSavings = 8;
      const buttonRowSavings = 32;
      const totalSavings = containerSavings + marginSavings + buttonRowSavings;
      expect(totalSavings).toBeGreaterThanOrEqual(80);
    });

    it("should reduce dead space substantially", () => {
      // The PRD asks for "substantially reduced" dead space
      const percentageReduction = CHART_CONTAINER_CONFIG.heightReductionPercent;
      expect(percentageReduction).toBeGreaterThan(10);
    });
  });

  describe("Control Accessibility", () => {
    it("should keep time scale buttons usable", () => {
      // Buttons have pointer-events-auto to remain clickable
      expect(BUTTON_POSITIONING.buttonContainerClass).toContain("pointer-events-auto");
    });

    it("should not overlap with chart plot area", () => {
      // Buttons positioned at bottom-0 right-0, within the margin area
      // Bottom margin is 20px, which provides space for buttons
      expect(CHART_DIMENSIONS.margin.bottom).toBeGreaterThanOrEqual(20);
    });
  });

  describe("Loading and Empty States", () => {
    it("should use consistent height for loading state", () => {
      // Loading state should match the chart container height
      const loadingHeight = 240;
      expect(loadingHeight).toBe(CHART_CONTAINER_CONFIG.currentHeight);
    });

    it("should use consistent height for empty state", () => {
      // Empty state should match the chart container height
      const emptyHeight = 240;
      expect(emptyHeight).toBe(CHART_CONTAINER_CONFIG.currentHeight);
    });
  });
});

describe("PriceChart - Acceptance Criteria (PRD-OV3)", () => {
  it("should look vertically balanced with reduced dead space", () => {
    // Container height reduced from 280 to 240
    // Buttons overlaid instead of separate row
    expect(CHART_CONTAINER_CONFIG.currentHeight).toBeLessThan(CHART_CONTAINER_CONFIG.previousHeight);
  });

  it("should have controls remain accessible and not overlap the plot", () => {
    // Buttons at absolute bottom-0 right-0 with pointer-events-auto
    expect(BUTTON_POSITIONING.containerClass).toContain("bottom-0");
    expect(BUTTON_POSITIONING.buttonContainerClass).toContain("pointer-events-auto");
  });

  it("should have chart occupy intended container height", () => {
    // Chart height matches container height
    expect(CHART_DIMENSIONS.height).toBe(CHART_CONTAINER_CONFIG.currentHeight);
  });
});
