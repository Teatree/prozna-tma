import { NextRequest, NextResponse } from "next/server";
import { GAMMA_API_URL } from "@/constants/api";

interface RawMarket {
  id?: string;
  question?: string | null;
  slug?: string | null;
  icon?: string | null;
  image?: string | null;
  volume?: string | number | null;
  liquidity?: string | number | null;
  outcomes?: string | null;
  outcomePrices?: string | null;
  active?: boolean | null;
  closed?: boolean | null;
  archived?: boolean | null;
  closedTime?: string | null;
}

interface RawEvent {
  id?: string;
  slug?: string | null;
  title?: string | null;
  image?: string | null;
  icon?: string | null;
  category?: string | null;
  liquidity?: number | null;
  volume?: number | null;
  endDate?: string | null;
  active?: boolean | null;
  closed?: boolean | null;
  archived?: boolean | null;
  markets?: RawMarket[] | null;
}

function parseJsonArray(val: string | null | undefined): string[] {
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function parseJsonNumbers(val: string | null | undefined): number[] {
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return [];
  }
}

function toNum(val: string | number | null | undefined): number | null {
  if (val == null) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

const EMPTY = {
  activeMarkets: [],
  resolvedMarkets: [],
  events: [],
  profiles: [],
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q");

  if (!q || q.trim().length === 0) {
    return NextResponse.json(EMPTY);
  }

  const params = new URLSearchParams({
    q: q.trim(),
    page: "1",
    limit_per_type: "20",
    search_profiles: "true",
    search_tags: "false",
    sort: "startDate",
    ascending: "false",
  });

  const url = `${GAMMA_API_URL}/public-search?${params.toString()}`;

  try {
    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 30 },
    });

    if (!response.ok) {
      console.error("[search] Gamma API error:", response.status);
      return NextResponse.json(EMPTY);
    }

    const result = await response.json();
    const rawEvents: RawEvent[] = Array.isArray(result.events) ? result.events : [];
    const rawProfiles = Array.isArray(result.profiles) ? result.profiles : [];

    // Flatten markets from events and categorize
    const activeMarkets: ReturnType<typeof flattenMarket>[] = [];
    const resolvedMarkets: ReturnType<typeof flattenMarket>[] = [];
    const events: {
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
    }[] = [];

    for (const event of rawEvents) {
      const eventSlug = event.slug || null;
      const eventTitle = event.title || "";
      const eventIcon = event.icon || null;
      const eventImage = event.image || null;
      const markets = event.markets || [];
      let activeMarketCount = 0;

      // Flatten individual markets
      for (const market of markets) {
        const flat = flattenMarket(market, eventSlug, eventTitle, eventIcon, eventImage);
        if (market.closed) {
          resolvedMarkets.push(flat);
        } else {
          activeMarkets.push(flat);
          activeMarketCount++;
        }
      }

      // Only include events that have at least one active market
      if (activeMarketCount > 0) {
        events.push({
          id: event.id || "",
          slug: eventSlug,
          title: event.title || null,
          image: eventImage,
          icon: eventIcon,
          category: event.category || null,
          liquidity: event.liquidity ?? null,
          volume: event.volume ?? null,
          endDate: event.endDate || null,
          active: event.active ?? null,
          marketCount: activeMarketCount,
        });
      }
    }

    // Map profiles and fetch PNL + top category in parallel
    // Note: Gamma API returns `proxyWallet` not `address` for profile search results
    const PNL_CATEGORIES = [
      "SPORTS", "POLITICS", "CRYPTO", "ECONOMICS", "TECH",
      "FINANCE", "CULTURE", "MENTIONS", "WEATHER",
    ];

    const profiles = await Promise.all(
      rawProfiles.map(async (p: Record<string, unknown>) => {
        const address = String(p.proxyWallet || p.address || "");
        let pnl: number | null = null;
        let topCategory: string | null = null;

        if (address) {
          try {
            // Fetch overall PNL + all category PNLs in parallel
            const [overallResp, ...catResults] = await Promise.all([
              fetch(
                `https://data-api.polymarket.com/v1/leaderboard?user=${address}&timePeriod=ALL`,
                { next: { revalidate: 300 } }
              ),
              ...PNL_CATEGORIES.map((cat) =>
                fetch(
                  `https://data-api.polymarket.com/v1/leaderboard?user=${address}&timePeriod=ALL&category=${cat}`,
                  { next: { revalidate: 300 } }
                ).then(async (r) => {
                  if (!r.ok) return { category: cat, pnl: 0 };
                  const d = await r.json();
                  const v = d?.[0]?.pnl != null ? parseFloat(d[0].pnl) : 0;
                  return { category: cat, pnl: isNaN(v) ? 0 : v };
                }).catch(() => ({ category: cat, pnl: 0 }))
              ),
            ]);

            if (overallResp.ok) {
              const lbData = await overallResp.json();
              if (lbData?.[0]?.pnl != null) {
                const parsed = parseFloat(lbData[0].pnl);
                if (!isNaN(parsed)) pnl = parsed;
              }
            }

            // Find top performing category (must be > 0)
            const best = catResults.reduce(
              (top, c) => (c.pnl > top.pnl ? c : top),
              { category: "", pnl: 0 }
            );
            if (best.pnl > 0) topCategory = best.category;
          } catch {
            // PNL is optional, ignore errors
          }
        }

        return {
          address,
          username: p.name || p.username || null,
          name: p.name || null,
          pseudonym: p.pseudonym || null,
          bio: p.bio || null,
          profileImage: p.profileImage || null,
          profileImageOptimized: p.profileImageOptimized || null,
          displayUsernamePublic: p.displayUsernamePublic ?? null,
          pnl,
          topCategory,
        };
      })
    );

    return NextResponse.json({
      activeMarkets,
      resolvedMarkets,
      events,
      profiles,
    });
  } catch (error) {
    console.error("[search] Error:", error);
    return NextResponse.json(EMPTY);
  }
}

function flattenMarket(
  market: RawMarket,
  eventSlug: string | null,
  eventTitle: string,
  eventIcon: string | null,
  eventImage: string | null,
) {
  return {
    id: market.id || "",
    question: market.question || "",
    eventSlug,
    eventTitle,
    icon: market.icon || eventIcon,
    image: market.image || eventImage,
    volume: toNum(market.volume),
    liquidity: toNum(market.liquidity),
    outcomes: parseJsonArray(market.outcomes),
    outcomePrices: parseJsonNumbers(market.outcomePrices),
    closedTime: market.closedTime || null,
  };
}