import { useMemo } from "react";
import useUserPositions, { PolymarketPosition } from "./useUserPositions";

/**
 * User statistics calculated from positions data
 * Based on PRD Section 2.1.2
 */
export type UserStats = {
  portfolioValue: number; // Sum of all position currentValues
  totalVolume: number; // Sum of all trade amounts (size * avgPrice)
  totalPredictions: number; // Count of unique markets traded
  winRate: number; // Winning positions / Total closed positions (placeholder)
  avgPositionSize: number; // Average initial investment
  bestTrade: number; // Highest profit trade
  totalPnl: number; // Sum of all position PnL (realized + unrealized)
  realizedPnl: number; // Sum of realized PnL from trading
  unrealizedPnl: number; // Sum of unrealized PnL on current positions
};

/**
 * Calculate user stats from positions array
 * Exported for testing purposes
 */
export function calculateUserStats(positions: PolymarketPosition[]): UserStats {
  if (!positions || positions.length === 0) {
    return {
      portfolioValue: 0,
      totalVolume: 0,
      totalPredictions: 0,
      winRate: 0,
      avgPositionSize: 0,
      bestTrade: 0,
      totalPnl: 0,
      realizedPnl: 0,
      unrealizedPnl: 0,
    };
  }

  // Portfolio value: sum of all position currentValues
  const portfolioValue = positions.reduce(
    (sum, pos) => sum + (pos.currentValue || 0),
    0
  );

  // Total volume: sum of all trade amounts (size * avgPrice)
  const totalVolume = positions.reduce(
    (sum, pos) => sum + (pos.size || 0) * (pos.avgPrice || 0),
    0
  );

  // Total predictions: count of unique conditionIds (markets)
  const uniqueConditionIds = new Set(positions.map((pos) => pos.conditionId));
  const totalPredictions = uniqueConditionIds.size;

  // Win rate: currently a placeholder since we don't have closed positions data
  // PRD notes: "Requires closed positions data (may need new endpoint)"
  const winRate = 0;

  // Average position size: average initial investment
  const totalInitialValue = positions.reduce(
    (sum, pos) => sum + (pos.initialValue || 0),
    0
  );
  const avgPositionSize =
    positions.length > 0 ? totalInitialValue / positions.length : 0;

  // Best trade: highest profit trade (realized + unrealized)
  const bestTrade = positions.reduce((max, pos) => {
    // Total PNL for this position = realizedPnl + cashPnl (unrealized)
    const totalPositionPnl = (pos.realizedPnl || 0) + (pos.cashPnl || 0);
    return totalPositionPnl > max ? totalPositionPnl : max;
  }, 0);

  // Realized PnL: sum of profit from buying low and selling high within positions
  const realizedPnl = positions.reduce((sum, pos) => sum + (pos.realizedPnl || 0), 0);

  // Unrealized PnL: sum of current paper gains/losses on open positions
  const unrealizedPnl = positions.reduce((sum, pos) => sum + (pos.cashPnl || 0), 0);

  // Total PnL: realized + unrealized
  const totalPnl = realizedPnl + unrealizedPnl;

  return {
    portfolioValue,
    totalVolume,
    totalPredictions,
    winRate,
    avgPositionSize,
    bestTrade,
    totalPnl,
    realizedPnl,
    unrealizedPnl,
  };
}

/**
 * Hook to calculate user statistics from positions data
 *
 * @param walletAddress - Ethereum wallet address
 * @returns User stats calculated from positions, plus loading/error states
 *
 * Data sources (per PRD):
 * - portfolioValue: From useUserPositions → sum of currentValue
 * - totalVolume: From positions → sum of size * avgPrice
 * - totalPredictions: From positions → count unique conditionId
 * - winRate, bestTrade: Placeholder (requires closed positions data)
 */
export default function useUserStats(walletAddress: string | undefined) {
  const {
    data: positions,
    isLoading,
    error,
    refetch,
  } = useUserPositions(walletAddress);

  const stats = useMemo(() => {
    return calculateUserStats(positions || []);
  }, [positions]);

  return {
    data: stats,
    isLoading,
    error,
    refetch,
    // Pass through positions count for debugging
    positionsCount: positions?.length || 0,
  };
}
