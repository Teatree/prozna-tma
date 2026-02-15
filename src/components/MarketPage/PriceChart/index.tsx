"use client";

/**
 * PriceChart - Multi-line overview chart for all markets
 * Using MUI X Charts LineChart
 * Connected to real price history API with time range selection
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { LineChart } from "@mui/x-charts/LineChart";
import { axisClasses } from "@mui/x-charts/ChartsAxis";

import type { UIMarket, TimeRange } from "../types";
import { CHART_COLORS } from "../types";

// Type for hover point data - shows probability values in legend on hover
interface HoverData {
  index: number;
  values: Map<string, number | null>;
}

interface PriceChartProps {
  markets: UIMarket[];
  timeRange?: TimeRange;
  onTimeRangeChange?: (range: TimeRange) => void;
  isSportsEvent?: boolean;
  /** Hide the legend labels (names + probabilities) when Shortcut display is shown alongside */
  hideLabels?: boolean;
}

const timeScales: TimeRange[] = ["1h", "6h", "1d", "1w", "1m", "max"];

// Format time based on time range and actual data span
function formatTimeLabel(timestamp: number, range: TimeRange, dataSpanDays?: number): string {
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

// Colors for multi-outcome markets
const OUTCOME_COLORS = {
  team1: "#22c55e", // green
  team2: "#3b82f6", // blue
  draw: "#6b7280",  // gray for Draw
};

// Check if a market has a Draw outcome (football-style) in its allOutcomes
function hasDrawOutcome(market: UIMarket): boolean {
  if (market.allOutcomes && market.allOutcomes.length === 3) {
    return market.allOutcomes.some(o =>
      o.name.toLowerCase() === "draw" || o.name.toLowerCase() === "tie"
    );
  }
  return false;
}

// Check if a market is a "Draw" market (separate market for soccer 3-way)
function isDrawMarket(market: UIMarket): boolean {
  const name = market.name || market.yesOutcome || "";
  // Match "Draw" followed by team names in parentheses or just "Draw" as outcome
  return /\bdraw\b/i.test(name);
}

// Extract team names from a "vs" pattern market name
function extractTeamNamesFromVsMarket(markets: UIMarket[]): { team1: string; team2: string } | null {
  // Find a market with "vs" pattern (usually the Draw market or team market)
  const vsMarket = markets.find(m => /\s+vs\.?\s+/i.test(m.name));
  if (!vsMarket) return null;

  // Try to extract team names from patterns like "Draw (Team1 vs. Team2)" or "Team1 vs. Team2"
  const vsMatch = vsMarket.name.match(/(.+?)\s+vs\.?\s+(.+?)(?:\s*\)|$)/i);
  if (vsMatch) {
    const team1 = vsMatch[1].replace(/^.*\(\s*/, "").trim(); // Remove leading "Draw (" etc.
    const team2 = vsMatch[2].replace(/\s*\).*$/, "").trim(); // Remove trailing ")" etc.
    return { team1, team2 };
  }

  return null;
}

// Check if this is a soccer 3-way moneyline with separate markets for Draw and each team
function is3WayMoneylineWithSeparateMarkets(markets: UIMarket[]): boolean {
  // Look for a Draw market
  const hasDrawMarket = markets.some(isDrawMarket);
  if (!hasDrawMarket) return false;

  // Check if we have at least 3 markets where Draw is separate from team markets
  // Extract team names and see if they exist as separate markets
  const teamNames = extractTeamNamesFromVsMarket(markets);
  if (!teamNames) return false;

  // Check if team names exist as separate markets
  const team1Market = markets.find(m =>
    m.name.toLowerCase().includes(teamNames.team1.toLowerCase()) &&
    !isDrawMarket(m)
  );
  const team2Market = markets.find(m =>
    m.name.toLowerCase().includes(teamNames.team2.toLowerCase()) &&
    !isDrawMarket(m)
  );

  return !!team1Market && !!team2Market;
}

// Get the 3 markets for a soccer 3-way moneyline
function get3WayMoneylineMarkets(markets: UIMarket[]): UIMarket[] | null {
  const teamNames = extractTeamNamesFromVsMarket(markets);
  if (!teamNames) return null;

  const drawMarket = markets.find(isDrawMarket);
  const team1Market = markets.find(m =>
    m.name.toLowerCase().includes(teamNames.team1.toLowerCase()) &&
    !isDrawMarket(m)
  );
  const team2Market = markets.find(m =>
    m.name.toLowerCase().includes(teamNames.team2.toLowerCase()) &&
    !isDrawMarket(m)
  );

  if (drawMarket && team1Market && team2Market) {
    // Return in order: Team1, Draw, Team2
    return [team1Market, drawMarket, team2Market];
  }

  return null;
}

// Check if a market has 2 non-Yes/No outcomes
function hasTwoNonYesNoOutcomes(market: UIMarket): boolean {
  // If allOutcomes is populated, it means it's not a standard Yes/No market
  if (market.allOutcomes && market.allOutcomes.length === 2) {
    return true;
  }
  // Also check yesOutcome/noOutcome - if they're not "Yes"/"No", it's a named outcome market
  const yesLower = market.yesOutcome?.toLowerCase() || "";
  const noLower = market.noOutcome?.toLowerCase() || "";
  return yesLower !== "yes" && noLower !== "no" && yesLower !== "" && noLower !== "";
}

// Helper to check if a name is "Canceled"
function isCanceledName(name: string): boolean {
  const lower = (name || "").toLowerCase();
  return lower === "canceled" || lower === "cancelled";
}

// Create line configs from markets - use id for data key, name for display
function createLineConfigs(
  markets: UIMarket[],
  isSportsMoneyline: boolean
): Array<{ id: string; name: string; color: string; tokenId: string }> {
  // Handle soccer 3-way moneyline with SEPARATE markets (Team1, Draw, Team2)
  // Each market is a Yes/No market, we show 3 lines for each Yes outcome
  if (markets.length === 3 && isSportsMoneyline) {
    const hasDrawInMarkets = markets.some(isDrawMarket);
    if (hasDrawInMarkets) {
      return markets
        .filter(market => !isCanceledName(market.name))
        .map((market, idx) => {
          // Assign colors: Team1 = green, Draw = amber, Team2 = blue
          let color: string;
          if (isDrawMarket(market)) {
            color = OUTCOME_COLORS.draw;
          } else if (idx === 0) {
            color = OUTCOME_COLORS.team1;
          } else {
            color = OUTCOME_COLORS.team2;
          }

          // Use market name (strip "Draw (...)" parenthetical for Draw)
          let displayName = market.name;
          if (isDrawMarket(market)) {
            displayName = "Draw";
          }

          return {
            id: market.id,
            name: displayName,
            color,
            tokenId: market.yesTokenId, // Use Yes token for each market
          };
        });
    }
  }

  // For sports Moneyline or single market with named outcomes, show all outcomes as separate lines
  if (markets.length === 1 && markets[0]) {
    const market = markets[0];

    // Check for 3-outcome market (football with Draw in allOutcomes)
    if (hasDrawOutcome(market) && market.allOutcomes) {
      return market.allOutcomes
        .filter(outcome => !isCanceledName(outcome.name))
        .map((outcome, idx) => {
          let color: string;
          if (outcome.name.toLowerCase() === "draw" || outcome.name.toLowerCase() === "tie") {
            color = OUTCOME_COLORS.draw;
          } else if (idx === 0) {
            color = OUTCOME_COLORS.team1;
          } else {
            color = OUTCOME_COLORS.team2;
          }
          return {
            id: `${market.id}-outcome-${idx}`,
            name: outcome.name,
            color,
            tokenId: outcome.tokenId,
          };
        });
    }

    // Check for 2 non-Yes/No outcomes or sports moneyline
    if (isSportsMoneyline || hasTwoNonYesNoOutcomes(market)) {
      // For sports moneyline with binary Yes/No outcomes, extract team names from market name
      let team1Name = market.yesOutcome || "Yes";
      let team2Name = market.noOutcome || "No";

      // If outcomes are just "Yes"/"No" but market name has "vs", extract team names
      const outcomesAreBinary =
        (team1Name.toLowerCase() === "yes" || team1Name.toLowerCase() === "no") &&
        (team2Name.toLowerCase() === "yes" || team2Name.toLowerCase() === "no");

      if (outcomesAreBinary && /\s+vs\.?\s+/i.test(market.name)) {
        // Extract team names from "Team1 vs Team2" or "Team1 vs. Team2"
        const vsMatch = market.name.match(/^(.+?)\s+vs\.?\s+(.+?)$/i);
        if (vsMatch) {
          team1Name = vsMatch[1].trim();
          team2Name = vsMatch[2].trim();
        }
      }

      const configs = [
        {
          id: `${market.id}-yes`,
          name: team1Name,
          color: OUTCOME_COLORS.team1,
          tokenId: market.yesTokenId,
        },
        {
          id: `${market.id}-no`,
          name: team2Name,
          color: OUTCOME_COLORS.team2,
          tokenId: market.noTokenId,
        },
      ];
      return configs.filter(c => !isCanceledName(c.name));
    }
  }

  // Normal mode - one line per market
  return markets
    .filter(market => !isCanceledName(market.name))
    .map((market, index) => ({
      id: market.id,
      name: market.name,
      color: CHART_COLORS[index % CHART_COLORS.length],
      tokenId: market.yesTokenId,
    }));
}

export default function PriceChart({
  markets,
  timeRange = "1d",
  onTimeRangeChange,
  isSportsEvent = false,
  hideLabels = false,
}: PriceChartProps) {
  const [activeTimeScale, setActiveTimeScale] = useState<TimeRange>(timeRange);
  const [chartData, setChartData] = useState<{ timestamps: number[]; series: Map<string, number[]> }>({
    timestamps: [],
    series: new Map(),
  });
  const [isLoading, setIsLoading] = useState(true);
  const [hoverData, setHoverData] = useState<HoverData | null>(null);

  // For sports events with "vs" or "Match Winner", only show the Moneyline market (2 teams)
  // For soccer 3-way moneyline, show all 3 markets (Team1, Draw, Team2)
  const eligibleMarkets = useMemo(() => {
    // Helper to check if market name is "Canceled"
    const isCanceled = (name: string) => {
      const lower = (name || "").toLowerCase();
      return lower === "canceled" || lower === "cancelled";
    };

    // Check if this is a soccer 3-way moneyline with separate markets
    if (isSportsEvent && is3WayMoneylineWithSeparateMarkets(markets)) {
      const threeWayMarkets = get3WayMoneylineMarkets(markets);
      if (threeWayMarkets) {
        return threeWayMarkets.filter((m) => !m.closed && m.yesTokenId && !isCanceled(m.name));
      }
    }

    // Check for "Match Winner" market first (esports main match market)
    const matchWinnerMarket = markets.find(m => /\bMatch\s+Winner\b/i.test(m.name));
    if (isSportsEvent && matchWinnerMarket && !matchWinnerMarket.closed && matchWinnerMarket.yesTokenId && !isCanceled(matchWinnerMarket.name)) {
      return [matchWinnerMarket];
    }

    // Check if this is a sports event with a "vs" market (game event)
    const moneylineMarket = markets.find(m => /\s+vs\.?\s+/i.test(m.name));

    if (isSportsEvent && moneylineMarket) {
      return [moneylineMarket].filter((m) => !m.closed && m.yesTokenId && !isCanceled(m.name));
    }

    // For non-sports events, show top 5 by probability (or all if less)
    // Exclude markets named "Canceled"
    return markets
      .filter((m) => m.percentage >= 1 && !m.closed && m.yesTokenId && !isCanceled(m.name))
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 5);
  }, [markets, isSportsEvent]);

  // Check if this is a sports Moneyline (vs market, Match Winner) or multi-outcome market
  // Also check for 3-way moneyline with separate markets (soccer)
  const isSportsMoneyline = useMemo(() => {
    // 3-way moneyline with separate markets (soccer) - we have 3 markets, each with Yes/No
    if (eligibleMarkets.length === 3 && isSportsEvent) {
      const hasDrawInEligible = eligibleMarkets.some(isDrawMarket);
      if (hasDrawInEligible) return true;
    }

    if (eligibleMarkets.length !== 1) return false;
    const market = eligibleMarkets[0];
    if (!market) return false;

    // Sports "vs" market
    if (isSportsEvent && /\s+vs\.?\s+/i.test(market.name)) return true;

    // Sports "Match Winner" market (esports)
    if (isSportsEvent && /\bMatch\s+Winner\b/i.test(market.name)) return true;

    // Multi-outcome market (2 non-Yes/No outcomes or 3 outcomes with Draw)
    if (hasTwoNonYesNoOutcomes(market) || hasDrawOutcome(market)) return true;

    return false;
  }, [isSportsEvent, eligibleMarkets]);

  // Line configs for the chart
  const lineConfigs = useMemo(() => {
    return createLineConfigs(eligibleMarkets, isSportsMoneyline);
  }, [eligibleMarkets, isSportsMoneyline]);

  // Fetch real price history from API, with auto-refresh for 1h
  useEffect(() => {
    if (lineConfigs.length === 0) {
      setChartData({ timestamps: [], series: new Map() });
      setIsLoading(false);
      return;
    }

    const fetchPriceHistory = async () => {
      setIsLoading(true);

      try {
        // Fetch price history for all lines (tokens) in parallel
        const responses = await Promise.all(
          lineConfigs.map(async (config) => {
            try {
              const response = await fetch(
                `/api/polymarket/prices-history?tokenId=${config.tokenId}&timeRange=${activeTimeScale}`
              );
              if (response.ok) {
                const data = await response.json();
                return { lineId: config.id, history: data.history || [] };
              }
            } catch (err) {
              console.error(`Failed to fetch history for ${config.name}:`, err);
            }
            return { lineId: config.id, history: [] };
          })
        );

        // Collect all unique timestamps
        const timestampSet = new Set<number>();
        responses.forEach(({ history }) => {
          history.forEach((point: { t: number }) => {
            timestampSet.add(point.t);
          });
        });

        // Sort timestamps
        const timestamps = Array.from(timestampSet).sort((a, b) => a - b);

        // For "max" range on new markets, extend the time range to provide context
        // If market is < 1 week old, show 1 week; if < 1 month, show 1 month
        if (activeTimeScale === "max" && timestamps.length >= 2) {
          const now = Math.floor(Date.now() / 1000);
          const dataStart = timestamps[0];
          const dataEnd = timestamps[timestamps.length - 1];
          const dataSpanSeconds = dataEnd - dataStart;
          const oneWeek = 7 * 24 * 60 * 60;
          const oneMonth = 30 * 24 * 60 * 60;

          let targetSpan: number;
          let intervalSeconds: number;

          if (dataSpanSeconds < oneWeek) {
            // Market < 1 week old: extend to show 1 week
            targetSpan = oneWeek;
            intervalSeconds = 4 * 60 * 60; // 4-hour intervals
          } else if (dataSpanSeconds < oneMonth) {
            // Market < 1 month old: extend to show 1 month
            targetSpan = oneMonth;
            intervalSeconds = 12 * 60 * 60; // 12-hour intervals
          } else {
            targetSpan = 0; // No extension needed
            intervalSeconds = 0;
          }

          if (targetSpan > 0) {
            // Generate extended timestamps from (now - targetSpan) to now
            const extendedStart = now - targetSpan;
            const extendedTimestamps: number[] = [];

            for (let t = extendedStart; t <= now; t += intervalSeconds) {
              extendedTimestamps.push(t);
            }
            // Make sure we include the current time as the last point
            if (extendedTimestamps[extendedTimestamps.length - 1] !== now) {
              extendedTimestamps.push(now);
            }

            // Replace timestamps with extended range
            timestamps.length = 0;
            timestamps.push(...extendedTimestamps);
          }
        }

        // If no data, generate timestamps for empty chart
        if (timestamps.length === 0) {
          const now = Math.floor(Date.now() / 1000);
          let totalSeconds: number;
          let intervalSeconds: number;
          switch (activeTimeScale) {
            case "1h": totalSeconds = 60 * 60; intervalSeconds = 5 * 60; break;
            case "6h": totalSeconds = 6 * 60 * 60; intervalSeconds = 15 * 60; break;
            case "1d": totalSeconds = 24 * 60 * 60; intervalSeconds = 60 * 60; break;
            case "1w": totalSeconds = 7 * 24 * 60 * 60; intervalSeconds = 6 * 60 * 60; break;
            case "1m": totalSeconds = 30 * 24 * 60 * 60; intervalSeconds = 24 * 60 * 60; break;
            default: totalSeconds = 365 * 24 * 60 * 60; intervalSeconds = 24 * 60 * 60;
          }

          const numPoints = Math.floor(totalSeconds / intervalSeconds);
          for (let i = 0; i <= numPoints; i++) {
            timestamps.push(now - totalSeconds + i * intervalSeconds);
          }
        }

        // Sample to reasonable number of points
        const maxPoints = 50;
        const sampledTimestamps = timestamps.length > maxPoints
          ? timestamps.filter((_, i) => i % Math.ceil(timestamps.length / maxPoints) === 0)
          : timestamps;

        // Build series data for each line
        const seriesMap = new Map<string, number[]>();

        lineConfigs.forEach((config) => {
          const responseData = responses.find(r => r.lineId === config.id);
          const history = responseData?.history || [];

          const values = sampledTimestamps.map((ts) => {
            // Find closest data point
            let closestPoint = history.find((h: { t: number }) => h.t === ts);
            if (!closestPoint && history.length > 0) {
              // Find nearest
              closestPoint = history.reduce(
                (prev: { t: number; p: number } | null, curr: { t: number; p: number }) => {
                  if (!prev) return curr;
                  return Math.abs(curr.t - ts) < Math.abs(prev.t - ts) ? curr : prev;
                },
                null
              );
            }

            if (closestPoint) {
              return closestPoint.p * 100;
            }
            // Return null for missing data points
            return null as unknown as number;
          });

          seriesMap.set(config.id, values);
        });

        setChartData({ timestamps: sampledTimestamps, series: seriesMap });
      } catch (err) {
        console.error("Failed to fetch price history:", err);
      } finally {
        setIsLoading(false);
      }
    };

    // Initial fetch
    fetchPriceHistory();

    // Set up auto-refresh for 1h time scale (every 2 minutes = 120000ms)
    let refreshInterval: NodeJS.Timeout | null = null;
    if (activeTimeScale === "1h") {
      refreshInterval = setInterval(() => {
        fetchPriceHistory();
      }, 120000); // 2 minutes
    }

    // Cleanup interval on unmount or time scale change
    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [lineConfigs, activeTimeScale]);

  const handleTimeScaleChange = useCallback((scale: TimeRange) => {
    setActiveTimeScale(scale);
    onTimeRangeChange?.(scale);
  }, [onTimeRangeChange]);

  // Handle axis highlight change to update hover data for legend display
  const handleAxisHighlightChange = useCallback((highlightedItem: { dataIndex?: number } | null) => {
    if (highlightedItem?.dataIndex !== undefined && highlightedItem.dataIndex >= 0) {
      const index = highlightedItem.dataIndex;
      const values = new Map<string, number | null>();

      lineConfigs.forEach((config) => {
        const seriesData = chartData.series.get(config.id);
        const value = seriesData?.[index] ?? null;
        values.set(config.id, value);
      });

      setHoverData({ index, values });
    } else {
      setHoverData(null);
    }
  }, [lineConfigs, chartData.series]);

  // Clear hover data when mouse leaves the chart container
  const handleMouseLeave = useCallback(() => {
    setHoverData(null);
  }, []);

  // Calculate data span in days for adaptive formatting
  const dataSpanDays = useMemo(() => {
    if (chartData.timestamps.length < 2) return 0;
    const minTs = Math.min(...chartData.timestamps);
    const maxTs = Math.max(...chartData.timestamps);
    return (maxTs - minTs) / (24 * 60 * 60); // Convert seconds to days
  }, [chartData.timestamps]);

  // Generate x-axis labels with adaptive formatting for "max" range
  const xAxisLabels = useMemo(() => {
    return chartData.timestamps.map(ts => formatTimeLabel(ts, activeTimeScale, dataSpanDays));
  }, [chartData.timestamps, activeTimeScale, dataSpanDays]);

  // Generate series for MUI X Charts
  const series = useMemo(() => {
    return lineConfigs.map((config) => ({
      data: chartData.series.get(config.id) || [],
      label: config.name,
      color: config.color,
      showMark: false,
      curve: "linear" as const,
      valueFormatter: (value: number | null) => value !== null ? `${value.toFixed(1)}%` : "N/A",
    }));
  }, [lineConfigs, chartData.series]);

  if (eligibleMarkets.length === 0) {
    return (
      <div className="w-full h-[260px] flex items-center justify-center text-muted-foreground text-sm">
        No markets to display
      </div>
    );
  }

  if (isLoading && chartData.timestamps.length === 0) {
    return (
      <div className="w-full h-[260px] flex items-center justify-center text-muted-foreground text-sm">
        <svg className="w-5 h-5 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Loading chart data...
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Header row: Legend only - hidden when hideLabels is true (Shortcut display shows this info) */}
      {!hideLabels && (
        <div className="pb-2 mb-1 border-b border-border/30">
          {/* Legend - shows probability values (default: latest, on hover: highlighted point) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {lineConfigs.map((line) => {
              // Get hover value or fall back to latest value in the series
              const hoverValue = hoverData?.values.get(line.id);
              const seriesData = chartData.series.get(line.id);
              const latestValue = seriesData && seriesData.length > 0
                ? seriesData[seriesData.length - 1]
                : null;

              // Use hover value if available, otherwise use latest
              const displayValue = hoverValue !== null && hoverValue !== undefined
                ? hoverValue
                : latestValue;

              return (
                <div key={line.id} className="flex items-center gap-1.5">
                  <div
                    className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/10"
                    style={{ backgroundColor: line.color }}
                  />
                  <span className="text-xs text-foreground/80 truncate max-w-[150px]">
                    {line.name}
                  </span>
                  {displayValue !== null && displayValue !== undefined && (
                    <span className="text-xs font-semibold tabular-nums text-foreground">
                      {displayValue.toFixed(1)}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chart area - clean, no overlapping elements */}
      <div
        className="relative w-full h-[220px] rounded"
        onMouseLeave={handleMouseLeave}
      >
        {/* Grid background pattern */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(to right, currentColor 1px, transparent 1px),
              linear-gradient(to bottom, currentColor 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px',
          }}
        />
        <LineChart
          onHighlightChange={(highlightedItem) => {
            // highlightedItem contains { seriesId, dataIndex } for series highlighting
            // For axis highlighting mode it triggers on hover
            if (highlightedItem && highlightedItem.dataIndex !== undefined) {
              handleAxisHighlightChange({ dataIndex: highlightedItem.dataIndex });
            } else {
              setHoverData(null);
            }
          }}
          xAxis={[{
            data: chartData.timestamps.length > 0
              ? chartData.timestamps.map((_, i) => i)
              : [0],
            scaleType: "point",
            tickLabelStyle: {
              fontSize: 10,
              fill: "#6b7280",
            },
            valueFormatter: (value: number) => {
              const index = Math.round(value);
              if (index >= 0 && index < xAxisLabels.length) {
                return xAxisLabels[index];
              }
              return "";
            },
          }]}
          yAxis={[{
            min: 0,
            max: 100,
            position: "right",
            tickLabelStyle: {
              fontSize: 10,
              fill: "#6b7280",
            },
            valueFormatter: (value: number | null) => `${value}%`,
          }]}
          series={series}
          height={220}
          margin={{ top: 8, right: 40, bottom: 24, left: 0 }}
          hideLegend
          slotProps={{
            tooltip: {
              sx: {
                "&.MuiChartsTooltip-root": {
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "6px",
                  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
                },
                "& .MuiChartsTooltip-table": {
                  "& .MuiChartsTooltip-cell": {
                    color: "hsl(var(--foreground))",
                    fontSize: "11px",
                    padding: "4px 8px",
                  },
                  "& .MuiChartsTooltip-labelCell": {
                    color: "hsl(var(--muted-foreground))",
                  },
                  "& .MuiChartsTooltip-valueCell": {
                    fontWeight: 500,
                  },
                },
              },
            },
          }}
          sx={{
            [`.${axisClasses.root}`]: {
              [`.${axisClasses.line}`]: {
                stroke: "transparent",
              },
              [`.${axisClasses.tick}`]: {
                stroke: "transparent",
              },
            },
            "& .MuiLineElement-root": {
              strokeWidth: 1.5,
            },
          }}
        />
      </div>

      {/* Time scale buttons - centered below chart */}
      <div className="flex justify-center pt-2">
        <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1">
          {timeScales.map((scale) => (
            <button
              key={scale}
              onClick={() => handleTimeScaleChange(scale)}
              className={`px-3 py-1.5 text-[11px] font-medium rounded-md transition-colors ${activeTimeScale === scale
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
            >
              {scale === "max" ? "Max" : scale}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
