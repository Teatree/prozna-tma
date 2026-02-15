"use client";

/**
 * ChartTooltip - Custom tooltip component for TradingView charts
 *
 * PRD Section 4.2: Tooltip Content
 * - Displays formatted timestamp at top
 * - Shows colored dot + market name + rounded percentage for each market
 * - Dark background with border and rounded corners
 * - Max 5 markets shown, with "+N more" for additional markets
 *
 * This component is designed to be positioned absolutely relative to the chart
 * container, with position controlled by the parent component based on crosshair
 * move events from TradingView.
 */

import { useCallback } from "react";
import type { UIMarket, TimeRange } from "../types";

/**
 * Data for a single market entry in the tooltip
 */
export interface TooltipMarketData {
  /** Market ID */
  id: string;
  /** Market display name */
  name: string;
  /** Market line color (hex string) */
  color: string;
  /** Current value as percentage (0-100) */
  value: number;
}

/**
 * Props for the ChartTooltip component
 */
export interface ChartTooltipProps {
  /** Timestamp of the hovered point (Unix timestamp in seconds) */
  timestamp: number;
  /** Array of market data to display */
  markets: TooltipMarketData[];
  /** Current time range (affects timestamp formatting) */
  timeRange: TimeRange;
  /** X position of the tooltip (relative to chart container) */
  x: number;
  /** Y position of the tooltip (relative to chart container) */
  y: number;
  /** Whether the tooltip should be visible */
  visible: boolean;
  /** Total number of markets (may be more than displayed) */
  totalMarkets?: number;
}

/** Maximum number of markets to display in tooltip */
const MAX_TOOLTIP_MARKETS = 5;

/**
 * Format timestamp for tooltip display
 *
 * The tooltip always shows a detailed format including date and time
 * to provide full context to the user.
 *
 * @param timestamp - Unix timestamp in seconds
 * @param timeRange - Current time range selection
 * @returns Formatted timestamp string
 */
export function formatTooltipTimestamp(
  timestamp: number,
  timeRange: TimeRange
): string {
  const date = new Date(timestamp * 1000);

  // For shorter time ranges (1h, 6h, 1d), show just date and time
  // For longer ranges (1w, 1m, max), also show date but can be more concise
  switch (timeRange) {
    case "1h":
    case "6h":
    case "1d":
      // Show time with date context: "Jan 15, 2:30 PM"
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

    case "1w":
    case "1m":
      // Show date with time: "Jan 15, 2:30 PM"
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

    case "max":
      // Show full date with year for historical context
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

    default:
      return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
  }
}

/**
 * Extract tooltip market data from UIMarket array with colors
 *
 * @param markets - Array of UIMarket objects
 * @param colors - Array of colors corresponding to each market
 * @param values - Map of market ID to current value at hovered timestamp
 * @returns Array of TooltipMarketData
 */
export function extractTooltipData(
  markets: UIMarket[],
  colors: string[],
  values: Map<string, number>
): TooltipMarketData[] {
  return markets.map((market, index) => ({
    id: market.id,
    name: market.name,
    color: colors[index] || "#ffffff",
    value: values.get(market.id) ?? market.percentage,
  }));
}

/**
 * ChartTooltip component
 *
 * Displays tooltip with timestamp and market values on chart hover.
 */
export default function ChartTooltip({
  timestamp,
  markets,
  timeRange,
  x,
  y,
  visible,
  totalMarkets,
}: ChartTooltipProps) {
  // Format the timestamp for display
  const formattedTimestamp = formatTooltipTimestamp(timestamp, timeRange);

  // Truncate callback for long market names
  const truncateName = useCallback((name: string, maxLength: number = 20) => {
    if (name.length <= maxLength) return name;
    return name.substring(0, maxLength - 3) + "...";
  }, []);

  // Calculate number of extra markets not shown
  const extraMarkets = (totalMarkets ?? markets.length) - MAX_TOOLTIP_MARKETS;
  const showMoreIndicator = extraMarkets > 0;

  // Get markets to display (max 5)
  const displayedMarkets = markets.slice(0, MAX_TOOLTIP_MARKETS);

  if (!visible || markets.length === 0) {
    return null;
  }

  return (
    <div
      className="absolute z-50 pointer-events-none"
      style={{
        left: x,
        top: y,
        transform: "translate(-50%, -100%)",
      }}
      data-testid="chart-tooltip"
    >
      <div
        className="bg-card border border-border rounded-lg shadow-lg px-3 py-2 min-w-[180px] max-w-[280px]"
        data-testid="chart-tooltip-content"
      >
        {/* Timestamp header */}
        <div
          className="text-xs text-muted-foreground border-b border-border pb-1.5 mb-1.5"
          data-testid="chart-tooltip-timestamp"
        >
          {formattedTimestamp}
        </div>

        {/* Market entries */}
        <div className="space-y-1">
          {displayedMarkets.map((market) => (
            <div
              key={market.id}
              className="flex items-center justify-between gap-2"
              data-testid={`chart-tooltip-market-${market.id}`}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {/* Colored dot */}
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: market.color }}
                  data-testid={`chart-tooltip-dot-${market.id}`}
                />
                {/* Market name */}
                <span
                  className="text-xs text-foreground truncate"
                  title={market.name}
                >
                  {truncateName(market.name)}
                </span>
              </div>
              {/* Percentage value */}
              <span
                className="text-xs font-medium text-foreground tabular-nums shrink-0"
                data-testid={`chart-tooltip-value-${market.id}`}
              >
                {Math.round(market.value)}%
              </span>
            </div>
          ))}

          {/* Show "+N more" if there are additional markets */}
          {showMoreIndicator && (
            <div
              className="text-xs text-muted-foreground pt-0.5"
              data-testid="chart-tooltip-more"
            >
              +{extraMarkets} more
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
