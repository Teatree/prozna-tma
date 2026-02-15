"use client";

import { useState, useEffect, useCallback } from "react";
import { useTrading } from "@/providers/TradingProvider";
import useMarkets, { type MarketsResult } from "@/hooks/useMarkets";
import { type CategoryId, DEFAULT_CATEGORY, getCategoryById } from "@/constants/categories";
import type { PolymarketMarket } from "@/types/polymarket-market";

import ErrorState from "@/components/shared/ErrorState";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import MarketCard from "@/components/Trading/Markets/MarketCard";
import CategoryTabs from "@/components/Trading/Markets/CategoryTabs";
import OrderPlacementModal from "@/components/Trading/OrderModal";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 10;

export default function HighVolumeMarkets() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryId>(DEFAULT_CATEGORY);
  const [selectedOutcome, setSelectedOutcome] = useState<{
    marketTitle: string;
    outcome: string;
    price: number;
    tokenId: string;
    negRisk: boolean;
  } | null>(null);

  // Pagination state
  const [offset, setOffset] = useState(0);
  const [allMarkets, setAllMarkets] = useState<PolymarketMarket[]>([]);
  const [hasMore, setHasMore] = useState(true);

  const { clobClient, isGeoblocked } = useTrading();

  const { data, isLoading, error, isFetching } = useMarkets({
    limit: PAGE_SIZE,
    offset,
    categoryId: activeCategory,
  });

  // Reset pagination when category changes
  useEffect(() => {
    setOffset(0);
    setAllMarkets([]);
    setHasMore(true);
  }, [activeCategory]);

  // Append new markets when data loads
  useEffect(() => {
    if (data?.markets) {
      if (offset === 0) {
        // First page - replace all markets
        setAllMarkets(data.markets);
      } else {
        // Subsequent pages - append new markets, avoiding duplicates
        setAllMarkets(prev => {
          const existingIds = new Set(prev.map(m => m.id));
          const newMarkets = data.markets.filter(m => !existingIds.has(m.id));
          return [...prev, ...newMarkets];
        });
      }
      setHasMore(data.hasMore);
    }
  }, [data, offset]);

  // Handle "Show More" click
  const handleShowMore = useCallback(() => {
    setOffset(prev => prev + PAGE_SIZE);
  }, []);

  const category = getCategoryById(activeCategory);
  const categoryLabel = category?.label || "Markets";

  // Show initial loading only when we have no markets yet
  const isInitialLoading = isLoading && allMarkets.length === 0;
  // Show loading more state when fetching additional pages
  const isLoadingMore = isFetching && allMarkets.length > 0 && offset > 0;

  const handleOutcomeClick = (
    marketTitle: string,
    outcome: string,
    price: number,
    tokenId: string,
    negRisk: boolean
  ) => {
    setSelectedOutcome({ marketTitle, outcome, price, tokenId, negRisk });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedOutcome(null);
  };

  const handleCategoryChange = (categoryId: CategoryId) => {
    setActiveCategory(categoryId);
    // Reset is handled by the useEffect
  };

  return (
    <>
      <div className="space-y-4">
        {/* Category Tabs */}
        <CategoryTabs
          activeCategory={activeCategory}
          onCategoryChange={handleCategoryChange}
        />

        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold">
            {categoryLabel} Markets {allMarkets.length > 0 ? `(${allMarkets.length}${data?.total ? `/${data.total}` : ""})` : ""}
          </h3>
          <p className="text-xs text-gray-400">Sorted by volume + liquidity</p>
        </div>

        {/* Initial Loading State */}
        {isInitialLoading && <LoadingState message={`Loading ${categoryLabel.toLowerCase()} markets...`} />}

        {/* Error State */}
        {error && !isLoading && (
          <ErrorState error={error} title="Error loading markets" />
        )}

        {/* Empty State */}
        {!isLoading && !error && allMarkets.length === 0 && (
          <EmptyState
            title="No Markets Available"
            message={`No active ${categoryLabel.toLowerCase()} markets found.`}
          />
        )}

        {/* Market Cards */}
        {!isInitialLoading && !error && allMarkets.length > 0 && (
          <div className="space-y-3">
            {allMarkets.map((market) => (
              <MarketCard
                key={market.id}
                market={market}
                disabled={isGeoblocked}
                onOutcomeClick={handleOutcomeClick}
              />
            ))}

            {/* Show More Button */}
            {hasMore && (
              <div className="flex justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={handleShowMore}
                  disabled={isLoadingMore}
                  className="w-full max-w-xs"
                >
                  {isLoadingMore ? "Loading..." : `Show More (+${PAGE_SIZE})`}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Order Placement Modal */}
      {selectedOutcome && (
        <OrderPlacementModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          marketTitle={selectedOutcome.marketTitle}
          outcome={selectedOutcome.outcome}
          currentPrice={selectedOutcome.price}
          tokenId={selectedOutcome.tokenId}
          negRisk={selectedOutcome.negRisk}
          clobClient={clobClient}
        />
      )}
    </>
  );
}
