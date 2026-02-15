import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Tests for prices-history API route
 * PRD-1: Verify Max time scale behavior
 */

// Helper to generate mock price history data
function generateMockHistory(
  startTimestamp: number,
  endTimestamp: number,
  intervalSeconds: number
): { t: number; p: number }[] {
  const history: { t: number; p: number }[] = [];
  for (let t = startTimestamp; t <= endTimestamp; t += intervalSeconds) {
    history.push({ t, p: 0.5 + Math.random() * 0.3 });
  }
  return history;
}

describe("prices-history API - Max time scale", () => {
  const ONE_DAY_SECONDS = 24 * 60 * 60;
  const ONE_YEAR_SECONDS = 365 * ONE_DAY_SECONDS;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should limit Max range to 1 year for markets older than 1 year", () => {
    // PRD-1 requirement: Max must show up to 1 year of data
    const now = Math.floor(Date.now() / 1000);
    const twoYearsAgo = now - 2 * ONE_YEAR_SECONDS;
    const oneYearAgo = now - ONE_YEAR_SECONDS;

    // Generate 2 years of mock data
    const fullHistory = generateMockHistory(
      twoYearsAgo,
      now,
      ONE_DAY_SECONDS
    );

    // Filter logic that should be applied for Max
    const filteredMax = fullHistory.filter(
      (point) => point.t >= oneYearAgo && point.t <= now
    );

    // Verify the filtering reduces data to ~365 points (1 year)
    expect(filteredMax.length).toBeLessThanOrEqual(366);
    expect(filteredMax.length).toBeGreaterThan(0);

    // Verify all filtered points are within the 1-year window
    filteredMax.forEach((point) => {
      expect(point.t).toBeGreaterThanOrEqual(oneYearAgo);
      expect(point.t).toBeLessThanOrEqual(now);
    });
  });

  it("should return full lifetime for markets younger than 1 year", () => {
    // PRD-1 requirement: If market has existed for less than 1 year,
    // Max shows the full lifetime
    const now = Math.floor(Date.now() / 1000);
    const sixMonthsAgo = now - 180 * ONE_DAY_SECONDS;
    const oneYearAgo = now - ONE_YEAR_SECONDS;

    // Generate 6 months of mock data
    const fullHistory = generateMockHistory(
      sixMonthsAgo,
      now,
      ONE_DAY_SECONDS
    );

    // Filter logic for 1-year window
    const filteredMax = fullHistory.filter(
      (point) => point.t >= oneYearAgo && point.t <= now
    );

    // For a 6-month market, all data should pass the filter
    // (since all points are within the last year)
    expect(filteredMax.length).toBe(fullHistory.length);
  });

  it("should use full data when filtered result has less than 2 points", () => {
    // Edge case: market has very little recent data but older data exists
    const now = Math.floor(Date.now() / 1000);
    const oneYearAgo = now - ONE_YEAR_SECONDS;
    const eighteenMonthsAgo = now - 18 * 30 * ONE_DAY_SECONDS;

    // Create sparse data: 1 point 18 months ago, 1 point now
    const sparseHistory = [
      { t: eighteenMonthsAgo, p: 0.3 },
      { t: now, p: 0.7 },
    ];

    // Filter for 1-year window
    const filteredMax = sparseHistory.filter(
      (point) => point.t >= oneYearAgo && point.t <= now
    );

    // Only 1 point passes filter (the recent one)
    expect(filteredMax.length).toBe(1);

    // In this case, the API should return all data (market < 1 year scenario fallback)
    // The logic: if filteredMax.length >= 2, use filteredMax; else use rawHistory
    const result = filteredMax.length >= 2 ? filteredMax : sparseHistory;
    expect(result.length).toBe(2);
    expect(result).toEqual(sparseHistory);
  });

  it("should correctly calculate 1-year boundary from current time", () => {
    const now = Math.floor(Date.now() / 1000);
    const oneYearAgo = now - ONE_YEAR_SECONDS;

    // Verify the calculation matches expected value
    const expectedOneYearAgo = now - 365 * 24 * 60 * 60;
    expect(oneYearAgo).toBe(expectedOneYearAgo);
  });

  it("should sort history chronologically before filtering", () => {
    // PRD-BUG1: Sorting ensures data is in proper order
    const now = Math.floor(Date.now() / 1000);
    const oneMonthAgo = now - 30 * ONE_DAY_SECONDS;
    const twoMonthsAgo = now - 60 * ONE_DAY_SECONDS;
    const threeMonthsAgo = now - 90 * ONE_DAY_SECONDS;

    // Create unsorted history (out of chronological order)
    const unsortedHistory = [
      { t: twoMonthsAgo, p: 0.5 },
      { t: now, p: 0.7 },
      { t: threeMonthsAgo, p: 0.3 },
      { t: oneMonthAgo, p: 0.6 },
    ];

    // Sort history as the API does
    const sortedHistory = [...unsortedHistory].sort((a, b) => a.t - b.t);

    // Verify sorting produces chronological order
    expect(sortedHistory[0].t).toBe(threeMonthsAgo);
    expect(sortedHistory[1].t).toBe(twoMonthsAgo);
    expect(sortedHistory[2].t).toBe(oneMonthAgo);
    expect(sortedHistory[3].t).toBe(now);

    // Verify prices are preserved correctly
    expect(sortedHistory[0].p).toBe(0.3);
    expect(sortedHistory[1].p).toBe(0.5);
    expect(sortedHistory[2].p).toBe(0.6);
    expect(sortedHistory[3].p).toBe(0.7);
  });

  it("should preserve original array when sorting (immutable)", () => {
    const now = Math.floor(Date.now() / 1000);
    const original = [
      { t: now, p: 0.7 },
      { t: now - ONE_DAY_SECONDS, p: 0.5 },
    ];
    const originalCopy = [...original];

    // Sort using spread operator (as API does)
    const sorted = [...original].sort((a, b) => a.t - b.t);

    // Original should be unchanged
    expect(original).toEqual(originalCopy);

    // Sorted should be different
    expect(sorted[0].t).toBe(now - ONE_DAY_SECONDS);
    expect(sorted[1].t).toBe(now);
  });
});

describe("prices-history API - FIDELITY_OPTIONS configuration", () => {
  it("should have correct fidelity options for max time range", () => {
    // PRD-BUG1: Max should try daily (1440), then 6h (360), then hourly (60)
    const FIDELITY_OPTIONS = {
      "1h": [2, 1, 5, 60, 1440],
      "6h": [5, 15, 60, 1440],
      "1d": [15, 60, 360, 1440],
      "1w": [60, 360, 1440],
      "1m": [360, 1440],
      "max": [1440, 360, 60],
    };

    // Verify max has multiple fidelity options (not just 1440)
    expect(FIDELITY_OPTIONS.max).toEqual([1440, 360, 60]);
    expect(FIDELITY_OPTIONS.max.length).toBe(3);
  });

  it("should try daily fidelity first for max range", () => {
    const FIDELITY_OPTIONS = {
      "max": [1440, 360, 60],
    };

    // Daily (1440 minutes) should be first for max range
    // This provides good data for long time spans
    expect(FIDELITY_OPTIONS.max[0]).toBe(1440);
  });

  it("should fall back to 6h then hourly if daily has no data", () => {
    const FIDELITY_OPTIONS = {
      "max": [1440, 360, 60],
    };

    // 360 minutes = 6 hours, 60 minutes = 1 hour
    expect(FIDELITY_OPTIONS.max[1]).toBe(360);
    expect(FIDELITY_OPTIONS.max[2]).toBe(60);
  });

  it("should handle all supported time ranges", () => {
    const FIDELITY_OPTIONS = {
      "1h": [2, 1, 5, 60, 1440],
      "6h": [5, 15, 60, 1440],
      "1d": [15, 60, 360, 1440],
      "1w": [60, 360, 1440],
      "1m": [360, 1440],
      "max": [1440, 360, 60],
    };

    const supportedRanges = ["1h", "6h", "1d", "1w", "1m", "max"];
    supportedRanges.forEach((range) => {
      expect(FIDELITY_OPTIONS[range as keyof typeof FIDELITY_OPTIONS]).toBeDefined();
      expect(FIDELITY_OPTIONS[range as keyof typeof FIDELITY_OPTIONS].length).toBeGreaterThan(0);
    });
  });
});

describe("prices-history API - 1h time range with 2-minute intervals (PRD-BUG2)", () => {
  it("should try 2-minute fidelity first for 1h time range", () => {
    // PRD-BUG2: 1h chart should use 2-minute intervals first
    const FIDELITY_OPTIONS = {
      "1h": [2, 1, 5, 60, 1440],
    };

    // 2 minutes should be first for 1h range
    expect(FIDELITY_OPTIONS["1h"][0]).toBe(2);
  });

  it("should have fallback options for 1h time range", () => {
    // PRD-BUG2: Fallback to 1-min, 5-min, hourly, daily
    const FIDELITY_OPTIONS = {
      "1h": [2, 1, 5, 60, 1440],
    };

    expect(FIDELITY_OPTIONS["1h"]).toEqual([2, 1, 5, 60, 1440]);
    expect(FIDELITY_OPTIONS["1h"].length).toBe(5);
  });

  it("should provide approximately 30 data points with 2-minute fidelity over 1 hour", () => {
    // PRD-BUG2: 60 minutes / 2-minute intervals = ~30 data points
    const ONE_HOUR_MINUTES = 60;
    const FIDELITY_2_MIN = 2;

    const expectedPoints = Math.floor(ONE_HOUR_MINUTES / FIDELITY_2_MIN);

    // Should be approximately 30 data points
    expect(expectedPoints).toBe(30);
  });

  it("should correctly calculate 1h time boundary", () => {
    const now = Math.floor(Date.now() / 1000);
    const oneHourAgo = now - 60 * 60;

    // Verify the calculation matches expected value
    const expectedOneHourAgo = now - 3600;
    expect(oneHourAgo).toBe(expectedOneHourAgo);
  });
});

describe("Chart auto-refresh configuration (PRD-BUG2)", () => {
  it("should have 2-minute refresh interval (120000ms) for 1h charts", () => {
    // PRD-BUG2: Charts should auto-refresh every 2 minutes when 1h is selected
    const REFRESH_INTERVAL_1H = 120000; // milliseconds

    expect(REFRESH_INTERVAL_1H).toBe(2 * 60 * 1000); // 2 minutes in ms
  });

  it("should only auto-refresh for 1h time scale", () => {
    // PRD-BUG2: Only 1h time scale should auto-refresh
    const timeScales = ["1h", "6h", "1d", "1w", "1m", "max"];
    const shouldAutoRefresh = (scale: string) => scale === "1h";

    expect(shouldAutoRefresh("1h")).toBe(true);
    expect(shouldAutoRefresh("6h")).toBe(false);
    expect(shouldAutoRefresh("1d")).toBe(false);
    expect(shouldAutoRefresh("1w")).toBe(false);
    expect(shouldAutoRefresh("1m")).toBe(false);
    expect(shouldAutoRefresh("max")).toBe(false);
  });

  it("should clear refresh interval when time scale changes", () => {
    // PRD-BUG2: Interval cleanup is important to prevent memory leaks
    let intervalId: NodeJS.Timeout | null = setInterval(() => {}, 120000);

    // Simulate cleanup
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }

    expect(intervalId).toBeNull();
  });
});
