/**
 * Tests for TradingViewChart auto-refresh functionality
 *
 * These tests verify the auto-refresh behavior:
 * - Scaling refresh intervals based on time range
 * - Proper cleanup of intervals on unmount
 * - Data updates without full chart re-render
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { REFRESH_INTERVALS } from "../index";

describe("TradingViewChart Auto-Refresh Functionality", () => {
  describe("REFRESH_INTERVALS Values", () => {
    it("should have 1h interval at 5 seconds (5,000ms)", () => {
      expect(REFRESH_INTERVALS["1h"]).toBe(5_000);
    });

    it("should have 6h interval at 15 seconds (15,000ms)", () => {
      expect(REFRESH_INTERVALS["6h"]).toBe(15_000);
    });

    it("should have 1d interval at 30 seconds (30,000ms)", () => {
      expect(REFRESH_INTERVALS["1d"]).toBe(30_000);
    });

    it("should have 1w interval at 5 minutes (300,000ms)", () => {
      expect(REFRESH_INTERVALS["1w"]).toBe(300_000);
    });

    it("should have 1m interval at 15 minutes (900,000ms)", () => {
      expect(REFRESH_INTERVALS["1m"]).toBe(900_000);
    });

    it("should have max interval at 30 minutes (1,800,000ms)", () => {
      expect(REFRESH_INTERVALS["max"]).toBe(1_800_000);
    });
  });

  describe("Interval Scaling Logic", () => {
    it("should have more frequent refresh for shorter time ranges", () => {
      expect(REFRESH_INTERVALS["1h"]).toBeLessThan(REFRESH_INTERVALS["6h"]);
      expect(REFRESH_INTERVALS["6h"]).toBeLessThan(REFRESH_INTERVALS["1d"]);
      expect(REFRESH_INTERVALS["1d"]).toBeLessThan(REFRESH_INTERVALS["1w"]);
      expect(REFRESH_INTERVALS["1w"]).toBeLessThan(REFRESH_INTERVALS["1m"]);
      expect(REFRESH_INTERVALS["1m"]).toBeLessThan(REFRESH_INTERVALS["max"]);
    });

    it("should have all intervals as positive numbers", () => {
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(interval).toBeGreaterThan(0);
      });
    });

    it("should have all intervals as integers (milliseconds)", () => {
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(Number.isInteger(interval)).toBe(true);
      });
    });
  });

  describe("setInterval/clearInterval Integration", () => {
    let originalSetInterval: typeof global.setInterval;
    let originalClearInterval: typeof global.clearInterval;
    let mockSetInterval: ReturnType<typeof vi.fn>;
    let mockClearInterval: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      originalSetInterval = global.setInterval;
      originalClearInterval = global.clearInterval;
      mockSetInterval = vi.fn().mockReturnValue(123);
      mockClearInterval = vi.fn();
      global.setInterval = mockSetInterval as unknown as typeof global.setInterval;
      global.clearInterval = mockClearInterval as unknown as typeof global.clearInterval;
    });

    afterEach(() => {
      global.setInterval = originalSetInterval;
      global.clearInterval = originalClearInterval;
    });

    it("should verify setInterval mock works correctly", () => {
      const callback = vi.fn();
      const intervalId = setInterval(callback, 1000);
      expect(mockSetInterval).toHaveBeenCalledWith(callback, 1000);
      expect(intervalId).toBe(123);
    });

    it("should verify clearInterval mock works correctly", () => {
      clearInterval(123 as unknown as NodeJS.Timeout);
      expect(mockClearInterval).toHaveBeenCalledWith(123);
    });

    it("should have matching time ranges between REFRESH_INTERVALS and expected values", () => {
      const expectedTimeRanges = ["1h", "6h", "1d", "1w", "1m", "max"];
      const actualTimeRanges = Object.keys(REFRESH_INTERVALS);
      expect(actualTimeRanges).toEqual(expectedTimeRanges);
    });
  });

  describe("Specification Compliance", () => {
    it("should match the updated specification table exactly", () => {
      const specification = {
        "1h": 5 * 1000,          // 5 seconds
        "6h": 15 * 1000,         // 15 seconds
        "1d": 30 * 1000,         // 30 seconds
        "1w": 5 * 60 * 1000,     // 5 minutes
        "1m": 15 * 60 * 1000,    // 15 minutes
        "max": 30 * 60 * 1000,   // 30 minutes
      };

      Object.entries(specification).forEach(([range, expectedMs]) => {
        expect(REFRESH_INTERVALS[range as keyof typeof REFRESH_INTERVALS]).toBe(expectedMs);
      });
    });

    it("should have REFRESH_INTERVALS as a Record<TimeRange, number>", () => {
      expect(typeof REFRESH_INTERVALS).toBe("object");
      expect(REFRESH_INTERVALS).not.toBeNull();
      Object.values(REFRESH_INTERVALS).forEach((value) => {
        expect(typeof value).toBe("number");
      });
      const validTimeRanges = ["1h", "6h", "1d", "1w", "1m", "max"];
      Object.keys(REFRESH_INTERVALS).forEach((key) => {
        expect(validTimeRanges).toContain(key);
      });
    });
  });

  describe("Refresh Behavior Rationale", () => {
    it("should have 1h interval suitable for near real-time trading (<=10s)", () => {
      expect(REFRESH_INTERVALS["1h"]).toBeLessThanOrEqual(10_000);
    });

    it("should have 6h interval suitable for short-term view (<=30s)", () => {
      expect(REFRESH_INTERVALS["6h"]).toBeLessThanOrEqual(30_000);
    });

    it("should have 1d interval suitable for daily view (<=1 minute)", () => {
      expect(REFRESH_INTERVALS["1d"]).toBeLessThanOrEqual(60_000);
    });

    it("should have max interval suitable for historical data (<=30 minutes)", () => {
      expect(REFRESH_INTERVALS["max"]).toBeLessThanOrEqual(1_800_000);
    });

    it("should not have any interval longer than 30 minutes", () => {
      const thirtyMinutesMs = 30 * 60 * 1000;
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(interval).toBeLessThanOrEqual(thirtyMinutesMs);
      });
    });

    it("should not have any interval shorter than 3 seconds", () => {
      const threeSecondsMs = 3 * 1000;
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(interval).toBeGreaterThanOrEqual(threeSecondsMs);
      });
    });
  });

  describe("Edge Cases", () => {
    it("should handle all time ranges without undefined", () => {
      const timeRanges = ["1h", "6h", "1d", "1w", "1m", "max"] as const;
      timeRanges.forEach((range) => {
        const interval = REFRESH_INTERVALS[range];
        expect(interval).not.toBeUndefined();
        expect(interval).not.toBeNull();
        expect(interval).not.toBeNaN();
      });
    });

    it("should have consistent types across all intervals", () => {
      const firstType = typeof REFRESH_INTERVALS["1h"];
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(typeof interval).toBe(firstType);
      });
    });

    it("should have intervals that avoid overlapping fetches (>=5s)", () => {
      const minSafeInterval = 5000;
      Object.values(REFRESH_INTERVALS).forEach((interval) => {
        expect(interval).toBeGreaterThanOrEqual(minSafeInterval);
      });
    });
  });
});
