"use client";

import { useQuery } from "@tanstack/react-query";

export interface ActivityTrade {
  id: string;
  type: "buy" | "sell";
  amount: number; // USD value
  shares: number;
  price: number; // Price per share (0-1)
  outcome: "yes" | "no";
  time: string; // ISO timestamp
  relativeTime: string; // e.g., "1m", "54s", "2m"
  transactionHash?: string;
  traderAddress: string;
  traderUsername?: string;
}

export interface MarketActivityResult {
  trades: ActivityTrade[];
  count: number;
}

interface UseMarketActivityOptions {
  conditionId?: string;
  yesTokenId?: string;
  noTokenId?: string;
  // Legacy support - marketId is treated as conditionId
  marketId?: string;
  limit?: number;
  enabled?: boolean;
}

async function fetchMarketActivity(
  conditionId?: string,
  yesTokenId?: string,
  noTokenId?: string,
  limit = 50
): Promise<MarketActivityResult> {
  if (!conditionId) {
    return { trades: [], count: 0 };
  }

  const params = new URLSearchParams();
  params.set("conditionId", conditionId);
  if (yesTokenId) params.set("yesTokenId", yesTokenId);
  if (noTokenId) params.set("noTokenId", noTokenId);
  params.set("limit", String(limit));

  const response = await fetch(`/api/polymarket/market-activity?${params.toString()}`);

  if (!response.ok) {
    throw new Error("Failed to fetch market activity");
  }

  const data = await response.json();

  return {
    trades: data.trades || [],
    count: data.count || 0,
  };
}

export default function useMarketActivity(options: UseMarketActivityOptions) {
  const {
    conditionId,
    yesTokenId,
    noTokenId,
    marketId,
    limit = 50,
    enabled = true,
  } = options;

  // Use conditionId if provided, otherwise fall back to marketId
  const effectiveConditionId = conditionId || marketId;

  return useQuery<MarketActivityResult>({
    queryKey: ["marketActivity", effectiveConditionId, yesTokenId, noTokenId, limit],
    queryFn: () => fetchMarketActivity(effectiveConditionId, yesTokenId, noTokenId, limit),
    enabled: enabled && !!effectiveConditionId,
    staleTime: 15 * 1000, // 15 seconds - activity updates frequently
    refetchInterval: 30 * 1000, // Refresh every 30 seconds as per PRD
  });
}
