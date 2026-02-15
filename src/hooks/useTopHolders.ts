"use client";

import { useQuery } from "@tanstack/react-query";

export interface Holder {
  rank: number;
  address: string;
  username?: string;
  avatar?: string;
  shares: number;
  avgEntry: number;
  pnl: number;
  pnlPercent?: number;
  isMarketMaker?: boolean;
}

export interface TopHoldersResult {
  yes: Holder[];
  no: Holder[];
  yesCount: number;
  noCount: number;
  unavailable?: boolean;
  message?: string;
}

interface UseTopHoldersOptions {
  conditionId?: string;
  yesTokenId?: string;
  noTokenId?: string;
  // Legacy support - marketId is treated as conditionId
  marketId?: string;
  limit?: number;
  enabled?: boolean;
}

async function fetchTopHolders(
  conditionId?: string,
  yesTokenId?: string,
  noTokenId?: string,
  limit = 20 // Polymarket API max is 20
): Promise<TopHoldersResult> {
  const params = new URLSearchParams();
  if (conditionId) params.set("conditionId", conditionId);
  if (yesTokenId) params.set("yesTokenId", yesTokenId);
  if (noTokenId) params.set("noTokenId", noTokenId);
  params.set("limit", String(limit));

  const response = await fetch(`/api/polymarket/top-holders?${params.toString()}`);

  if (!response.ok) {
    throw new Error("Failed to fetch top holders");
  }

  const data = await response.json();

  if (data.unavailable) {
    return {
      yes: [],
      no: [],
      yesCount: 0,
      noCount: 0,
      unavailable: true,
      message: data.message,
    };
  }

  // Add ranks to holders
  const addRanks = (holders: Holder[]): Holder[] =>
    holders.map((h, i) => ({ ...h, rank: i + 1 }));

  return {
    yes: addRanks(data.yes || []),
    no: addRanks(data.no || []),
    yesCount: data.yesCount || 0,
    noCount: data.noCount || 0,
  };
}

export default function useTopHolders(options: UseTopHoldersOptions) {
  const {
    conditionId,
    yesTokenId,
    noTokenId,
    marketId,
    limit = 20, // Polymarket API max is 20
    enabled = true,
  } = options;

  // Use conditionId if provided, otherwise fall back to marketId
  const effectiveConditionId = conditionId || marketId;

  return useQuery<TopHoldersResult>({
    queryKey: ["topHolders", effectiveConditionId, yesTokenId, noTokenId, limit],
    queryFn: () => fetchTopHolders(effectiveConditionId, yesTokenId, noTokenId, limit),
    enabled: enabled && !!effectiveConditionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });
}
