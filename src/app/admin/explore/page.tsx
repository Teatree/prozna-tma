"use client";

import { Suspense, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { AuthGuard } from "@/components/Admin/AuthGuard";
import { AdminHeader } from "@/components/Admin/AdminHeader";
import { EventCard, EventFilters } from "@/components/Admin/Explore";
import { Button } from "@/components/ui/button";
import LoadingState from "@/components/shared/LoadingState";
import ErrorState from "@/components/shared/ErrorState";
import useEvents, { getTotalPages, type RangeFilters } from "@/hooks/useEvents";

// Parse range filters from URL
function parseRangeFilters(searchParams: URLSearchParams): RangeFilters {
  const getNum = (key: string) => {
    const val = searchParams.get(key);
    return val ? Number(val) : undefined;
  };
  return {
    liquidityMin: getNum("liquidity_min"),
    liquidityMax: getNum("liquidity_max"),
    volumeMin: getNum("volume_min"),
    volumeMax: getNum("volume_max"),
    startDateMin: searchParams.get("start_date_min") || undefined,
    startDateMax: searchParams.get("start_date_max") || undefined,
    endDateMin: searchParams.get("end_date_min") || undefined,
    endDateMax: searchParams.get("end_date_max") || undefined,
  };
}

// Convert range filters to URL params
function rangeFiltersToParams(
  filters: RangeFilters,
): Record<string, string | null> {
  return {
    liquidity_min:
      filters.liquidityMin !== undefined ? String(filters.liquidityMin) : null,
    liquidity_max:
      filters.liquidityMax !== undefined ? String(filters.liquidityMax) : null,
    volume_min:
      filters.volumeMin !== undefined ? String(filters.volumeMin) : null,
    volume_max:
      filters.volumeMax !== undefined ? String(filters.volumeMax) : null,
    start_date_min: filters.startDateMin || null,
    start_date_max: filters.startDateMax || null,
    end_date_min: filters.endDateMin || null,
    end_date_max: filters.endDateMax || null,
  };
}

// Inner component that uses useSearchParams
function ExploreEventsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read filter state from URL
  const rangeFilters = parseRangeFilters(searchParams);
  const search = searchParams.get("search") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);

  // Update URL with new params
  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === "") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      });

      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  // Fetch events
  const { data, isLoading, error } = useEvents({
    page,
    rangeFilters,
    search,
  });

  // Calculate pagination
  const totalPages = data?.pagination
    ? getTotalPages(data.pagination.totalResults)
    : 0;
  const hasMore = data?.pagination?.hasMore ?? false;

  const events = data?.data ?? [];

  const handleApplyFilters = useCallback(
    (filters: RangeFilters, newSearch: string) => {
      const rangeParams = rangeFiltersToParams(filters);
      updateParams({
        ...rangeParams,
        search: newSearch || null,
        page: null,
      });
    },
    [updateParams],
  );

  const handlePrevPage = useCallback(() => {
    const newPage = Math.max(1, page - 1);
    updateParams({ page: newPage === 1 ? null : String(newPage) });
  }, [page, updateParams]);

  const handleNextPage = useCallback(() => {
    updateParams({ page: String(page + 1) });
  }, [page, updateParams]);

  return (
    <main className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-8">Explore Events</h1>

      {/* Filters */}
      <EventFilters
        rangeFilters={rangeFilters}
        search={search}
        onApplyFilters={handleApplyFilters}
      />

      {/* Loading State */}
      {isLoading && <LoadingState message="Loading events..." />}

      {/* Error State */}
      {error && <ErrorState error={error} title="Failed to load events" />}

      {/* Events Grid */}
      {!isLoading && !error && events.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-center gap-4 py-4">
            <Button
              variant="outline"
              onClick={handlePrevPage}
              disabled={page === 1}
            >
              ← Prev
            </Button>

            <span className="text-sm text-muted-foreground min-w-[120px] text-center">
              Page {page} of {totalPages || "..."}
            </span>

            <Button
              variant="outline"
              onClick={handleNextPage}
              disabled={!hasMore}
            >
              Next →
            </Button>
          </div>
        </>
      )}

      {/* Empty State */}
      {!isLoading && !error && events.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground text-lg">
            {search ? "No events match your search." : "No events found."}
          </p>
        </div>
      )}
    </main>
  );
}

// Main page component with Suspense wrapper
export default function ExploreEventsPage() {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        <AdminHeader />
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <ExploreEventsContent />
        </Suspense>
      </div>
    </AuthGuard>
  );
}
