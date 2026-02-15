import { useQuery } from "@tanstack/react-query";

/**
 * Hook to fetch USDC.e (cash) balance for any wallet address
 *
 * @param walletAddress Ethereum wallet address
 * @returns Cash balance with loading/error states
 */
export default function useCashBalance(walletAddress: string | undefined) {
  const query = useQuery({
    queryKey: ["cash-balance", walletAddress],
    queryFn: async (): Promise<number> => {
      if (!walletAddress) return 0;

      const response = await fetch(
        `/api/polymarket/cash-balance?address=${walletAddress}`
      );

      if (!response.ok) return 0;

      const data = await response.json();
      return data.balance || 0;
    },
    enabled: !!walletAddress,
    staleTime: 30_000, // 30 seconds
    refetchOnWindowFocus: true,
    retry: 2,
  });

  return {
    balance: query.data || 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
