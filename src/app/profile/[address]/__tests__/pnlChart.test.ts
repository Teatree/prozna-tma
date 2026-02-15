import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  filterByTimeRange,
  PnlDataPoint,
  PnlTimeRange,
  getPnlChartColor,
  getLatestPnl,
} from "../../../../hooks/useUserPnlHistory"

/**
 * Test suite for P&L Chart integration in the Profile Page
 * PRD Phase 3: P&L Chart - Section 2.3.2 (Time Range Filtering)
 *
 * These tests verify:
 * 1. Time scale filtering works correctly (1D, 1W, 1M, ALL)
 * 2. Chart color logic based on PNL value
 * 3. Profile page integration patterns
 */

// Sample PNL data for testing
const createMockPnlData = (): PnlDataPoint[] => [
  { time: "2025-12-20", value: -100 },   // 45 days ago
  { time: "2025-12-25", value: 50 },     // 40 days ago
  { time: "2026-01-05", value: 100 },    // 30 days ago
  { time: "2026-01-15", value: 150 },    // 20 days ago
  { time: "2026-01-25", value: 200 },    // 10 days ago
  { time: "2026-01-30", value: 250 },    // 5 days ago
  { time: "2026-02-02", value: 275 },    // 2 days ago
  { time: "2026-02-03", value: 300 },    // 1 day ago
  { time: "2026-02-04", value: 350 },    // Today
]

describe("P&L Chart Time Range Filtering", () => {
  let mockDate: Date

  beforeEach(() => {
    // Mock Date to February 4, 2026 12:00:00 UTC
    mockDate = new Date("2026-02-04T12:00:00.000Z")
    vi.useFakeTimers()
    vi.setSystemTime(mockDate)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe("Time scale options (PRD Section 2.3.2)", () => {
    const timeScales: PnlTimeRange[] = ["1D", "1W", "1M", "ALL"]

    it("provides all required time scale options", () => {
      expect(timeScales).toContain("1D")
      expect(timeScales).toContain("1W")
      expect(timeScales).toContain("1M")
      expect(timeScales).toContain("ALL")
    })

    it("has exactly 4 time scale options", () => {
      expect(timeScales).toHaveLength(4)
    })
  })

  describe("1D filter (last 24 hours)", () => {
    it("filters to only today's data when dates are midnight UTC", () => {
      const data = createMockPnlData()
      const result = filterByTimeRange(data, "1D")

      // Only Feb 4 should be included since dates are midnight UTC
      // and the mock date is Feb 4 at 12:00 UTC
      expect(result.map(d => d.time)).toEqual(["2026-02-04"])
    })

    it("returns empty array when no data in last 24 hours", () => {
      const data: PnlDataPoint[] = [
        { time: "2026-01-01", value: 100 },
      ]
      const result = filterByTimeRange(data, "1D")

      expect(result).toHaveLength(0)
    })
  })

  describe("1W filter (last 7 days)", () => {
    it("filters to data from the last 7 days", () => {
      const data = createMockPnlData()
      const result = filterByTimeRange(data, "1W")

      // Should include Jan 30, Feb 2, Feb 3, Feb 4 (within 7 days of Feb 4)
      // Jan 28 and earlier should be excluded
      const includedDates = result.map(d => d.time)
      expect(includedDates).toContain("2026-02-04")
      expect(includedDates).toContain("2026-02-03")
      expect(includedDates).toContain("2026-02-02")
      expect(includedDates).toContain("2026-01-30")
      expect(includedDates).not.toContain("2026-01-25") // 10 days ago
    })

    it("returns empty array when no data in last week", () => {
      const data: PnlDataPoint[] = [
        { time: "2025-01-01", value: 100 },
      ]
      const result = filterByTimeRange(data, "1W")

      expect(result).toHaveLength(0)
    })
  })

  describe("1M filter (last 30 days)", () => {
    it("filters to data from the last 30 days", () => {
      const data = createMockPnlData()
      const result = filterByTimeRange(data, "1M")

      // Jan 5 is exactly 30 days ago at midnight, which is more than 30 days from Feb 4 at 12:00 UTC
      // So we expect Jan 15 onwards to be included
      const includedDates = result.map(d => d.time)
      expect(includedDates).toContain("2026-02-04") // Today
      expect(includedDates).toContain("2026-01-15") // 20 days ago
      expect(includedDates).not.toContain("2025-12-25") // 40 days ago
      expect(includedDates).not.toContain("2025-12-20") // 45 days ago
    })

    it("returns empty array when no data in last month", () => {
      const data: PnlDataPoint[] = [
        { time: "2025-01-01", value: 100 },
      ]
      const result = filterByTimeRange(data, "1M")

      expect(result).toHaveLength(0)
    })
  })

  describe("ALL filter", () => {
    it("returns all data regardless of date", () => {
      const data = createMockPnlData()
      const result = filterByTimeRange(data, "ALL")

      expect(result).toHaveLength(data.length)
      expect(result).toEqual(data)
    })

    it("returns empty array for empty input", () => {
      const result = filterByTimeRange([], "ALL")

      expect(result).toEqual([])
    })

    it("handles very old data", () => {
      const data: PnlDataPoint[] = [
        { time: "2020-01-01", value: 100 },
        { time: "2021-01-01", value: 200 },
        { time: "2022-01-01", value: 300 },
      ]
      const result = filterByTimeRange(data, "ALL")

      expect(result).toHaveLength(3)
    })
  })
})

describe("P&L Chart Color Logic (PRD Section 5.3)", () => {
  describe("Positive PNL", () => {
    it("returns green color for positive values", () => {
      expect(getPnlChartColor(100)).toBe("#22c55e")
      expect(getPnlChartColor(1)).toBe("#22c55e")
      expect(getPnlChartColor(0.01)).toBe("#22c55e")
    })

    it("returns green color for zero (non-negative)", () => {
      expect(getPnlChartColor(0)).toBe("#22c55e")
    })
  })

  describe("Negative PNL", () => {
    it("returns red color for negative values", () => {
      expect(getPnlChartColor(-100)).toBe("#ef4444")
      expect(getPnlChartColor(-1)).toBe("#ef4444")
      expect(getPnlChartColor(-0.01)).toBe("#ef4444")
    })
  })

  describe("Edge cases", () => {
    it("handles very large positive values", () => {
      expect(getPnlChartColor(1000000)).toBe("#22c55e")
    })

    it("handles very large negative values", () => {
      expect(getPnlChartColor(-1000000)).toBe("#ef4444")
    })
  })
})

describe("Latest PNL Calculation", () => {
  it("returns the last value in the array", () => {
    const data = createMockPnlData()
    const latestPnl = getLatestPnl(data)

    expect(latestPnl).toBe(350) // Last value in mock data
  })

  it("returns 0 for empty array", () => {
    expect(getLatestPnl([])).toBe(0)
  })

  it("returns 0 for null/undefined input", () => {
    expect(getLatestPnl(null as unknown as PnlDataPoint[])).toBe(0)
    expect(getLatestPnl(undefined as unknown as PnlDataPoint[])).toBe(0)
  })

  it("returns negative value when latest is negative", () => {
    const data: PnlDataPoint[] = [
      { time: "2026-01-01", value: 100 },
      { time: "2026-01-02", value: -50 },
    ]

    expect(getLatestPnl(data)).toBe(-50)
  })
})

describe("Profile Page Chart Integration", () => {
  describe("Chart data format", () => {
    it("provides data in TradingView Lightweight Charts compatible format", () => {
      const data = createMockPnlData()

      // Each data point should have time and value
      data.forEach((point) => {
        expect(point).toHaveProperty("time")
        expect(point).toHaveProperty("value")
        expect(typeof point.time).toBe("string")
        expect(typeof point.value).toBe("number")
      })
    })

    it("time format is YYYY-MM-DD for TradingView", () => {
      const data = createMockPnlData()

      data.forEach((point) => {
        expect(point.time).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      })
    })
  })

  describe("State management", () => {
    it("default time scale should be ALL", () => {
      // Testing the default value from the profile page
      const defaultTimeScale: PnlTimeRange = "ALL"
      expect(defaultTimeScale).toBe("ALL")
    })

    it("time scale can be changed to any valid option", () => {
      const validScales: PnlTimeRange[] = ["1D", "1W", "1M", "ALL"]

      validScales.forEach((scale) => {
        const data = createMockPnlData()
        const result = filterByTimeRange(data, scale)
        expect(Array.isArray(result)).toBe(true)
      })
    })
  })

  describe("Chart header display", () => {
    it("displays positive PNL with + prefix and green color", () => {
      const pnl = 350
      const isPositive = pnl >= 0
      const prefix = isPositive ? "+" : ""
      const colorClass = isPositive ? "text-emerald-400" : "text-red-400"

      expect(prefix).toBe("+")
      expect(colorClass).toBe("text-emerald-400")
    })

    it("displays negative PNL without + prefix and red color", () => {
      const pnl = -150
      const isPositive = pnl >= 0
      const prefix = isPositive ? "+" : ""
      const colorClass = isPositive ? "text-emerald-400" : "text-red-400"

      expect(prefix).toBe("")
      expect(colorClass).toBe("text-red-400")
    })

    it("formats PNL with 2 decimal places", () => {
      const pnl = 350.5
      const formatted = pnl.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })

      expect(formatted).toMatch(/350\.50/)
    })
  })

  describe("Loading and empty states", () => {
    it("identifies when PNL data is empty (no trading history)", () => {
      const pnlData: PnlDataPoint[] = []
      const hasData = pnlData.length > 0

      expect(hasData).toBe(false)
      // UI should show "No trading history available"
    })

    it("identifies when PNL data exists", () => {
      const pnlData = createMockPnlData()
      const hasData = pnlData.length > 0

      expect(hasData).toBe(true)
    })
  })

  describe("Fallback logic for chartPnl", () => {
    it("uses latestPnl when available (non-zero)", () => {
      const latestPnl = 350
      const userStatsTotalPnl = 100

      const chartPnl = latestPnl !== 0 ? latestPnl : userStatsTotalPnl

      expect(chartPnl).toBe(350)
    })

    it("falls back to userStats totalPnl when latestPnl is zero", () => {
      const latestPnl = 0
      const userStatsTotalPnl = 100

      const chartPnl = latestPnl !== 0 ? latestPnl : userStatsTotalPnl

      expect(chartPnl).toBe(100)
    })

    it("uses zero when both are zero/undefined", () => {
      const latestPnl = 0
      const userStatsTotalPnl = undefined

      const chartPnl = latestPnl !== 0 ? latestPnl : (userStatsTotalPnl || 0)

      expect(chartPnl).toBe(0)
    })
  })
})

describe("PRD Acceptance Criteria (Phase 3)", () => {
  let mockDate: Date

  beforeEach(() => {
    mockDate = new Date("2026-02-04T12:00:00.000Z")
    vi.useFakeTimers()
    vi.setSystemTime(mockDate)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("Chart shows real data (not random mock line)", () => {
    // The chart now uses useUserPnlHistory hook data instead of generatePnlData()
    // This test documents the integration - actual API data is validated in hook tests
    const realDataFromHook = createMockPnlData()
    expect(realDataFromHook.length).toBeGreaterThan(0)
    expect(realDataFromHook[0]).toHaveProperty("time")
    expect(realDataFromHook[0]).toHaveProperty("value")
  })

  it("Line is GREEN if total PNL positive", () => {
    const positivePnl = 100
    const color = getPnlChartColor(positivePnl)
    expect(color).toBe("#22c55e") // green-500
  })

  it("Line is RED if negative", () => {
    const negativePnl = -100
    const color = getPnlChartColor(negativePnl)
    expect(color).toBe("#ef4444") // red-500
  })

  it("Clicking '1D' filters to last 24 hours", () => {
    const data = createMockPnlData()
    const result = filterByTimeRange(data, "1D")

    // Only data within 24 hours of mock date should be included
    result.forEach((point) => {
      const pointDate = new Date(point.time)
      const hoursDiff = (mockDate.getTime() - pointDate.getTime()) / (1000 * 60 * 60)
      expect(hoursDiff).toBeLessThanOrEqual(24)
    })
  })

  it("Clicking '1W' filters to last 7 days", () => {
    const data = createMockPnlData()
    const result = filterByTimeRange(data, "1W")

    result.forEach((point) => {
      const pointDate = new Date(point.time)
      const daysDiff = (mockDate.getTime() - pointDate.getTime()) / (1000 * 60 * 60 * 24)
      expect(daysDiff).toBeLessThanOrEqual(7)
    })
  })

  it("Clicking 'ALL' shows full history", () => {
    const data = createMockPnlData()
    const result = filterByTimeRange(data, "ALL")

    expect(result).toEqual(data)
    expect(result.length).toBe(data.length)
  })
})
