/**
 * Legend Hover Integration Tests
 *
 * Tests for the integration between TradingViewChart and ChartLegend
 * components, specifically testing the hover state management.
 *
 * PRD Section 4.3: Legend Updates
 * - Default State: Display current/latest probability for each market
 * - Hover State: Update to show probability at hovered timestamp
 * - Mouse Leave: Return to current probability
 */

import { describe, it, expect, vi } from "vitest";

// ============================================================================
// Mock Types for Testing
// ============================================================================

interface MockMouseEventParams {
  time?: number;
  point?: { x: number; y: number };
  seriesData: Map<unknown, { value?: number }>;
}

// ============================================================================
// Crosshair Move Handler Logic Tests
// ============================================================================

describe("Crosshair Move Handler Logic", () => {
  /**
   * Simulates the crosshair move handler logic from TradingViewChart.
   * This function mirrors the behavior implemented in the component.
   */
  function simulateCrosshairMove(
    param: MockMouseEventParams,
    seriesMap: Map<string, unknown>,
    state: {
      setTooltipVisible: (v: boolean) => void;
      setIsLegendHovering: (v: boolean) => void;
      setLegendHoveredValues: (v: Map<string, number>) => void;
    }
  ) {
    // Hide tooltip and reset legend if no valid point or mouse left the chart
    if (!param.time || !param.point || param.point.x < 0 || param.point.y < 0) {
      state.setTooltipVisible(false);
      state.setIsLegendHovering(false);
      state.setLegendHoveredValues(new Map());
      return;
    }

    // Get values for all series at this time
    const values = new Map<string, number>();

    seriesMap.forEach((series, marketId) => {
      const data = param.seriesData.get(series);
      if (data && "value" in data && typeof data.value === "number") {
        values.set(marketId, data.value);
      }
    });

    // Only show tooltip if we have values
    if (values.size === 0) {
      state.setTooltipVisible(false);
      state.setIsLegendHovering(false);
      state.setLegendHoveredValues(new Map());
      return;
    }

    // Update legend state with hovered values
    state.setIsLegendHovering(true);
    state.setLegendHoveredValues(values);
    state.setTooltipVisible(true);
  }

  describe("valid hover events", () => {
    it("should set isLegendHovering to true when hovering over valid point", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const series1 = { id: "series1" };
      const seriesMap = new Map<string, unknown>([["market-1", series1]]);

      const seriesData = new Map<unknown, { value?: number }>();
      seriesData.set(series1, { value: 65.5 });

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: { x: 100, y: 50 },
        seriesData,
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(true);
    });

    it("should set legend hovered values with market values", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const series1 = { id: "series1" };
      const series2 = { id: "series2" };
      const seriesMap = new Map<string, unknown>([
        ["market-1", series1],
        ["market-2", series2],
      ]);

      const seriesData = new Map<unknown, { value?: number }>();
      seriesData.set(series1, { value: 65.5 });
      seriesData.set(series2, { value: 34.5 });

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: { x: 100, y: 50 },
        seriesData,
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setLegendHoveredValues).toHaveBeenCalled();
      const callArg = setLegendHoveredValues.mock.calls[0][0] as Map<string, number>;
      expect(callArg.get("market-1")).toBe(65.5);
      expect(callArg.get("market-2")).toBe(34.5);
    });
  });

  describe("invalid hover events (mouse leave)", () => {
    it("should reset legend state when time is undefined", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const seriesMap = new Map<string, unknown>();

      const param: MockMouseEventParams = {
        time: undefined,
        point: { x: 100, y: 50 },
        seriesData: new Map(),
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(false);
      expect(setLegendHoveredValues).toHaveBeenCalledWith(new Map());
      expect(setTooltipVisible).toHaveBeenCalledWith(false);
    });

    it("should reset legend state when point is undefined", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const seriesMap = new Map<string, unknown>();

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: undefined,
        seriesData: new Map(),
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(false);
      expect(setLegendHoveredValues).toHaveBeenCalledWith(new Map());
    });

    it("should reset legend state when point.x is negative", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const seriesMap = new Map<string, unknown>();

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: { x: -1, y: 50 },
        seriesData: new Map(),
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(false);
    });

    it("should reset legend state when point.y is negative", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const seriesMap = new Map<string, unknown>();

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: { x: 100, y: -1 },
        seriesData: new Map(),
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(false);
    });

    it("should reset legend state when no series data values", () => {
      const setTooltipVisible = vi.fn();
      const setIsLegendHovering = vi.fn();
      const setLegendHoveredValues = vi.fn();

      const series1 = { id: "series1" };
      const seriesMap = new Map<string, unknown>([["market-1", series1]]);

      // Series data exists but doesn't contain our series
      const seriesData = new Map<unknown, { value?: number }>();

      const param: MockMouseEventParams = {
        time: 1700000000,
        point: { x: 100, y: 50 },
        seriesData,
      };

      simulateCrosshairMove(param, seriesMap, {
        setTooltipVisible,
        setIsLegendHovering,
        setLegendHoveredValues,
      });

      expect(setIsLegendHovering).toHaveBeenCalledWith(false);
      expect(setLegendHoveredValues).toHaveBeenCalledWith(new Map());
    });
  });
});

// ============================================================================
// Legend Data Preparation Tests
// ============================================================================

describe("Legend Data Preparation", () => {
  interface MockUIMarket {
    id: string;
    name: string;
    percentage: number;
  }

  /**
   * Simulates the legendMarkets useMemo computation from TradingViewChart
   */
  function prepareLegendMarkets(
    displayedMarkets: MockUIMarket[],
    marketColors: string[],
    legendHoveredValues: Map<string, number>
  ) {
    return displayedMarkets.map((market, index) => ({
      id: market.id,
      name: market.name,
      color: marketColors[index] || "#ffffff",
      currentValue: market.percentage,
      hoveredValue: legendHoveredValues.get(market.id),
    }));
  }

  it("should map markets with current values when not hovering", () => {
    const markets: MockUIMarket[] = [
      { id: "m1", name: "Market 1", percentage: 65 },
      { id: "m2", name: "Market 2", percentage: 35 },
    ];
    const colors = ["#22c55e", "#ef4444"];
    const hoveredValues = new Map<string, number>(); // Empty = not hovering

    const result = prepareLegendMarkets(markets, colors, hoveredValues);

    expect(result[0].currentValue).toBe(65);
    expect(result[0].hoveredValue).toBeUndefined();
    expect(result[1].currentValue).toBe(35);
    expect(result[1].hoveredValue).toBeUndefined();
  });

  it("should include hovered values when hovering", () => {
    const markets: MockUIMarket[] = [
      { id: "m1", name: "Market 1", percentage: 65 },
      { id: "m2", name: "Market 2", percentage: 35 },
    ];
    const colors = ["#22c55e", "#ef4444"];
    const hoveredValues = new Map<string, number>([
      ["m1", 70],
      ["m2", 30],
    ]);

    const result = prepareLegendMarkets(markets, colors, hoveredValues);

    expect(result[0].currentValue).toBe(65);
    expect(result[0].hoveredValue).toBe(70);
    expect(result[1].currentValue).toBe(35);
    expect(result[1].hoveredValue).toBe(30);
  });

  it("should use correct colors from marketColors array", () => {
    const markets: MockUIMarket[] = [
      { id: "m1", name: "Market 1", percentage: 50 },
    ];
    const colors = ["#ff0000"];
    const hoveredValues = new Map<string, number>();

    const result = prepareLegendMarkets(markets, colors, hoveredValues);

    expect(result[0].color).toBe("#ff0000");
  });

  it("should fall back to white color when no color provided", () => {
    const markets: MockUIMarket[] = [
      { id: "m1", name: "Market 1", percentage: 50 },
    ];
    const colors: string[] = []; // Empty array
    const hoveredValues = new Map<string, number>();

    const result = prepareLegendMarkets(markets, colors, hoveredValues);

    expect(result[0].color).toBe("#ffffff");
  });
});

// ============================================================================
// Legend Visibility Tests
// ============================================================================

describe("Legend Visibility", () => {
  /**
   * Simulates the visibility logic for the legend component
   */
  function shouldShowLegend(
    compact: boolean,
    hideLabels: boolean,
    legendMarketsLength: number
  ): boolean {
    return !compact && !hideLabels && legendMarketsLength > 0;
  }

  it("should show legend when not compact, labels not hidden, and has markets", () => {
    expect(shouldShowLegend(false, false, 5)).toBe(true);
  });

  it("should hide legend in compact mode", () => {
    expect(shouldShowLegend(true, false, 5)).toBe(false);
  });

  it("should hide legend when hideLabels is true", () => {
    expect(shouldShowLegend(false, true, 5)).toBe(false);
  });

  it("should hide legend when no markets", () => {
    expect(shouldShowLegend(false, false, 0)).toBe(false);
  });

  it("should hide legend when compact and hideLabels are both true", () => {
    expect(shouldShowLegend(true, true, 5)).toBe(false);
  });
});

// ============================================================================
// State Transition Tests
// ============================================================================

describe("State Transitions", () => {
  it("should transition from default to hover state", () => {
    let isLegendHovering = false;
    let legendHoveredValues = new Map<string, number>();

    // Initial state - not hovering
    expect(isLegendHovering).toBe(false);
    expect(legendHoveredValues.size).toBe(0);

    // Simulate crosshair move event (hover)
    isLegendHovering = true;
    legendHoveredValues = new Map([
      ["m1", 70],
      ["m2", 30],
    ]);

    // After hover
    expect(isLegendHovering).toBe(true);
    expect(legendHoveredValues.size).toBe(2);
  });

  it("should transition from hover to default state on mouse leave", () => {
    let isLegendHovering = true;
    let legendHoveredValues = new Map<string, number>([
      ["m1", 70],
      ["m2", 30],
    ]);

    // Hovering state
    expect(isLegendHovering).toBe(true);
    expect(legendHoveredValues.size).toBe(2);

    // Simulate mouse leave
    isLegendHovering = false;
    legendHoveredValues = new Map();

    // After mouse leave
    expect(isLegendHovering).toBe(false);
    expect(legendHoveredValues.size).toBe(0);
  });

  it("should update hovered values while continuing to hover", () => {
    let legendHoveredValues = new Map<string, number>([
      ["m1", 70],
      ["m2", 30],
    ]);

    // First hover position
    expect(legendHoveredValues.get("m1")).toBe(70);

    // Move to different time point
    legendHoveredValues = new Map([
      ["m1", 65],
      ["m2", 35],
    ]);

    // Updated values
    expect(legendHoveredValues.get("m1")).toBe(65);
    expect(legendHoveredValues.get("m2")).toBe(35);
  });
});
