"use client";

/**
 * ChartLegend - Legend component for TradingView charts
 *
 * PRD Section 4.3: Legend Updates
 * - Default State: Display current/latest probability for each market
 * - Hover State: Update to show probability at hovered timestamp
 * - Mouse Leave: Return to current probability
 *
 * This component displays market names with colored dots and percentage values.
 * Values update in real-time when the user hovers over the chart crosshair.
 */

import { useMemo, useCallback } from "react";

/**
 * Data for a single market entry in the legend
 */
export interface LegendMarketData {
  /** Market ID */
  id: string;
  /** Market display name */
  name: string;
  /** Market line color (hex string) */
  color: string;
  /** Current value as percentage (0-100) - used when not hovering */
  currentValue: number;
  /** Hovered value as percentage (0-100) - used when hovering, undefined if not hovered */
  hoveredValue?: number;
}

/**
 * Props for the ChartLegend component
 */
export interface ChartLegendProps {
  /** Array of market data to display */
  markets: LegendMarketData[];
  /** Whether the chart is currently being hovered (crosshair active) */
  isHovering: boolean;
  /** Maximum number of markets to display (default: 5) */
  maxMarkets?: number;
  /** Optional className for custom styling */
  className?: string;
}

/** Maximum number of markets to display in legend */
export const DEFAULT_MAX_MARKETS = 5;

/**
 * Truncate market name if too long
 */
export function truncateName(name: string, maxLength: number = 25): string {
  if (name.length <= maxLength) return name;
  return name.substring(0, maxLength - 3) + "...";
}

/**
 * ChartLegend component
 *
 * Displays market names with colored dots and percentage values.
 * Values update based on hover state.
 */
export default function ChartLegend({
  markets,
  isHovering,
  maxMarkets = DEFAULT_MAX_MARKETS,
  className = "",
}: ChartLegendProps) {
  // Get markets to display (limited to maxMarkets)
  const displayedMarkets = useMemo(
    () => markets.slice(0, maxMarkets),
    [markets, maxMarkets]
  );

  // Calculate number of extra markets not shown
  const extraMarkets = markets.length - maxMarkets;
  const showMoreIndicator = extraMarkets > 0;

  // Get display value for a market based on hover state
  const getDisplayValue = useCallback(
    (market: LegendMarketData): number => {
      // If hovering and we have a hovered value, use it
      if (isHovering && market.hoveredValue !== undefined) {
        return market.hoveredValue;
      }
      // Otherwise, use current value
      return market.currentValue;
    },
    [isHovering]
  );

  if (markets.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}
      data-testid="chart-legend"
      data-is-hovering={isHovering}
    >
      {displayedMarkets.map((market) => (
        <div
          key={market.id}
          className="flex items-center gap-1.5"
          data-testid={`chart-legend-item-${market.id}`}
        >
          {/* Colored dot */}
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: market.color }}
            data-testid={`chart-legend-dot-${market.id}`}
          />
          {/* Market name */}
          <span
            className="text-xs text-muted-foreground truncate max-w-[120px]"
            title={market.name}
          >
            {truncateName(market.name, 15)}
          </span>
          {/* Percentage value */}
          <span
            className="text-xs font-medium text-foreground tabular-nums"
            data-testid={`chart-legend-value-${market.id}`}
            data-current-value={market.currentValue}
            data-hovered-value={market.hoveredValue}
          >
            {Math.round(getDisplayValue(market))}%
          </span>
        </div>
      ))}

      {/* Show "+N more" if there are additional markets */}
      {showMoreIndicator && (
        <span
          className="text-xs text-muted-foreground"
          data-testid="chart-legend-more"
        >
          +{extraMarkets} more
        </span>
      )}
    </div>
  );
}

// function truncateName(name: string, maxLength: number = 25): string {
//   if (name.length <= maxLength) return name;
//   return name.substring(0, maxLength - 3) + "...";
// }
