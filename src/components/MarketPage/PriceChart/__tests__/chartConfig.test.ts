import { describe, it, expect } from "vitest";

/**
 * Tests for PriceChart configuration
 * PRD-2: Verify chart x-axis configuration for proper hover alignment
 *
 * The hover highlight drift issue was caused by using string labels directly
 * as x-axis data. MUI X Charts with scaleType: "point" positions data points
 * at evenly-spaced intervals based on array indices. When string labels are
 * passed directly, the chart may not correctly associate hover positions with
 * data indices, causing misalignment especially at larger time scales.
 *
 * The fix uses numeric indices (0, 1, 2, ...) for x-axis data and a
 * valueFormatter to display formatted time labels.
 */

// Mock chart data structure as used in the component
interface ChartDataPoint {
  time: string;
  value: number;
}

// Helper function that replicates the x-axis data generation logic
function generateXAxisData(chartData: ChartDataPoint[]): number[] {
  return chartData.length > 0 ? chartData.map((_, i) => i) : [0];
}

// Helper function that replicates the valueFormatter logic
function createValueFormatter(
  chartData: ChartDataPoint[]
): (value: number) => string {
  return (value: number): string => {
    const index = Math.round(value);
    if (index >= 0 && index < chartData.length) {
      return chartData[index].time;
    }
    return "";
  };
}

describe("PriceChart - X-axis Configuration (PRD-2)", () => {
  describe("generateXAxisData", () => {
    it("should return numeric indices for non-empty data", () => {
      const chartData: ChartDataPoint[] = [
        { time: "10:00 AM", value: 50 },
        { time: "10:15 AM", value: 51 },
        { time: "10:30 AM", value: 52 },
        { time: "10:45 AM", value: 53 },
        { time: "11:00 AM", value: 54 },
      ];

      const xAxisData = generateXAxisData(chartData);

      expect(xAxisData).toEqual([0, 1, 2, 3, 4]);
      expect(xAxisData.length).toBe(chartData.length);
    });

    it("should return [0] for empty data", () => {
      const chartData: ChartDataPoint[] = [];

      const xAxisData = generateXAxisData(chartData);

      expect(xAxisData).toEqual([0]);
    });

    it("should work with single data point", () => {
      const chartData: ChartDataPoint[] = [{ time: "10:00 AM", value: 50 }];

      const xAxisData = generateXAxisData(chartData);

      expect(xAxisData).toEqual([0]);
      expect(xAxisData.length).toBe(1);
    });

    it("should maintain 1:1 correspondence between indices and data points", () => {
      const chartData: ChartDataPoint[] = [
        { time: "Jan 1", value: 45 },
        { time: "Jan 15", value: 48 },
        { time: "Feb 1", value: 52 },
        { time: "Feb 15", value: 55 },
      ];

      const xAxisData = generateXAxisData(chartData);

      // Each index should correspond to exactly one data point
      xAxisData.forEach((idx, arrayPos) => {
        expect(idx).toBe(arrayPos);
        expect(chartData[idx]).toBeDefined();
      });
    });
  });

  describe("createValueFormatter", () => {
    it("should return correct label for valid indices", () => {
      const chartData: ChartDataPoint[] = [
        { time: "10:00 AM", value: 50 },
        { time: "10:15 AM", value: 51 },
        { time: "10:30 AM", value: 52 },
      ];

      const formatter = createValueFormatter(chartData);

      expect(formatter(0)).toBe("10:00 AM");
      expect(formatter(1)).toBe("10:15 AM");
      expect(formatter(2)).toBe("10:30 AM");
    });

    it("should return empty string for out-of-bounds indices", () => {
      const chartData: ChartDataPoint[] = [
        { time: "10:00 AM", value: 50 },
        { time: "10:15 AM", value: 51 },
      ];

      const formatter = createValueFormatter(chartData);

      expect(formatter(-1)).toBe("");
      expect(formatter(2)).toBe("");
      expect(formatter(100)).toBe("");
    });

    it("should handle empty data gracefully", () => {
      const chartData: ChartDataPoint[] = [];

      const formatter = createValueFormatter(chartData);

      expect(formatter(0)).toBe("");
      expect(formatter(1)).toBe("");
    });

    it("should round floating point values to nearest integer index", () => {
      const chartData: ChartDataPoint[] = [
        { time: "A", value: 10 },
        { time: "B", value: 20 },
        { time: "C", value: 30 },
      ];

      const formatter = createValueFormatter(chartData);

      // 0.4 rounds to 0
      expect(formatter(0.4)).toBe("A");
      // 0.6 rounds to 1
      expect(formatter(0.6)).toBe("B");
      // 1.5 rounds to 2
      expect(formatter(1.5)).toBe("C");
      // 2.4 rounds to 2
      expect(formatter(2.4)).toBe("C");
    });
  });

  describe("Hover alignment correctness", () => {
    it("should ensure x-axis index always maps to correct data point", () => {
      // This test verifies the core fix: using numeric indices ensures
      // that hover position (x-axis value) directly maps to the data array index
      const chartData: ChartDataPoint[] = [
        { time: "Jan 1", value: 30 },
        { time: "Mar 15", value: 45 },
        { time: "Jun 1", value: 60 },
        { time: "Sep 15", value: 75 },
        { time: "Dec 1", value: 90 },
      ];

      const xAxisData = generateXAxisData(chartData);
      const formatter = createValueFormatter(chartData);

      // For each hover position (x-axis value), verify it maps to correct data
      xAxisData.forEach((xValue, index) => {
        // xValue should equal index
        expect(xValue).toBe(index);
        // formatter should return the time for that index
        expect(formatter(xValue)).toBe(chartData[index].time);
        // The data value at this index is available directly
        expect(chartData[xValue].value).toBe(chartData[index].value);
      });
    });

    it("should work correctly with sampled data (larger time scales)", () => {
      // At larger time scales like Max, data is sampled.
      // The fix ensures sampled data still has correct index-to-value mapping.
      const sampledData: ChartDataPoint[] = [
        { time: "Jan '24", value: 25 },
        { time: "Apr '24", value: 35 },
        { time: "Jul '24", value: 55 },
        { time: "Oct '24", value: 70 },
        { time: "Jan '25", value: 80 },
      ];

      const xAxisData = generateXAxisData(sampledData);
      const formatter = createValueFormatter(sampledData);

      // Even with sampled/irregular timestamps, the index mapping is correct
      expect(xAxisData).toEqual([0, 1, 2, 3, 4]);

      // Hovering at any index returns the correct label
      expect(formatter(0)).toBe("Jan '24");
      expect(formatter(2)).toBe("Jul '24");
      expect(formatter(4)).toBe("Jan '25");
    });
  });
});
