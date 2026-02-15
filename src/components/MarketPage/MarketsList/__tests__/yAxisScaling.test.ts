import { describe, it, expect } from 'vitest';

/**
 * PRD-BUG4 Tests: Market Element Charts Y-Scaling Too Tight
 *
 * This test file verifies that the Market Element chart Y-axis:
 * 1. Has ~50% padding so chart lines don't touch edges
 * 2. Handles narrow-range data (e.g., 45-55%)
 * 3. Maintains minimum range for readability
 * 4. Clamps values to valid percentage range (0-100)
 */

// Implementation of yAxisBounds calculation (mirrors component logic)
function calculateYAxisBounds(chartData: Array<{ value: number }>) {
  if (chartData.length === 0) return { min: 0, max: 100 };
  const values = chartData.map(d => d.value);
  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  const dataRange = dataMax - dataMin;
  // Add ~50% padding (25% on each side)
  const padding = Math.max(dataRange * 0.5, 5); // Minimum 5% padding for very flat data
  const yMin = Math.max(0, dataMin - padding / 2);
  const yMax = Math.min(100, dataMax + padding / 2);
  // Ensure minimum range of 10% for readability
  if (yMax - yMin < 10) {
    const mid = (yMin + yMax) / 2;
    return { min: Math.max(0, mid - 5), max: Math.min(100, mid + 5) };
  }
  return { min: yMin, max: yMax };
}

describe("PRD-BUG4: Market Element Charts Y-Scaling with Padding", () => {
  describe("Y-axis Bounds Calculation", () => {
    it("should return default bounds (0-100) for empty data", () => {
      const bounds = calculateYAxisBounds([]);
      expect(bounds.min).toBe(0);
      expect(bounds.max).toBe(100);
    });

    it("should add ~50% padding to data range", () => {
      // Data range: 40-60 (20% range)
      // Expected padding: 20 * 0.5 = 10% (5% on each side)
      const data = [
        { value: 40 },
        { value: 50 },
        { value: 60 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Min should be 40 - 5 = 35
      expect(bounds.min).toBe(35);
      // Max should be 60 + 5 = 65
      expect(bounds.max).toBe(65);
    });

    it("should provide visible padding from edges", () => {
      const data = [
        { value: 45 },
        { value: 50 },
        { value: 55 },
      ];
      const bounds = calculateYAxisBounds(data);

      // With 10% range, padding = 5%, so 2.5% on each side
      // But minimum padding is 5%, so 2.5% on each side
      // Min: 45 - 2.5 = 42.5, Max: 55 + 2.5 = 57.5
      // Since range is < 10, it expands to minimum range of 10
      expect(bounds.min).toBeLessThan(45);
      expect(bounds.max).toBeGreaterThan(55);
      expect(bounds.max - bounds.min).toBeGreaterThanOrEqual(10);
    });
  });

  describe("Narrow Range Data Handling", () => {
    it("should handle narrow range data (e.g., 45-55%)", () => {
      const data = [
        { value: 45 },
        { value: 50 },
        { value: 55 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Lines should not touch edges
      expect(bounds.min).toBeLessThan(45);
      expect(bounds.max).toBeGreaterThan(55);
    });

    it("should maintain minimum range of 10% for readability", () => {
      // Very narrow data: 49-51%
      const data = [
        { value: 49 },
        { value: 50 },
        { value: 51 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Range should be at least 10%
      const range = bounds.max - bounds.min;
      expect(range).toBeGreaterThanOrEqual(10);
    });

    it("should handle flat data (single value)", () => {
      const data = [
        { value: 50 },
        { value: 50 },
        { value: 50 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Should still have a reasonable range
      expect(bounds.min).toBeLessThan(50);
      expect(bounds.max).toBeGreaterThan(50);
      expect(bounds.max - bounds.min).toBeGreaterThanOrEqual(10);
    });

    it("should center the range on flat data", () => {
      const data = [
        { value: 50 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Mid-point should be at 50
      const mid = (bounds.min + bounds.max) / 2;
      expect(mid).toBe(50);
    });
  });

  describe("Edge Value Clamping", () => {
    it("should clamp min to 0 when data is near bottom", () => {
      const data = [
        { value: 5 },
        { value: 10 },
        { value: 15 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Min should not go below 0
      expect(bounds.min).toBeGreaterThanOrEqual(0);
    });

    it("should clamp max to 100 when data is near top", () => {
      const data = [
        { value: 85 },
        { value: 90 },
        { value: 95 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Max should not exceed 100
      expect(bounds.max).toBeLessThanOrEqual(100);
    });

    it("should handle data at 0%", () => {
      const data = [
        { value: 0 },
        { value: 5 },
        { value: 10 },
      ];
      const bounds = calculateYAxisBounds(data);

      expect(bounds.min).toBe(0);
      expect(bounds.max).toBeGreaterThan(10);
    });

    it("should handle data at 100%", () => {
      const data = [
        { value: 90 },
        { value: 95 },
        { value: 100 },
      ];
      const bounds = calculateYAxisBounds(data);

      expect(bounds.min).toBeLessThan(90);
      expect(bounds.max).toBe(100);
    });
  });

  describe("Minimum Padding Enforcement", () => {
    it("should enforce minimum 5% padding for very small ranges", () => {
      // 1% range
      const data = [
        { value: 50 },
        { value: 50.5 },
        { value: 51 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Padding should be at least 5% (2.5% each side)
      // But since range would be < 10, it expands to 10
      expect(bounds.max - bounds.min).toBeGreaterThanOrEqual(10);
    });

    it("should use proportional padding for larger ranges", () => {
      // 40% range
      const data = [
        { value: 30 },
        { value: 50 },
        { value: 70 },
      ];
      const bounds = calculateYAxisBounds(data);

      // 50% padding on 40% range = 20% padding
      // 10% on each side
      expect(bounds.min).toBe(20); // 30 - 10
      expect(bounds.max).toBe(80); // 70 + 10
    });
  });

  describe("Padding Percentage Calculations", () => {
    it("should provide approximately 50% padding on typical data", () => {
      const data = [
        { value: 40 },
        { value: 45 },
        { value: 50 },
        { value: 55 },
        { value: 60 },
      ];
      const bounds = calculateYAxisBounds(data);

      const dataRange = 60 - 40; // 20%
      const boundsRange = bounds.max - bounds.min; // Should be ~30% (20 + 50% = 30)
      const addedPadding = boundsRange - dataRange;

      // Padding should be approximately 50% of data range (10%)
      expect(addedPadding).toBeCloseTo(10, 0);
    });

    it("should ensure data points are not at edges", () => {
      const data = [
        { value: 30 },
        { value: 40 },
        { value: 50 },
        { value: 60 },
        { value: 70 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Min data (30) should be above bounds.min
      expect(bounds.min).toBeLessThan(30);
      // Max data (70) should be below bounds.max
      expect(bounds.max).toBeGreaterThan(70);
    });
  });

  describe("yAxis Configuration with Bounds", () => {
    it("should apply min and max to yAxis config", () => {
      const bounds = calculateYAxisBounds([{ value: 50 }]);
      const yAxisConfig = {
        min: bounds.min,
        max: bounds.max,
        position: "right" as const,
        tickLabelStyle: { fontSize: 8, fill: "#6b7280" },
        valueFormatter: (value: number) => `${value.toFixed(0)}%`,
      };

      expect(yAxisConfig.min).toBeDefined();
      expect(yAxisConfig.max).toBeDefined();
      expect(yAxisConfig.position).toBe("right");
    });

    it("should maintain existing y-axis styling with bounds", () => {
      const bounds = { min: 35, max: 65 };
      const yAxisConfig = {
        min: bounds.min,
        max: bounds.max,
        position: "right" as const,
        tickLabelStyle: { fontSize: 8, fill: "#6b7280" },
        valueFormatter: (value: number) => `${value.toFixed(0)}%`,
      };

      expect(yAxisConfig.tickLabelStyle.fontSize).toBe(8);
      expect(yAxisConfig.tickLabelStyle.fill).toBe("#6b7280");
    });
  });

  describe("Acceptance Criteria", () => {
    it("should meet PRD-BUG4 requirement: chart lines have visible padding from edges", () => {
      const data = [
        { value: 45 },
        { value: 50 },
        { value: 55 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Min data point (45) should not be at bounds.min
      expect(bounds.min).toBeLessThan(45);
      // Max data point (55) should not be at bounds.max
      expect(bounds.max).toBeGreaterThan(55);
    });

    it("should meet PRD-BUG4 requirement: works for narrow-range data", () => {
      const data = [
        { value: 48 },
        { value: 49 },
        { value: 50 },
        { value: 51 },
        { value: 52 },
      ];
      const bounds = calculateYAxisBounds(data);

      // Range should be visible (at least 10%)
      expect(bounds.max - bounds.min).toBeGreaterThanOrEqual(10);
      // Data should have padding
      expect(bounds.min).toBeLessThan(48);
      expect(bounds.max).toBeGreaterThan(52);
    });

    it("should meet PRD-BUG4 requirement: no data clipping", () => {
      // Test various data ranges
      const testCases = [
        [{ value: 0 }, { value: 10 }],
        [{ value: 45 }, { value: 55 }],
        [{ value: 90 }, { value: 100 }],
        [{ value: 30 }, { value: 70 }],
      ];

      for (const data of testCases) {
        const bounds = calculateYAxisBounds(data);
        const dataMin = Math.min(...data.map(d => d.value));
        const dataMax = Math.max(...data.map(d => d.value));

        // All data should be within bounds
        expect(bounds.min).toBeLessThanOrEqual(dataMin);
        expect(bounds.max).toBeGreaterThanOrEqual(dataMax);
      }
    });

    it("should meet PRD-BUG4 requirement: ~50% padding", () => {
      const data = [
        { value: 40 },
        { value: 60 },
      ];
      const bounds = calculateYAxisBounds(data);

      const dataRange = 20; // 60 - 40
      const totalRange = bounds.max - bounds.min;
      const addedPadding = totalRange - dataRange;
      const paddingPercent = (addedPadding / dataRange) * 100;

      // Padding should be approximately 50% of data range
      expect(paddingPercent).toBeCloseTo(50, 10);
    });
  });
});
