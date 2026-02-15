import { useQuery } from "@tanstack/react-query";

/**
 * Order Book Hook
 * 
 * Fetches and manages order book data for a specific token/outcome.
 * Uses React Query for automatic refetching and caching.
 * 
 * The order book shows:
 * - Bids: Buy orders (people wanting to buy this outcome)
 * - Asks: Sell orders (people wanting to sell this outcome)
 * 
 * For prediction markets:
 * - Buying "Yes" at 20¢ means you pay $0.20 to win $1 if Yes wins
 * - The asks for one outcome are effectively bids for the opposite outcome
 */

export type OrderBookLevel = {
  price: string;
  size: string;
};

export type OrderBookData = {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  hash: string;
  timestamp: string;
  market: string;
  asset_id: string;
};

export type ProcessedOrderBookLevel = {
  price: number;
  size: number;
  total: number; // Cumulative size
};

export type ProcessedOrderBook = {
  bids: ProcessedOrderBookLevel[];
  asks: ProcessedOrderBookLevel[];
  spread: number | null;
  midPrice: number | null;
  lastPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
};

interface UseOrderBookOptions {
  /** The CLOB token ID for the outcome */
  tokenId: string | undefined;
  /** Whether to enable fetching (default: true) */
  enabled?: boolean;
  /** Refetch interval in ms (default: 5000) */
  refetchInterval?: number;
}

/**
 * Process raw order book data into a more usable format
 * - Converts strings to numbers
 * - Calculates cumulative totals
 * - Sorts bids descending, asks ascending
 * - Limits to top N levels
 */
function processOrderBook(
  data: OrderBookData,
  maxLevels: number = 10
): ProcessedOrderBook {
  // Process bids (sort by price descending - highest first)
  const sortedBids = [...data.bids]
    .map((level) => ({
      price: parseFloat(level.price),
      size: parseFloat(level.size),
      total: 0,
    }))
    .filter((level) => level.price > 0 && level.size > 0)
    .sort((a, b) => b.price - a.price)
    .slice(0, maxLevels);

  // Calculate cumulative totals for bids (from top to bottom)
  let bidTotal = 0;
  sortedBids.forEach((level) => {
    bidTotal += level.size;
    level.total = bidTotal;
  });

  // Process asks (sort by price ascending - lowest first)
  const sortedAsks = [...data.asks]
    .map((level) => ({
      price: parseFloat(level.price),
      size: parseFloat(level.size),
      total: 0,
    }))
    .filter((level) => level.price > 0 && level.size > 0)
    .sort((a, b) => a.price - b.price)
    .slice(0, maxLevels);

  // Calculate cumulative totals for asks (from top to bottom)
  let askTotal = 0;
  sortedAsks.forEach((level) => {
    askTotal += level.size;
    level.total = askTotal;
  });

  // Calculate spread and mid price
  const bestBid = sortedBids.length > 0 ? sortedBids[0].price : null;
  const bestAsk = sortedAsks.length > 0 ? sortedAsks[0].price : null;
  
  const spread = bestBid !== null && bestAsk !== null 
    ? bestAsk - bestBid 
    : null;
  
  const midPrice = bestBid !== null && bestAsk !== null 
    ? (bestBid + bestAsk) / 2 
    : null;

  // Last price approximation (use mid price for now)
  const lastPrice = midPrice;

  return {
    bids: sortedBids,
    asks: sortedAsks,
    spread,
    midPrice,
    lastPrice,
    bestBid,
    bestAsk,
  };
}

export default function useOrderBook(options: UseOrderBookOptions) {
  const { tokenId, enabled = true, refetchInterval = 5000 } = options;

  const query = useQuery({
    queryKey: ["orderbook", tokenId],
    queryFn: async (): Promise<ProcessedOrderBook> => {
      if (!tokenId) {
        throw new Error("Token ID is required");
      }

      const response = await fetch(`/api/orderbook?token_id=${encodeURIComponent(tokenId)}`);

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Failed to fetch order book");
      }

      const data: OrderBookData = await response.json();
      return processOrderBook(data);
    },
    enabled: enabled && !!tokenId,
    staleTime: 2_000, // Consider data stale after 2 seconds
    refetchInterval, // Auto-refresh every N ms
    refetchIntervalInBackground: false, // Don't refresh when tab is hidden
    refetchOnWindowFocus: true, // Refresh when user returns to tab
  });

  return {
    orderBook: query.data ?? null,
    isLoading: query.isLoading,
    isRefetching: query.isRefetching,
    error: query.error,
    refetch: query.refetch,
  };
}
