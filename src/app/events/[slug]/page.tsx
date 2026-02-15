"use client";

/**
 * EventPage - Main page for viewing and trading on a market event
 * Uses the new v0-based Dashboard component
 */

import { use } from "react";
import { useSearchParams } from "next/navigation";
import useEvent from "@/hooks/useEvent";
import Dashboard from "@/components/MarketPage/Dashboard";
import LoadingState from "@/components/shared/LoadingState";
import ErrorState from "@/components/shared/ErrorState";

export default function EventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const searchParams = useSearchParams();
  const preselectedMarketSlug = searchParams.get("market") || undefined;
  const preselectedOutcome = searchParams.get("outcome") || undefined;

  const { data: event, isLoading, error } = useEvent({ slug });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingState message="Loading event..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <ErrorState
          error={error || new Error("Event not found")}
          title="Failed to load event"
        />
      </div>
    );
  }

  return (
    <Dashboard
      event={event}
      preselectedMarketSlug={preselectedMarketSlug}
      preselectedOutcome={preselectedOutcome}
    />
  );
}
