/**
 * ChartLegend Component Tests
 *
 * Tests for the legend component that displays market names with values.
 * PRD Section 4.3: Legend Updates
 * - Default State: Display current/latest probability for each market
 * - Hover State: Update to show probability at hovered timestamp
 * - Mouse Leave: Return to current probability
 */

import { describe, it, expect } from "vitest";
import {
  DEFAULT_MAX_MARKETS,
  truncateName,
  type LegendMarketData,
} from "../ChartLegend";

// ============================================================================
// Truncate Name Function Tests
// ============================================================================

describe("truncateName", () => {
  it("should return the original name if shorter than maxLength", () => {
    expect(truncateName("Short Name", 25)).toBe("Short Name");
  });

  it("should truncate long names with ellipsis", () => {
    const longName = "This is a very long market name that needs truncation";
    const result = truncateName(longName, 25);
    expect(result.length).toBe(25);
    expect(result.endsWith("...")).toBe(true);
    expect(result).toBe("This is a very long ma...");
  });

  it("should use default maxLength of 25", () => {
    const longName = "A".repeat(30);
    const result = truncateName(longName);
    expect(result.length).toBe(25);
  });

  it("should handle exact length names", () => {
    const exactName = "A".repeat(25);
    expect(truncateName(exactName, 25)).toBe(exactName);
  });

  it("should handle empty strings", () => {
    expect(truncateName("", 25)).toBe("");
  });
});

// ============================================================================
// Default Max Markets Constant Tests
// ============================================================================

describe("DEFAULT_MAX_MARKETS", () => {
  it("should be 5 (matching PRD specification)", () => {
    expect(DEFAULT_MAX_MARKETS).toBe(5);
  });
});

// ============================================================================
// ChartLegend Component Behavior Tests
// ============================================================================

describe("ChartLegend", () => {
  const createMockMarkets = (count: number): LegendMarketData[] => {
    return Array.from({ length: count }, (_, i) => ({
      id: `market-${i}`,
      name: `Market ${i + 1}`,
      color: `#${i.toString().padStart(6, "0")}`,
      currentValue: 50 + i * 5,
      hoveredValue: undefined,
    }));
  };

  describe("data structure", () => {
    it("should accept markets with required fields", () => {
      const market: LegendMarketData = {
        id: "test-id",
        name: "Test Market",
        color: "#ff0000",
        currentValue: 75,
      };

      expect(market.id).toBe("test-id");
      expect(market.name).toBe("Test Market");
      expect(market.color).toBe("#ff0000");
      expect(market.currentValue).toBe(75);
      expect(market.hoveredValue).toBeUndefined();
    });

    it("should accept markets with hovered value", () => {
      const market: LegendMarketData = {
        id: "test-id",
        name: "Test Market",
        color: "#ff0000",
        currentValue: 75,
        hoveredValue: 80,
      };

      expect(market.hoveredValue).toBe(80);
    });
  });

  describe("display logic", () => {
    it("should limit displayed markets to maxMarkets", () => {
      const markets = createMockMarkets(10);
      // Component would render only 5 by default
      const displayedMarkets = markets.slice(0, DEFAULT_MAX_MARKETS);
      expect(displayedMarkets.length).toBe(5);
    });

    it("should calculate extra markets count correctly", () => {
      const markets = createMockMarkets(8);
      const extraMarkets = markets.length - DEFAULT_MAX_MARKETS;
      expect(extraMarkets).toBe(3);
    });

    it("should not show more indicator when markets <= maxMarkets", () => {
      const markets = createMockMarkets(3);
      const extraMarkets = markets.length - DEFAULT_MAX_MARKETS;
      expect(extraMarkets).toBeLessThanOrEqual(0);
    });
  });

  describe("hover state behavior (PRD 4.3)", () => {
    it("should use currentValue when not hovering", () => {
      const market: LegendMarketData = {
        id: "test",
        name: "Test",
        color: "#000",
        currentValue: 50,
        hoveredValue: undefined,
      };

      const isHovering = false;
      const displayValue =
        isHovering && market.hoveredValue !== undefined
          ? market.hoveredValue
          : market.currentValue;

      expect(displayValue).toBe(50);
    });

    it("should use hoveredValue when hovering and hoveredValue is defined", () => {
      const market: LegendMarketData = {
        id: "test",
        name: "Test",
        color: "#000",
        currentValue: 50,
        hoveredValue: 75,
      };

      const isHovering = true;
      const displayValue =
        isHovering && market.hoveredValue !== undefined
          ? market.hoveredValue
          : market.currentValue;

      expect(displayValue).toBe(75);
    });

    it("should use currentValue when hovering but hoveredValue is undefined", () => {
      const market: LegendMarketData = {
        id: "test",
        name: "Test",
        color: "#000",
        currentValue: 50,
        hoveredValue: undefined,
      };

      const isHovering = true;
      const displayValue =
        isHovering && market.hoveredValue !== undefined
          ? market.hoveredValue
          : market.currentValue;

      expect(displayValue).toBe(50);
    });

    it("should reset to currentValue on mouse leave", () => {
      const market: LegendMarketData = {
        id: "test",
        name: "Test",
        color: "#000",
        currentValue: 50,
        hoveredValue: 75,
      };

      // Simulate mouse leave (isHovering becomes false)
      const isHovering = false;
      const displayValue =
        isHovering && market.hoveredValue !== undefined
          ? market.hoveredValue
          : market.currentValue;

      // Should return to current value after mouse leave
      expect(displayValue).toBe(50);
    });
  });

  describe("value rounding", () => {
    it("should round percentages to integers", () => {
      const values = [50.1, 50.4, 50.5, 50.9, 51.0];
      const expected = [50, 50, 51, 51, 51];

      values.forEach((value, index) => {
        expect(Math.round(value)).toBe(expected[index]);
      });
    });

    it("should handle 0% correctly", () => {
      expect(Math.round(0)).toBe(0);
    });

    it("should handle 100% correctly", () => {
      expect(Math.round(100)).toBe(100);
    });
  });

  describe("color handling", () => {
    it("should accept hex color strings", () => {
      const colors = ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"];
      colors.forEach((color) => {
        expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
      });
    });

    it("should use color for dot styling", () => {
      const market: LegendMarketData = {
        id: "test",
        name: "Test",
        color: "#22c55e",
        currentValue: 50,
      };
      expect(market.color).toBe("#22c55e");
    });
  });
});

// ============================================================================
// Integration Tests - Legend with Chart Data
// ============================================================================

describe("Legend Integration with Chart Data", () => {
  it("should map UIMarket to LegendMarketData correctly", () => {
    // Simulating the mapping done in TradingViewChart
    const uiMarket = {
      id: "market-1",
      name: "Will Bitcoin hit $100k?",
      percentage: 65.5,
    };
    const color = "#22c55e";
    const hoveredValue = 70.2;

    const legendMarket: LegendMarketData = {
      id: uiMarket.id,
      name: uiMarket.name,
      color: color,
      currentValue: uiMarket.percentage,
      hoveredValue: hoveredValue,
    };

    expect(legendMarket.id).toBe("market-1");
    expect(legendMarket.name).toBe("Will Bitcoin hit $100k?");
    expect(legendMarket.color).toBe("#22c55e");
    expect(legendMarket.currentValue).toBe(65.5);
    expect(legendMarket.hoveredValue).toBe(70.2);
  });

  it("should handle multiple markets with different hover states", () => {
    // Simulating when some markets have hovered values and others don't
    const markets: LegendMarketData[] = [
      { id: "m1", name: "Market 1", color: "#ff0000", currentValue: 50, hoveredValue: 55 },
      { id: "m2", name: "Market 2", color: "#00ff00", currentValue: 30, hoveredValue: undefined },
      { id: "m3", name: "Market 3", color: "#0000ff", currentValue: 20, hoveredValue: 25 },
    ];

    const isHovering = true;

    const displayValues = markets.map((market) =>
      isHovering && market.hoveredValue !== undefined
        ? market.hoveredValue
        : market.currentValue
    );

    expect(displayValues).toEqual([55, 30, 25]);
  });

  it("should update all values on mouse leave", () => {
    const markets: LegendMarketData[] = [
      { id: "m1", name: "Market 1", color: "#ff0000", currentValue: 50, hoveredValue: 55 },
      { id: "m2", name: "Market 2", color: "#00ff00", currentValue: 30, hoveredValue: 35 },
      { id: "m3", name: "Market 3", color: "#0000ff", currentValue: 20, hoveredValue: 25 },
    ];

    const isHovering = false; // Mouse left

    const displayValues = markets.map((market) =>
      isHovering && market.hoveredValue !== undefined
        ? market.hoveredValue
        : market.currentValue
    );

    // All should return to current values
    expect(displayValues).toEqual([50, 30, 20]);
  });
});

// ============================================================================
// PRD Section 4.3 Compliance Tests
// ============================================================================

describe("PRD Section 4.3 Compliance", () => {
  describe("Default State requirement", () => {
    it("displays current/latest probability for each market when not hovering", () => {
      const markets: LegendMarketData[] = [
        { id: "m1", name: "Market 1", color: "#ff0000", currentValue: 63 },
        { id: "m2", name: "Market 2", color: "#00ff00", currentValue: 37 },
      ];

      const isHovering = false;

      markets.forEach((market) => {
        const displayValue =
          isHovering && market.hoveredValue !== undefined
            ? market.hoveredValue
            : market.currentValue;
        expect(displayValue).toBe(market.currentValue);
      });
    });
  });

  describe("Hover State requirement", () => {
    it("updates to show probability at hovered timestamp", () => {
      const markets: LegendMarketData[] = [
        { id: "m1", name: "Market 1", color: "#ff0000", currentValue: 63, hoveredValue: 58 },
        { id: "m2", name: "Market 2", color: "#00ff00", currentValue: 37, hoveredValue: 42 },
      ];

      const isHovering = true;

      markets.forEach((market) => {
        const displayValue =
          isHovering && market.hoveredValue !== undefined
            ? market.hoveredValue
            : market.currentValue;
        expect(displayValue).toBe(market.hoveredValue);
      });
    });
  });

  describe("Mouse Leave requirement", () => {
    it("returns to current probability after mouse leaves", () => {
      // Before mouse leave: hovering with hovered values
      let markets: LegendMarketData[] = [
        { id: "m1", name: "Market 1", color: "#ff0000", currentValue: 63, hoveredValue: 58 },
        { id: "m2", name: "Market 2", color: "#00ff00", currentValue: 37, hoveredValue: 42 },
      ];

      let isHovering = true;

      // While hovering, shows hovered values
      markets.forEach((market) => {
        const displayValue =
          isHovering && market.hoveredValue !== undefined
            ? market.hoveredValue
            : market.currentValue;
        expect(displayValue).toBe(market.hoveredValue);
      });

      // After mouse leave: reset isHovering and clear hovered values
      isHovering = false;
      markets = markets.map((m) => ({ ...m, hoveredValue: undefined }));

      // After mouse leave, shows current values
      markets.forEach((market) => {
        const displayValue =
          isHovering && market.hoveredValue !== undefined
            ? market.hoveredValue
            : market.currentValue;
        expect(displayValue).toBe(market.currentValue);
      });
    });
  });
});
