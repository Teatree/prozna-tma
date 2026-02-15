import { useQuery } from "@tanstack/react-query";
import type { ClobClient } from "@polymarket/clob-client";

export type PolymarketOrder = {
  id: string;
  status: string;
  owner: string;
  maker_address: string;
  market: string;
  asset_id: string;
  side: "BUY" | "SELL";
  original_size: string;
  size_matched: string;
  price: string;
  associate_trades: string[];
  outcome: string;
  created_at: number;
  expiration: string;
  order_type: string;
};

export default function useActiveOrders(
  clobClient: ClobClient | null,
  walletAddress: string | undefined
) {
  return useQuery({
    queryKey: ["active-orders", walletAddress],
    queryFn: async (): Promise<PolymarketOrder[]> => {
      if (!clobClient || !walletAddress) {
        return [];
      }

      try {
        const allOrders = await clobClient.getOpenOrders();

        const userOrders = allOrders.filter((order: any) => {
          const orderMaker = (order.maker_address || "").toLowerCase();
          const userAddr = walletAddress.toLowerCase();
          return orderMaker === userAddr;
        });

        const activeOrders = userOrders.filter((order: any) => {
          return order.status === "LIVE";
        });

        return activeOrders as PolymarketOrder[];
      } catch (err) {
        // Silently handle network errors (status 0) - these are common when
        // connection is unstable or page has been open for a while
        const errorStr = String(err);
        if (!errorStr.includes('"status":0')) {
          console.error("Error fetching open orders:", err);
        }
        // Return previous data or empty array on error
        return [];
      }
    },
    enabled: !!clobClient && !!walletAddress,
    staleTime: 5_000, // Increased from 2s to reduce API calls
    refetchInterval: 10_000, // Increased from 3s to 10s to reduce load
    refetchIntervalInBackground: false, // Don't poll when tab is hidden
    refetchOnWindowFocus: true,
    retry: 2, // Retry failed requests up to 2 times
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000), // Exponential backoff
  });
}
