"use client";

/**
 * OverviewChart - Multi-line chart showing all markets' Yes outcomes over time
 * 
 * Features:
 * - Displays multiple market lines on the same chart
 * - Y-axis scaled 0-100% always
 * - Time range selector
 * - Legend showing market names with colors
 * - Filters out markets with <1% probability
 * 
 * For Sports Events (Moneyline):
 * - Shows each team's winning probability as separate lines
 * - For football/soccer with Draw option: shows 3 lines (Team1, Team2, Draw)
 * - For other sports: shows 2 lines (Team1, Team2)
 */

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { cn } from "@/utils/classNames";
import type { EventMarket } from "@/hooks/useEvent";

type TimeRange = "1h" | "6h" | "1d" | "1w" | "1m" | "max";

// Maximum number of lines to show on the chart
const MAX_CHART_LINES = 5;

// Colors for different market lines
const LINE_COLORS = [
  "#22c55e", // green - Team 1 / Yes outcomes
  "#3b82f6", // blue - Team 2 / second outcomes
  "#f59e0b", // amber - Draw / third outcomes
  "#ef4444", // red
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
  "#14b8a6", // teal
  "#6366f1", // indigo
  "#84cc16", // lime
  "#a855f7", // violet
];

// Special colors for sports moneyline
const MONEYLINE_COLORS = {
  team1: "#22c55e", // green
  team2: "#3b82f6", // blue  
  draw: "#f59e0b",  // amber/yellow
};

interface OverviewChartProps {
  markets: EventMarket[];
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  isSportsEvent?: boolean;
}

interface MarketPriceData {
  marketId: string;
  marketName: string;
  tokenId: string;
  color: string;
  data: { t: number; p: number }[];
}

interface MoneylineOutcome {
  name: string;
  tokenId: string;
  color: string;
  currentPrice: number;
}

/** Parse token IDs from market - returns all token IDs */
function parseAllTokenIds(market: EventMarket): string[] {
  try {
    const tokenIds = market.clobTokenIds ? JSON.parse(market.clobTokenIds) : [];
    return tokenIds.filter((id: string) => id);
  } catch {
    return [];
  }
}

/** Parse token IDs from market */
function parseTokenIds(market: EventMarket): [string | undefined, string | undefined] {
  try {
    const tokenIds = market.clobTokenIds ? JSON.parse(market.clobTokenIds) : [];
    return [tokenIds[0], tokenIds[1]];
  } catch {
    return [undefined, undefined];
  }
}

/** Parse all outcome names from market */
function parseOutcomes(market: EventMarket): string[] {
  try {
    const outcomes = market.outcomes ? JSON.parse(market.outcomes) : [];
    return outcomes;
  } catch {
    return ["Yes", "No"];
  }
}

/** Parse all outcome prices from market */
function parseAllPrices(market: EventMarket): number[] {
  try {
    const prices = market.outcomePrices ? JSON.parse(market.outcomePrices) : [];
    return prices.map((p: string) => parseFloat(p) || 0);
  } catch {
    return [0.5, 0.5];
  }
}

/** Parse prices from market to get Yes probability */
function parseYesPrice(market: EventMarket): number {
  try {
    const prices = market.outcomePrices ? JSON.parse(market.outcomePrices) : [];
    return prices[0] ? parseFloat(prices[0]) : 0.5;
  } catch {
    return 0.5;
  }
}

/** Check if a market is a Moneyline (has "vs" in name) */
function isMoneylineMarket(market: EventMarket): boolean {
  const name = market.groupItemTitle || market.question || "";
  return /\s+vs\.?\s+/i.test(name);
}

/** Check if a market is a "Match Winner" market (esports main match market) */
function isMatchWinnerMarket(market: EventMarket): boolean {
  const name = market.groupItemTitle || market.question || "";
  return /\bMatch\s+Winner\b/i.test(name);
}

/** Check if a market is a Draw market (soccer 3-way) */
function isDrawMarket(market: EventMarket): boolean {
  const name = market.groupItemTitle || market.question || "";
  return /\bdraw\b/i.test(name) && /\s+vs\.?\s+/i.test(name);
}

/** Extract team names from a "vs" market name */
function extractTeamNamesFromMarket(market: EventMarket): [string, string] | null {
  const name = market.groupItemTitle || market.question || "";
  const vsMatch = name.match(/([^(]+?)\s+vs\.?\s+([^)]+)/i);
  if (vsMatch) {
    const team1 = vsMatch[1].replace(/^\(/, '').replace(/^Draw\s*\(/i, '').trim();
    const team2 = vsMatch[2].replace(/\)$/, '').trim();
    if (team1 && team2) {
      return [team1, team2];
    }
  }
  return null;
}

/** Find the Moneyline market from a list of markets */
function findMoneylineMarket(markets: EventMarket[]): EventMarket | null {
  return markets.find(m => isMoneylineMarket(m) && !m.closed) || null;
}

/** Find the "Match Winner" market from a list of markets (esports) */
function findMatchWinnerMarket(markets: EventMarket[]): EventMarket | null {
  return markets.find(m => isMatchWinnerMarket(m) && !m.closed) || null;
}

/**
 * Get 3-way moneyline outcomes for soccer/football events
 * These have separate markets for Draw, Team1, and Team2
 * Returns outcomes for the overview chart
 */
function get3WayMoneylineOutcomes(markets: EventMarket[]): MoneylineOutcome[] {
  const result: MoneylineOutcome[] = [];

  // Find the Draw market (has both "Draw" and "vs" in name)
  const drawMarket = markets.find(m => isDrawMarket(m) && !m.closed);
  if (!drawMarket) return [];

  // Extract team names from the Draw market
  const teamNames = extractTeamNamesFromMarket(drawMarket);
  if (!teamNames) return [];

  const [team1Name, team2Name] = teamNames;

  // Find team markets by matching names
  const team1Market = markets.find(m => {
    const name = (m.groupItemTitle || m.question || "").trim();
    return name === team1Name && !m.closed;
  });

  const team2Market = markets.find(m => {
    const name = (m.groupItemTitle || m.question || "").trim();
    return name === team2Name && !m.closed;
  });

  // Add Team 1 outcome
  if (team1Market) {
    const [yesTokenId] = parseTokenIds(team1Market);
    const yesPrice = parseYesPrice(team1Market);
    if (yesTokenId && yesPrice >= 0.01) {
      result.push({
        name: team1Name,
        tokenId: yesTokenId,
        color: MONEYLINE_COLORS.team1,
        currentPrice: yesPrice,
      });
    }
  }

  // Add Draw outcome
  const [drawYesTokenId] = parseTokenIds(drawMarket);
  const drawYesPrice = parseYesPrice(drawMarket);
  if (drawYesTokenId && drawYesPrice >= 0.01) {
    result.push({
      name: "Draw",
      tokenId: drawYesTokenId,
      color: MONEYLINE_COLORS.draw,
      currentPrice: drawYesPrice,
    });
  }

  // Add Team 2 outcome
  if (team2Market) {
    const [yesTokenId] = parseTokenIds(team2Market);
    const yesPrice = parseYesPrice(team2Market);
    if (yesTokenId && yesPrice >= 0.01) {
      result.push({
        name: team2Name,
        tokenId: yesTokenId,
        color: MONEYLINE_COLORS.team2,
        currentPrice: yesPrice,
      });
    }
  }

  return result;
}

/** Get Moneyline outcomes with their token IDs and colors */
function getMoneylineOutcomes(market: EventMarket): MoneylineOutcome[] {
  const outcomes = parseOutcomes(market);
  const tokenIds = parseAllTokenIds(market);
  const prices = parseAllPrices(market);

  const result: MoneylineOutcome[] = [];

  // For each outcome, we need the corresponding token
  // Polymarket typically has outcomes as [Team1, Team2] or [Team1, Team2, Draw]
  // and tokens as [Team1Yes, Team1No] or similar pattern

  // Simpler approach: Each market has outcomes, and each outcome's "Yes" is tracked
  // For a "Team A vs Team B" market with outcomes ["Team A", "Team B"]:
  // - tokens[0] = Team A Yes
  // - tokens[1] = Team A No (or Team B Yes depending on structure)

  // Actually for multi-outcome markets in Polymarket, each outcome is its own market
  // So we need to find related markets for each team

  // For now, let's handle it by looking at the outcomes array
  outcomes.forEach((outcomeName, index) => {
    const tokenId = tokenIds[index];
    const price = prices[index] || 0;

    // Skip canceled outcomes
    const nameLower = (outcomeName || "").toLowerCase();
    if (nameLower === "canceled" || nameLower === "cancelled") {
      return;
    }

    if (tokenId && price >= 0.01) {
      // Determine color based on position
      let color: string;
      if (index === 0) {
        color = MONEYLINE_COLORS.team1;
      } else if (index === 1) {
        color = MONEYLINE_COLORS.team2;
      } else {
        color = MONEYLINE_COLORS.draw;
      }

      result.push({
        name: outcomeName,
        tokenId,
        color,
        currentPrice: price,
      });
    }
  });

  return result;
}

export default function OverviewChart({ markets, timeRange, onTimeRangeChange, isSportsEvent = false }: OverviewChartProps) {
  const [marketData, setMarketData] = useState<MarketPriceData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const chartRef = useRef<HTMLDivElement>(null);

  // For sports events: check for 3-way moneyline (soccer) first, then single moneyline
  const has3WayMoneyline = useMemo(() => {
    if (!isSportsEvent) return false;
    // Check if there's a Draw market with "vs" in the name
    return markets.some(m => isDrawMarket(m) && !m.closed);
  }, [markets, isSportsEvent]);

  // For "Match Winner" market (esports) - takes priority for the overview chart
  const matchWinnerMarket = useMemo(() => {
    if (!isSportsEvent) return null;
    return findMatchWinnerMarket(markets);
  }, [markets, isSportsEvent]);

  // For regular moneyline (non-3-way, non-Match Winner)
  const moneylineMarket = useMemo(() => {
    if (!isSportsEvent || has3WayMoneyline || matchWinnerMarket) return null;
    return findMoneylineMarket(markets);
  }, [markets, isSportsEvent, has3WayMoneyline, matchWinnerMarket]);

  // Get Moneyline outcomes (teams + optional Draw) - limited to MAX_CHART_LINES
  // Priority: 1) Match Winner, 2) 3-way moneyline, 3) regular moneyline
  const moneylineOutcomes = useMemo(() => {
    if (!isSportsEvent) return [];

    // Check for "Match Winner" market first (esports)
    if (matchWinnerMarket) {
      const outcomes = getMoneylineOutcomes(matchWinnerMarket);
      if (outcomes.length >= 2) {
        return outcomes
          .sort((a, b) => b.currentPrice - a.currentPrice)
          .slice(0, MAX_CHART_LINES);
      }
    }

    // Check for 3-way moneyline (soccer/football with Draw)
    if (has3WayMoneyline) {
      const outcomes = get3WayMoneylineOutcomes(markets);
      if (outcomes.length >= 2) {
        return outcomes
          .sort((a, b) => b.currentPrice - a.currentPrice)
          .slice(0, MAX_CHART_LINES);
      }
    }

    // Fall back to single-market moneyline ("vs" pattern)
    if (!moneylineMarket) return [];
    const outcomes = getMoneylineOutcomes(moneylineMarket);
    // Sort by probability (highest first) and limit
    return outcomes
      .sort((a, b) => b.currentPrice - a.currentPrice)
      .slice(0, MAX_CHART_LINES);
  }, [matchWinnerMarket, moneylineMarket, has3WayMoneyline, markets, isSportsEvent]);

  // Determine if we should use sports mode (moneyline outcomes) or regular mode
  const useSportsMode = isSportsEvent && moneylineOutcomes.length >= 2;

  // Filter markets with >1% probability and get their token IDs (for non-sports mode)
  // Limited to MAX_CHART_LINES, sorted by probability (highest first)
  const eligibleMarkets = useMemo(() => {
    // If in sports mode, we don't use this - we use moneylineOutcomes instead
    if (useSportsMode) return [];
    
    return markets
      .filter(m => {
        const yesPrice = parseYesPrice(m);
        // Exclude closed markets and those with canceled in name
        const nameLower = (m.groupItemTitle || m.question || "").toLowerCase();
        if (nameLower === "canceled" || nameLower === "cancelled") return false;
        return yesPrice >= 0.01 && !m.closed;
      })
      .map((m) => {
        const [yesTokenId] = parseTokenIds(m);
        const yesPrice = parseYesPrice(m);
        return {
          market: m,
          tokenId: yesTokenId,
          name: m.groupItemTitle || m.question || "Unknown",
          yesPrice,
        };
      })
      .filter(m => m.tokenId)
      // Sort by probability (highest first) and limit to MAX_CHART_LINES
      .sort((a, b) => b.yesPrice - a.yesPrice)
      .slice(0, MAX_CHART_LINES)
      // Add colors after sorting/limiting
      .map((m, index) => ({
        ...m,
        color: LINE_COLORS[index % LINE_COLORS.length],
      }));
  }, [markets, useSportsMode]);

  // Track container dimensions with ResizeObserver
  useEffect(() => {
    if (!chartRef.current) return;
    
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    
    observer.observe(chartRef.current);
    return () => observer.disconnect();
  }, []);

  // Fetch price history for all eligible markets or moneyline outcomes, with auto-refresh for 1h
  useEffect(() => {
    // Determine what to fetch based on mode
    // For sports mode, use matchWinnerMarket or moneylineMarket ID
    const sportsMarketId = matchWinnerMarket?.id || moneylineMarket?.id;
    const itemsToFetch = useSportsMode
      ? moneylineOutcomes.map(o => ({
          tokenId: o.tokenId,
          name: o.name,
          color: o.color,
          currentPrice: o.currentPrice,
          marketId: sportsMarketId || o.tokenId,
        }))
      : eligibleMarkets.map(e => ({
          tokenId: e.tokenId!,
          name: e.name,
          color: e.color,
          currentPrice: parseYesPrice(e.market),
          marketId: e.market.id,
        }));

    if (itemsToFetch.length === 0) {
      setIsLoading(false);
      setMarketData([]);
      return;
    }

    const fetchAllPriceHistory = async () => {
      setIsLoading(true);

      const results: MarketPriceData[] = [];

      await Promise.all(
        itemsToFetch.map(async ({ tokenId, name, color, currentPrice, marketId }) => {
          try {
            const response = await fetch(
              `/api/polymarket/prices-history?tokenId=${tokenId}&timeRange=${timeRange}`
            );

            if (response.ok) {
              const data = await response.json();
              let history = data.history || [];

              // If no data, generate mock data for visualization
              if (history.length === 0) {
                const now = Math.floor(Date.now() / 1000);
                const basePrice = currentPrice;
                history = [];

                let totalSeconds: number;
                let intervalSeconds: number;
                switch (timeRange) {
                  case "1h": totalSeconds = 60 * 60; intervalSeconds = 5 * 60; break;
                  case "6h": totalSeconds = 6 * 60 * 60; intervalSeconds = 15 * 60; break;
                  case "1d": totalSeconds = 24 * 60 * 60; intervalSeconds = 60 * 60; break;
                  case "1w": totalSeconds = 7 * 24 * 60 * 60; intervalSeconds = 6 * 60 * 60; break;
                  case "1m": totalSeconds = 30 * 24 * 60 * 60; intervalSeconds = 24 * 60 * 60; break;
                  default: totalSeconds = 365 * 24 * 60 * 60; intervalSeconds = 24 * 60 * 60;
                }

                const numPoints = Math.floor(totalSeconds / intervalSeconds);
                const startTime = now - totalSeconds;

                for (let i = 0; i <= numPoints; i++) {
                  history.push({
                    t: startTime + i * intervalSeconds,
                    p: Math.max(0.01, Math.min(0.99, basePrice + (Math.random() - 0.5) * 0.1)),
                  });
                }
              }

              results.push({
                marketId,
                marketName: name,
                tokenId,
                color,
                data: history,
              });
            }
          } catch (error) {
            console.error(`Failed to fetch history for ${name}:`, error);
          }
        })
      );

      setMarketData(results);
      setIsLoading(false);
    };

    // Initial fetch
    fetchAllPriceHistory();

    // Set up auto-refresh for 1h time range (every 2 minutes = 120000ms)
    let refreshInterval: NodeJS.Timeout | null = null;
    if (timeRange === "1h") {
      refreshInterval = setInterval(() => {
        fetchAllPriceHistory();
      }, 120000); // 2 minutes
    }

    // Cleanup interval on unmount or time range change
    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [useSportsMode, moneylineOutcomes, matchWinnerMarket, moneylineMarket, eligibleMarkets, timeRange]);

  // Chart margins - minimal left margin, right margin for y-axis labels
  const margin = { top: 8, right: 40, bottom: 4, left: 4 };
  const chartWidth = dimensions.width - margin.left - margin.right;
  const chartHeight = dimensions.height - margin.top - margin.bottom;

  // Calculate paths for all markets
  const chartPaths = useMemo(() => {
    if (marketData.length === 0 || chartWidth <= 0 || chartHeight <= 0) return [];

    // Find global time range across all markets
    let globalMinTime = Infinity;
    let globalMaxTime = -Infinity;

    marketData.forEach(md => {
      md.data.forEach(d => {
        if (d.t < globalMinTime) globalMinTime = d.t;
        if (d.t > globalMaxTime) globalMaxTime = d.t;
      });
    });

    let timeRangeVal = globalMaxTime - globalMinTime;
    if (timeRangeVal === 0) return [];

    // For "max" range on new markets, extend the time range to provide context
    // If market is < 1 week old, show 1 week; if < 1 month, show 1 month
    if (timeRange === "max") {
      const now = Math.floor(Date.now() / 1000);
      const oneWeek = 7 * 24 * 60 * 60;
      const oneMonth = 30 * 24 * 60 * 60;

      if (timeRangeVal < oneWeek) {
        // Market < 1 week old: extend to show 1 week
        globalMinTime = now - oneWeek;
        globalMaxTime = now;
        timeRangeVal = oneWeek;
      } else if (timeRangeVal < oneMonth) {
        // Market < 1 month old: extend to show 1 month
        globalMinTime = now - oneMonth;
        globalMaxTime = now;
        timeRangeVal = oneMonth;
      }
    }

    // Y-axis is always 0-100%
    const minPrice = 0;
    const maxPrice = 1;
    const priceRange = maxPrice - minPrice;

    return marketData.map(md => {
      const points = md.data
        .filter(d => typeof d.t === 'number' && !isNaN(d.t) && typeof d.p === 'number' && !isNaN(d.p))
        .map(d => {
          const x = margin.left + ((d.t - globalMinTime) / timeRangeVal) * chartWidth;
          const y = margin.top + chartHeight - ((d.p - minPrice) / priceRange) * chartHeight;
          return { x, y, price: d.p, time: d.t };
        });

      if (points.length < 2) return null;

      const path = `M ${points.map(p => `${p.x},${p.y}`).join(" L ")}`;

      return {
        ...md,
        points,
        path,
        globalMinTime,
        globalMaxTime,
      };
    }).filter(Boolean);
  }, [marketData, chartWidth, chartHeight, margin.left, margin.top]);

  // Y-axis labels (0%, 25%, 50%, 75%, 100%)
  const yAxisLabels = useMemo(() => {
    if (chartHeight <= 0) return [];
    
    const labels: { y: number; label: string }[] = [];
    const levels = [1, 0.75, 0.5, 0.25, 0];
    
    levels.forEach(level => {
      const y = margin.top + (1 - level) * chartHeight;
      labels.push({ y, label: `${Math.round(level * 100)}%` });
    });
    
    return labels;
  }, [chartHeight, margin.top]);

  // Calculate data span in days for adaptive formatting on "max" range
  const dataSpanDays = useMemo(() => {
    if (chartPaths.length === 0 || !chartPaths[0]) return 0;
    const first = chartPaths[0];
    return (first.globalMaxTime - first.globalMinTime) / (24 * 60 * 60);
  }, [chartPaths]);

  // Format time label - for "max" range, show actual dates (not weekday names)
  const formatTimeLabel = useCallback((timestamp: number) => {
    const date = new Date(timestamp * 1000);

    // For "max" range, adapt formatting based on actual data span
    if (timeRange === "max") {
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
      // Default for longer spans - show month and year
      return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    }

    switch (timeRange) {
      case "1h":
      case "6h":
      case "1d":
        return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
      case "1w":
      case "1m":
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      default:
        return date.toLocaleDateString("en-US");
    }
  }, [timeRange, dataSpanDays]);

  // X-axis labels
  const xAxisLabels = useMemo(() => {
    if (chartPaths.length === 0 || chartWidth <= 0) return [];
    
    const first = chartPaths[0];
    if (!first) return [];
    
    const minTime = first.globalMinTime;
    const maxTime = first.globalMaxTime;
    const midTime = minTime + (maxTime - minTime) / 2;
    
    return [
      { x: margin.left, label: formatTimeLabel(minTime), align: "start" as const },
      { x: margin.left + chartWidth / 2, label: formatTimeLabel(midTime), align: "middle" as const },
      { x: margin.left + chartWidth, label: formatTimeLabel(maxTime), align: "end" as const },
    ];
  }, [chartPaths, chartWidth, margin.left, formatTimeLabel]);

  // Handle mouse move for hover
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!chartRef.current || chartPaths.length === 0) return;
    const rect = chartRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    
    const first = chartPaths[0];
    if (!first) return;
    
    const relativeX = (mouseX - margin.left) / chartWidth;
    const time = first.globalMinTime + relativeX * (first.globalMaxTime - first.globalMinTime);
    setHoverTime(time);
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
  };

  // Get latest price for a market (last data point)
  const getLatestPrice = useCallback((marketId: string): number => {
    const md = marketData.find(m => m.marketId === marketId);
    if (!md || md.data.length === 0) return 0;
    return md.data[md.data.length - 1].p;
  }, [marketData]);

  // Get hover points for each market
  const hoverPoints = useMemo(() => {
    if (hoverTime === null || chartPaths.length === 0) return [];

    return chartPaths.map(path => {
      if (!path) return null;

      // Find closest point by time
      let closestPoint = path.points[0];
      let closestDist = Infinity;

      path.points.forEach(p => {
        const dist = Math.abs(p.time - hoverTime);
        if (dist < closestDist) {
          closestDist = dist;
          closestPoint = p;
        }
      });

      return {
        ...path,
        hoverPoint: closestPoint,
      };
    }).filter(Boolean);
  }, [hoverTime, chartPaths]);

  const hasData = chartPaths.length > 0;
  const canRenderChart = hasData && dimensions.width > 0 && dimensions.height > 0;

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      {/* Header row: Legend only */}
      <div className="flex-shrink-0 px-2 py-1 border-b border-border/30 bg-muted/20">
        {/* Legend with dynamic probability values on hover */}
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] max-h-[40px] overflow-y-auto">
          {marketData.map(md => {
            // Find hover point for this market if we're hovering
            const hoverPoint = hoverPoints.find(hp => hp?.tokenId === md.tokenId);
            // Use hover price if available, otherwise use latest price
            const displayPrice = hoverPoint ? hoverPoint.hoverPoint.price : getLatestPrice(md.marketId);

            return (
              <div key={md.tokenId} className="flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: md.color }}
                />
                <span className="text-muted-foreground truncate max-w-[100px]" title={md.marketName}>
                  {md.marketName}
                </span>
                <span className="text-foreground font-medium">
                  {(displayPrice * 100).toFixed(0)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart Area */}
      <div 
        ref={chartRef}
        className="flex-1 min-h-0 relative cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Loading state */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        )}

        {/* No data message */}
        {!hasData && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
            No data available
          </div>
        )}

        {/* Render chart */}
        {canRenderChart && (
          <svg 
            width={dimensions.width}
            height={dimensions.height}
            className="absolute inset-0"
          >
            {/* Horizontal grid lines */}
            {yAxisLabels.map((label, i) => (
              <line 
                key={`grid-${i}`}
                x1={margin.left} 
                y1={label.y} 
                x2={margin.left + chartWidth} 
                y2={label.y} 
                stroke="currentColor" 
                strokeOpacity="0.1" 
                strokeDasharray={i === 0 || i === yAxisLabels.length - 1 ? "0" : "2,2"}
              />
            ))}
            
            {/* Price lines for each market */}
            {chartPaths.map(path => path && (
              <path
                key={path.tokenId}
                d={path.path}
                fill="none"
                stroke={path.color}
                strokeWidth="1.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={0.8}
              />
            ))}
            
            {/* Hover vertical line */}
            {hoverTime !== null && chartPaths[0] && (
              <line 
                x1={margin.left + ((hoverTime - chartPaths[0].globalMinTime) / (chartPaths[0].globalMaxTime - chartPaths[0].globalMinTime)) * chartWidth}
                y1={margin.top} 
                x2={margin.left + ((hoverTime - chartPaths[0].globalMinTime) / (chartPaths[0].globalMaxTime - chartPaths[0].globalMinTime)) * chartWidth}
                y2={margin.top + chartHeight} 
                stroke="currentColor" 
                strokeOpacity="0.3"
                strokeDasharray="3,3"
              />
            )}
            
            {/* Y-axis labels */}
            {yAxisLabels.map((label, i) => (
              <text
                key={`y-label-${i}`}
                x={margin.left + chartWidth + 4}
                y={label.y}
                dy="0.35em"
                className="text-[10px] fill-muted-foreground"
              >
                {label.label}
              </text>
            ))}
          </svg>
        )}

        {/* Hover dots */}
        {hoverPoints.map(hp => hp && (
          <div
            key={hp.tokenId}
            className="absolute w-2 h-2 rounded-full pointer-events-none"
            style={{
              backgroundColor: hp.color,
              left: hp.hoverPoint.x,
              top: hp.hoverPoint.y,
              transform: "translate(-50%, -50%)",
              boxShadow: `0 0 0 2px rgba(0,0,0,0.3)`,
            }}
          />
        ))}

        {/* Hover Tooltip */}
        {hoverPoints.length > 0 && hoverTime !== null && (
          <div 
            className="absolute bg-card border border-border rounded px-2 py-1 text-xs pointer-events-none shadow-lg z-10 max-w-[200px]"
            style={{
              left: Math.min(Math.max(margin.left + ((hoverTime - (chartPaths[0]?.globalMinTime || 0)) / ((chartPaths[0]?.globalMaxTime || 1) - (chartPaths[0]?.globalMinTime || 0))) * chartWidth, 80), dimensions.width - 80),
              top: 8,
              transform: "translateX(-50%)",
            }}
          >
            <div className="text-muted-foreground mb-1">
              {formatTimeLabel(hoverTime)}
            </div>
            {hoverPoints.slice(0, 5).map(hp => hp && (
              <div key={hp.tokenId} className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: hp.color }} />
                <span className="truncate flex-1">{hp.marketName}</span>
                <span className="font-medium">{(hp.hoverPoint.price * 100).toFixed(0)}%</span>
              </div>
            ))}
            {hoverPoints.length > 5 && (
              <div className="text-muted-foreground text-[10px]">+{hoverPoints.length - 5} more</div>
            )}
          </div>
        )}
      </div>

      {/* X-Axis Labels */}
      <div className="h-4 flex-shrink-0 relative text-[10px] text-muted-foreground">
        {xAxisLabels.map((label, i) => (
          <span
            key={i}
            className="absolute whitespace-nowrap"
            style={{
              left: label.x,
              transform: label.align === "start"
                ? "translateX(0)"
                : label.align === "end"
                  ? "translateX(-100%)"
                  : "translateX(-50%)",
            }}
          >
            {label.label}
          </span>
        ))}
      </div>

      {/* Time Range Buttons - centered at bottom */}
      <div className="flex-shrink-0 flex justify-center py-1.5">
        <div className="flex items-center gap-1 bg-muted/50 rounded-lg px-1 py-0.5">
          {(["1h", "6h", "1d", "1w", "1m", "max"] as TimeRange[]).map((range) => (
            <button
              key={range}
              onClick={(e) => {
                e.stopPropagation();
                onTimeRangeChange(range);
              }}
              className={cn(
                "px-2.5 py-1 rounded text-[11px] font-medium transition-colors",
                timeRange === range
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {range === "max" ? "Max" : range}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
