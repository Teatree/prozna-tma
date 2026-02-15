import { useQuery } from "@tanstack/react-query";

import {
  EventsResponseSchema,
  type EventsResponse,
} from "@/types/polymarket-event";

const EVENTS_PER_PAGE = 24;

export type StatusFilters = {
  active: boolean;
  closed: boolean;
  archived: boolean;
  featured: boolean;
};

export type RangeFilters = {
  liquidityMin?: number;
  liquidityMax?: number;
  volumeMin?: number;
  volumeMax?: number;
  startDateMin?: string;
  startDateMax?: string;
  endDateMin?: string;
  endDateMax?: string;
};

export type SortField = "volume24hr" | "liquidity" | "startDate";

interface UseEventsOptions {
  page?: number;
  categorySlug?: string;
  statusFilters?: StatusFilters;
  rangeFilters?: RangeFilters;
  order?: SortField | null;
  ascending?: boolean;
  search?: string;
}

export const DEFAULT_STATUS_FILTERS: StatusFilters = {
  active: false,
  closed: false,
  archived: false,
  featured: false,
};

export const DEFAULT_RANGE_FILTERS: RangeFilters = {};

export default function useEvents(options: UseEventsOptions = {}) {
  const {
    page = 1,
    categorySlug = "",
    statusFilters = DEFAULT_STATUS_FILTERS,
    rangeFilters = DEFAULT_RANGE_FILTERS,
    order = null,
    ascending = false,
    search = "",
  } = options;

  const offset = (page - 1) * EVENTS_PER_PAGE;

  return useQuery({
    queryKey: [
      "events",
      page,
      categorySlug,
      statusFilters,
      rangeFilters,
      order,
      ascending,
      search,
    ],
    queryFn: async (): Promise<EventsResponse> => {
      const params = new URLSearchParams({
        limit: String(EVENTS_PER_PAGE),
        offset: String(offset),
        ascending: String(ascending),
      });

      if (search) {
        params.set("search", search);
      }

      // Only add order if explicitly set
      if (order) {
        params.set("order", order);
      }

      // Add category filter by slug
      if (categorySlug) {
        params.set("tag_slug", categorySlug);
      }

      // Add status filters only if they are true
      if (statusFilters.active) {
        params.set("active", "true");
      }
      if (statusFilters.featured) {
        params.set("featured", "true");
      }

      // Add range filters
      if (rangeFilters.liquidityMin !== undefined) {
        params.set("liquidity_min", String(rangeFilters.liquidityMin));
      }
      if (rangeFilters.liquidityMax !== undefined) {
        params.set("liquidity_max", String(rangeFilters.liquidityMax));
      }
      if (rangeFilters.volumeMin !== undefined) {
        params.set("volume_min", String(rangeFilters.volumeMin));
      }
      if (rangeFilters.volumeMax !== undefined) {
        params.set("volume_max", String(rangeFilters.volumeMax));
      }
      if (rangeFilters.startDateMin) {
        params.set("start_date_min", rangeFilters.startDateMin);
      }
      if (rangeFilters.startDateMax) {
        params.set("start_date_max", rangeFilters.startDateMax);
      }
      if (rangeFilters.endDateMin) {
        params.set("end_date_min", rangeFilters.endDateMin);
      }
      if (rangeFilters.endDateMax) {
        params.set("end_date_max", rangeFilters.endDateMax);
      }

      const response = await fetch(
        `/api/polymarket/events?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch events");
      }

      const result = EventsResponseSchema.parse(await response.json());

      return result;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function getTotalPages(totalResults: number): number {
  return Math.ceil(totalResults / EVENTS_PER_PAGE);
}
