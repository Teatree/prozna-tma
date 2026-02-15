/**
 * X-Axis Label Parity Tests - TradingViewChart vs PriceChart
 *
 * PRD Phase 3: "Verify X-axis labels match current implementation"
 *
 * This test suite verifies that the TradingViewChart X-axis label formatting
 * matches the current MUI X Charts (PriceChart) implementation exactly.
 *
 * The goal is to ensure visual parity during migration.
 */

import { describe, it, expect } from "vitest";
import { formatTimeLabel } from "../index";

/**
 * PriceChart formatTimeLabel implementation (copied from PriceChart/index.tsx)
 * Used as reference to verify parity with TradingViewChart.
 */
function priceChartFormatTimeLabel(timestamp: number, range: string, dataSpanDays?: number): string {
  const date = new Date(timestamp * 1000);

  // For "max" range, always show the actual date (not just weekday)
  if (range === "max") {
    if (dataSpanDays !== undefined) {
      if (dataSpanDays <= 1) {
        // Less than 1 day - show month, day, and time
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", hour12: true });
      } else if (dataSpanDays <= 14) {
        // Less than 2 weeks - show month, day, and hour
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", hour12: true });
      } else if (dataSpanDays <= 60) {
        // Less than 2 months - show month and day
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      }
    }
    // Default for longer spans - show month and year
    return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  }

  switch (range) {
    case "1h":
    case "6h":
    case "1d":
      return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    case "1w":
    case "1m":
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    default:
      return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
}

describe("X-Axis Label Parity with PriceChart", () => {
  // Test timestamps covering various times of day
  const testTimestamps = [
    1705276800,  // Jan 15, 2024, 00:00:00 UTC (midnight)
    1705293600,  // Jan 15, 2024, 04:40:00 UTC
    1705315800,  // Jan 15, 2024, 10:50:00 UTC
    1705320000,  // Jan 15, 2024, 12:00:00 UTC (noon)
    1705330200,  // Jan 15, 2024, 14:50:00 UTC
    1705351200,  // Jan 15, 2024, 20:40:00 UTC
    1705362000,  // Jan 15, 2024, 23:40:00 UTC
  ];

  describe("Time-only formats (1h, 6h, 1d)", () => {
    const timeRanges = ["1h", "6h", "1d"] as const;

    timeRanges.forEach((range) => {
      it(`should match PriceChart for ${range} range`, () => {
        testTimestamps.forEach((timestamp) => {
          const tradingViewLabel = formatTimeLabel(timestamp, range);
          const priceChartLabel = priceChartFormatTimeLabel(timestamp, range);
          expect(tradingViewLabel).toBe(priceChartLabel);
        });
      });
    });
  });

  describe("Month + Day formats (1w, 1m)", () => {
    const timeRanges = ["1w", "1m"] as const;

    timeRanges.forEach((range) => {
      it(`should match PriceChart for ${range} range`, () => {
        testTimestamps.forEach((timestamp) => {
          const tradingViewLabel = formatTimeLabel(timestamp, range);
          const priceChartLabel = priceChartFormatTimeLabel(timestamp, range);
          expect(tradingViewLabel).toBe(priceChartLabel);
        });
      });
    });
  });

  describe("Max range - adaptive formatting", () => {
    // Test data spans for max range adaptive formatting
    const testSpans = [
      { span: 0.5, description: "≤1 day" },
      { span: 1, description: "exactly 1 day" },
      { span: 7, description: "1 week" },
      { span: 14, description: "exactly 14 days" },
      { span: 30, description: "1 month" },
      { span: 60, description: "exactly 60 days" },
      { span: 90, description: ">60 days" },
      { span: 180, description: "6 months" },
    ];

    testSpans.forEach(({ span, description }) => {
      it(`should match PriceChart for max range with ${description} span`, () => {
        testTimestamps.forEach((timestamp) => {
          const tradingViewLabel = formatTimeLabel(timestamp, "max", span);
          const priceChartLabel = priceChartFormatTimeLabel(timestamp, "max", span);
          expect(tradingViewLabel).toBe(priceChartLabel);
        });
      });
    });

    it("should match PriceChart for max range with undefined span", () => {
      testTimestamps.forEach((timestamp) => {
        const tradingViewLabel = formatTimeLabel(timestamp, "max", undefined);
        const priceChartLabel = priceChartFormatTimeLabel(timestamp, "max", undefined);
        expect(tradingViewLabel).toBe(priceChartLabel);
      });
    });
  });

  describe("Edge cases", () => {
    it("should match PriceChart for year boundary timestamps", () => {
      const yearEndTimestamps = [
        1704067140,  // Dec 31, 2023, 23:59:00 UTC
        1704067200,  // Jan 1, 2024, 00:00:00 UTC
      ];

      const timeRanges = ["1h", "6h", "1d", "1w", "1m"] as const;

      timeRanges.forEach((range) => {
        yearEndTimestamps.forEach((timestamp) => {
          const tradingViewLabel = formatTimeLabel(timestamp, range);
          const priceChartLabel = priceChartFormatTimeLabel(timestamp, range);
          expect(tradingViewLabel).toBe(priceChartLabel);
        });
      });
    });

    it("should match PriceChart for leap year dates", () => {
      // Feb 29, 2024 (leap year)
      const leapYearTimestamp = 1709164800;

      const timeRanges = ["1h", "6h", "1d", "1w", "1m"] as const;

      timeRanges.forEach((range) => {
        const tradingViewLabel = formatTimeLabel(leapYearTimestamp, range);
        const priceChartLabel = priceChartFormatTimeLabel(leapYearTimestamp, range);
        expect(tradingViewLabel).toBe(priceChartLabel);
      });
    });

    it("should match PriceChart for DST boundary timestamps", () => {
      // March 10, 2024, 02:00:00 UTC (around US DST change)
      const dstTimestamp = 1710043200;

      const timeRanges = ["1h", "6h", "1d", "1w", "1m"] as const;

      timeRanges.forEach((range) => {
        const tradingViewLabel = formatTimeLabel(dstTimestamp, range);
        const priceChartLabel = priceChartFormatTimeLabel(dstTimestamp, range);
        expect(tradingViewLabel).toBe(priceChartLabel);
      });
    });
  });
});

describe("Format Specification Documentation", () => {
  /**
   * This section documents the expected format for each time range,
   * serving as a reference for the implementation.
   */

  const sampleTimestamp = 1705315800; // Jan 15, 2024, 10:50:00 UTC

  describe("Time-only ranges (1h, 6h, 1d)", () => {
    it("should use toLocaleTimeString with hour:numeric, minute:2-digit, hour12:true", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      expect(formatTimeLabel(sampleTimestamp, "1h")).toBe(expected);
      expect(formatTimeLabel(sampleTimestamp, "6h")).toBe(expected);
      expect(formatTimeLabel(sampleTimestamp, "1d")).toBe(expected);
    });
  });

  describe("Month + Day ranges (1w, 1m)", () => {
    it("should use toLocaleDateString with month:short, day:numeric", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      expect(formatTimeLabel(sampleTimestamp, "1w")).toBe(expected);
      expect(formatTimeLabel(sampleTimestamp, "1m")).toBe(expected);
    });
  });

  describe("Max range adaptive formats", () => {
    it("≤1 day: should use toLocaleDateString with month:short, day:numeric, hour:numeric, hour12:true", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        hour12: true,
      });
      expect(formatTimeLabel(sampleTimestamp, "max", 0.5)).toBe(expected);
    });

    it("≤14 days: should use toLocaleDateString with month:short, day:numeric, hour:numeric, hour12:true", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        hour12: true,
      });
      expect(formatTimeLabel(sampleTimestamp, "max", 7)).toBe(expected);
    });

    it("≤60 days: should use toLocaleDateString with month:short, day:numeric", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      expect(formatTimeLabel(sampleTimestamp, "max", 30)).toBe(expected);
    });

    it(">60 days: should use toLocaleDateString with month:short, year:2-digit", () => {
      const expected = new Date(sampleTimestamp * 1000).toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      });
      expect(formatTimeLabel(sampleTimestamp, "max", 90)).toBe(expected);
    });
  });
});
