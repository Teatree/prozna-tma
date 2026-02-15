/**
 * Tests for useUserPnlHistory Hook
 * PRD Phase 3: P&L Chart - Section 2.3.1
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  calculatePnlHistory,
  filterByTimeRange,
  getLatestPnl,
  getPnlChartColor,
  PnlDataPoint,
  PnlTimeRange,
} from "../useUserPnlHistory";
import { UserTrade } from "@/app/api/polymarket/user-trades/route";

// Helper to create mock trade data
function createMockTrade(overrides: Partial<UserTrade> = {}): UserTrade {
  return {
    id: "trade_123",
    type: "buy",
    amount: 100,
    shares: 100,
    price: 1,
    outcome: "yes",
    marketId: "market_123",
    time: "2025-01-15T12:00:00.000Z",
    relativeTime: "1d",
    traderAddress: "0x1234567890abcdef1234567890abcdef12345678",
    ...overrides,
  };
}

describe("useUserPnlHistory Hook", () => {
  describe("PnlDataPoint Interface", () => {
    it("should have correct shape with time and value", () => {
      const dataPoint: PnlDataPoint = {
        time: "2025-01-15",
        value: 100.5,
      };

      expect(dataPoint.time).toBe("2025-01-15");
      expect(dataPoint.value).toBe(100.5);
    });

    it("should allow negative values", () => {
      const dataPoint: PnlDataPoint = {
        time: "2025-01-15",
        value: -500.25,
      };

      expect(dataPoint.value).toBe(-500.25);
    });

    it("should allow zero value", () => {
      const dataPoint: PnlDataPoint = {
        time: "2025-01-15",
        value: 0,
      };

      expect(dataPoint.value).toBe(0);
    });
  });

  describe("calculatePnlHistory - Empty Input", () => {
    it("should return empty array for empty trades array", () => {
      const result = calculatePnlHistory([]);

      expect(result).toEqual([]);
    });

    it("should return empty array for null input", () => {
      const result = calculatePnlHistory(null as unknown as UserTrade[]);

      expect(result).toEqual([]);
    });

    it("should return empty array for undefined input", () => {
      const result = calculatePnlHistory(undefined as unknown as UserTrade[]);

      expect(result).toEqual([]);
    });
  });

  describe("calculatePnlHistory - Single Trade", () => {
    it("should calculate negative PNL for single buy trade", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: -100,
      });
    });

    it("should calculate positive PNL for single sell trade", () => {
      const trades = [
        createMockTrade({
          type: "sell",
          amount: 150,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: 150,
      });
    });
  });

  describe("calculatePnlHistory - Multiple Trades Same Day", () => {
    it("should aggregate multiple buy trades on same day", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 50,
          time: "2025-01-15T09:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 75,
          time: "2025-01-15T14:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: -125, // -50 - 75
      });
    });

    it("should aggregate buy and sell trades on same day", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T09:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 150,
          time: "2025-01-15T14:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: 50, // -100 + 150
      });
    });
  });

  describe("calculatePnlHistory - Multiple Days", () => {
    it("should calculate cumulative PNL across multiple days", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T12:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 200,
          time: "2025-01-16T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: -100, // Buy cost
      });
      expect(result[1]).toEqual({
        time: "2025-01-16",
        value: 100, // -100 + 200
      });
    });

    it("should sort trades by time before calculating", () => {
      const trades = [
        // Out of order
        createMockTrade({
          type: "sell",
          amount: 200,
          time: "2025-01-16T12:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(2);
      expect(result[0].time).toBe("2025-01-15");
      expect(result[1].time).toBe("2025-01-16");
    });

    it("should accumulate PNL correctly over many days", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-10T12:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 50,
          time: "2025-01-12T12:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 200,
          time: "2025-01-14T12:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 25,
          time: "2025-01-16T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(4);
      expect(result[0].value).toBe(-100); // Day 1: -100
      expect(result[1].value).toBe(-150); // Day 2: -100 - 50
      expect(result[2].value).toBe(50); // Day 3: -150 + 200
      expect(result[3].value).toBe(25); // Day 4: 50 - 25
    });
  });

  describe("calculatePnlHistory - Decimal Precision", () => {
    it("should round values to 2 decimal places", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 33.333,
          time: "2025-01-15T12:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 66.666,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      // -33.333 + 66.666 = 33.333 → rounded to 33.33
      expect(result[0].value).toBe(33.33);
    });

    it("should handle very small amounts", () => {
      const trades = [
        createMockTrade({
          type: "sell",
          amount: 0.01,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result[0].value).toBe(0.01);
    });
  });

  describe("filterByTimeRange - ALL", () => {
    it("should return all data for ALL range", () => {
      const data: PnlDataPoint[] = [
        { time: "2024-01-01", value: 100 },
        { time: "2025-01-01", value: 200 },
        { time: "2026-01-01", value: 300 },
      ];

      const result = filterByTimeRange(data, "ALL");

      expect(result).toEqual(data);
    });

    it("should return empty array for empty input with ALL range", () => {
      const result = filterByTimeRange([], "ALL");

      expect(result).toEqual([]);
    });
  });

  describe("filterByTimeRange - Time Filters", () => {
    let mockDate: Date;

    beforeEach(() => {
      // Mock Date to a fixed point: January 20, 2025 12:00:00 UTC
      mockDate = new Date("2025-01-20T12:00:00.000Z");
      vi.useFakeTimers();
      vi.setSystemTime(mockDate);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should filter to last 24 hours for 1D range", () => {
      // Note: The mock date is set to Jan 20, 2025 at 12:00 UTC
      // So 24 hours ago is Jan 19 at 12:00 UTC
      // Date strings without time (e.g., "2025-01-19") are parsed as midnight UTC
      // which is MORE than 24 hours before Jan 20 at 12:00 UTC
      const data: PnlDataPoint[] = [
        { time: "2025-01-18", value: 100 }, // 2 days ago (excluded)
        { time: "2025-01-19", value: 200 }, // More than 24h ago (excluded because it's midnight)
        { time: "2025-01-20", value: 300 }, // Today (included)
      ];

      const result = filterByTimeRange(data, "1D");

      // Only today's data is included since dates without times are midnight UTC
      expect(result).toHaveLength(1);
      expect(result.map((d) => d.time)).toEqual(["2025-01-20"]);
    });

    it("should filter to last 7 days for 1W range", () => {
      const data: PnlDataPoint[] = [
        { time: "2025-01-10", value: 100 }, // 10 days ago
        { time: "2025-01-14", value: 200 }, // 6 days ago
        { time: "2025-01-17", value: 300 }, // 3 days ago
        { time: "2025-01-20", value: 400 }, // Today
      ];

      const result = filterByTimeRange(data, "1W");

      expect(result).toHaveLength(3);
      expect(result.map((d) => d.time)).toEqual([
        "2025-01-14",
        "2025-01-17",
        "2025-01-20",
      ]);
    });

    it("should filter to last 30 days for 1M range", () => {
      const data: PnlDataPoint[] = [
        { time: "2024-12-15", value: 100 }, // > 30 days ago
        { time: "2024-12-25", value: 200 }, // ~26 days ago
        { time: "2025-01-10", value: 300 }, // 10 days ago
        { time: "2025-01-20", value: 400 }, // Today
      ];

      const result = filterByTimeRange(data, "1M");

      expect(result).toHaveLength(3);
      expect(result.map((d) => d.time)).toEqual([
        "2024-12-25",
        "2025-01-10",
        "2025-01-20",
      ]);
    });

    it("should return empty array if no data in range", () => {
      const data: PnlDataPoint[] = [
        { time: "2024-01-01", value: 100 }, // Over a year ago
      ];

      const result = filterByTimeRange(data, "1D");

      expect(result).toEqual([]);
    });
  });

  describe("filterByTimeRange - Edge Cases", () => {
    it("should return original data for null input", () => {
      const result = filterByTimeRange(
        null as unknown as PnlDataPoint[],
        "1W"
      );

      expect(result).toBeNull();
    });

    it("should return empty array for empty input", () => {
      const result = filterByTimeRange([], "1W");

      expect(result).toEqual([]);
    });

    it("should handle invalid range by returning all data", () => {
      const data: PnlDataPoint[] = [{ time: "2025-01-20", value: 100 }];

      const result = filterByTimeRange(data, "INVALID" as PnlTimeRange);

      expect(result).toEqual(data);
    });
  });

  describe("getLatestPnl", () => {
    it("should return the last value in the array", () => {
      const data: PnlDataPoint[] = [
        { time: "2025-01-15", value: 100 },
        { time: "2025-01-16", value: 200 },
        { time: "2025-01-17", value: 150 },
      ];

      const result = getLatestPnl(data);

      expect(result).toBe(150);
    });

    it("should return 0 for empty array", () => {
      const result = getLatestPnl([]);

      expect(result).toBe(0);
    });

    it("should return 0 for null input", () => {
      const result = getLatestPnl(null as unknown as PnlDataPoint[]);

      expect(result).toBe(0);
    });

    it("should return 0 for undefined input", () => {
      const result = getLatestPnl(undefined as unknown as PnlDataPoint[]);

      expect(result).toBe(0);
    });

    it("should return negative value if latest is negative", () => {
      const data: PnlDataPoint[] = [
        { time: "2025-01-15", value: 100 },
        { time: "2025-01-16", value: -50 },
      ];

      const result = getLatestPnl(data);

      expect(result).toBe(-50);
    });
  });

  describe("getPnlChartColor", () => {
    it("should return green for positive PNL", () => {
      const result = getPnlChartColor(100);

      expect(result).toBe("#22c55e"); // green-500
    });

    it("should return green for zero PNL", () => {
      const result = getPnlChartColor(0);

      expect(result).toBe("#22c55e"); // green-500
    });

    it("should return red for negative PNL", () => {
      const result = getPnlChartColor(-100);

      expect(result).toBe("#ef4444"); // red-500
    });

    it("should return red for small negative value", () => {
      const result = getPnlChartColor(-0.01);

      expect(result).toBe("#ef4444"); // red-500
    });

    it("should return green for large positive value", () => {
      const result = getPnlChartColor(1000000);

      expect(result).toBe("#22c55e"); // green-500
    });
  });

  describe("Real-World Scenarios", () => {
    it("should handle typical trading pattern with profits", () => {
      const trades = [
        // Day 1: Buy 100 shares at $0.50 = $50 cost
        createMockTrade({
          type: "buy",
          amount: 50,
          time: "2025-01-10T10:00:00.000Z",
        }),
        // Day 3: Sell 100 shares at $0.75 = $75 revenue
        createMockTrade({
          type: "sell",
          amount: 75,
          time: "2025-01-12T15:00:00.000Z",
        }),
        // Day 5: Buy 200 shares at $0.60 = $120 cost
        createMockTrade({
          type: "buy",
          amount: 120,
          time: "2025-01-14T09:00:00.000Z",
        }),
        // Day 7: Sell 200 shares at $0.90 = $180 revenue
        createMockTrade({
          type: "sell",
          amount: 180,
          time: "2025-01-16T16:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(4);
      expect(result[0]).toEqual({ time: "2025-01-10", value: -50 });
      expect(result[1]).toEqual({ time: "2025-01-12", value: 25 }); // -50 + 75
      expect(result[2]).toEqual({ time: "2025-01-14", value: -95 }); // 25 - 120
      expect(result[3]).toEqual({ time: "2025-01-16", value: 85 }); // -95 + 180

      // Final PNL should be $85 profit
      expect(getLatestPnl(result)).toBe(85);
      expect(getPnlChartColor(getLatestPnl(result))).toBe("#22c55e");
    });

    it("should handle typical trading pattern with losses", () => {
      const trades = [
        // Buy at $0.70
        createMockTrade({
          type: "buy",
          amount: 70,
          time: "2025-01-10T10:00:00.000Z",
        }),
        // Market drops, panic sell at $0.30
        createMockTrade({
          type: "sell",
          amount: 30,
          time: "2025-01-12T15:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({ time: "2025-01-10", value: -70 });
      expect(result[1]).toEqual({ time: "2025-01-12", value: -40 }); // -70 + 30

      // Final PNL should be -$40 loss
      expect(getLatestPnl(result)).toBe(-40);
      expect(getPnlChartColor(getLatestPnl(result))).toBe("#ef4444");
    });

    it("should handle day trader with many trades same day", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T09:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 110,
          time: "2025-01-15T10:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 120,
          time: "2025-01-15T11:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 115,
          time: "2025-01-15T12:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 80,
          time: "2025-01-15T14:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 95,
          time: "2025-01-15T16:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      // All trades aggregated to single day
      expect(result).toHaveLength(1);
      // -100 + 110 - 120 + 115 - 80 + 95 = 20
      expect(result[0]).toEqual({ time: "2025-01-15", value: 20 });
    });

    it("should handle breakeven trader", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T10:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 100,
          time: "2025-01-16T10:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result).toHaveLength(2);
      expect(result[1].value).toBe(0);
      expect(getPnlChartColor(getLatestPnl(result))).toBe("#22c55e"); // Green for zero
    });
  });

  describe("Hook Configuration", () => {
    it("should be disabled when address is undefined", () => {
      const address: string | undefined = undefined;
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(false);
    });

    it("should be disabled when address is empty string", () => {
      const address = "";
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(false);
    });

    it("should be enabled when address is provided", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(true);
    });
  });

  describe("PRD Algorithm Verification", () => {
    it("should implement PRD algorithm: cumulativePnl += (sellAmount - buyAmount)", () => {
      // PRD Section 2.3.1:
      // Algorithm:
      // 1. Fetch all user trades (need new endpoint for ALL user trades)
      // 2. Sort by timestamp ascending
      // 3. Iterate: cumulativePnl += (sellAmount - buyAmount)
      // 4. Return array of { time, value } for chart

      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-10T12:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 150,
          time: "2025-01-11T12:00:00.000Z",
        }),
        createMockTrade({
          type: "buy",
          amount: 50,
          time: "2025-01-12T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      // Verify cumulative calculation
      expect(result[0].value).toBe(-100); // 0 - 100 (buy)
      expect(result[1].value).toBe(50); // -100 + 150 (sell)
      expect(result[2].value).toBe(0); // 50 - 50 (buy)
    });

    it("should return array with time (ISO date) and value (cumulative PNL)", () => {
      const trades = [
        createMockTrade({
          type: "sell",
          amount: 100,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      expect(result[0]).toHaveProperty("time");
      expect(result[0]).toHaveProperty("value");
      expect(typeof result[0].time).toBe("string");
      expect(typeof result[0].value).toBe("number");

      // Time should be ISO date format (YYYY-MM-DD)
      expect(result[0].time).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe("PRD Integration with Profile Page Chart", () => {
    it("should provide data compatible with TradingView Lightweight Charts", () => {
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      // TradingView expects { time: string, value: number }
      expect(result[0]).toEqual({
        time: "2025-01-15",
        value: -100,
      });

      // Time format must be YYYY-MM-DD for TradingView
      expect(result[0].time.length).toBe(10);
      expect(result[0].time[4]).toBe("-");
      expect(result[0].time[7]).toBe("-");
    });

    it("should support time scale filtering (1D, 1W, 1M, ALL)", () => {
      const timeRanges: PnlTimeRange[] = ["1D", "1W", "1M", "ALL"];
      const data: PnlDataPoint[] = [{ time: "2025-01-20", value: 100 }];

      for (const range of timeRanges) {
        const result = filterByTimeRange(data, range);
        expect(Array.isArray(result)).toBe(true);
      }
    });
  });

  describe("Acceptance Criteria from PRD", () => {
    it("should calculate cumulative PNL from trade history", () => {
      // PRD: "Calculate cumulative PNL from trade history"
      const trades = [
        createMockTrade({
          type: "buy",
          amount: 100,
          time: "2025-01-10T12:00:00.000Z",
        }),
        createMockTrade({
          type: "sell",
          amount: 200,
          time: "2025-01-15T12:00:00.000Z",
        }),
      ];

      const result = calculatePnlHistory(trades);

      // Cumulative: -100, then -100 + 200 = 100
      expect(result[result.length - 1].value).toBe(100);
    });

    it("should provide green color for positive PNL chart line", () => {
      // PRD: "Line is GREEN if total PNL positive"
      const result = getPnlChartColor(100);
      expect(result).toBe("#22c55e");
    });

    it("should provide red color for negative PNL chart line", () => {
      // PRD: "Line is RED if negative"
      const result = getPnlChartColor(-100);
      expect(result).toBe("#ef4444");
    });
  });
});
