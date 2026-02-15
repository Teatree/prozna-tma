import { useQuery } from "@tanstack/react-query";
import { Side } from "@polymarket/clob-client";

import type { PolymarketMarket } from "@/types/polymarket-market";
import type { CategoryId } from "@/constants/categories";
import { getCategoryById } from "@/constants/categories";
import { useTrading } from "@/providers/TradingProvider";

type PolymarketMarketWithRealtime = PolymarketMarket & {
  realtimePrices?: Record<
    string,
    {
      bidPrice: number;
      askPrice: number;
      midPrice: number;
      spread: number;
    }
  >;
};

interface MarketsApiResponse {
  markets: PolymarketMarket[];
  hasMore: boolean;
  total: number;
}

export interface MarketsResult {
  markets: PolymarketMarketWithRealtime[];
  hasMore: boolean;
  total: number;
}

interface UseMarketsOptions {
  limit?: number;
  offset?: number;
  categoryId?: CategoryId;
}

export default function useMarkets(options: UseMarketsOptions = {}) {
  const { limit = 10, offset = 0, categoryId = "trending" } = options;
  const { clobClient } = useTrading();

  return useQuery({
    queryKey: ["high-volume-markets", limit, offset, categoryId, !!clobClient],
    queryFn: async (): Promise<MarketsResult> => {
      const category = getCategoryById(categoryId);
      let url = `/api/polymarket/markets?limit=${limit}&offset=${offset}`;

      if (category?.tagId) {
        url += `&tag_id=${category.tagId}`;
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Failed to fetch markets");
      }

      const data: MarketsApiResponse = await response.json();
      const markets: PolymarketMarketWithRealtime[] = data.markets;

      // Fetch realtime prices from CLOB if client is available
      if (clobClient) {
        await Promise.all(
          markets.map(async (market) => {
            try {
              const tokenIds = market.clobTokenIds
                ? JSON.parse(market.clobTokenIds)
                : [];

              const priceMap: Record<string, any> = {};

              await Promise.all(
                tokenIds.map(async (tokenId: string) => {
                  try {
                    const [bidResponse, askResponse] = await Promise.all([
                      clobClient.getPrice(tokenId, Side.BUY),
                      clobClient.getPrice(tokenId, Side.SELL),
                    ]);

                    const bidPrice = parseFloat(bidResponse.price);
                    const askPrice = parseFloat(askResponse.price);

                    if (
                      !isNaN(bidPrice) &&
                      !isNaN(askPrice) &&
                      bidPrice > 0 &&
                      bidPrice < 1 &&
                      askPrice > 0 &&
                      askPrice < 1
                    ) {
                      priceMap[tokenId] = {
                        bidPrice,
                        askPrice,
                        midPrice: (bidPrice + askPrice) / 2,
                        spread: askPrice - bidPrice,
                      };
                    }
                  } catch (error) {
                    console.warn(
                      `Error fetching price for token ${tokenId}:`,
                      error,
                    );
                  }
                }),
              );

              market.realtimePrices = priceMap;
            } catch (error) {
              console.warn(
                `Failed to fetch prices for market ${market.id}:`,
                error,
              );
            }
          }),
        );
      }

      return {
        markets,
        hasMore: data.hasMore,
        total: data.total,
      };
    },
    staleTime: 5_000, // Increased from 2s
    refetchInterval: 30_000, // Increased from 3s to 30s - prices update via WebSocket anyway
    refetchIntervalInBackground: false, // Don't poll when tab is hidden
    refetchOnWindowFocus: true,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });
}
