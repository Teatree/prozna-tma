import { useQuery } from "@tanstack/react-query";

export interface SearchMarket {
  id: string;
  question: string;
  eventSlug: string | null;
  eventTitle: string;
  icon: string | null;
  image: string | null;
  volume: number | null;
  liquidity: number | null;
  outcomes: string[];
  outcomePrices: number[];
  closedTime: string | null;
}

export interface SearchEventResult {
  id: string;
  slug: string | null;
  title: string | null;
  image: string | null;
  icon: string | null;
  category: string | null;
  liquidity: number | null;
  volume: number | null;
  endDate: string | null;
  active: boolean | null;
  marketCount: number;
}

export interface SearchProfile {
  address: string;
  username: string | null;
  name: string | null;
  pseudonym: string | null;
  bio: string | null;
  profileImage: string | null;
  profileImageOptimized: string | null;
  displayUsernamePublic: boolean | null;
  pnl: number | null;
  topCategory: string | null;
}

export interface SearchResponse {
  activeMarkets: SearchMarket[];
  resolvedMarkets: SearchMarket[];
  events: SearchEventResult[];
  profiles: SearchProfile[];
}

const EMPTY: SearchResponse = {
  activeMarkets: [],
  resolvedMarkets: [],
  events: [],
  profiles: [],
};

export default function useSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: async (): Promise<SearchResponse> => {
      const params = new URLSearchParams({ q: query });
      const response = await fetch(`/api/polymarket/search?${params.toString()}`);
      if (!response.ok) return EMPTY;
      return response.json();
    },
    enabled: query.trim().length >= 2,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });
}
