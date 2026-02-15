"use client";

/**
 * RelatedMarkets - Sidebar showing related markets
 * Connected to real events API
 */

import { useMemo } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import useEvents from "@/hooks/useEvents";
import type { EventTag } from "@/hooks/useEvent";
import { formatVolume } from "@/utils/formatting";

interface RelatedMarketsProps {
  currentEventSlug: string;
  currentEventTitle?: string;
  isSportsVsEvent?: boolean;
  tags?: EventTag[];
}

interface RelatedMarket {
  id: string;
  slug: string;
  name: string;
  percentage: number;
  change: number;
  volume: string;
  image: string;
}

export default function RelatedMarkets({
  currentEventSlug,
  currentEventTitle,
  isSportsVsEvent = false,
  tags,
}: RelatedMarketsProps) {
  // Get the slug of the first tag to fetch related markets
  const categorySlug = useMemo(() => {
    if (!tags || tags.length === 0) return undefined;
    return tags[0].slug;
  }, [tags]);

  const { data: relatedEventsData, isLoading, error } = useEvents({
    categorySlug: categorySlug,
    // Only fetch if a category slug is available
  });

  const relatedMarkets = useMemo((): RelatedMarket[] => {
    if (!relatedEventsData || !Array.isArray(relatedEventsData.data)) return [];

    // For sports/esports "vs" events, look for a "More Markets" companion event
    // The companion event usually has the same title with " - More Markets" appended
    let moreMarketsEvent: typeof relatedEventsData.data[0] | null = null;

    if (isSportsVsEvent && currentEventTitle) {
      // Try to find "Title - More Markets" event
      const moreMarketsTitle = `${currentEventTitle} - More Markets`;
      moreMarketsEvent = relatedEventsData.data.find((event) => {
        const title = event.title || "";
        return (
          title.toLowerCase() === moreMarketsTitle.toLowerCase() ||
          title.toLowerCase().includes("more markets") &&
          title.toLowerCase().includes(currentEventTitle.toLowerCase().split(" vs")[0])
        );
      }) || null;
    }

    const filteredEvents = relatedEventsData.data
      .filter((event) => {
        // Exclude current event
        if (event.slug === currentEventSlug) return false;

        // Get the main market for the event (highest volume)
        const mainMarket = event.markets?.sort(
          (a, b) =>
            parseFloat(String(b.volume || 0)) -
            parseFloat(String(a.volume || 0))
        )[0];

        // Exclude events without markets
        if (!mainMarket) return false;

        // Exclude closed events or markets
        if (event.closed || mainMarket.closed) return false;

        // Exclude ended events (endDate in the past)
        if (event.endDate) {
          const endDate = new Date(event.endDate);
          if (endDate < new Date()) return false;
        }

        // Exclude events with zero volume
        const volume = parseFloat(String(event.volume || mainMarket.volume || 0));
        if (volume <= 0) return false;

        return true;
      });

    // Sort by volume (highest first), but put "More Markets" event first if found
    const sorted = filteredEvents.sort((a, b) => {
      // If we found a "More Markets" event, always put it first
      if (moreMarketsEvent) {
        if (a.id === moreMarketsEvent.id) return -1;
        if (b.id === moreMarketsEvent.id) return 1;
      }
      return parseFloat(String(b.volume || 0)) - parseFloat(String(a.volume || 0));
    });

    return sorted
      .slice(0, 5)
      .map((event) => {
        // Get the main market for the event (highest volume)
        const mainMarket = event.markets?.sort(
          (a, b) =>
            parseFloat(String(b.volume || 0)) -
            parseFloat(String(a.volume || 0))
        )[0];

        let yesPrice = 0.5;
        try {
          if (mainMarket?.outcomePrices) {
            const prices = JSON.parse(mainMarket.outcomePrices);
            yesPrice = parseFloat(prices[0]) || 0.5;
          }
        } catch {
          // Use default
        }

        // Price change may not be available in type, cast safely
        const market = mainMarket as { priceChange1h?: string; priceChange24h?: string } | undefined;
        const change = market?.priceChange1h
          ? parseFloat(market.priceChange1h)
          : market?.priceChange24h
          ? parseFloat(market.priceChange24h)
          : 0;

        return {
          id: event.id,
          slug: event.slug || event.id,
          name: event.title || "Unknown Event",
          percentage: Math.round(yesPrice * 100),
          change: change,
          volume: formatVolume(parseFloat(String(event.volume || 0))),
          image: event.icon || "📊",
        };
      });
  }, [relatedEventsData, currentEventSlug, currentEventTitle, isSportsVsEvent]);

  if (isLoading) {
    return (
      <Card className="rounded mt-2 border-border">
        <CardHeader className="pb-2 pt-3 px-3">
          <CardTitle className="text-sm font-semibold text-foreground">
            Related Markets
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-3">
          <div className="text-center py-4 text-muted-foreground text-xs">
            Loading...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || relatedMarkets.length === 0) {
    return null; // Don't show if no related markets
  }

  return (
    <Card className="rounded mt-2 border-border">
      <CardHeader className="pb-2 pt-3 px-3">
        <CardTitle className="text-sm font-semibold text-foreground">
          Related Markets
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 pb-3">
        <div className="space-y-1">
          {relatedMarkets.map((market) => (
            <Link
              key={market.id}
              href={`/events/${market.slug}`}
              className="w-full flex items-center gap-2.5 p-2 rounded hover:bg-muted/30 transition-colors text-left"
            >
              {/* Icon - show image if URL, otherwise emoji */}
              {market.image.startsWith("http") ? (
                <img
                  src={market.image}
                  alt=""
                  className="h-6 w-6 rounded-lg shrink-0 object-cover"
                />
              ) : (
                <div className="h-6 w-6 rounded-lg bg-muted/50 flex items-center justify-center text-sm shrink-0">
                  {market.image}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-foreground line-clamp-2 leading-tight">
                  {market.name}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] mt-0.5">
                  <span className="text-foreground font-medium">
                    {market.percentage}%
                  </span>
                  {market.change !== 0 && (
                    <span
                      className={
                        market.change >= 0 ? "text-emerald-400" : "text-red-400"
                      }
                    >
                      {market.change >= 0 ? "+" : ""}
                      {market.change.toFixed(1)}%
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {market.volume} Vol.
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
