import { useQuery } from "@tanstack/react-query";

export type EventMarket = {
  id: string;
  question: string;
  groupItemTitle?: string;
  slug: string;
  outcomes?: string;
  outcomePrices?: string;
  clobTokenIds?: string;
  conditionId?: string;
  volume?: string;
  volume24hr?: string | number;
  liquidity?: string | number;
  spread?: string;
  active?: boolean;
  closed?: boolean;
  acceptingOrders?: boolean;
  endDate?: string;
  endDateIso?: string;
  icon?: string;
  image?: string;
  description?: string;
  [key: string]: unknown;
};

export type EventTag = {
  id: string | number;
  label?: string;
  slug?: string;
};

export type EventData = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  image?: string;
  icon?: string;
  startDate?: string;
  endDate?: string;
  active: boolean;
  closed: boolean;
  volume?: number;
  volume24hr?: number;
  liquidity?: number;
  negRisk?: boolean;
  enableNegRisk?: boolean;
  markets: EventMarket[];
  tags?: EventTag[];
  [key: string]: unknown;
};

interface UseEventOptions {
  slug: string;
  enabled?: boolean;
}

export default function useEvent(options: UseEventOptions) {
  const { slug, enabled = true } = options;

  return useQuery({
    queryKey: ["event", slug],
    queryFn: async (): Promise<EventData> => {
      const response = await fetch(`/api/polymarket/events/${slug}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Event not found");
        }
        throw new Error("Failed to fetch event");
      }

      const event: EventData = await response.json();
      return event;
    },
    enabled: enabled && !!slug,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}
