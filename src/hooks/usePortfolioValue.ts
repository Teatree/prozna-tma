import { useQuery } from "@tanstack/react-query";

/**
 * Hook to fetch the total portfolio value from Polymarket's /value endpoint.
 * This returns the actual portfolio value as displayed on Polymarket profile.
 *
 * @param walletAddress Ethereum wallet address
 * @returns Portfolio value and loading state
 */
export default function usePortfolioValue(walletAddress: string | undefined) {
  const query = useQuery({
    queryKey: ["portfolio-value", walletAddress],
    queryFn: async (): Promise<number> => {
      if (!walletAddress) return 0;

      const response = await fetch(
        `/api/polymarket/portfolio-value?address=${walletAddress}`
      );

      if (!response.ok) {
        return 0;
      }

      const data = await response.json();
      return data.value || 0;
    },
    enabled: !!walletAddress,
    staleTime: 30_000, // 30 seconds
    refetchInterval: 60_000, // 1 minute
    refetchOnWindowFocus: true,
    retry: 2,
  });

  return {
    value: query.data || 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
