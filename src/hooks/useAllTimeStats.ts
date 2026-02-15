import { useQuery } from "@tanstack/react-query";
import { UserTrade } from "@/app/api/polymarket/user-trades/route";

/**
 * All-time stats calculated from trade history
 * These are computed from ALL trades, not just current positions
 */
export type AllTimeStats = {
  totalVolume: number; // Sum of all trade amounts (buys + sells)
  totalPredictions: number; // Count of unique markets traded (all time)
  totalTrades: number; // Total number of trades
};

/**
 * API response structure for user trades
 */
interface UserTradesResponse {
  trades: UserTrade[];
  count: number;
  hasMore: boolean;
}

/**
 * Calculate all-time stats from trade history
 *
 * @param trades Array of user trades
 * @returns AllTimeStats object
 */
export function calculateAllTimeStats(trades: UserTrade[]): AllTimeStats {
  if (!trades || trades.length === 0) {
    return {
      totalVolume: 0,
      totalPredictions: 0,
      totalTrades: 0,
    };
  }

  // Total volume: sum of all trade amounts (both buys and sells)
  const totalVolume = trades.reduce((sum, trade) => sum + (trade.amount || 0), 0);

  // Total predictions: count of unique marketIds (all time)
  const uniqueMarkets = new Set(trades.map((trade) => trade.marketId).filter(Boolean));
  const totalPredictions = uniqueMarkets.size;

  return {
    totalVolume,
    totalPredictions,
    totalTrades: trades.length,
  };
}

/**
 * Hook to calculate all-time stats from trade history
 *
 * Unlike useUserStats which calculates from current positions only,
 * this hook calculates from ALL historical trades.
 *
 * @param walletAddress Ethereum wallet address
 * @returns All-time stats with loading/error states
 */
export default function useAllTimeStats(walletAddress: string | undefined) {
  const query = useQuery({
    queryKey: ["all-time-stats", walletAddress],
    queryFn: async (): Promise<AllTimeStats> => {
      if (!walletAddress) {
        return { totalVolume: 0, totalPredictions: 0, totalTrades: 0 };
      }

      // Fetch all trades for the user (up to 1000)
      const response = await fetch(
        `/api/polymarket/user-trades?address=${walletAddress}&limit=1000`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch user trades for stats calculation");
      }

      const result: UserTradesResponse = await response.json();
      return calculateAllTimeStats(result.trades);
    },
    enabled: !!walletAddress,
    staleTime: 60_000, // 1 minute
    refetchOnWindowFocus: false,
    retry: 2,
  });

  return {
    data: query.data || { totalVolume: 0, totalPredictions: 0, totalTrades: 0 },
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
