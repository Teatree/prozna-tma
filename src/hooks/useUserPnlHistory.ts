import { useQuery } from "@tanstack/react-query";
import { UserTrade } from "@/app/api/polymarket/user-trades/route";

/**
 * PNL data point for charting
 * Based on PRD Phase 3: P&L Chart - Section 2.3.1
 */
export type PnlDataPoint = {
  time: string; // ISO date (YYYY-MM-DD)
  value: number; // Cumulative PNL at this point
};

/**
 * Time range options for filtering PNL history
 */
export type PnlTimeRange = "1D" | "1W" | "1M" | "ALL";

/**
 * API response structure for user trades
 */
interface UserTradesResponse {
  trades: UserTrade[];
  count: number;
  hasMore: boolean;
}

/**
 * Calculate cumulative PNL from trade history
 *
 * Algorithm (per PRD):
 * 1. Sort trades by timestamp ascending
 * 2. Iterate: cumulativePnl += (sellAmount - buyAmount)
 * 3. Return array of { time, value } for chart
 *
 * @param trades Array of user trades
 * @returns Array of PnlDataPoint sorted by time (oldest first)
 */
export function calculatePnlHistory(trades: UserTrade[]): PnlDataPoint[] {
  if (!trades || trades.length === 0) {
    return [];
  }

  // Sort by timestamp ascending (oldest first)
  const sortedTrades = [...trades].sort((a, b) => {
    const timeA = new Date(a.time).getTime();
    const timeB = new Date(b.time).getTime();
    return timeA - timeB;
  });

  // Group trades by date and calculate daily PNL change
  const dailyPnlMap = new Map<string, number>();

  for (const trade of sortedTrades) {
    const dateKey = trade.time.split("T")[0]; // Extract YYYY-MM-DD from ISO timestamp
    const currentDailyPnl = dailyPnlMap.get(dateKey) || 0;

    // Buy = cost (negative for cumulative PNL)
    // Sell = revenue (positive for cumulative PNL)
    const pnlChange = trade.type === "sell" ? trade.amount : -trade.amount;
    dailyPnlMap.set(dateKey, currentDailyPnl + pnlChange);
  }

  // Convert daily PNL changes to cumulative PNL data points
  const sortedDates = Array.from(dailyPnlMap.keys()).sort();
  const pnlHistory: PnlDataPoint[] = [];
  let cumulativePnl = 0;

  for (const date of sortedDates) {
    cumulativePnl += dailyPnlMap.get(date) || 0;
    pnlHistory.push({
      time: date,
      value: Math.round(cumulativePnl * 100) / 100, // Round to 2 decimal places
    });
  }

  return pnlHistory;
}

/**
 * Filter PNL history by time range
 *
 * @param data Array of PnlDataPoint
 * @param range Time range filter ('1D', '1W', '1M', 'ALL')
 * @returns Filtered array of PnlDataPoint
 */
export function filterByTimeRange(
  data: PnlDataPoint[],
  range: PnlTimeRange
): PnlDataPoint[] {
  if (!data || data.length === 0 || range === "ALL") {
    return data;
  }

  const now = new Date();
  let cutoff: Date;

  switch (range) {
    case "1D":
      cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case "1W":
      cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "1M":
      cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    default:
      return data;
  }

  return data.filter((d) => new Date(d.time) >= cutoff);
}

/**
 * Get the latest PNL value from history
 *
 * @param data Array of PnlDataPoint
 * @returns Latest PNL value or 0 if no data
 */
export function getLatestPnl(data: PnlDataPoint[]): number {
  if (!data || data.length === 0) {
    return 0;
  }
  return data[data.length - 1].value;
}

/**
 * Determine chart line color based on PNL value
 * Green if positive, Red if negative
 *
 * @param pnl PNL value
 * @returns CSS color string
 */
export function getPnlChartColor(pnl: number): string {
  return pnl >= 0 ? "#22c55e" : "#ef4444"; // green-500 : red-500
}

/**
 * Hook to fetch and calculate user PNL history for charting
 *
 * @param walletAddress Ethereum wallet address
 * @returns PNL history data, loading state, error, and utility functions
 *
 * Usage:
 * ```typescript
 * const {
 *   data: pnlHistory,
 *   isLoading,
 *   getFilteredData,
 *   latestPnl,
 *   chartColor
 * } = useUserPnlHistory(address);
 *
 * // Get data for specific time range
 * const filteredData = getFilteredData('1W');
 * ```
 */
export default function useUserPnlHistory(walletAddress: string | undefined) {
  const query = useQuery({
    queryKey: ["user-pnl-history", walletAddress],
    queryFn: async (): Promise<PnlDataPoint[]> => {
      if (!walletAddress) return [];

      // Fetch all trades for the user
      const response = await fetch(
        `/api/polymarket/user-trades?address=${walletAddress}&limit=1000`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch user trades for PNL history");
      }

      const result: UserTradesResponse = await response.json();
      return calculatePnlHistory(result.trades);
    },
    enabled: !!walletAddress,
    staleTime: 60_000, // 1 minute
    refetchInterval: 60_000, // Refresh every minute
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  // Utility function to get filtered data by time range
  const getFilteredData = (range: PnlTimeRange): PnlDataPoint[] => {
    return filterByTimeRange(query.data || [], range);
  };

  // Get latest PNL value from full history
  const latestPnl = getLatestPnl(query.data || []);

  // Get chart color based on latest PNL
  const chartColor = getPnlChartColor(latestPnl);

  return {
    data: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    getFilteredData,
    latestPnl,
    chartColor,
  };
}
