/**
 * Time Label Formatting Tests - TradingViewChart
 *
 * Tests for PRD Section 3.2: Time Label Formatting
 * - 1h, 6h, 1d: Time only (e.g., "10:00 AM")
 * - 1w, 1m: Month + Day (e.g., "Jan 15")
 * - max: Adaptive based on data span
 *
 * Adaptive formatting for "max" range:
 * - ≤1 day: "Jan 15, 10:00 AM"
 * - ≤14 days: "Jan 15, 10 AM"
 * - ≤60 days: "Jan 15"
 * - >60 days: "Jan '24"
 */

import { describe, it, expect } from "vitest";
import { formatTimeLabel, calculateDataSpanDays } from "../index";

describe("formatTimeLabel", () => {
  // Test timestamp: January 15, 2024, 10:30:00 AM UTC
  const testTimestamp = 1705315800; // Unix timestamp in seconds

  describe("Time-only formats (1h, 6h, 1d)", () => {
    it("should format 1h time range as time only", () => {
      const result = formatTimeLabel(testTimestamp, "1h");
      // Should match pattern like "10:30 AM" (actual time depends on locale)
      expect(result).toMatch(/^\d{1,2}:\d{2}\s*(AM|PM)$/);
    });

    it("should format 6h time range as time only", () => {
      const result = formatTimeLabel(testTimestamp, "6h");
      expect(result).toMatch(/^\d{1,2}:\d{2}\s*(AM|PM)$/);
    });

    it("should format 1d time range as time only", () => {
      const result = formatTimeLabel(testTimestamp, "1d");
      expect(result).toMatch(/^\d{1,2}:\d{2}\s*(AM|PM)$/);
    });

    it("should include minutes in time format", () => {
      const result = formatTimeLabel(testTimestamp, "1h");
      // Verify the format includes minutes (":XX")
      expect(result).toContain(":");
    });
  });

  describe("Month + Day formats (1w, 1m)", () => {
    it("should format 1w time range as month + day", () => {
      const result = formatTimeLabel(testTimestamp, "1w");
      // Should match pattern like "Jan 15"
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    it("should format 1m time range as month + day", () => {
      const result = formatTimeLabel(testTimestamp, "1m");
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    it("should use abbreviated month names for 1w", () => {
      const result = formatTimeLabel(testTimestamp, "1w");
      // Should be 3-letter abbreviation
      expect(result.split(" ")[0]).toHaveLength(3);
    });
  });

  describe("Adaptive formatting for max range", () => {
    // Note: These tests match the PriceChart (MUI X Charts) implementation exactly
    // to ensure visual parity during the TradingView migration.

    it("should use date+hour for data span ≤1 day (no minutes)", () => {
      const result = formatTimeLabel(testTimestamp, "max", 0.5);
      // Should match pattern like "Jan 15, 10 AM" (no minutes, uses toLocaleDateString)
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2},\s\d{1,2}\s*(AM|PM)$/);
      // Verify no colon (no minutes)
      const timePart = result.split(",")[1];
      expect(timePart).not.toContain(":");
    });

    it("should use date+hour for data span ≤14 days (no minutes)", () => {
      const result = formatTimeLabel(testTimestamp, "max", 7);
      // Should match pattern like "Jan 15, 10 AM" (no minutes)
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2},\s\d{1,2}\s*(AM|PM)$/);
      // Verify no colon (no minutes)
      const timePart = result.split(",")[1];
      expect(timePart).not.toContain(":");
    });

    it("should use month+day for data span ≤60 days", () => {
      const result = formatTimeLabel(testTimestamp, "max", 30);
      // Should match pattern like "Jan 15"
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    it("should use month+year for data span >60 days (no apostrophe)", () => {
      const result = formatTimeLabel(testTimestamp, "max", 90);
      // Should match pattern like "Jan 24" (no apostrophe, uses toLocaleDateString)
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{2}$/);
      // Verify no apostrophe
      expect(result).not.toContain("'");
    });

    it("should default to month+year format when dataSpanDays is undefined", () => {
      const result = formatTimeLabel(testTimestamp, "max", undefined);
      // Should use the >60 days format (month + year) to match PriceChart behavior
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{2}$/);
    });

    it("should handle boundary case at exactly 1 day", () => {
      const result = formatTimeLabel(testTimestamp, "max", 1);
      // At exactly 1 day, should use date+hour format (no minutes)
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2},\s\d{1,2}\s*(AM|PM)$/);
    });

    it("should handle boundary case at exactly 14 days", () => {
      const result = formatTimeLabel(testTimestamp, "max", 14);
      // At exactly 14 days, should still use date+hour format (no minutes)
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2},\s\d{1,2}\s*(AM|PM)$/);
    });

    it("should handle boundary case at exactly 60 days", () => {
      const result = formatTimeLabel(testTimestamp, "max", 60);
      // At exactly 60 days, should still use month+day format
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });
  });

  describe("Edge cases", () => {
    it("should handle midnight timestamps", () => {
      // January 15, 2024, 00:00:00 UTC
      const midnightTimestamp = 1705276800;
      const result = formatTimeLabel(midnightTimestamp, "1h");
      // Should format as "12:00 AM" or similar
      expect(result).toMatch(/^\d{1,2}:\d{2}\s*(AM|PM)$/);
    });

    it("should handle noon timestamps", () => {
      // January 15, 2024, 12:00:00 UTC
      const noonTimestamp = 1705320000;
      const result = formatTimeLabel(noonTimestamp, "1h");
      expect(result).toMatch(/^\d{1,2}:\d{2}\s*(AM|PM)$/);
    });

    it("should handle timestamps near year boundary", () => {
      // December 31, 2023, 23:59:00 UTC
      const yearEndTimestamp = 1704067140;
      const result = formatTimeLabel(yearEndTimestamp, "1m");
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    // Note: Unknown time ranges are prevented by TypeScript at compile time
    // The formatTimeLabel function has a default fallback to month+day format
    // but this is a defensive measure that shouldn't be reachable in practice
  });
});

describe("calculateDataSpanDays", () => {
  describe("Basic calculations", () => {
    it("should return undefined for empty array", () => {
      const result = calculateDataSpanDays([]);
      expect(result).toBeUndefined();
    });

    it("should return undefined for single timestamp", () => {
      const result = calculateDataSpanDays([1705315800]);
      expect(result).toBeUndefined();
    });

    it("should calculate correct span for two timestamps", () => {
      // 24 hours apart (86400 seconds)
      const timestamps = [1705315800, 1705402200];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBeCloseTo(1, 1);
    });

    it("should calculate correct span for multiple timestamps", () => {
      // 7 days apart
      const dayInSeconds = 86400;
      const start = 1705315800;
      const timestamps = [
        start,
        start + dayInSeconds,
        start + dayInSeconds * 3,
        start + dayInSeconds * 7,
      ];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBeCloseTo(7, 1);
    });
  });

  describe("Edge cases", () => {
    it("should handle timestamps in any order", () => {
      // Timestamps not in chronological order
      const dayInSeconds = 86400;
      const start = 1705315800;
      const timestamps = [
        start + dayInSeconds * 3,
        start,
        start + dayInSeconds * 7,
        start + dayInSeconds * 1,
      ];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBeCloseTo(7, 1);
    });

    it("should handle identical timestamps", () => {
      const timestamps = [1705315800, 1705315800, 1705315800];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBe(0);
    });

    it("should handle very small time spans", () => {
      // 1 hour apart
      const timestamps = [1705315800, 1705319400];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBeCloseTo(1 / 24, 2);
    });

    it("should handle large time spans (multiple years)", () => {
      // Approximately 2 years apart
      const yearInSeconds = 365 * 86400;
      const start = 1705315800;
      const timestamps = [start, start + yearInSeconds * 2];
      const result = calculateDataSpanDays(timestamps);
      expect(result).toBeCloseTo(730, 0);
    });
  });
});

describe("PRD Compliance", () => {
  describe("Section 3.2 - Time Range Formats", () => {
    it("1h format should match PRD example: time only", () => {
      // PRD: "10:00 AM", "10:30 AM"
      const timestamp = 1705315800; // 10:30 AM
      const result = formatTimeLabel(timestamp, "1h");
      expect(result).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/);
    });

    it("6h format should match PRD example: time only", () => {
      // PRD: "2:00 PM", "8:00 PM"
      const timestamp = 1705330200; // 2:30 PM
      const result = formatTimeLabel(timestamp, "6h");
      expect(result).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/);
    });

    it("1d format should match PRD example: time only", () => {
      // PRD: "10:00 AM", "4:00 PM"
      const timestamp = 1705315800;
      const result = formatTimeLabel(timestamp, "1d");
      expect(result).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/);
    });

    it("1w format should match PRD example: month + day", () => {
      // PRD: "Jan 15", "Jan 18"
      const timestamp = 1705315800; // Jan 15
      const result = formatTimeLabel(timestamp, "1w");
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    it("1m format should match PRD example: month + day", () => {
      // PRD: "Jan 1", "Jan 15"
      const timestamp = 1705315800;
      const result = formatTimeLabel(timestamp, "1m");
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });
  });

  describe("Section 3.2 - Adaptive Formatting for Max Range (matched to PriceChart)", () => {
    // Note: The actual implementation matches PriceChart exactly for visual parity.
    // The PRD specified different formats, but we prioritize parity with existing implementation.
    const timestamp = 1705315800; // Jan 15, 2024

    it("≤1 day span: Month, Day, Hour format (no minutes)", () => {
      // PriceChart produces "Jan 15, 10 AM" (no minutes)
      const result = formatTimeLabel(timestamp, "max", 0.5);
      expect(result).toContain(",");
      expect(result).toMatch(/AM|PM/);
      // Should NOT have minutes (no colon in time part)
      const timePart = result.split(",")[1];
      expect(timePart).not.toContain(":");
    });

    it("≤14 days span: Month, Day, Hour format (no minutes)", () => {
      // PriceChart produces "Jan 15, 10 AM" (no minutes)
      const result = formatTimeLabel(timestamp, "max", 10);
      expect(result).toContain(",");
      expect(result).toMatch(/AM|PM/);
      // Should NOT have minutes (no colon in time part)
      const timePart = result.split(",")[1];
      expect(timePart).not.toContain(":");
    });

    it("≤60 days span: Month + Day format", () => {
      // PriceChart produces "Jan 15"
      const result = formatTimeLabel(timestamp, "max", 45);
      expect(result).not.toContain(",");
      expect(result).not.toMatch(/AM|PM/);
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{1,2}$/);
    });

    it(">60 days span: Month + Year format (no apostrophe)", () => {
      // PriceChart produces "Jan 24" (no apostrophe, from toLocaleDateString)
      const result = formatTimeLabel(timestamp, "max", 100);
      expect(result).not.toContain(",");
      expect(result).not.toContain("'");
      expect(result).toMatch(/^[A-Z][a-z]{2}\s\d{2}$/);
    });
  });
});
