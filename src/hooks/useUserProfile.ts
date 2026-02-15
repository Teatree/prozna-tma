import { useQuery } from "@tanstack/react-query";

/**
 * User profile data returned from the API
 * Based on PRD Section 2.1.1
 */
export type UserProfile = {
  address: string;
  username: string | null;
  avatar: string | null;
  bio: string | null;
  createdAt: string | null;
};

/**
 * Hook to fetch user profile data from Polymarket Gamma API
 *
 * @param address - Ethereum wallet address
 * @returns React Query result with user profile data
 *
 * The hook will:
 * - Fetch profile from /api/polymarket/user-profile endpoint
 * - Return fallback data (generated username, null avatar) if no Polymarket profile exists
 * - Cache results for 5 minutes (matches API cache)
 */
export default function useUserProfile(address: string | undefined) {
  return useQuery({
    queryKey: ["user-profile", address],
    queryFn: async (): Promise<UserProfile> => {
      if (!address) {
        throw new Error("Address is required");
      }

      const response = await fetch(
        `/api/polymarket/user-profile?address=${address}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch user profile: ${response.status}`);
      }

      return response.json();
    },
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5 minutes to match API cache
    refetchOnWindowFocus: false, // Profile data doesn't change frequently
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });
}
