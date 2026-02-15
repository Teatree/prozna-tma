/**
 * Batched price polling hook for collapsed market elements.
 *
 * Accepts an array of Yes token IDs, polls POST /api/polymarket/batch-prices
 * every 8 seconds, and returns a Map of tokenId → { buy, sell } in cents.
 * Uses React Query for caching and automatic refetching.
 *
 * "buy" = best bid (highest buy offer) — displayed on Yes button
 * "sell" = best ask (lowest sell offer) — used to derive No price
 */

import { useQuery } from "@tanstack/react-query";

export interface BatchPrice {
  buy: number;  // Best bid in 0-1 scale
  sell: number; // Best ask in 0-1 scale
}

export type PriceMap = Map<string, BatchPrice>;

const POLL_INTERVAL = 8_000; // 8 seconds
const STALE_TIME = 6_000; // 6 seconds

async function fetchBatchPrices(tokenIds: string[]): Promise<PriceMap> {
  const res = await fetch("/api/polymarket/batch-prices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tokenIds }),
  });

  if (!res.ok) {
    throw new Error(`batch-prices failed: ${res.status}`);
  }

  const data: Record<string, { buy: string; sell: string }> = await res.json();
  const map: PriceMap = new Map();

  for (const [tokenId, prices] of Object.entries(data)) {
    map.set(tokenId, {
      buy: parseFloat(prices.buy) || 0,
      sell: parseFloat(prices.sell) || 0,
    });
  }

  return map;
}

interface UseMarketPricesOptions {
  /** Yes token IDs to poll prices for */
  tokenIds: string[];
  /** Whether polling is enabled (default: true) */
  enabled?: boolean;
}

export default function useMarketPrices({
  tokenIds,
  enabled = true,
}: UseMarketPricesOptions) {
  // Sort token IDs for a stable query key
  const sortedIds = [...tokenIds].sort();

  const { data, isLoading, error } = useQuery<PriceMap>({
    queryKey: ["batch-prices", sortedIds],
    queryFn: () => fetchBatchPrices(sortedIds),
    enabled: enabled && sortedIds.length > 0,
    staleTime: STALE_TIME,
    refetchInterval: POLL_INTERVAL,
    refetchIntervalInBackground: false,
  });

  return {
    prices: data ?? new Map<string, BatchPrice>(),
    isLoading,
    error,
  };
}
