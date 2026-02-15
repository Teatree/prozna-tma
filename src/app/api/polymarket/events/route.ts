import { NextRequest, NextResponse } from "next/server";
import { GAMMA_API_URL } from "@/constants/api";

const EVENTS_PER_PAGE = 24;

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  // Pagination
  const limit = searchParams.get("limit") || String(EVENTS_PER_PAGE);
  const offset = searchParams.get("offset") || "0";

  // Filters (per API docs)
  const tagId = searchParams.get("tag_id");
  const tagSlug = searchParams.get("tag_slug");
  const active = searchParams.get("active");
  const featured = searchParams.get("featured");

  // Range filters
  const liquidityMin = searchParams.get("liquidity_min");
  const liquidityMax = searchParams.get("liquidity_max");
  const volumeMin = searchParams.get("volume_min");
  const volumeMax = searchParams.get("volume_max");
  const startDateMin = searchParams.get("start_date_min");
  const startDateMax = searchParams.get("start_date_max");
  const endDateMin = searchParams.get("end_date_min");
  const endDateMax = searchParams.get("end_date_max");

  const normalizeDateParam = (value: string | null, isMax: boolean) => {
    if (!value) return null;
    return value.includes("T")
      ? value
      : `${value}${isMax ? "T23:59:59Z" : "T00:00:00Z"}`;
  };

  const normalizeDateBoundary = (value: string | null, isMax: boolean) => {
    const normalizedValue = normalizeDateParam(value, isMax);
    if (!normalizedValue) return null;
    const timestamp = new Date(normalizedValue).getTime();
    return Number.isNaN(timestamp) ? null : timestamp;
  };

  // Sorting
  const order = searchParams.get("order") || "startDate";
  const ascending = searchParams.get("ascending") || "false";

  const search = searchParams.get("search");

  try {
    if (search) {
      const limitPerType = Number(limit) || EVENTS_PER_PAGE;
      const page = Math.floor(Number(offset) / limitPerType) + 1;
      const params = new URLSearchParams({
        q: search,
        page: String(page),
        limit_per_type: String(limitPerType),
        search_profiles: "false",
        search_tags: "false",
        sort: "startDate",
        ascending: "false",
      });

      const url = `${GAMMA_API_URL}/public-search?${params.toString()}`;
      const response = await fetch(url, {
        headers: { "Content-Type": "application/json" },
        next: { revalidate: 60 },
      });

      if (!response.ok) {
        console.error("Gamma API error:", response.status);
        throw new Error(`Gamma API error: ${response.status}`);
      }

      const result = await response.json();
      const events = Array.isArray(result.events) ? result.events : [];

      const startMin = normalizeDateBoundary(startDateMin, false);
      const startMax = normalizeDateBoundary(startDateMax, true);
      const endMin = normalizeDateBoundary(endDateMin, false);
      const endMax = normalizeDateBoundary(endDateMax, true);
      const liquidityMinNumber = liquidityMin ? Number(liquidityMin) : null;
      const liquidityMaxNumber = liquidityMax ? Number(liquidityMax) : null;
      const volumeMinNumber = volumeMin ? Number(volumeMin) : null;
      const volumeMaxNumber = volumeMax ? Number(volumeMax) : null;

      const filteredEvents = events.filter((event: Record<string, unknown>) => {
        const eventStart = event.startDate
          ? new Date(event.startDate as string).getTime()
          : null;
        const eventEnd = event.endDate
          ? new Date(event.endDate as string).getTime()
          : null;
        const eventLiquidity =
          typeof event.liquidity === "number"
            ? event.liquidity
            : Number(event.liquidity ?? NaN);
        const eventVolume =
          typeof event.volume === "number"
            ? event.volume
            : Number(event.volume ?? NaN);

        if (startMin !== null && (!eventStart || eventStart < startMin)) {
          return false;
        }
        if (startMax !== null && (!eventStart || eventStart > startMax)) {
          return false;
        }
        if (endMin !== null && (!eventEnd || eventEnd < endMin)) {
          return false;
        }
        if (endMax !== null && (!eventEnd || eventEnd > endMax)) {
          return false;
        }
        if (
          liquidityMinNumber !== null &&
          (Number.isNaN(eventLiquidity) || eventLiquidity < liquidityMinNumber)
        ) {
          return false;
        }
        if (
          liquidityMaxNumber !== null &&
          (Number.isNaN(eventLiquidity) || eventLiquidity > liquidityMaxNumber)
        ) {
          return false;
        }
        if (
          volumeMinNumber !== null &&
          (Number.isNaN(eventVolume) || eventVolume < volumeMinNumber)
        ) {
          return false;
        }
        if (
          volumeMaxNumber !== null &&
          (Number.isNaN(eventVolume) || eventVolume > volumeMaxNumber)
        ) {
          return false;
        }

        return true;
      });

      return NextResponse.json({
        data: filteredEvents,
        pagination: {
          hasMore: result.pagination?.hasMore ?? false,
          totalResults:
            result.pagination?.totalResults ?? filteredEvents.length,
        },
      });
    }

    // Build URL for Gamma API pagination endpoint
    const params = new URLSearchParams({
      limit,
      offset,
      ascending,
    });

    params.set("order", order);

    // Add optional filters
    if (tagId) {
      params.set("tag_id", tagId);
      params.set("related_tags", "true");
    } else if (tagSlug) {
      params.set("tag_slug", tagSlug);
      params.set("related_tags", "true");
    }

    // Boolean filters (per API docs: active, featured)
    if (active !== null) {
      params.set("active", active);
    }
    if (featured !== null) {
      params.set("featured", featured);
    }

    // Range filters
    if (liquidityMin) {
      params.set("liquidity_min", liquidityMin);
    }
    if (liquidityMax) {
      params.set("liquidity_max", liquidityMax);
    }
    if (volumeMin) {
      params.set("volume_min", volumeMin);
    }
    if (volumeMax) {
      params.set("volume_max", volumeMax);
    }
    const normalizedStartMin = normalizeDateParam(startDateMin, false);
    const normalizedStartMax = normalizeDateParam(startDateMax, true);
    const normalizedEndMin = normalizeDateParam(endDateMin, false);
    const normalizedEndMax = normalizeDateParam(endDateMax, true);

    if (normalizedStartMin) {
      params.set("start_date_min", normalizedStartMin);
    }
    if (normalizedStartMax) {
      params.set("start_date_max", normalizedStartMax);
    }
    if (normalizedEndMin) {
      params.set("end_date_min", normalizedEndMin);
    }
    if (normalizedEndMax) {
      params.set("end_date_max", normalizedEndMax);
    }

    params.set("closed", "false");
    params.set("archived", "false");

    const url = `${GAMMA_API_URL}/events/pagination?${params.toString()}`;

    console.log(url);

    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      console.error("Gamma API error:", response.status);
      throw new Error(`Gamma API error: ${response.status}`);
    }

    const result = await response.json();

    // The pagination endpoint returns { data: Event[], pagination: { hasMore, totalResults } }
    if (!result.data || !Array.isArray(result.data)) {
      console.error("Invalid response structure:", result);
      return NextResponse.json(
        { error: "Invalid API response" },
        { status: 500 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching events:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch events",
      },
      { status: 500 },
    );
  }
}
