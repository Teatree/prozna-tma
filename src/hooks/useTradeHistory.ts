"use client";

import { useQuery } from "@tanstack/react-query";

export interface Trade {
  id: string;
  type: "buy" | "sell";
  amount: number; // USD value
  shares: number;
  price: number; // Price per share (0-1)
  outcome: "yes" | "no";
  marketName?: string;
  time: string; // ISO timestamp
  relativeTime: string; // e.g., "1d", "2h"
  transactionHash?: string;
  traderAddress: string;
  traderUsername?: string;
}

export interface TradeHistoryResult {
  trades: Trade[];
  count: number;
}

interface UseTradeHistoryOptions {
  userAddress?: string;
  conditionId?: string;
  yesTokenId?: string;
  noTokenId?: string;
  // Legacy support - marketId is treated as conditionId
  marketId?: string;
  limit?: number;
  enabled?: boolean;
}

async function fetchTradeHistory(
  userAddress?: string,
  conditionId?: string,
  yesTokenId?: string,
  noTokenId?: string,
  limit = 50
): Promise<TradeHistoryResult> {
  if (!userAddress || !conditionId) {
    return { trades: [], count: 0 };
  }

  const params = new URLSearchParams();
  params.set("user", userAddress);
  params.set("conditionId", conditionId);
  if (yesTokenId) params.set("yesTokenId", yesTokenId);
  if (noTokenId) params.set("noTokenId", noTokenId);
  params.set("limit", String(limit));

  const response = await fetch(`/api/polymarket/trade-history?${params.toString()}`);

  if (!response.ok) {
    throw new Error("Failed to fetch trade history");
  }

  const data = await response.json();

  return {
    trades: data.trades || [],
    count: data.count || 0,
  };
}

export default function useTradeHistory(options: UseTradeHistoryOptions) {
  const {
    userAddress,
    conditionId,
    yesTokenId,
    noTokenId,
    marketId,
    limit = 50,
    enabled = true,
  } = options;

  // Use conditionId if provided, otherwise fall back to marketId
  const effectiveConditionId = conditionId || marketId;

  return useQuery<TradeHistoryResult>({
    queryKey: ["tradeHistory", userAddress, effectiveConditionId, yesTokenId, noTokenId, limit],
    queryFn: () => fetchTradeHistory(userAddress, effectiveConditionId, yesTokenId, noTokenId, limit),
    enabled: enabled && !!userAddress && !!effectiveConditionId,
    staleTime: 30 * 1000, // 30 seconds - trades update more frequently
    refetchInterval: 60 * 1000, // Refresh every minute
  });
}
