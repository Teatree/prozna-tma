import { useQuery } from "@tanstack/react-query";

export type PolymarketPosition = {
  proxyWallet: string;
  asset: string;
  conditionId: string;
  size: number;
  avgPrice: number;
  initialValue: number;
  currentValue: number;
  cashPnl: number;
  percentPnl: number;
  totalBought: number;
  realizedPnl: number;
  percentRealizedPnl: number;
  curPrice: number;
  redeemable: boolean;
  mergeable: boolean;
  title: string;
  slug: string;
  icon: string;
  eventSlug: string;
  eventId?: string;
  outcome: string;
  outcomeIndex: number;
  oppositeOutcome: string;
  oppositeAsset: string;
  endDate: string;
  negativeRisk: boolean;
};

export default function useUserPositions(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ["polymarket-positions", walletAddress],
    queryFn: async (): Promise<PolymarketPosition[]> => {
      if (!walletAddress) return [];

      const response = await fetch(
        `/api/polymarket/positions?user=${walletAddress}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch positions");
      }

      return response.json();
    },
    enabled: !!walletAddress,
    staleTime: 5_000, // Increased from 2s
    refetchInterval: 15_000, // Increased from 3s to 15s to reduce API load
    refetchIntervalInBackground: false, // Don't poll when tab is hidden
    refetchOnWindowFocus: true,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });
}
