import { useQuery } from "@tanstack/react-query";

/**
 * P&L data point for charting (ISO timestamp format)
 */
export interface PnlTimeseriesPoint {
  time: string; // ISO timestamp format
  value: number; // Cumulative P&L at that timestamp
}

/**
 * Per-range timeseries data
 */
export interface PnlTimeseriesByRange {
  "1D": PnlTimeseriesPoint[];
  "1W": PnlTimeseriesPoint[];
  "1M": PnlTimeseriesPoint[];
  ALL: PnlTimeseriesPoint[];
}

/**
 * All-time P&L data from Polymarket subgraph
 */
export interface PnlHistoryData {
  realizedPnl: number; // All-time realized P&L (USD)
  unrealizedPnl: number; // Current unrealized P&L (USD)
  totalPnl: number; // realizedPnl + unrealizedPnl (USD)
  predictionsCount: number; // Unique markets traded (all-time)
  positionsCount: number; // Unique position entries (tokens)
  currentPositionsCount: number; // Current open positions
  portfolioValue: number; // Current portfolio value (USD)
  // Period-based P&L
  pnl1d: number; // P&L for last 24 hours
  pnl7d: number; // P&L for last 7 days
  pnl30d: number; // P&L for last 30 days
  pnl1dPercent: number; // P&L percentage for last 24 hours
  pnl7dPercent: number; // P&L percentage for last 7 days
  pnl30dPercent: number; // P&L percentage for last 30 days
  // Per-range timeseries for charting (with appropriate interpolation per range)
  pnlTimeseries: PnlTimeseriesByRange;
  activityCount: number; // Total activities fetched
  timeseriesDays: number; // Number of days in timeseries
}

const DEFAULT_DATA: PnlHistoryData = {
  realizedPnl: 0,
  unrealizedPnl: 0,
  totalPnl: 0,
  predictionsCount: 0,
  positionsCount: 0,
  currentPositionsCount: 0,
  portfolioValue: 0,
  pnl1d: 0,
  pnl7d: 0,
  pnl30d: 0,
  pnl1dPercent: 0,
  pnl7dPercent: 0,
  pnl30dPercent: 0,
  pnlTimeseries: { "1D": [], "1W": [], "1M": [], ALL: [] },
  activityCount: 0,
  timeseriesDays: 0,
};

/**
 * Hook to fetch all-time P&L history from Polymarket subgraph
 *
 * @param walletAddress Ethereum wallet address
 * @returns P&L data with loading/error states
 */
export default function usePnlHistory(walletAddress: string | undefined) {
  const query = useQuery({
    queryKey: ["pnl-history", walletAddress],
    queryFn: async (): Promise<PnlHistoryData> => {
      if (!walletAddress) {
        return DEFAULT_DATA;
      }

      const response = await fetch(
        `/api/polymarket/pnl-history?address=${walletAddress}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch PNL history");
      }

      const data = await response.json();

      // Handle per-range timeseries from the new API format
      const pnlTimeseries: PnlTimeseriesByRange =
        data.pnlTimeseries && typeof data.pnlTimeseries === "object"
          ? {
              "1D": data.pnlTimeseries["1D"] || [],
              "1W": data.pnlTimeseries["1W"] || [],
              "1M": data.pnlTimeseries["1M"] || [],
              ALL: data.pnlTimeseries["ALL"] || data.pnlTimeseries.ALL || [],
            }
          : { "1D": [], "1W": [], "1M": [], ALL: [] };

      return {
        realizedPnl: data.realizedPnl || 0,
        unrealizedPnl: data.unrealizedPnl || 0,
        totalPnl: data.totalPnl || 0,
        predictionsCount: data.predictionsCount || 0,
        positionsCount: data.positionsCount || 0,
        currentPositionsCount: data.currentPositionsCount || 0,
        portfolioValue: data.portfolioValue || 0,
        pnl1d: data.pnl1d || 0,
        pnl7d: data.pnl7d || 0,
        pnl30d: data.pnl30d || 0,
        pnl1dPercent: data.pnl1dPercent || 0,
        pnl7dPercent: data.pnl7dPercent || 0,
        pnl30dPercent: data.pnl30dPercent || 0,
        pnlTimeseries,
        activityCount: data.activityCount || 0,
        timeseriesDays: data.timeseriesDays || 0,
      };
    },
    enabled: !!walletAddress,
    staleTime: 60_000, // 1 minute
    refetchOnWindowFocus: true,
    retry: 2,
  });

  return {
    data: query.data || DEFAULT_DATA,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
