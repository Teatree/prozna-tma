import { useQuery, useInfiniteQuery, InfiniteData } from "@tanstack/react-query";

/**
 * Activity entry as returned from the API
 * Based on PRD Section 2.4.1
 */
export type ActivityEntry = {
  id: string;
  type: "Buy" | "Sell" | "Redeem";
  amount: number;
  shares: number;
  outcome: string;
  price: number;
  market: string; // Market title
  marketIcon: string; // Emoji or image URL
  marketSlug?: string; // For navigation (market slug)
  eventSlug?: string; // For navigation (event slug)
  time: string; // ISO timestamp
  relativeTime: string; // "4d", "2h", etc.
  transactionHash?: string;
};

/**
 * Response structure for user activity
 */
export type UserActivityResponse = {
  activity: ActivityEntry[];
  count: number;
  hasMore: boolean;
};

/**
 * Options for the useUserActivity hook
 */
export type UseUserActivityOptions = {
  /** Maximum number of activities per page (default: 50, max: 200) */
  limit?: number;
  /** Enable infinite scrolling with pagination */
  infinite?: boolean;
};

const DEFAULT_LIMIT = 50;

/**
 * Build the API URL for fetching user activity
 */
export function buildActivityUrl(
  address: string,
  limit: number,
  offset: number = 0
): string {
  const params = new URLSearchParams({
    address,
    limit: String(limit),
    offset: String(offset),
  });
  return `/api/polymarket/user-activity?${params}`;
}

/**
 * Fetch user activity from the API
 */
async function fetchUserActivity(
  address: string,
  limit: number,
  offset: number = 0
): Promise<UserActivityResponse> {
  const url = buildActivityUrl(address, limit, offset);
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to fetch user activity: ${response.status}`);
  }

  return response.json();
}

/**
 * Hook to fetch user activity with simple pagination
 *
 * @param address - Ethereum wallet address
 * @param options - Configuration options
 * @returns React Query result with user activity data
 *
 * Used for the Activity History tab on the profile page (PRD Section 2.4).
 * Returns all trades for a user across all markets, sorted by time (newest first).
 */
export default function useUserActivity(
  address: string | undefined,
  options: UseUserActivityOptions = {}
) {
  const { limit = DEFAULT_LIMIT } = options;

  return useQuery({
    queryKey: ["user-activity", address, { limit }],
    queryFn: async (): Promise<UserActivityResponse> => {
      if (!address) {
        throw new Error("Address is required");
      }

      return fetchUserActivity(address, limit);
    },
    enabled: !!address,
    staleTime: 30 * 1000, // 30 seconds - activity data changes more frequently
    refetchOnWindowFocus: false,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });
}

/**
 * Hook to fetch user activity with infinite scrolling support
 *
 * @param address - Ethereum wallet address
 * @param options - Configuration options
 * @returns React Query infinite query result with paginated user activity data
 *
 * Use this variant when you need to load more activity on scroll.
 */
export function useUserActivityInfinite(
  address: string | undefined,
  options: UseUserActivityOptions = {}
) {
  const { limit = DEFAULT_LIMIT } = options;

  return useInfiniteQuery<
    UserActivityResponse,
    Error,
    InfiniteData<UserActivityResponse>,
    string[],
    number
  >({
    queryKey: ["user-activity-infinite", address ?? ""],
    queryFn: async ({ pageParam = 0 }) => {
      if (!address) {
        throw new Error("Address is required");
      }

      return fetchUserActivity(address, limit, pageParam);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore) {
        return undefined;
      }
      // Calculate the offset for the next page
      const totalLoaded = allPages.reduce(
        (sum, page) => sum + page.activity.length,
        0
      );
      return totalLoaded;
    },
    enabled: !!address,
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: false,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });
}

/**
 * Get all activity entries from infinite query data
 * Utility function to flatten paginated results
 */
export function flattenActivityPages(
  data: InfiniteData<UserActivityResponse> | undefined
): ActivityEntry[] {
  if (!data) return [];
  return data.pages.flatMap((page) => page.activity);
}
