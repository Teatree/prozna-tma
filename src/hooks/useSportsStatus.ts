import { useQuery } from "@tanstack/react-query";

export type GameStatus = "upcoming" | "live" | "finished";

export interface SportsStatusData {
  slug: string;
  gameTime: string | null;
  status: GameStatus;
  homeScore: number | null;
  awayScore: number | null;
}

interface UseSportsStatusOptions {
  slug?: string;
  description?: string;
  enabled?: boolean;
}

/**
 * Hook to fetch sports game status from the sports-status API
 * Returns game time, status (upcoming/live/finished), and scores
 */
export default function useSportsStatus(options: UseSportsStatusOptions) {
  const { slug, description, enabled = true } = options;

  return useQuery<SportsStatusData>({
    queryKey: ["sports-status", slug],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (slug) params.set("slug", slug);
      if (description) params.set("description", description);

      const response = await fetch(`/api/polymarket/sports-status?${params}`);

      if (!response.ok) {
        throw new Error("Failed to fetch sports status");
      }

      return response.json();
    },
    enabled: enabled && !!slug,
    staleTime: 60_000, // 1 minute
    refetchInterval: (query) => {
      // Refetch more frequently for live games
      const data = query.state.data;
      if (data?.status === "live") {
        return 30_000; // 30 seconds for live games
      }
      return 5 * 60_000; // 5 minutes otherwise
    },
  });
}

/**
 * Format time remaining until game start
 * Returns strings like "Starts in 25 min", "Starts in 2h 30m", "Starts in 3 days"
 */
export function formatTimeUntilStart(gameTime: Date): string {
  const now = new Date();
  const diff = gameTime.getTime() - now.getTime();

  if (diff <= 0) {
    return "Starting now";
  }

  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days > 0) {
    const remainingHours = hours % 24;
    if (remainingHours > 0) {
      return `Starts in ${days}d ${remainingHours}h`;
    }
    return `Starts in ${days} day${days > 1 ? "s" : ""}`;
  }

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    if (remainingMinutes > 0) {
      return `Starts in ${hours}h ${remainingMinutes}m`;
    }
    return `Starts in ${hours}h`;
  }

  return `Starts in ${minutes} min`;
}

/**
 * Determine display text for the time header
 */
export function getTimeDisplayText(
  gameTime: Date | null,
  status: GameStatus
): string {
  if (status === "live") {
    return "LIVE";
  }

  if (status === "finished") {
    return "Finished";
  }

  if (!gameTime) {
    return "";
  }

  const now = new Date();
  const diff = gameTime.getTime() - now.getTime();

  // If game time is in the future, show countdown
  if (diff > 0) {
    return formatTimeUntilStart(gameTime);
  }

  // Game time passed but not marked as finished - might be live or recently started
  return "In Progress";
}
