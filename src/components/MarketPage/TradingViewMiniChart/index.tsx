"use client";

/**
 * TradingViewMiniChart - Simplified mini chart for Market Element expansion
 *
 * PRD Section 2.4: Mini Charts in Market Elements
 * - Height: ~80-100px (responsive)
 * - Time Range: Fixed "1d" (24 hours)
 * - Lines: 2 (Yes and No outcomes)
 * - Line Width: 1px (thinner than Overview)
 * - Legend: Hidden
 * - Y-Axis Labels: Hidden
 * - X-Axis Labels: Minimal (first/last only)
 * - Hover: Simple tooltip with time + values
 */

import { useRef, useEffect, useState } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
  LineSeries,
} from "lightweight-charts";
import type {
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
  DeepPartial,
  ChartOptions,
  LineData,
  MouseEventParams,
} from "lightweight-charts";

import type { UIMarket } from "../types";

// Re-export types for testing
export type { IChartApi, ISeriesApi, UTCTimestamp, LineData };

/**
 * Mini chart configuration constants (PRD Section 2.4)
 */
const MINI_CHART_CONFIG = {
  lineWidth: 1, // Thinner than overview (1px vs 2px)
  crosshairMarkerRadius: 3,
  gridLineColor: "rgba(255, 255, 255, 0.05)",
  crosshairColor: "rgba(255, 255, 255, 0.2)",
  textColor: "rgba(255, 255, 255, 0.4)",
  height: 80, // Default height
  timeRange: "1d" as const, // Fixed 24h time range
};

// Export for testing
export { MINI_CHART_CONFIG };

/**
 * Line colors for mini chart
 * - Yes outcome: Green
 * - No outcome: Red
 */
const MINI_CHART_COLORS = {
  yes: "#22c55e", // Green for Yes
  no: "#ef4444", // Red for No
};

// Export for testing
export { MINI_CHART_COLORS };

/**
 * Check if a market is a binary Yes/No market
 * Binary markets have outcomes literally named "Yes" and "No"
 * Named markets have specific outcome names like team names
 *
 * @param yesOutcome - The name of the first outcome
 * @param noOutcome - The name of the second outcome
 * @returns true if this is a binary Yes/No market
 */
function isBinaryYesNoMarket(yesOutcome: string, noOutcome: string): boolean {
  if (!yesOutcome || !noOutcome) return false;
  const yes = yesOutcome.toLowerCase().trim();
  const no = noOutcome.toLowerCase().trim();
  // More robust check for "Yes" and "No"
  return (yes === "yes" || yes === "yes.") && (no === "no" || no === "no.");
}

// Export for testing
export { isBinaryYesNoMarket };

/**
 * Price history point from the API
 */
interface PriceHistoryPoint {
  t: number; // Unix timestamp in seconds
  p: number; // Price as decimal (0-1)
}

// Export for testing
export type { PriceHistoryPoint };

/**
 * Convert API price history data to TradingView format
 *
 * IMPORTANT: TradingView requires data to be sorted by time ascending
 * and have NO duplicate timestamps. This function dedupes and sorts.
 *
 * @param apiData - Array of price history points from the API
 * @param asPrice - If true, return value as cents (0-100), otherwise as percentage
 * @returns Array of LineData suitable for TradingView line series
 */
function convertToTradingViewData(apiData: PriceHistoryPoint[], asPrice: boolean = false): LineData[] {
  // Sort by timestamp ascending
  const sorted = [...apiData].sort((a, b) => a.t - b.t);

  // Dedupe by timestamp (keep last value for each timestamp)
  const deduped = new Map<number, number>();
  for (const point of sorted) {
    deduped.set(point.t, point.p);
  }

  // Convert to TradingView format
  // asPrice: value is in cents (0-100¢), for display as price
  // !asPrice: value is percentage (0-100%), for display as probability
  return Array.from(deduped.entries()).map(([t, p]) => ({
    time: t as UTCTimestamp,
    value: p * 100, // Both are 0-100, just displayed differently
  }));
}

// Export for testing
export { convertToTradingViewData };

/**
 * Derive No outcome price history from Yes outcome price history
 * No price = 100 - Yes price (complementary probabilities)
 *
 * @param yesData - Array of Yes outcome price history
 * @returns Array of No outcome price history
 */
function deriveNoOutcomeData(yesData: LineData[]): LineData[] {
  return yesData.map((point) => ({
    time: point.time,
    value: 100 - point.value, // Complementary probability
  }));
}

// Export for testing
export { deriveNoOutcomeData };

/**
 * Format time label for mini chart tooltip
 * Shows time in 12-hour format (e.g., "10:30 AM")
 *
 * @param timestamp - Unix timestamp in seconds
 * @returns Formatted time string
 */
function formatMiniChartTime(timestamp: number, timeRange: TimeRange = "1d"): string {
  const date = new Date(timestamp * 1000);

  // Show date for ranges longer than 1 day
  if (timeRange === "max" || timeRange === "1m" || timeRange === "1w") {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "2-digit",
    });
  }

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// Export for testing
export { formatMiniChartTime };

/**
 * Format time axis label based on time range
 *
 * @param timestamp - Unix timestamp in seconds
 * @param timeRange - Current time range selection
 * @returns Formatted time label string
 */
function formatMiniChartAxisLabel(timestamp: number, timeRange: TimeRange): string {
  const date = new Date(timestamp * 1000);

  switch (timeRange) {
    case "1h":
    case "6h":
    case "1d":
      // Time only format (e.g., "10 AM")
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        hour12: true,
      });

    case "1w":
      // Day of week or date (e.g., "Mon" or "Jan 15")
      return date.toLocaleDateString("en-US", {
        weekday: "short",
      });

    case "1m":
      // Month + Day (e.g., "Jan 15")
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

    case "max":
      // Month + Year (e.g., "Jan 24")
      return date.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      });

    default:
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        hour12: true,
      });
  }
}

// Export for testing
export { formatMiniChartAxisLabel };

/**
 * Initialize a TradingView Lightweight Chart with mini chart configuration
 *
 * Simplified configuration for mini charts:
 * - Minimal grid lines
 * - Hidden Y-axis labels
 * - Minimal X-axis labels
 * - Simple crosshair
 */
function initializeMiniChart(
  container: HTMLElement,
  width: number,
  height: number
): IChartApi {
  const chartOptions: DeepPartial<ChartOptions> = {
    width,
    height,
    layout: {
      background: { type: ColorType.Solid, color: "transparent" },
      textColor: MINI_CHART_CONFIG.textColor,
    },
    grid: {
      vertLines: { visible: false },
      horzLines: {
        color: MINI_CHART_CONFIG.gridLineColor,
        style: LineStyle.Dotted,
        visible: true,
      },
    },
    rightPriceScale: {
      visible: false, // Hide Y-axis labels
      borderVisible: true, // Show border per user request
      borderColor: MINI_CHART_CONFIG.gridLineColor,
      scaleMargins: { top: 0.1, bottom: 0.1 },
    },
    leftPriceScale: {
      visible: false,
      borderVisible: false,
    },
    timeScale: {
      visible: true,
      borderVisible: true, // Show border per user request
      borderColor: MINI_CHART_CONFIG.gridLineColor,
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 5, // Add padding on right for better hover near edge
      // tickMarkFormatter will be set dynamically based on timeRange
    },
    crosshair: {
      mode: CrosshairMode.Normal, // Use Normal to avoid jitter between lines
      vertLine: {
        width: 1,
        color: MINI_CHART_CONFIG.crosshairColor,
        style: LineStyle.Dashed,
        labelVisible: false,
      },
      horzLine: { visible: false },
    },
    handleScroll: false,
    handleScale: false,
  };

  return createChart(container, chartOptions);
}

// Export for testing
export { initializeMiniChart };

/**
 * Add a line series to the mini chart
 *
 * @param chart - TradingView chart instance
 * @param data - Array of LineData points
 * @param color - Line color (hex string)
 * @returns The created line series instance
 */
function addMiniChartLine(
  chart: IChartApi,
  data: LineData[],
  color: string
): ISeriesApi<"Line"> {
  const lineSeries = chart.addSeries(LineSeries, {
    color: color,
    lineWidth: MINI_CHART_CONFIG.lineWidth as 1 | 2 | 3 | 4, // TradingView LineWidth type
    priceLineVisible: false,
    lastValueVisible: false,
    crosshairMarkerVisible: true,
    crosshairMarkerRadius: MINI_CHART_CONFIG.crosshairMarkerRadius,
  });

  lineSeries.setData(data);
  return lineSeries;
}

// Export for testing
export { addMiniChartLine };

/**
 * Tooltip data structure for mini chart
 */
interface MiniChartTooltipData {
  time: string;
  yesValue: number;
  noValue: number;
}

// Export for testing
export type { MiniChartTooltipData };

/**
 * Time range options for mini chart
 */
type TimeRange = "1h" | "6h" | "1d" | "1w" | "1m" | "max";

// Export for use by consumers
export type { TimeRange };

/**
 * Refresh intervals by time range (in milliseconds) - PRD Section 3.3
 */
const REFRESH_INTERVALS: Record<TimeRange, number> = {
  "1h": 60_000,       // 1 minute
  "6h": 120_000,      // 2 minutes
  "1d": 300_000,      // 5 minutes
  "1w": 900_000,      // 15 minutes
  "1m": 1_800_000,    // 30 minutes
  "max": 3_600_000,   // 60 minutes
};

// Export for testing
export { REFRESH_INTERVALS };

export interface TradingViewMiniChartProps {
  /** Market to display chart for */
  market: UIMarket;
  /** Optional height override (default: 80px) */
  height?: number;
  /** Optional className for container styling */
  className?: string;
  /** Optional time range (default: "1d" for 24 hours) */
  timeRange?: TimeRange;
  /** Optional callback when data is loaded */
  onDataLoaded?: (hasData: boolean) => void;
}

/**
 * TradingViewMiniChart component
 *
 * Simplified chart component for Market Element expansion.
 * Shows Yes and No outcome lines over 24 hours.
 */
export default function TradingViewMiniChart({
  market,
  height = MINI_CHART_CONFIG.height,
  className = "",
  timeRange = "1d",
  onDataLoaded,
}: TradingViewMiniChartProps) {
  // Container ref for mounting the chart
  const containerRef = useRef<HTMLDivElement>(null);

  // Chart instance ref
  const chartRef = useRef<IChartApi | null>(null);

  // Line series refs
  const yesSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const noSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  // Track chart initialization
  const [isChartReady, setIsChartReady] = useState(false);

  // Loading and data state
  const [isLoading, setIsLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  // Tooltip state
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipX, setTooltipX] = useState(0);
  const [tooltipY, setTooltipY] = useState(0);
  const [tooltipData, setTooltipData] = useState<MiniChartTooltipData | null>(
    null
  );

  // Store current data for tooltip lookups
  const yesDataRef = useRef<LineData[]>([]);
  const noDataRef = useRef<LineData[]>([]);

  // Initialize chart when container is available
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Don't re-initialize if chart already exists
    if (chartRef.current) return;

    // Get container dimensions
    const { clientWidth } = container;

    // Helper to calculate Start Time for Fill Backwards logic
    // Same login as main chart to ensure full width
    const getStartTime = () => {
      const now = Math.floor(Date.now() / 1000);
      if (timeRange === "1h") return now - 3600;
      if (timeRange === "6h") return now - 3600 * 6;
      if (timeRange === "1d") return now - 86400;
      if (timeRange === "1w") return now - 86400 * 7;
      if (timeRange === "1m") return now - 86400 * 30;
      return undefined;
    };

    /**
     * Helper to add start point to data if needed (Fill Backwards)
     */
    const fillDataBackwards = (data: LineData[], startTime: number): LineData[] => {
      if (data.length === 0) return data;
      const firstPoint = data[0];
      const firstTime = firstPoint.time as number;
      if (firstTime > startTime + 60) {
        return [
          { time: startTime as UTCTimestamp, value: firstPoint.value },
          ...data
        ];
      }
      return data;
    };

    // Initialize the chart with container dimensions
    const chart = initializeMiniChart(container, clientWidth, height);
    chartRef.current = chart;

    // Defer state update to avoid synchronous setState warning
    queueMicrotask(() => {
      setIsChartReady(true);
    });

    // Cleanup on unmount
    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
      yesSeriesRef.current = null;
      noSeriesRef.current = null;
      queueMicrotask(() => {
        setIsChartReady(false);
      });
    };
  }, [height]);

  // Handle container resize
  useEffect(() => {
    const container = containerRef.current;
    const chart = chartRef.current;
    if (!container || !chart) return;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      const { width } = entry.contentRect;
      chart.applyOptions({ width, height });
      chart.timeScale().fitContent();
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [isChartReady, height]);

  // Subscribe to crosshair move events for tooltip
  useEffect(() => {
    const chart = chartRef.current;
    const container = containerRef.current;
    if (!chart || !container || !isChartReady) return;

    // Helper to find closest value from stored data
    const findClosestValue = (data: LineData[], timestamp: number): number | undefined => {
      if (data.length === 0) return undefined;

      // Find the closest data point by timestamp
      let closest = data[0];
      let minDiff = Math.abs((data[0].time as number) - timestamp);

      for (const point of data) {
        const diff = Math.abs((point.time as number) - timestamp);
        if (diff < minDiff) {
          minDiff = diff;
          closest = point;
        }
      }

      return closest.value;
    };

    const handleCrosshairMove = (param: MouseEventParams) => {
      // Hide tooltip if no valid point or mouse left the chart
      if (
        !param.point ||
        param.point.x < 0 ||
        param.point.y < 0
      ) {
        setTooltipVisible(false);
        return;
      }

      // Get values from series
      let yesValue: number | undefined;
      let noValue: number | undefined;
      let timestamp: number | undefined;

      if (yesSeriesRef.current) {
        const yesData = param.seriesData.get(yesSeriesRef.current);
        if (yesData && "value" in yesData && typeof yesData.value === "number") {
          yesValue = yesData.value;
        }
      }

      if (noSeriesRef.current) {
        const noData = param.seriesData.get(noSeriesRef.current);
        if (noData && "value" in noData && typeof noData.value === "number") {
          noValue = noData.value;
        }
      }

      // If no values from series data, try to find closest from stored data
      // This handles hover near edges where series data might not be available
      if (yesValue === undefined && noValue === undefined && param.time) {
        timestamp = param.time as number;
        yesValue = findClosestValue(yesDataRef.current, timestamp);
        if (noDataRef.current.length > 0) {
          noValue = findClosestValue(noDataRef.current, timestamp);
        }
      }

      // If still no values, hide tooltip
      if (yesValue === undefined && noValue === undefined) {
        setTooltipVisible(false);
        return;
      }

      // Use param.time if available, otherwise use last data point time
      if (!timestamp) {
        timestamp = param.time as number;
        if (!timestamp && yesDataRef.current.length > 0) {
          timestamp = yesDataRef.current[yesDataRef.current.length - 1].time as number;
        }
      }

      // Calculate tooltip position
      const containerRect = container.getBoundingClientRect();
      const x = param.point.x;
      const y = param.point.y;

      // Clamp x to keep tooltip within container bounds
      const tooltipWidth = 120;
      const minX = tooltipWidth / 2;
      const maxX = containerRect.width - tooltipWidth / 2;
      const clampedX = Math.max(minX, Math.min(x, maxX));

      // Position tooltip above the cursor
      const tooltipYPos = Math.max(40, y - 10);

      setTooltipX(clampedX);
      setTooltipY(tooltipYPos);
      setTooltipY(tooltipYPos);
      setTooltipData({
        time: formatMiniChartTime(timestamp || (param.time as number) || Date.now() / 1000, timeRange),
        yesValue: yesValue ?? 0,
        noValue: noValue ?? 0,
      });
      setTooltipVisible(true);
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
    };
  }, [isChartReady, timeRange]);

  // Fetch price history data and render line series
  // Note: onDataLoaded is intentionally excluded from deps to prevent infinite loops
  // if parent doesn't memoize the callback
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !isChartReady) return;

    // Need yesTokenId to fetch price history
    if (!market.yesTokenId) {
      setIsLoading(false);
      setHasData(false);
      return;
    }

    // Helper to clear all existing series safely
    const clearSeries = () => {
      if (yesSeriesRef.current) {
        try {
          chart.removeSeries(yesSeriesRef.current);
        } catch {
          // Series may already be removed
        }
        yesSeriesRef.current = null;
      }
      if (noSeriesRef.current) {
        try {
          chart.removeSeries(noSeriesRef.current);
        } catch {
          // Series may already be removed
        }
        noSeriesRef.current = null;
      }
    };

    // Clear existing series before starting
    clearSeries();

    const fetchAndRenderData = async () => {
      // Clear again before rendering to handle race conditions
      clearSeries();
      setIsLoading(true);

      try {
        // Fetch price history for the Yes outcome
        const response = await fetch(
          `/api/polymarket/prices-history?tokenId=${market.yesTokenId}&timeRange=${timeRange}`
        );

        if (!response.ok) {
          console.error(
            `Failed to fetch price history for ${market.id}: ${response.status}`
          );
          setHasData(false);
          setIsLoading(false);
          return;
        }

        const data = await response.json();
        const history = data.history || [];

        if (history.length === 0) {
          setHasData(false);
          setIsLoading(false);
          return;
        }

        // Convert to TradingView format
        let yesData = convertToTradingViewData(history, true);

        // Fill Backwards Logic (Inline)
        const now = Math.floor(Date.now() / 1000);
        let startTime: number | undefined;
        // Exact start times
        if (timeRange === "1h") startTime = now - 3600;
        else if (timeRange === "6h") startTime = now - (3600 * 6);
        else if (timeRange === "1d") startTime = now - 86400;
        else if (timeRange === "1w") startTime = now - (86400 * 7);
        else if (timeRange === "1m") startTime = now - (86400 * 30);

        if (startTime) {
          const fillDataBackwards = (data: LineData[], start: number): LineData[] => {
            if (data.length === 0) return data;
            const firstPoint = data[0];
            const firstTime = firstPoint.time as number;
            if (firstTime > start + 60) {
              return [
                { time: start as UTCTimestamp, value: firstPoint.value },
                ...data
              ];
            }
            return data;
          };
          yesData = fillDataBackwards(yesData, startTime);
        }

        const noData = deriveNoOutcomeData(yesData);

        // Check if this is a binary Yes/No market or a named market
        const isBinary = isBinaryYesNoMarket(market.yesOutcome, market.noOutcome);

        // Store for tooltip lookups
        yesDataRef.current = yesData;
        noDataRef.current = isBinary ? [] : noData; // Only store No data if named market

        // Add Yes line series (green)
        yesSeriesRef.current = addMiniChartLine(
          chart,
          yesData,
          MINI_CHART_COLORS.yes
        );

        // Apply scale margins for Y-axis spacing
        yesSeriesRef.current.applyOptions({
          autoscaleInfoProvider: () => ({
            priceRange: {
              minValue: -10,
              maxValue: 110,
            },
            // margins: { above: 20, below: 20 },
          }),
        });

        // Add No line series (red) only for named markets (not binary Yes/No)
        if (!isBinary) {
          noSeriesRef.current = addMiniChartLine(
            chart,
            noData,
            MINI_CHART_COLORS.no
          );

          noSeriesRef.current.applyOptions({
            autoscaleInfoProvider: () => ({
              priceRange: {
                minValue: -10,
                maxValue: 110,
              },
              // margins: { above: 20, below: 20 }, // Handled by priceRange
            }),
          });
        }

        // Apply time scale formatting based on time range
        // Note: tickMarkFormatter is valid in TradingView v5 but types may be incomplete
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (chart.timeScale().applyOptions as (opts: any) => void)({
          tickMarkFormatter: (time: number) => {
            return formatMiniChartTime(time, timeRange); // Use our custom formatter
          },
        });

        // Manual Fit Strategy for MiniChart
        chart.timeScale().applyOptions({
          rightOffset: 0,
          fixLeftEdge: true,
          fixRightEdge: true,
        });

        if (yesData.length > 0 && timeRange !== "max") {
          const times = yesData.map(d => d.time as number);
          const minT = Math.min(...times) as UTCTimestamp;
          const maxT = Math.max(...times) as UTCTimestamp;

          chart.timeScale().setVisibleRange({
            from: minT,
            to: maxT
          });
        } else {
          chart.timeScale().fitContent();
        }

        setHasData(true);
        onDataLoaded?.(true);
      } catch (error) {
        console.error("Error fetching price history:", error);
        setHasData(false);
        onDataLoaded?.(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAndRenderData();

    // Set up auto-refresh based on time range (PRD Section 3.3)
    const refreshInterval = REFRESH_INTERVALS[timeRange];
    const intervalId = setInterval(fetchAndRenderData, refreshInterval);

    return () => {
      clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isChartReady, market.yesTokenId, market.id, timeRange]); // onDataLoaded intentionally excluded

  return (
    <div className={`relative w-full ${className}`} style={{ height }}>
      {/* Chart container */}
      <div
        ref={containerRef}
        className="w-full h-full"
        data-testid="tradingview-mini-chart-container"
        data-chart-ready={isChartReady}
      />

      {/* Loading overlay */}
      {(!isChartReady || (isLoading && !hasData)) && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs z-10">
          <div className="flex items-center gap-1">
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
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
            <span>Loading...</span>
          </div>
        </div>
      )}

      {/* Simple tooltip - shows prices in cents (¢) */}
      {tooltipVisible && tooltipData && (
        <div
          className="absolute z-20 pointer-events-none bg-card/95 border border-border rounded px-2 py-1 text-[10px] shadow-lg"
          style={{
            left: tooltipX,
            top: tooltipY,
            transform: "translate(-50%, -100%)",
          }}
          data-testid="mini-chart-tooltip"
        >
          <div className="text-muted-foreground mb-0.5">{tooltipData.time}</div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: MINI_CHART_COLORS.yes }}
              />
              <span className="text-foreground">
                {market.yesOutcome}: {tooltipData.yesValue.toFixed(1)}¢
              </span>
            </span>
            {/* Only show No outcome for named markets (not binary Yes/No) */}
            {!isBinaryYesNoMarket(market.yesOutcome, market.noOutcome) && (
              <span className="flex items-center gap-1">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: MINI_CHART_COLORS.no }}
                />
                <span className="text-foreground">
                  {market.noOutcome}: {tooltipData.noValue.toFixed(1)}¢
                </span>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
