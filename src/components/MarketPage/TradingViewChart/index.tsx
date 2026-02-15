"use client";

/**
 * TradingViewChart - Multi-line overview chart using TradingView Lightweight Charts
 *
 * This component replaces the MUI X Charts implementation with TradingView
 * Lightweight Charts while maintaining feature parity.
 *
 * Features:
 * - Multiple line series (up to 5 markets)
 * - Time range selection (1h, 6h, 1d, 1w, 1m, max)
 * - Auto-refresh based on time range
 * - Crosshair with magnet mode
 * - Custom tooltip and legend
 * - Responsive sizing via ResizeObserver
 */

import { useRef, useEffect, useState, useCallback, useMemo } from "react";
import { createChart, ColorType, CrosshairMode, LineStyle, LineSeries } from "lightweight-charts";
import type { IChartApi, ISeriesApi, UTCTimestamp, DeepPartial, ChartOptions, LineData, MouseEventParams } from "lightweight-charts";

import type { UIMarket, TimeRange } from "../types";
import { CHART_COLORS } from "../types";
import ChartTooltip from "./ChartTooltip";
import type { TooltipMarketData } from "./ChartTooltip";
import ChartLegend from "./ChartLegend";
import type { LegendMarketData } from "./ChartLegend";

// Re-export types for use by consuming code
export type { IChartApi, ISeriesApi, UTCTimestamp, DeepPartial, ChartOptions, LineData };

/**
 * Sports/Esports/Tennis outcome colors (PRD Section 2.2)
 * Fixed color assignment based on outcome position
 */
const SPORTS_OUTCOME_COLORS = {
  team1: "#22c55e",  // Green - First team/player (Yes outcome)
  team2: "#ef4444",  // Red - Second team/player (No outcome)
  draw: "#6b7280",   // Gray - Draw/Tie outcome
};

// Export for testing
export { SPORTS_OUTCOME_COLORS };

/**
 * Maximum number of markets to display in the chart (PRD Section 2.3)
 */
const MAX_CHART_LINES = 5;

// Export for testing
export { MAX_CHART_LINES };

/**
 * Price history point from the API
 * API returns { t: number (Unix seconds), p: number (0-1 decimal) }
 */
interface PriceHistoryPoint {
  t: number;  // Unix timestamp in seconds
  p: number;  // Price as decimal (0-1)
}

/**
 * Convert API price history data to TradingView format
 *
 * PRD Section 5.4: Data Format Conversion
 * - API returns { t: Unix timestamp in seconds, p: 0-1 decimal }
 * - TradingView needs { time: UTCTimestamp, value: 0-100 percentage }
 *
 * IMPORTANT: TradingView requires data to be sorted by time ascending
 * and have NO duplicate timestamps. This function dedupes and sorts.
 *
 * @param apiData - Array of price history points from the API
 * @returns Array of LineData suitable for TradingView line series
 */
function convertToTradingViewData(apiData: PriceHistoryPoint[], fillToNow: boolean = false): LineData[] {
  // Filter out invalid points
  const validPoints = apiData.filter(p =>
    p && typeof p.t === 'number' && !isNaN(p.t) &&
    p.p !== null && p.p !== undefined && !isNaN(p.p)
  );

  // Sort by timestamp ascending
  const sorted = [...validPoints].sort((a, b) => a.t - b.t);

  // Issue 4: Fill forward to current time if needed
  if (fillToNow && sorted.length > 0) {
    const lastPoint = sorted[sorted.length - 1];
    const nowSeconds = Math.floor(Date.now() / 1000);
    // Only add if gap is significant (> 30s) and last point is in the past
    // Reduced threshold to 30s to catch smaller gaps
    // Debug 1d Gap: Log values
    console.log(`FillToNow Check: Last=${lastPoint.t}, Now=${nowSeconds}, Gap=${nowSeconds - lastPoint.t}`);

    if (nowSeconds - lastPoint.t > 30 && lastPoint.t < nowSeconds) {
      sorted.push({
        t: nowSeconds,
        p: lastPoint.p
      });
      console.log("FillToNow: Pushed point at", nowSeconds);
    } else {
      console.log("FillToNow: Skipped.");
    }
  }

  // Dedupe by timestamp (keep last value for each timestamp)
  const dedupedMap = new Map<number, number>();
  sorted.forEach(p => {
    dedupedMap.set(p.t, p.p * 100); // Convert to percentage 0-100
  });

  const uniqueSorted = Array.from(dedupedMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([time, value]) => ({
      time: time as UTCTimestamp,
      value
    }));

  return uniqueSorted;
}

/**
 * Helper to add start point to data if needed (Fill Backwards)
 * Used to fill empty space on the left side of the chart
 */
function fillDataBackwards(data: LineData[], startTime: number): LineData[] {
  if (data.length === 0) return data;

  const firstPoint = data[0];
  const firstTime = firstPoint.time as number;

  // If first point is significantly after start time (> 1 min gap), prepend start point
  if (firstTime > startTime + 60) {
    return [
      { time: startTime as UTCTimestamp, value: firstPoint.value },
      ...data
    ];
  }
  return data;
}

// Export for testing
export { convertToTradingViewData };
export type { PriceHistoryPoint };

/**
 * Add a line series to the chart with specified configuration
 *
 * PRD Section 5.6: Adding Line Series
 * - Uses LineSeries with configured color and line width
 * - Hides price line and last value label
 * - Enables crosshair marker with configured radius
 *
 * @param chart - TradingView chart instance
 * @param data - Array of LineData points
 * @param color - Line color (hex string)
 * @param lineWidth - Line width in pixels (default: 2)
 * @returns The created line series instance
 */
function addMarketLine(
  chart: IChartApi,
  data: LineData[],
  color: string,
  lineWidth: number = CHART_CONFIG.lineWidth
): ISeriesApi<"Line"> | null {
  try {
    const lineSeries = chart.addSeries(LineSeries, {
      color: color,
      lineWidth: lineWidth as 1 | 2 | 3 | 4, // TradingView LineWidth type
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: CHART_CONFIG.crosshairMarkerRadius,
    });

    if (!lineSeries) {
      return null;
    }

    lineSeries.setData(data);
    return lineSeries;
  } catch {
    // Chart may have been destroyed during async operation (race condition).
    // lightweight-charts throws "Value is null" when internal model is gone.
    return null;
  }
}

// Export for testing
export { addMarketLine };

/**
 * Check if a market is a valid candidate for charting
 * Filters out placeholder markets (no real price data) and closed markets
 *
 * @param market - Market to validate
 * @returns true if the market has valid price data
 */
function isValidMarketForChart(market: UIMarket): boolean {
  // Skip closed markets
  if (market.closed) return false;

  // Skip markets with no liquidity (likely placeholder markets)
  if (!market.liquidity || market.liquidity <= 0) return false;

  // Skip markets with exactly 50% probability AND placeholder-like names
  // (fallback from parseMarketPrices when outcomePrices is null)
  if (market.percentage === 50 && /^(Player|Candidate)\s+[A-Z]/i.test(market.name)) {
    return false;
  }

  return true;
}

// Export for testing
export { isValidMarketForChart };

/**
 * Select which markets to display in the chart
 *
 * PRD Section 2.3: Market Selection Logic
 * - Maximum 5 markets displayed
 * - Select top markets by probability (percentage)
 * - Filter out invalid/placeholder markets first
 * - Always sort by probability descending for consistent color assignment
 *
 * @param markets - Array of all markets
 * @returns Array of up to 5 markets, sorted by probability descending
 */
function selectMarketsForChart(markets: UIMarket[]): UIMarket[] {
  // First filter out invalid markets (placeholders, closed, no liquidity)
  const validMarkets = markets.filter(isValidMarketForChart);

  // Always sort by probability descending for consistent color assignment
  // Then take top 5
  return [...validMarkets]
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, MAX_CHART_LINES);
}

// Export for testing
export { selectMarketsForChart };

/**
 * Assign colors to markets based on event type
 *
 * PRD Section 2.2: Line Colors
 * - Sports/Esports/Tennis events use fixed colors (team1=green, team2=red, draw=gray)
 * - Non-sports events use rotating palette from CHART_COLORS
 *
 * @param markets - Array of markets to assign colors to
 * @param isSportsEvent - Whether this is a sports/esports/tennis event
 * @returns Array of colors corresponding to each market
 */
function assignMarketColors(markets: UIMarket[], isSportsEvent: boolean): string[] {
  if (isSportsEvent) {
    // Sports events: fixed color assignment
    // First market = team1 (green), second = team2 (red), third = draw (gray)
    return markets.map((_, index) => {
      if (index === 0) return SPORTS_OUTCOME_COLORS.team1;
      if (index === 1) return SPORTS_OUTCOME_COLORS.team2;
      if (index === 2) return SPORTS_OUTCOME_COLORS.draw;
      // For any additional markets beyond 3, use the rotating palette
      return CHART_COLORS[(index - 3) % CHART_COLORS.length];
    });
  }

  // Non-sports events: use rotating palette
  // Use the market's pre-assigned color if available, otherwise use palette
  return markets.map((market, index) => {
    return market.color || CHART_COLORS[index % CHART_COLORS.length];
  });
}

// Export for testing
export { assignMarketColors };

// Time range options
const TIME_RANGES: TimeRange[] = ["1h", "6h", "1d", "1w", "1m", "max"];

// Refresh intervals per time range (in milliseconds)
const REFRESH_INTERVALS: Record<TimeRange, number> = {
  "1h": 5_000,       // 5 seconds
  "6h": 15_000,      // 15 seconds
  "1d": 30_000,      // 30 seconds
  "1w": 300_000,     // 5 minutes
  "1m": 900_000,     // 15 minutes
  "max": 1_800_000,  // 30 minutes
};

/**
 * Format time labels based on time range
 *
 * This function matches the PriceChart (MUI X Charts) implementation exactly
 * to ensure visual parity during the TradingView migration.
 *
 * PRD Section 3.2: Time Label Formatting
 * - 1h, 6h, 1d: Time only (e.g., "10:00 AM")
 * - 1w, 1m: Month + Day (e.g., "Jan 15")
 * - max: Adaptive based on data span
 *
 * @param timestamp - Unix timestamp in seconds
 * @param timeRange - Current time range selection
 * @param dataSpanDays - Optional data span in days (for "max" adaptive formatting)
 * @returns Formatted time label string
 */
function formatTimeLabel(
  timestamp: number,
  timeRange: TimeRange,
  dataSpanDays?: number
): string {
  const date = new Date(timestamp * 1000);

  // For "max" range, format based on data span
  // This matches PriceChart implementation exactly
  if (timeRange === "max") {
    if (dataSpanDays !== undefined) {
      if (dataSpanDays <= 1) {
        // Less than 1 day - show month, day, and hour (no minutes)
        // Uses toLocaleDateString which produces "Jan 15, 10 AM"
        return date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          hour12: true,
        });
      } else if (dataSpanDays <= 14) {
        // Less than 2 weeks - show month, day, and hour (no minutes)
        return date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          hour12: true,
        });
      } else if (dataSpanDays <= 60) {
        // Less than 2 months - show month and day
        return date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
      }
    }
    // Default for longer spans OR undefined dataSpanDays - show month and year
    // Uses toLocaleDateString which produces "Jan 24" (no apostrophe)
    return date.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
  }

  switch (timeRange) {
    case "1h":
    case "6h":
    case "1d":
      // Time only format (e.g., "10:00 AM")
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

    case "1w":
    case "1m":
      // Month + Day format (e.g., "Jan 15")
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

    default:
      // Fallback to time with minutes
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
  }
}

// Export for testing
export { formatTimeLabel };

/**
 * Calculate data span in days from an array of timestamps
 *
 * @param timestamps - Array of Unix timestamps in seconds
 * @returns Data span in days, or undefined if insufficient data
 */
function calculateDataSpanDays(timestamps: number[]): number | undefined {
  if (timestamps.length < 2) return undefined;

  const minTime = Math.min(...timestamps);
  const maxTime = Math.max(...timestamps);
  const spanSeconds = maxTime - minTime;
  const spanDays = spanSeconds / (60 * 60 * 24); // Convert seconds to days

  return spanDays;
}

// Export for testing
export { calculateDataSpanDays };

// Chart configuration constants
const CHART_CONFIG = {
  lineWidth: 2,
  crosshairMarkerRadius: 4,
  gridLineColor: "rgba(255, 255, 255, 0.1)",
  crosshairColor: "rgba(255, 255, 255, 0.3)",
  textColor: "rgba(255, 255, 255, 0.5)",
};

/**
 * Initialize a TradingView Lightweight Chart with PRD-specified configuration
 *
 * Configuration per PRD Section 5.5:
 * - Transparent background
 * - No vertical grid lines, dashed horizontal grid lines
 * - Right-side price scale with margins
 * - Magnet mode crosshair with dashed vertical line
 * - Scroll and scale disabled (time range selector used instead)
 */
function initializeChart(
  container: HTMLElement,
  width: number,
  height: number
): IChartApi {
  const chartOptions: DeepPartial<ChartOptions> = {
    width,
    height,
    layout: {
      background: { type: ColorType.Solid, color: "transparent" },
      textColor: CHART_CONFIG.textColor,
    },
    grid: {
      vertLines: { visible: false },
      horzLines: {
        color: CHART_CONFIG.gridLineColor,
        style: LineStyle.Dashed,
      },
    },
    rightPriceScale: {
      borderVisible: true,
      borderColor: "rgba(255, 255, 255, 0.1)", // Default grid/border color
      scaleMargins: { top: 0.05, bottom: 0.05 },
    },
    timeScale: {
      borderVisible: true,
      borderColor: "rgba(255, 255, 255, 0.1)",
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 0, // Removed offset to ensure line touches right edge
      fixRightEdge: true, // Ensure chart ends at the latest data point
      barSpacing: 6, // Maintain spacing
    },
    crosshair: {
      mode: CrosshairMode.Normal, // Use Normal to avoid jitter between lines
      vertLine: {
        width: 1,
        color: CHART_CONFIG.crosshairColor,
        style: LineStyle.Dashed,
        labelVisible: false,
      },
      horzLine: { visible: false },
    },
    handleScroll: false, // Disable scroll zoom
    handleScale: false,  // Disable pinch zoom
    localization: {
      priceFormatter: (price: number) => Math.round(price) + "%",
    },
  };

  return createChart(container, chartOptions);
}

// Export for testing
export { initializeChart };

/**
 * Hovered values data for external components (like ShortcutDisplay)
 */
export interface HoveredMarketValues {
  /** Market ID to value map (percentage 0-100) */
  values: Map<string, number>;
  /** Whether currently hovering */
  isHovering: boolean;
}

export interface TradingViewChartProps {
  /** Array of markets to display (up to 5 will be shown) */
  markets: UIMarket[];
  /** Current time range selection */
  timeRange: TimeRange;
  /** Callback when time range changes */
  onTimeRangeChange: (range: TimeRange) => void;
  /** Whether this is a sports/esports event (affects color assignment) */
  isSportsEvent?: boolean;
  /** Hide the legend labels (when ShortcutDisplay is shown alongside) */
  hideLabels?: boolean;
  /** Compact mode for mini charts (thinner lines, minimal UI) */
  compact?: boolean;
  /** Callback when hover values change (for external components like ShortcutDisplay) */
  onHoverValuesChange?: (data: HoveredMarketValues) => void;
}

/**
 * TradingViewChart component skeleton
 *
 * This skeleton provides:
 * - Container with ref for chart mounting
 * - Basic chart initialization structure
 * - Time range selector UI
 * - Placeholder for chart rendering
 */
export default function TradingViewChart({
  markets,
  timeRange,
  onTimeRangeChange,
  isSportsEvent = false,
  hideLabels = false,
  compact = false,
  onHoverValuesChange,
}: TradingViewChartProps) {
  // Container ref for mounting the chart
  const containerRef = useRef<HTMLDivElement>(null);

  // Chart instance ref
  const chartRef = useRef<IChartApi | null>(null);

  // Line series refs (one per market)
  const seriesRefs = useRef<Map<string, ISeriesApi<"Line">>>(new Map());

  // Track whether chart has been initialized (used for rendering decisions)
  const [isChartReady, setIsChartReady] = useState(false);

  // Loading state for data
  const [isLoading, setIsLoading] = useState(true);

  // Track if we have data rendered
  const [hasData, setHasData] = useState(false);

  // Tooltip state
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipX, setTooltipX] = useState(0);
  const [tooltipY, setTooltipY] = useState(0);
  const [tooltipTimestamp, setTooltipTimestamp] = useState(0);
  const [tooltipValues, setTooltipValues] = useState<Map<string, number>>(new Map());

  // Legend hover state - tracks whether crosshair is active
  // PRD Section 4.3: Legend updates on hover, resets on mouse leave
  const [isLegendHovering, setIsLegendHovering] = useState(false);
  const [legendHoveredValues, setLegendHoveredValues] = useState<Map<string, number>>(new Map());

  // Track current displayed markets and their colors for tooltip
  const displayedMarketsRef = useRef<UIMarket[]>([]);
  const marketColorsRef = useRef<string[]>([]);

  // Store chart data references for robust tooltip lookups (Issue 8/11)
  const chartDataRef = useRef<Map<string, LineData[]>>(new Map());

  // Handle time range button click
  const handleTimeRangeChange = useCallback(
    (range: TimeRange) => {
      onTimeRangeChange(range);
    },
    [onTimeRangeChange]
  );

  // Initialize chart when container is available
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Don't re-initialize if chart already exists
    if (chartRef.current) return;

    // Get container dimensions
    const { clientWidth, clientHeight } = container;

    // Initialize the chart with container dimensions
    const chart = initializeChart(container, clientWidth, clientHeight);
    chartRef.current = chart;

    // Use queueMicrotask to defer state update, avoiding synchronous setState warning
    // This is a valid pattern for DOM-synchronization effects where we need to
    // update React state after external library initialization
    queueMicrotask(() => {
      setIsChartReady(true);
    });

    // Capture current ref values for cleanup per React hooks rules
    const currentSeriesRefs = seriesRefs.current;

    // Cleanup on unmount
    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
      currentSeriesRefs.clear();
      // Use queueMicrotask for consistency
      queueMicrotask(() => {
        setIsChartReady(false);
      });
    };
  }, []); // Only run once on mount

  // Handle container resize with ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const chart = chartRef.current;
    if (!container || !chart) return;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      const { width, height } = entry.contentRect;
      try {
        chart.applyOptions({ width, height });
        chart.timeScale().fitContent();
      } catch {
        // Chart may have been destroyed during resize (race condition)
      }
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [isChartReady]); // Re-run when chart becomes ready

  // Subscribe to crosshair move events for tooltip
  // PRD Section 4.2: Tooltip displays on hover with market values
  useEffect(() => {
    const chart = chartRef.current;
    const container = containerRef.current;
    if (!chart || !container || !isChartReady) return;

    const handleCrosshairMove = (param: MouseEventParams) => {
      // Hide tooltip and reset legend if no valid point or mouse left the chart
      // PRD Section 4.3: Mouse Leave - Return to current probability
      if (!param.time || !param.point || param.point.x < 0 || param.point.y < 0) {
        setTooltipVisible(false);
        setIsLegendHovering(false);
        setLegendHoveredValues(new Map());
        // Notify external components that hover ended
        onHoverValuesChange?.({ values: new Map(), isHovering: false });
        return;
      }

      // Use finding closest value logic to prevent jitter
      // and ensure we show values even if exact timestamp is missing on some lines

      // Get current timestamp from cursor
      const timestamp = param.time as number;

      // Helper to find closest value from stored data for a specific market
      const findClosestValue = (marketId: string, targetTime: number): number | undefined => {
        const series = seriesRefs.current.get(marketId);
        if (!series) return undefined;

        // First try to get exact value from series data provided by TradingView
        const data = param.seriesData.get(series);
        if (data && "value" in data && typeof data.value === "number") {
          return data.value;
        }

        // Fallback: Look up in our stored data references
        const storedData = chartDataRef.current.get(marketId);
        if (!storedData || storedData.length === 0) return undefined;

        // Binary search for efficiency
        let left = 0;
        let right = storedData.length - 1;

        while (left <= right) {
          const mid = Math.floor((left + right) / 2);
          const midTime = storedData[mid].time as number;

          if (midTime === targetTime) {
            return storedData[mid].value;
          } else if (midTime < targetTime) {
            left = mid + 1;
          } else {
            right = mid - 1;
          }
        }

        // If exact match not found, find closest
        if (right < 0) return storedData[0].value;
        if (left >= storedData.length) return storedData[storedData.length - 1].value;

        const diffLeft = Math.abs((storedData[right].time as number) - targetTime);
        const diffRight = Math.abs((storedData[left].time as number) - targetTime);

        return diffLeft < diffRight ? storedData[right].value : storedData[left].value;
      };


      // Get values for all series at this time
      const values = new Map<string, number>();

      seriesRefs.current.forEach((series, marketId) => {
        const val = findClosestValue(marketId, timestamp);
        if (val !== undefined) {
          values.set(marketId, val);
        }
      });

      // Only show tooltip if we have AT LEAST ONE value
      if (values.size === 0) {
        setTooltipVisible(false);
        setIsLegendHovering(false);
        setLegendHoveredValues(new Map());
        onHoverValuesChange?.({ values: new Map(), isHovering: false });
        // Don't return early, checking if we need to clear legend separately? 
        // No, if no values, we should clear.
        return;
      }

      // PRD Section 4.3: Hover State - Update legend to show probability at hovered timestamp
      setIsLegendHovering(true);
      setLegendHoveredValues(values);
      // Notify external components of the hovered values
      onHoverValuesChange?.({ values, isHovering: true });

      // Calculate tooltip position
      // Position tooltip above the crosshair point, centered horizontally
      const containerRect = container.getBoundingClientRect();
      const chartRect = container.querySelector("canvas")?.getBoundingClientRect();

      if (chartRect) {
        // param.point is relative to chart canvas
        const x = param.point.x;
        const y = param.point.y;

        // Clamp x to keep tooltip within container bounds
        const tooltipWidth = 180; // min-w-[180px]
        const minX = tooltipWidth / 2;
        const maxX = containerRect.width - tooltipWidth / 2;
        const clampedX = Math.max(minX, Math.min(x, maxX));

        // Position tooltip above the cursor with some padding
        const tooltipY = Math.max(80, y - 10); // 80px min to account for tooltip height

        setTooltipX(clampedX);
        setTooltipY(tooltipY);
        setTooltipTimestamp(param.time as number);
        setTooltipValues(values);
        setTooltipVisible(true);
      }
    };

    // Optimization: Use requestAnimationFrame to throttle hover updates (Issue 3)
    let rafId: number | null = null;
    const throttledCrosshairMove = (param: MouseEventParams) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        handleCrosshairMove(param);
        rafId = null;
      });
    };

    chart.subscribeCrosshairMove(throttledCrosshairMove);

    return () => {
      chart.unsubscribeCrosshairMove(throttledCrosshairMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isChartReady, onHoverValuesChange]);

  // Prepare tooltip market data
  // Note: hasData is included in deps to trigger re-render when data is fetched
  const tooltipMarkets: TooltipMarketData[] = useMemo(() => {
    return displayedMarketsRef.current.map((market, index) => ({
      id: market.id,
      name: market.name,
      color: marketColorsRef.current[index] || "#ffffff",
      value: tooltipValues.get(market.id) ?? market.percentage,
    }));
  }, [tooltipValues, hasData]);

  // Prepare legend market data
  // PRD Section 4.3: Legend shows current values, updates on hover, resets on mouse leave
  // Note: hasData is included in deps to trigger re-render when data is fetched
  const legendMarkets: LegendMarketData[] = useMemo(() => {
    return displayedMarketsRef.current.map((market, index) => ({
      id: market.id,
      name: market.name,
      color: marketColorsRef.current[index] || "#ffffff",
      currentValue: market.percentage,
      hoveredValue: legendHoveredValues.get(market.id),
    }));
  }, [legendHoveredValues, hasData]);

  // Fetch price history data and render line series for multiple markets
  // This effect runs when chart is ready, markets change, or time range changes
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !isChartReady) return;

    // Cancellation flag to prevent race conditions when effect re-runs
    let cancelled = false;

    // Select markets for display (up to MAX_CHART_LINES)
    // Issue 10: For sports events, ONLY select the moneyline market if it seems we have multiple markets
    // This assumes selectMarketsForChart will rank moneyline high, or we filter manually.
    // In many cases `markets` passed here is already filtered by the parent.
    // But let's be safe: If isSportsEvent, we really want to ensure we're not plotting 5 random things.
    // However, existing logic `isSingleSportsMarket` handles strictly 1 market case.
    // If we have >1 markets for Sports, we might be in a "multi-other" state or similar.
    // For now, let's trust `selectMarketsForChart` generally, but maybe enforce stricter `validMarkets` check.

    // Actually, Issue 10 says "displaying multiple lines whereas it's supposed to show only 2".
    // This implies `markets` has >1 item.
    // If it's a sports event, we likely only want the FIRST market from the list if it's the Moneyline.
    // FIX for Super Bowl / NBA MVP: Only filter if total markets are small (<= 3), implying it's a VS match.
    // If > 3 markets, it's likely a Futures market (Team A, Team B, Team C...) where we WANT multiple lines.

    let marketsToChart = markets;

    // Check for 3-way separate moneyline markets (soccer style: Team1/Draw/Team2 as separate binary markets)
    // These should show 3 lines (YES price of each market), NOT filtered down to 1 market
    const is3WaySeparateMoneyline = isSportsEvent && markets.length === 3 &&
      markets.some(m => /\bdraw\b/i.test(m.name) || /\bdraw\b/i.test(m.description || ""));

    if (isSportsEvent && markets.length > 1 && markets.length <= 3 && !is3WaySeparateMoneyline) {
      // If we have multiple markets for a sports event (but few) and NOT 3-way separate moneyline,
      // likely we only want the main one (Moneyline)
      // The main market is usually first or sorted by volume/liquidity.
      // Let's just take the first one and treat it as the single market to show 2 outcomes (Yes/No).
      marketsToChart = [markets[0]];
    }

    const selectedMarkets = selectMarketsForChart(marketsToChart);

    if (selectedMarkets.length === 0) {
      setIsLoading(false);
      setHasData(false);
      return;
    }

    // Filter out markets without yesTokenId
    const validMarkets = selectedMarkets.filter(m => m.yesTokenId);
    if (validMarkets.length === 0) {
      setIsLoading(false);
      setHasData(false);
      return;
    }

    // Assign colors based on event type
    const colors = assignMarketColors(validMarkets, isSportsEvent);

    // Store for tooltip rendering
    displayedMarketsRef.current = validMarkets;
    marketColorsRef.current = colors;

    const fetchAndRenderData = async () => {
      // Check if this render has been cancelled (effect re-ran)
      if (cancelled) {
        console.log("fetchAndRenderData: cancelled, aborting");
        return;
      }

      // Check if chart is still valid before starting
      if (chartRef.current !== chart) {
        console.warn("fetchAndRenderData: chart reference changed, aborting");
        return;
      }

      setIsLoading(true);

      try {
        // For sports events with a single market, fetch both Yes and No outcome prices
        // This allows showing 2 lines (team1 and team2) from a single moneyline market
        const isSingleSportsMarket = isSportsEvent && validMarkets.length === 1 && validMarkets[0].noTokenId;

        // Check for 3-way separate moneyline markets (soccer style: Team1/Draw/Team2 as separate binary markets)
        const is3WaySeparateMarkets = isSportsEvent && validMarkets.length === 3 &&
          validMarkets.some(m => /\bdraw\b/i.test(m.name) || /\bdraw\b/i.test(m.description || ""));

        // Check if market has a Draw outcome (3-way market like football/soccer)
        const drawOutcome = isSingleSportsMarket
          ? validMarkets[0].allOutcomes?.find(
              (o) => o.name.toLowerCase() === "draw" || o.name.toLowerCase() === "tie"
            )
          : undefined;

        // Track if we have any data
        let dataRendered = false;

        // Line width based on compact mode
        const lineWidth = compact ? 1 : CHART_CONFIG.lineWidth;

        // Helper: remove old series right before adding new ones
        // Deferring removal until data is ready prevents the chart from
        // rendering with destroyed series (which causes "Value is null" errors)
        const removeOldSeries = () => {
          seriesRefs.current.forEach((series) => {
            try {
              chart.removeSeries(series);
            } catch {
              // Series may already be removed
            }
          });
          seriesRefs.current.clear();
        };

        // Collect all timestamps to calculate data span
        const allTimestamps: number[] = [];

        if (is3WaySeparateMarkets) {
          // 3-way separate moneyline markets (soccer style)
          // Fetch YES price for each market (Team1 Win, Team2 Win, Draw)
          // Identify each market type
          const drawMarket = validMarkets.find(m =>
            /\bdraw\b/i.test(m.name) || /\bdraw\b/i.test(m.description || "")
          );
          const teamMarkets = validMarkets.filter(m => m !== drawMarket);
          const team1Market = teamMarkets[0];
          const team2Market = teamMarkets[1];

          if (!drawMarket || !team1Market || !team2Market) {
            // Fallback to standard multi-market rendering if markets aren't properly identified
            console.warn("3-way markets not properly identified, falling back to standard rendering");
          } else {
            // Fetch YES prices for all 3 markets in parallel
            const [team1Response, team2Response, drawResponse] = await Promise.all([
              fetch(`/api/polymarket/prices-history?tokenId=${team1Market.yesTokenId}&timeRange=${timeRange}`),
              fetch(`/api/polymarket/prices-history?tokenId=${team2Market.yesTokenId}&timeRange=${timeRange}`),
              fetch(`/api/polymarket/prices-history?tokenId=${drawMarket.yesTokenId}&timeRange=${timeRange}`),
            ]);

            const team1Data = team1Response.ok ? await team1Response.json() : { history: [] };
            const team2Data = team2Response.ok ? await team2Response.json() : { history: [] };
            const drawData = drawResponse.ok ? await drawResponse.json() : { history: [] };

            // Check if this render has been cancelled or chart changed during fetch
            if (cancelled || chartRef.current !== chart) {
              console.log("fetchAndRenderData: cancelled or chart changed during fetch, aborting");
              return;
            }

            // Remove old series now that new data is ready
            removeOldSeries();

            const team1History = team1Data.history || [];
            const team2History = team2Data.history || [];
            const drawHistory = drawData.history || [];

            // Force 0-100% scale
            const applyScale = (series: ISeriesApi<"Line">) => {
              try {
                series.applyOptions({
                  autoscaleInfoProvider: () => ({
                    priceRange: {
                      minValue: 0,
                      maxValue: 100,
                    },
                  }),
                });
              } catch {
                // Series may have been destroyed during async operation (race condition)
              }
            };

            // Calculate Start Time for Fill Backwards logic
            const now = Math.floor(Date.now() / 1000);
            let startTime: number | undefined;

            if (timeRange === "1h") startTime = now - 3600;
            else if (timeRange === "6h") startTime = now - 3600 * 6;
            else if (timeRange === "1d") startTime = now - 86400;
            else if (timeRange === "1w") startTime = now - 86400 * 7;
            else if (timeRange === "1m") startTime = now - 86400 * 30;

            // Render Team1 line - green
            if (team1History.length > 0) {
              let tradingViewData = convertToTradingViewData(team1History, true);
              if (startTime) {
                tradingViewData = fillDataBackwards(tradingViewData, startTime);
              }

              tradingViewData.forEach((point) => {
                allTimestamps.push(point.time as number);
              });
              chartDataRef.current.set(`${team1Market.id}-yes`, tradingViewData);
              const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.team1, lineWidth);
              if (lineSeries) {
                applyScale(lineSeries);
                seriesRefs.current.set(`${team1Market.id}-yes`, lineSeries);
                dataRendered = true;
              }
            }

            // Render Team2 line - red
            if (team2History.length > 0) {
              let tradingViewData = convertToTradingViewData(team2History, true);
              if (startTime) {
                tradingViewData = fillDataBackwards(tradingViewData, startTime);
              }

              tradingViewData.forEach((point) => {
                allTimestamps.push(point.time as number);
              });
              chartDataRef.current.set(`${team2Market.id}-yes`, tradingViewData);
              const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.team2, lineWidth);
              if (lineSeries) {
                applyScale(lineSeries);
                seriesRefs.current.set(`${team2Market.id}-yes`, lineSeries);
                dataRendered = true;
              }
            }

            // Render Draw line - gray
            if (drawHistory.length > 0) {
              let tradingViewData = convertToTradingViewData(drawHistory, true);
              if (startTime) {
                tradingViewData = fillDataBackwards(tradingViewData, startTime);
              }

              tradingViewData.forEach((point) => {
                allTimestamps.push(point.time as number);
              });
              chartDataRef.current.set(`${drawMarket.id}-yes`, tradingViewData);
              const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.draw, lineWidth);
              if (lineSeries) {
                applyScale(lineSeries);
                seriesRefs.current.set(`${drawMarket.id}-yes`, lineSeries);
                dataRendered = true;
              }
            }

            // Update displayed markets for legend/tooltip
            const displayedOutcomes: UIMarket[] = [
              { ...team1Market, id: `${team1Market.id}-yes`, color: SPORTS_OUTCOME_COLORS.team1 },
              { ...team2Market, id: `${team2Market.id}-yes`, color: SPORTS_OUTCOME_COLORS.team2 },
              { ...drawMarket, id: `${drawMarket.id}-yes`, name: "Draw", color: SPORTS_OUTCOME_COLORS.draw },
            ] as UIMarket[];
            const marketColors = [SPORTS_OUTCOME_COLORS.team1, SPORTS_OUTCOME_COLORS.team2, SPORTS_OUTCOME_COLORS.draw];

            displayedMarketsRef.current = displayedOutcomes;
            marketColorsRef.current = marketColors;
            // 3-way rendering complete, let common code handle data span and time scale
          }
        } else if (isSingleSportsMarket) {
          // Sports event with single moneyline market - fetch both Yes and No token prices
          const market = validMarkets[0];

          // Build fetch promises array - always include Yes and No, optionally include Draw
          const fetchPromises: Promise<Response>[] = [
            fetch(`/api/polymarket/prices-history?tokenId=${market.yesTokenId}&timeRange=${timeRange}`),
            fetch(`/api/polymarket/prices-history?tokenId=${market.noTokenId}&timeRange=${timeRange}`),
          ];

          // Add Draw token fetch if it exists
          if (drawOutcome?.tokenId) {
            fetchPromises.push(
              fetch(`/api/polymarket/prices-history?tokenId=${drawOutcome.tokenId}&timeRange=${timeRange}`)
            );
          }

          // Fetch all token prices in parallel
          const responses = await Promise.all(fetchPromises);
          const [yesResponse, noResponse, drawResponse] = responses;

          const yesData = yesResponse.ok ? await yesResponse.json() : { history: [] };
          const noData = noResponse.ok ? await noResponse.json() : { history: [] };
          const drawData = drawResponse?.ok ? await drawResponse.json() : { history: [] };

          // Check if this render has been cancelled or chart changed during fetch
          if (cancelled || chartRef.current !== chart) {
            console.log("fetchAndRenderData: cancelled or chart changed during fetch, aborting");
            return;
          }

          // Remove old series now that new data is ready
          removeOldSeries();

          const yesHistory = yesData.history || [];
          const noHistory = noData.history || [];
          const drawHistory = drawData?.history || [];

          // Force 0-100% scale only if we have data
          const applyScale = (series: ISeriesApi<"Line">) => {
            try {
              series.applyOptions({
                autoscaleInfoProvider: () => ({
                  priceRange: {
                    minValue: 0,
                    maxValue: 100,
                  },
                }),
              });
            } catch {
              // Series may have been destroyed during async operation (race condition)
            }
          };

          // Calculate Start Time for Fill Backwards logic
          const now = Math.floor(Date.now() / 1000);
          let startTime: number | undefined;

          if (timeRange === "1h") startTime = now - 3600;
          else if (timeRange === "6h") startTime = now - 3600 * 6;
          else if (timeRange === "1d") startTime = now - 86400;
          else if (timeRange === "1w") startTime = now - 86400 * 7;
          else if (timeRange === "1m") startTime = now - 86400 * 30;

          // Render Yes (team1) line - green
          if (yesHistory.length > 0) {
            // Apply fillToNow=true to fix "half chart" issue
            let tradingViewData = convertToTradingViewData(yesHistory, true);
            if (startTime) {
              tradingViewData = fillDataBackwards(tradingViewData, startTime);
            }

            tradingViewData.forEach((point) => {
              allTimestamps.push(point.time as number);
            });
            chartDataRef.current.set(`${market.id}-yes`, tradingViewData);
            const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.team1, lineWidth);
            if (lineSeries) {
              applyScale(lineSeries);
              seriesRefs.current.set(`${market.id}-yes`, lineSeries);
              dataRendered = true;
            }
          }

          // Render No (team2) line - red
          if (noHistory.length > 0) {
            // Apply fillToNow=true to fix "half chart" issue
            let tradingViewData = convertToTradingViewData(noHistory, true);
            if (startTime) {
              tradingViewData = fillDataBackwards(tradingViewData, startTime);
            }

            tradingViewData.forEach((point) => {
              allTimestamps.push(point.time as number);
            });
            chartDataRef.current.set(`${market.id}-no`, tradingViewData);
            const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.team2, lineWidth);
            if (lineSeries) {
              applyScale(lineSeries);
              seriesRefs.current.set(`${market.id}-no`, lineSeries);
              dataRendered = true;
            }
          }

          // Render Draw line - gray (for 3-way markets like football/soccer)
          if (drawOutcome && drawHistory.length > 0) {
            let tradingViewData = convertToTradingViewData(drawHistory, true);
            if (startTime) {
              tradingViewData = fillDataBackwards(tradingViewData, startTime);
            }

            tradingViewData.forEach((point) => {
              allTimestamps.push(point.time as number);
            });
            chartDataRef.current.set(`${market.id}-draw`, tradingViewData);
            const lineSeries = addMarketLine(chart, tradingViewData, SPORTS_OUTCOME_COLORS.draw, lineWidth);
            if (lineSeries) {
              applyScale(lineSeries);
              seriesRefs.current.set(`${market.id}-draw`, lineSeries);
              dataRendered = true;
            }
          }

          // Update displayed markets for legend/tooltip - include all outcomes
          const displayedOutcomes: UIMarket[] = [
            { ...market, id: `${market.id}-yes`, name: market.yesOutcome, color: SPORTS_OUTCOME_COLORS.team1 },
            { ...market, id: `${market.id}-no`, name: market.noOutcome, color: SPORTS_OUTCOME_COLORS.team2 },
          ] as UIMarket[];
          const marketColors = [SPORTS_OUTCOME_COLORS.team1, SPORTS_OUTCOME_COLORS.team2];

          // Add Draw outcome if it exists
          if (drawOutcome) {
            displayedOutcomes.push({
              ...market,
              id: `${market.id}-draw`,
              name: drawOutcome.name,
              color: SPORTS_OUTCOME_COLORS.draw,
              percentage: drawOutcome.price,
            } as UIMarket);
            marketColors.push(SPORTS_OUTCOME_COLORS.draw);
          }

          displayedMarketsRef.current = displayedOutcomes;
          marketColorsRef.current = marketColors;
        } else {
          // Standard multi-market case (multi-candidate events or non-sports)
          // Fetch price history for all markets in parallel
          const fetchPromises = validMarkets.map(async (market) => {
            const response = await fetch(
              `/api/polymarket/prices-history?tokenId=${market.yesTokenId}&timeRange=${timeRange}`
            );

            if (!response.ok) {
              console.error(`Failed to fetch price history for ${market.id}: ${response.status}`);
              return { market, history: [] };
            }

            const data = await response.json();
            return { market, history: data.history || [] };
          });

          const results = await Promise.all(fetchPromises);

          // Check if this render has been cancelled or chart changed during fetch
          if (cancelled || chartRef.current !== chart) {
            console.log("fetchAndRenderData: cancelled or chart changed during fetch, aborting");
            return;
          }

          // Remove old series now that new data is ready
          removeOldSeries();

          // Render each market's line series
          results.forEach(({ market, history }, index) => {
            if (history.length === 0) return;

            // Convert API data to TradingView format
            // Apply fillToNow=true to fix "half chart" issue
            let tradingViewData = convertToTradingViewData(history, true);

            // Calculate Start Time for Fill Backwards logic
            // Use precise start time corresponding to the time range
            const now = Math.floor(Date.now() / 1000);
            let startTime: number | undefined;

            if (timeRange === "1h") startTime = now - 3600;
            else if (timeRange === "6h") startTime = now - (3600 * 6);
            else if (timeRange === "1d") startTime = now - 86400;
            else if (timeRange === "1w") startTime = now - (86400 * 7);
            else if (timeRange === "1m") startTime = now - (86400 * 30);

            if (startTime) {
              tradingViewData = fillDataBackwards(tradingViewData, startTime);
            }

            // Collect timestamps for data span calculation
            tradingViewData.forEach((point) => {
              allTimestamps.push(point.time as number);
            });

            // Get color for this market
            const color = colors[index];

            // Store data for lookup
            chartDataRef.current.set(market.id, tradingViewData);

            // Add line series with the data
            const lineSeries = addMarketLine(chart, tradingViewData, color, lineWidth);

            // Only store reference and mark as rendered if series was created successfully
            if (lineSeries) {
              seriesRefs.current.set(market.id, lineSeries);
              dataRendered = true;
            }
          });
        }

        // Calculate data span for "max" adaptive formatting
        const calculatedDataSpan = calculateDataSpanDays(allTimestamps);

        // Apply custom tick mark formatter to time scale
        // PRD Section 3.2: Time label formatting per range
        // Note: tickMarkFormatter is valid in TradingView v5 but types may be incomplete
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (chart.timeScale().applyOptions as (opts: any) => void)({
          tickMarkFormatter: (time: number) => {
            return formatTimeLabel(time, timeRange, calculatedDataSpan);
          },
        });

        // Set Y-axis to fixed 0-100% range
        // Use autoscaleInfoProvider to constrain the range while keeping autoscale enabled
        if (dataRendered) {
          seriesRefs.current.forEach((series) => {
            try {
              series.applyOptions({
                autoscaleInfoProvider: () => ({
                  priceRange: {
                    minValue: 0,
                    maxValue: 100,
                  },
                }),
              });
            } catch {
              // Series may have been destroyed during async operation (race condition)
            }
          });
        }

        // Manual Fit Strategy
        // We set the visible range EXACTLY to the data bounds we just constructed.
        // This ensures the chart viewport matches the data 1:1, eliminating all gaps.
        if (allTimestamps.length > 0) {
          const minTime = Math.min(...allTimestamps) as UTCTimestamp;
          const maxTime = Math.max(...allTimestamps) as UTCTimestamp;

          chart.timeScale().applyOptions({
            rightOffset: 0,
            barSpacing: 6,
            fixLeftEdge: true,
            fixRightEdge: true,
            lockVisibleTimeRangeOnResize: true,
          });

          chart.timeScale().setVisibleRange({
            from: minTime,
            to: maxTime,
          });
        } else {
          // Fallback
          chart.timeScale().fitContent();
        }

        setHasData(dataRendered);
      } catch (error) {
        console.error("Error fetching price history:", error);
        setHasData(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAndRenderData();

    // Set up auto-refresh based on time range
    const refreshInterval = REFRESH_INTERVALS[timeRange];
    const intervalId = setInterval(fetchAndRenderData, refreshInterval);

    return () => {
      // Cancel any in-flight fetches to prevent duplicate series
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isChartReady, markets, timeRange, compact, isSportsEvent]);

  // Chart container height based on mode
  const containerHeight = compact ? 100 : 220;

  // Show loading state if no markets
  if (markets.length === 0) {
    return (
      <div
        className="w-full flex items-center justify-center text-muted-foreground text-sm"
        style={{ height: containerHeight }}
      >
        No markets to display
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Legend - positioned ABOVE the chart, separate div, horizontal layout */}
      {/* PRD Section 4.3: Legend updates on hover, resets on mouse leave */}
      {!compact && !hideLabels && legendMarkets.length > 0 && (
        <div className="mb-2 w-full flex justify-start">
          <ChartLegend
            markets={legendMarkets}
            isHovering={isLegendHovering}
            // Removed flex-col to keep default horizontal wrap
            className=""
          />
        </div>
      )}

      {/* Chart container */}
      <div
        ref={containerRef}
        className="relative w-full rounded"
        style={{ height: containerHeight }}
        data-testid="tradingview-chart-container"
        data-chart-ready={isChartReady}
      >
        {/* Loading overlay - shown when chart is not yet ready or data is loading */}
        {!isChartReady && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm z-10">
            <div className="flex items-center gap-2">
              <svg
                className="w-5 h-5 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <span>Initializing chart...</span>
            </div>
          </div>
        )}
        {/* Loading spinner for data refresh/time range change - shown as overlay when data exists */}
        {isChartReady && isLoading && (
          <div className="absolute top-2 right-2 z-20">
            <div className="flex items-center gap-1.5 bg-background/80 backdrop-blur-sm rounded px-2 py-1">
              <svg
                className="w-4 h-4 animate-spin text-muted-foreground"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <span className="text-xs text-muted-foreground">Loading...</span>
            </div>
          </div>
        )}
        {/* TradingView chart will be rendered directly into this container by createChart() */}

        {/* Custom tooltip - positioned absolutely within the chart container */}
        {!compact && (
          <ChartTooltip
            timestamp={tooltipTimestamp}
            markets={tooltipMarkets}
            timeRange={timeRange}
            x={tooltipX}
            y={tooltipY}
            visible={tooltipVisible}
            totalMarkets={markets.length}
          />
        )}

        {/* Removed Overlay Legend */}
      </div>

      {/* Time range selector - hidden in compact mode */}
      {!compact && (
        <div className="flex justify-center pt-2">
          <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1">
            {TIME_RANGES.map((range) => (
              <button
                key={range}
                onClick={() => handleTimeRangeChange(range)}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-md transition-colors ${timeRange === range
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                data-testid={`time-range-${range}`}
              >
                {range === "max" ? "Max" : range}
              </button>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

// Re-export types and constants for use by consumers
export { TIME_RANGES, REFRESH_INTERVALS, CHART_CONFIG };
export type { TimeRange };
