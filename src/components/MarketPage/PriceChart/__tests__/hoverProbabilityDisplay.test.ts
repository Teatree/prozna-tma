import { describe, it, expect } from "vitest";

/**
 * Tests for PriceChart hover probability display feature
 * PRD-OV1: On hover, top labels display % probability values
 *
 * When hovering the Overview chart, the top labels (legend area) should
 * display probability % values for the hovered timestamp. This provides
 * immediate feedback to users about the exact probability at any point.
 */

// Type for hover point data - mirrors the component's HoverData interface
interface HoverData {
  index: number;
  values: Map<string, number | null>;
}

// Line configuration type
interface LineConfig {
  id: string;
  name: string;
  color: string;
  tokenId: string;
}

// Mock series data as Map<lineId, number[]>
type SeriesData = Map<string, number[]>;

/**
 * Helper function that replicates the handleAxisHighlightChange logic
 * Extracts probability values at a given index for each series
 */
function extractHoverValues(
  index: number,
  lineConfigs: LineConfig[],
  seriesData: SeriesData
): HoverData | null {
  if (index < 0) return null;

  const values = new Map<string, number | null>();

  lineConfigs.forEach((config) => {
    const data = seriesData.get(config.id);
    const value = data?.[index] ?? null;
    values.set(config.id, value);
  });

  return { index, values };
}

/**
 * Helper function that formats a probability value for display
 * Returns "XX.X%" format or null if value is not available
 */
function formatProbabilityDisplay(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return `${value.toFixed(1)}%`;
}

/**
 * Helper function that formats tooltip value
 * Same as the valueFormatter in the series config
 */
function formatTooltipValue(value: number | null): string {
  return value !== null ? `${value.toFixed(1)}%` : "N/A";
}

describe("PriceChart - Hover Probability Display (PRD-OV1)", () => {
  describe("extractHoverValues", () => {
    it("should extract probability values at the hovered index for all series", () => {
      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "GTA VI 2025", color: "#22c55e", tokenId: "token-1" },
        { id: "market-2", name: "GTA VI 2026", color: "#3b82f6", tokenId: "token-2" },
        { id: "market-3", name: "GTA VI 2027+", color: "#a855f7", tokenId: "token-3" },
      ];

      const seriesData: SeriesData = new Map([
        ["market-1", [45.5, 48.2, 52.1, 55.3, 58.7]],
        ["market-2", [35.2, 33.1, 30.5, 28.9, 26.4]],
        ["market-3", [19.3, 18.7, 17.4, 15.8, 14.9]],
      ]);

      // Hover at index 2
      const hoverData = extractHoverValues(2, lineConfigs, seriesData);

      expect(hoverData).not.toBeNull();
      expect(hoverData!.index).toBe(2);
      expect(hoverData!.values.get("market-1")).toBe(52.1);
      expect(hoverData!.values.get("market-2")).toBe(30.5);
      expect(hoverData!.values.get("market-3")).toBe(17.4);
    });

    it("should return null values for missing data points", () => {
      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "Market A", color: "#22c55e", tokenId: "token-1" },
        { id: "market-2", name: "Market B", color: "#3b82f6", tokenId: "token-2" },
      ];

      const seriesData: SeriesData = new Map([
        ["market-1", [45.5, 48.2, 52.1]],
        // market-2 has no data
      ]);

      const hoverData = extractHoverValues(1, lineConfigs, seriesData);

      expect(hoverData!.values.get("market-1")).toBe(48.2);
      expect(hoverData!.values.get("market-2")).toBeNull();
    });

    it("should return null for negative index", () => {
      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "Market A", color: "#22c55e", tokenId: "token-1" },
      ];

      const seriesData: SeriesData = new Map([
        ["market-1", [45.5, 48.2, 52.1]],
      ]);

      const hoverData = extractHoverValues(-1, lineConfigs, seriesData);

      expect(hoverData).toBeNull();
    });

    it("should handle index beyond data length gracefully", () => {
      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "Market A", color: "#22c55e", tokenId: "token-1" },
      ];

      const seriesData: SeriesData = new Map([
        ["market-1", [45.5, 48.2, 52.1]],
      ]);

      // Index 10 is beyond the data
      const hoverData = extractHoverValues(10, lineConfigs, seriesData);

      expect(hoverData).not.toBeNull();
      expect(hoverData!.index).toBe(10);
      // Value should be null (array out of bounds converted via ?? operator)
      expect(hoverData!.values.get("market-1")).toBeNull();
    });
  });

  describe("formatProbabilityDisplay", () => {
    it("should format probability value to one decimal place with % suffix", () => {
      expect(formatProbabilityDisplay(45.5)).toBe("45.5%");
      expect(formatProbabilityDisplay(100)).toBe("100.0%");
      expect(formatProbabilityDisplay(0)).toBe("0.0%");
    });

    it("should handle values with more decimal places", () => {
      expect(formatProbabilityDisplay(45.567)).toBe("45.6%");
      expect(formatProbabilityDisplay(33.333)).toBe("33.3%");
      expect(formatProbabilityDisplay(99.999)).toBe("100.0%");
    });

    it("should return null for null or undefined values", () => {
      expect(formatProbabilityDisplay(null)).toBeNull();
      expect(formatProbabilityDisplay(undefined)).toBeNull();
    });
  });

  describe("formatTooltipValue", () => {
    it("should format values as percentage strings", () => {
      expect(formatTooltipValue(48.5)).toBe("48.5%");
      expect(formatTooltipValue(0)).toBe("0.0%");
      expect(formatTooltipValue(100)).toBe("100.0%");
    });

    it("should return 'N/A' for null values", () => {
      expect(formatTooltipValue(null)).toBe("N/A");
    });
  });

  describe("Legend display behavior", () => {
    it("should show probability values in legend only when hovering", () => {
      // When not hovering (hoverData is null), no values should be displayed
      const hoverData: HoverData | null = null;

      // Simulating the legend rendering logic
      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "Market A", color: "#22c55e", tokenId: "token-1" },
      ];

      const legendItems = lineConfigs.map((line) => {
        const hoverValue = hoverData?.values.get(line.id);
        const displayValue = formatProbabilityDisplay(hoverValue);
        return { name: line.name, displayValue };
      });

      // No hover data, so no values displayed
      expect(legendItems[0].displayValue).toBeNull();
    });

    it("should show correct probability values in legend when hovering", () => {
      const seriesData: SeriesData = new Map([
        ["market-1", [45.5, 48.2, 52.1]],
        ["market-2", [35.2, 33.1, 30.5]],
      ]);

      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "GTA VI 2025", color: "#22c55e", tokenId: "token-1" },
        { id: "market-2", name: "GTA VI 2026", color: "#3b82f6", tokenId: "token-2" },
      ];

      // Simulate hovering at index 1
      const hoverData = extractHoverValues(1, lineConfigs, seriesData);

      const legendItems = lineConfigs.map((line) => {
        const hoverValue = hoverData?.values.get(line.id);
        const displayValue = formatProbabilityDisplay(hoverValue);
        return { name: line.name, color: line.color, displayValue };
      });

      expect(legendItems[0].name).toBe("GTA VI 2025");
      expect(legendItems[0].displayValue).toBe("48.2%");
      expect(legendItems[1].name).toBe("GTA VI 2026");
      expect(legendItems[1].displayValue).toBe("33.1%");
    });

    it("should update values as user hovers across different x positions", () => {
      const seriesData: SeriesData = new Map([
        ["market-1", [25, 50, 75]],
      ]);

      const lineConfigs: LineConfig[] = [
        { id: "market-1", name: "Market A", color: "#22c55e", tokenId: "token-1" },
      ];

      // Hover at 25% x position (index 0)
      let hoverData = extractHoverValues(0, lineConfigs, seriesData);
      let value = formatProbabilityDisplay(hoverData?.values.get("market-1"));
      expect(value).toBe("25.0%");

      // Hover at 50% x position (index 1)
      hoverData = extractHoverValues(1, lineConfigs, seriesData);
      value = formatProbabilityDisplay(hoverData?.values.get("market-1"));
      expect(value).toBe("50.0%");

      // Hover at 75% x position (index 2)
      hoverData = extractHoverValues(2, lineConfigs, seriesData);
      value = formatProbabilityDisplay(hoverData?.values.get("market-1"));
      expect(value).toBe("75.0%");
    });
  });

  describe("Multiple series (lines) support", () => {
    it("should show values for all series at once", () => {
      // Typical case: multiple markets in an event
      const lineConfigs: LineConfig[] = [
        { id: "m1", name: "Donald Trump", color: "#ef4444", tokenId: "t1" },
        { id: "m2", name: "Kamala Harris", color: "#3b82f6", tokenId: "t2" },
        { id: "m3", name: "Joe Biden", color: "#22c55e", tokenId: "t3" },
        { id: "m4", name: "Other", color: "#a855f7", tokenId: "t4" },
      ];

      const seriesData: SeriesData = new Map([
        ["m1", [45.0, 47.5, 49.2, 51.0]],
        ["m2", [42.5, 41.2, 39.8, 38.5]],
        ["m3", [8.0, 7.5, 7.0, 6.5]],
        ["m4", [4.5, 3.8, 4.0, 4.0]],
      ]);

      const hoverData = extractHoverValues(2, lineConfigs, seriesData);

      // All four series should have values
      expect(hoverData!.values.size).toBe(4);
      expect(formatProbabilityDisplay(hoverData!.values.get("m1"))).toBe("49.2%");
      expect(formatProbabilityDisplay(hoverData!.values.get("m2"))).toBe("39.8%");
      expect(formatProbabilityDisplay(hoverData!.values.get("m3"))).toBe("7.0%");
      expect(formatProbabilityDisplay(hoverData!.values.get("m4"))).toBe("4.0%");
    });

    it("should handle sports Moneyline (2 teams) correctly", () => {
      // Sports VS events show 2 lines for the teams
      const lineConfigs: LineConfig[] = [
        { id: "game-yes", name: "Lakers", color: "#22c55e", tokenId: "t1" },
        { id: "game-no", name: "Celtics", color: "#3b82f6", tokenId: "t2" },
      ];

      const seriesData: SeriesData = new Map([
        ["game-yes", [55.0, 52.5, 48.0, 45.5]],
        ["game-no", [45.0, 47.5, 52.0, 54.5]],
      ]);

      const hoverData = extractHoverValues(3, lineConfigs, seriesData);

      expect(formatProbabilityDisplay(hoverData!.values.get("game-yes"))).toBe("45.5%");
      expect(formatProbabilityDisplay(hoverData!.values.get("game-no"))).toBe("54.5%");
    });
  });

  describe("Formatting consistency", () => {
    it("should format all probability values consistently (e.g., 48.5%)", () => {
      const testCases = [
        { input: 48.5, expected: "48.5%" },
        { input: 0.1, expected: "0.1%" },
        { input: 99.9, expected: "99.9%" },
        { input: 33.333, expected: "33.3%" },
        { input: 66.666, expected: "66.7%" },
      ];

      testCases.forEach(({ input, expected }) => {
        expect(formatProbabilityDisplay(input)).toBe(expected);
      });
    });

    it("should use the same format in both legend and tooltip", () => {
      const value = 48.567;

      // Legend format
      const legendDisplay = formatProbabilityDisplay(value);
      // Tooltip format (via valueFormatter)
      const tooltipDisplay = formatTooltipValue(value);

      // Both should display the same formatted value
      expect(legendDisplay).toBe("48.6%");
      expect(tooltipDisplay).toBe("48.6%");
    });
  });

  describe("No console errors scenarios", () => {
    it("should handle empty line configs gracefully", () => {
      const lineConfigs: LineConfig[] = [];
      const seriesData: SeriesData = new Map();

      const hoverData = extractHoverValues(0, lineConfigs, seriesData);

      expect(hoverData).not.toBeNull();
      expect(hoverData!.values.size).toBe(0);
    });

    it("should handle mismatched line configs and series data", () => {
      // Config has 3 lines but only 2 have data
      const lineConfigs: LineConfig[] = [
        { id: "m1", name: "A", color: "#fff", tokenId: "t1" },
        { id: "m2", name: "B", color: "#fff", tokenId: "t2" },
        { id: "m3", name: "C", color: "#fff", tokenId: "t3" },
      ];

      const seriesData: SeriesData = new Map([
        ["m1", [45.0, 50.0]],
        ["m2", [35.0, 30.0]],
        // m3 has no data
      ]);

      const hoverData = extractHoverValues(0, lineConfigs, seriesData);

      expect(formatProbabilityDisplay(hoverData!.values.get("m1"))).toBe("45.0%");
      expect(formatProbabilityDisplay(hoverData!.values.get("m2"))).toBe("35.0%");
      expect(formatProbabilityDisplay(hoverData!.values.get("m3"))).toBeNull();
    });
  });
});
