"use client";

/**
 * MarketsList - New implementation based on v0 design
 * Connected to real Polymarket data via existing hooks
 */

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronUp } from "lucide-react";

import TradingViewMiniChart from "../TradingViewMiniChart";
import type { TimeRange } from "../TradingViewMiniChart";

import type { EventMarket } from "@/hooks/useEvent";
import type { PolymarketPosition } from "@/hooks/useUserPositions";
import type { PolymarketOrder } from "@/hooks/useActiveOrders";
import useOrderBookWS from "@/hooks/useOrderBookWS";
import useMarketPriceWS from "@/hooks/useMarketPriceWS";
import useMarketPrices from "@/hooks/useMarketPrices";
import type { PriceMap } from "@/hooks/useMarketPrices";
import Link from "next/link";
import useTradeHistory from "@/hooks/useTradeHistory";
import useMarketActivity from "@/hooks/useMarketActivity";
import useTopHolders from "@/hooks/useTopHolders";
import { cn } from "@/utils/classNames";

import type {
  UIMarket,
  SuperDrawer,
  SortOption,
  Position,
  OpenOrder,
} from "../types";
import {
  toUIMarket,
  groupMarketsIntoDrawers,
  sortMarkets,
  toUIPosition,
  toUIOpenOrder,
} from "../utils";

// Tabs for expanded market content
const marketTabsDesktop = [
  "Overview",
  "Positions",
  "Open Orders",
  "Trade History",
  "Activity",
  "Top Holders",
  "About",
];
const marketTabsMobile = [
  "Chart",
  "Order Book",
  "Positions",
  "Open Orders",
  "Trade History",
  "Activity",
  "Top Holders",
  "About",
];
const timeScales: TimeRange[] = ["1h", "6h", "1d", "1w", "1m", "max"];

// Market Item Component
interface MarketItemProps {
  market: UIMarket;
  isExpanded: boolean;
  isSelected: boolean;
  selectedOutcome: "yes" | "no";
  onToggle: () => void;
  onSelectYes: (priceCents: number) => void;
  onSelectNo: (priceCents: number) => void;
  positions?: Position[];
  openOrders?: OpenOrder[];
  onCancelOrder?: (order: OpenOrder) => void;
  onEditOrder?: (order: OpenOrder, market: UIMarket) => void;
  onCashOut?: (position: Position, market: UIMarket) => void;
  editingOrderId?: string | null;
  onExitEditMode?: () => void;
  isMobile?: boolean;
  walletAddress?: string;
  conditionId?: string;
  onSubmitOrder?: (params: {
    tokenId: string;
    side: "BUY" | "SELL";
    price: number;
    size: number;
    isMarketOrder: boolean;
  }) => Promise<{ success: boolean; orderId?: string; error?: string }>;
  onNotification?: (notification: { type: "success" | "error"; message: string }) => void;
  onOrderBookLevelClick?: (data: {
    market: UIMarket;
    action: "buy" | "sell";
    priceCents: number;
    size: number;
  }) => void;
  /** Polled batch prices for collapsed market live updates */
  polledPrices?: PriceMap;
  /** Current buy/sell action from TradingInterface — affects price display for selected market */
  tradingAction?: "buy" | "sell";
}

function MarketItem({
  market,
  isExpanded,
  isSelected,
  selectedOutcome,
  onToggle,
  onSelectYes,
  onSelectNo,
  positions = [],
  openOrders = [],
  onCancelOrder,
  onEditOrder,
  onCashOut,
  editingOrderId,
  onExitEditMode,
  isMobile = false,
  walletAddress,
  conditionId,
  onSubmitOrder,
  onNotification,
  onOrderBookLevelClick,
  polledPrices,
  tradingAction = "buy",
}: MarketItemProps) {
  const [activeTimeScale, setActiveTimeScale] = useState<TimeRange>("1d");
  const [activeTab, setActiveTab] = useState(isMobile ? "Chart" : "Overview");
  const marketTabs = isMobile ? marketTabsMobile : marketTabsDesktop;
  const [showOrderBook, setShowOrderBook] = useState(true);
  const [cashingOutPositionId, setCashingOutPositionId] = useState<string | null>(null);

  // Inline order editing state
  const [inlineEditingOrderId, setInlineEditingOrderId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState<string>("");
  const [editShares, setEditShares] = useState<string>("");
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Order book scroll state and refs
  const orderBookScrollRef = useRef<HTMLDivElement>(null);
  const [hasUserScrolledOrderBook, setHasUserScrolledOrderBook] = useState(false);
  const isAutoScrollingOrderBook = useRef(false);

  // Determine active token based on selected outcome (used for order book)
  const activeTokenId = selectedOutcome === "yes" ? market.yesTokenId : market.noTokenId;

  // Real-time price updates when expanded - always subscribe to Yes token
  // so button prices stay stable regardless of which outcome is selected
  const { price: livePrice, isConnected } = useMarketPriceWS({
    tokenId: market.yesTokenId,
    initialPrice: market.yesPrice / 100,
    enabled: isExpanded && !market.closed,
  });

  // Real-time order book when expanded - uses selected outcome's token
  const { orderBook } = useOrderBookWS(
    isExpanded && activeTokenId ? { tokenId: activeTokenId } : { tokenId: "" }
  );

  // Trade history for connected user
  const { data: tradeHistoryData, isLoading: isTradeHistoryLoading } = useTradeHistory({
    userAddress: walletAddress,
    conditionId: conditionId,
    yesTokenId: market.yesTokenId,
    noTokenId: market.noTokenId,
    enabled: isExpanded && !!walletAddress && !!conditionId,
  });

  // Market activity (all trades from all users)
  const { data: marketActivityData, isLoading: isMarketActivityLoading } = useMarketActivity({
    conditionId: conditionId,
    yesTokenId: market.yesTokenId,
    noTokenId: market.noTokenId,
    enabled: isExpanded && !!conditionId,
  });

  // Top holders for this market
  const { data: topHoldersData, isLoading: isTopHoldersLoading } = useTopHolders({
    conditionId: conditionId,
    yesTokenId: market.yesTokenId,
    noTokenId: market.noTokenId,
    limit: 20, // Polymarket API max is 20
    enabled: isExpanded && !!conditionId,
  });

  // Polled batch price for this market's Yes token (collapsed live updates)
  const polledPrice = polledPrices?.get(market.yesTokenId);

  // Use live price when available (preserve decimal precision)
  // Probability display uses mid price (market consensus)
  const displayYesProbability = isExpanded && isConnected
    ? livePrice.yesPrice * 100
    : polledPrice
      ? ((polledPrice.buy + polledPrice.sell) / 2) * 100
      : market.yesPrice;

  // Button prices match TradingInterface: bestAsk for buy, bestBid for sell
  const isSelling = isSelected && tradingAction === "sell";
  const displayYesPrice = isExpanded && isConnected
    ? (isSelling ? livePrice.bestBid : livePrice.bestAsk) * 100
    : polledPrice
      ? (isSelling ? polledPrice.buy : polledPrice.sell) * 100
      : market.yesPrice;
  const displayNoPrice = isExpanded && isConnected
    ? (1 - (isSelling ? livePrice.bestAsk : livePrice.bestBid)) * 100
    : polledPrice
      ? (1 - (isSelling ? polledPrice.sell : polledPrice.buy)) * 100
      : market.noPrice;

  // Helper to format price with decimal only when needed
  const formatPrice = (cents: number): string => {
    const rounded = Math.round(cents * 10) / 10;
    return Number.isInteger(rounded) ? `${Math.round(cents)}` : `${cents.toFixed(1)}`;
  };

  // Reset order book scroll state when market collapses, changes, or outcome changes
  useEffect(() => {
    if (!isExpanded) {
      setHasUserScrolledOrderBook(false);
    }
  }, [isExpanded]);

  // Reset order book scroll when selected outcome changes (to re-center for new token)
  useEffect(() => {
    setHasUserScrolledOrderBook(false);
  }, [selectedOutcome]);

  // Handle order book user scroll - prevent auto-center after manual interaction
  const handleOrderBookScroll = useCallback(() => {
    if (isAutoScrollingOrderBook.current) return;
    setHasUserScrolledOrderBook(true);
  }, []);

  // Reset scroll state when switching TO Order Book tab (so centering works each time)
  useEffect(() => {
    if (isMobile && activeTab === "Order Book") {
      setHasUserScrolledOrderBook(false);
    }
  }, [activeTab, isMobile]);

  // Auto-scroll order book to center the spread indicator (desktop and mobile)
  // For mobile, also trigger when activeTab changes to "Order Book"
  const isMobileOrderBookActive = isMobile && activeTab === "Order Book";
  useEffect(() => {
    // Skip if no ref or order book data
    if (!orderBookScrollRef.current || !orderBook) return;
    // For desktop: check showOrderBook; for mobile: check activeTab
    if (!isMobile && !showOrderBook) return;
    if (isMobile && activeTab !== "Order Book") return;
    if (hasUserScrolledOrderBook) return;

    const container = orderBookScrollRef.current;
    const ROW_HEIGHT = 20; // ~py-0.5 with text-[10px] ≈ 20px
    const SPREAD_HEIGHT = 24; // py-0.5 my-0.5 bg-muted/30 ≈ 24px
    const VISIBLE_HEIGHT = 200; // h-[200px]

    // Asks are reversed and placed at top, then spread, then bids
    const numAsks = (orderBook.asks || []).length;
    const spreadTop = numAsks * ROW_HEIGHT;
    const scrollPosition = spreadTop + (SPREAD_HEIGHT / 2) - (VISIBLE_HEIGHT / 2);

    // Mark auto-scrolling to prevent triggering user scroll detection
    isAutoScrollingOrderBook.current = true;
    container.scrollTop = Math.max(0, scrollPosition);
    requestAnimationFrame(() => {
      isAutoScrollingOrderBook.current = false;
    });
  }, [orderBook, showOrderBook, hasUserScrolledOrderBook, isMobile, activeTab]);

  // Filter positions and orders for this market
  const marketPositions = positions.filter((p) => p.marketId === market.id);
  const marketOrders = openOrders.filter(
    (o) => o.tokenId === market.yesTokenId || o.tokenId === market.noTokenId
  );

  // Start inline editing for an order
  const startInlineEdit = useCallback((order: OpenOrder) => {
    setInlineEditingOrderId(order.id);
    setEditPrice(order.limitPrice.toString());
    setEditShares((order.totalShares - order.filledShares).toString());
  }, []);

  // Cancel inline editing
  const cancelInlineEdit = useCallback(() => {
    setInlineEditingOrderId(null);
    setEditPrice("");
    setEditShares("");
  }, []);

  // Submit inline edit - cancel old order and create new one
  const submitInlineEdit = useCallback(async (order: OpenOrder) => {
    if (!onSubmitOrder || !onCancelOrder) return;

    const priceNum = parseFloat(editPrice);
    const sharesNum = parseFloat(editShares);

    if (isNaN(priceNum) || isNaN(sharesNum) || priceNum <= 0 || sharesNum <= 0) {
      onNotification?.({
        type: "error",
        message: "Invalid price or shares value",
      });
      return;
    }

    setIsSubmittingEdit(true);

    try {
      // Cancel the existing order first
      await onCancelOrder(order);

      // Submit the new order with updated values
      const result = await onSubmitOrder({
        tokenId: order.tokenId,
        side: order.type === "Buy" ? "BUY" : "SELL",
        price: priceNum / 100, // Convert cents to decimal
        size: sharesNum,
        isMarketOrder: false,
      });

      if (result.success) {
        onNotification?.({
          type: "success",
          message: `Order updated\n${order.order} · ${sharesNum.toFixed(1)} shares @ ${priceNum.toFixed(1)}¢`,
        });
        cancelInlineEdit();
      } else {
        onNotification?.({
          type: "error",
          message: result.error || "Failed to update order",
        });
      }
    } catch (err) {
      onNotification?.({
        type: "error",
        message: `Order update failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    } finally {
      setIsSubmittingEdit(false);
    }
  }, [editPrice, editShares, onSubmitOrder, onCancelOrder, onNotification, cancelInlineEdit]);

  // Calculate edit total
  const editTotal = useMemo(() => {
    const price = parseFloat(editPrice) || 0;
    const shares = parseFloat(editShares) || 0;
    return (price / 100) * shares;
  }, [editPrice, editShares]);

  return (
    <div
      className={`mx-2 my-1.5 rounded-lg border transition-all duration-300 ease-in-out ${
        isExpanded
          ? "bg-muted/20 border-border shadow-sm"
          : "border-border/80 hover:border-border hover:bg-muted/10"
      }`}
    >
      {/* Collapsed Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className="w-full flex flex-col px-3.5 py-3.5 transition-colors rounded-lg cursor-pointer"
      >
        {/* Desktop Layout */}
        {!isMobile && (
          <>
            <div className="w-full flex items-center justify-between">
              {/* Left: Market Image/Icon + Title + Volume */}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {/* Market Image/Icon */}
                {market.image ? (
                  <img
                    src={market.image}
                    alt=""
                    className="h-7 w-7 rounded-lg shrink-0 object-cover"
                  />
                ) : (
                  <div
                    className="h-7 w-7 rounded-lg flex items-center justify-center text-[9px] shrink-0"
                    style={{ backgroundColor: market.color + "30" }}
                  >
                    <div
                      className="w-3.5 h-3.5 rounded"
                      style={{ backgroundColor: market.color }}
                    />
                  </div>
                )}
                <div className="text-left min-w-0">
                  <div className="font-medium text-[17px] text-foreground">
                    {market.name}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                    <span>
                      Vol <span className="text-foreground font-medium">{market.volume}</span>
                    </span>
                    <span>
                      24h{" "}
                      <span className="text-foreground font-medium">{market.volume24h}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Probability + Buttons + Chevron */}
              <div className="flex items-center gap-4 shrink-0">
                {/* Probability Column - fixed width for alignment */}
                <div className="flex items-center justify-end gap-2 min-w-[100px]">
                  {isExpanded && isConnected && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"
                      title="Live"
                    />
                  )}
                  <span className="text-lg font-bold text-foreground">
                    {formatPrice(displayYesProbability)}%
                  </span>
                  {market.change !== 0 && (
                    <span
                      className={`text-sm font-medium ${
                        market.change >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {market.change >= 0 ? "+" : ""}
                      {market.change.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Yes/No Buttons */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCashingOutPositionId(null); // Cancel any cashout confirmation
                      onSelectYes(Math.round(displayYesPrice * 10) / 10);
                    }}
                    className={`min-w-[140px] px-4 h-14 text-sm font-medium rounded transition-all ${
                      isSelected && selectedOutcome === "yes"
                        ? "bg-emerald-600 text-white"
                        : "bg-emerald-600/20 text-emerald-400 border border-emerald-600/40 hover:bg-emerald-600/30"
                    }`}
                  >
                    {market.yesOutcome} {formatPrice(displayYesPrice)}¢
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCashingOutPositionId(null); // Cancel any cashout confirmation
                      onSelectNo(Math.round(displayNoPrice * 10) / 10);
                    }}
                    className={`min-w-[140px] px-4 h-14 text-sm font-medium rounded transition-all ${
                      isSelected && selectedOutcome === "no"
                        ? "bg-red-600 text-white"
                        : "bg-red-600/20 text-red-400 border border-red-600/40 hover:bg-red-600/30"
                    }`}
                  >
                    {market.noOutcome} {formatPrice(displayNoPrice)}¢
                  </button>
                </div>

                {/* Chevron Button */}
                <div
                  className={`w-8 h-8 flex justify-center items-center rounded-md border transition-all ${
                    isExpanded
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-muted/50 border-border hover:bg-muted hover:border-border/80 text-muted-foreground"
                  }`}
                >
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
              </div>
            </div>

            {/* Position and Open Orders indicators - Desktop */}
            {((market.positions && market.positions.length > 0) || (market.openOrders && market.openOrders > 0)) && (
              <div className="flex items-center gap-3 mt-1.5 ml-8">
                {market.positions?.map((pos, idx) => {
                  const isYes = pos.outcome === "Yes";
                  return (
                    <span
                      key={idx}
                      className={cn(
                        "text-xs px-1.5 py-0.5 rounded border",
                        isYes
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                          : "text-red-400 bg-red-500/10 border-red-500/30"
                      )}
                    >
                      <span className={isYes ? "text-emerald-300/80" : "text-red-300/80"}>Position:</span>{" "}
                      {isYes ? market.yesOutcome : market.noOutcome}{" "}
                      <span className="font-medium">{Number(pos.shares.toFixed(2)).toLocaleString()}</span> @{" "}
                      <span className="font-medium">{pos.avgPrice.toFixed(0)}¢</span>
                    </span>
                  );
                })}
                {market.openOrders && market.openOrders > 0 && (
                  <span className="text-xs text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                    <span className="text-amber-300/80">Orders:</span>{" "}
                    <span className="font-medium">{market.openOrders}</span>
                  </span>
                )}
              </div>
            )}
          </>
        )}

        {/* Mobile Layout */}
        {isMobile && (
          <>
            {/* Row 1: Image + Title/Vol + Probability + Chevron */}
            <div className="w-full flex items-center justify-between gap-2">
              {/* Left: Market Image/Icon */}
              {market.image ? (
                <img
                  src={market.image}
                  alt=""
                  className="h-6 w-6 rounded-lg shrink-0 object-cover"
                />
              ) : (
                <div
                  className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: market.color + "30" }}
                >
                  <div
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: market.color }}
                  />
                </div>
              )}

              {/* Center: Title + Volume info */}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm text-foreground leading-tight line-clamp-1">
                  {market.name}
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span>
                    Vol <span className="text-foreground font-medium">{market.volume}</span>
                  </span>
                  <span>
                    24h <span className="text-foreground font-medium">{market.volume24h}</span>
                  </span>
                </div>
              </div>

              {/* Right: Probability + Chevron */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1">
                  {isExpanded && isConnected && (
                    <span className="w-1 h-1 rounded-full bg-green-500 animate-pulse" title="Live" />
                  )}
                  <span className="text-base font-bold text-foreground">
                    {formatPrice(displayYesProbability)}%
                  </span>
                </div>
                <div
                  className={`w-6 h-6 flex justify-center items-center rounded border transition-all ${
                    isExpanded
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-muted/50 border-border text-muted-foreground"
                  }`}
                >
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Yes/No Buttons - Mobile */}
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCashingOutPositionId(null);
                  onSelectYes(Math.round(displayYesPrice * 10) / 10);
                }}
                className={`flex-1 px-3 py-2 text-xs font-medium rounded transition-all ${
                  isSelected && selectedOutcome === "yes"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-600/20 text-emerald-400 border border-emerald-600/40"
                }`}
              >
                {market.yesOutcome} {formatPrice(displayYesPrice)}¢
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCashingOutPositionId(null);
                  onSelectNo(Math.round(displayNoPrice * 10) / 10);
                }}
                className={`flex-1 px-3 py-2 text-xs font-medium rounded transition-all ${
                  isSelected && selectedOutcome === "no"
                    ? "bg-red-600 text-white"
                    : "bg-red-600/20 text-red-400 border border-red-600/40"
                }`}
              >
                {market.noOutcome} {formatPrice(displayNoPrice)}¢
              </button>
            </div>

            {/* Position and Open Orders indicators - Mobile */}
            {((market.positions && market.positions.length > 0) || (market.openOrders && market.openOrders > 0)) && (
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {market.positions?.map((pos, idx) => {
                  const isYes = pos.outcome === "Yes";
                  return (
                    <span
                      key={idx}
                      className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded border",
                        isYes
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                          : "text-red-400 bg-red-500/10 border-red-500/30"
                      )}
                    >
                      {isYes ? market.yesOutcome : market.noOutcome} {Number(pos.shares.toFixed(2)).toLocaleString()} @ {pos.avgPrice.toFixed(0)}¢
                    </span>
                  );
                })}
                {market.openOrders && market.openOrders > 0 && (
                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                    {market.openOrders} orders
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Expanded Content with Animation */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-in-out ${
          isExpanded ? "opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-3 pb-3">
          {/* Tabs - horizontally scrollable on mobile */}
          <div className={cn(
            "border-b border-border mb-3",
            isMobile ? "overflow-x-auto scrollbar-hidden" : ""
          )}>
            <div className={cn(
              "flex items-center",
              isMobile ? "gap-3 min-w-max" : "gap-5"
            )}>
              {marketTabs.map((tab) => {
                // Determine if tab has items (for indicator)
                const hasPositions = tab === "Positions" && marketPositions.length > 0;
                const hasOrders = tab === "Open Orders" && marketOrders.length > 0;
                const showIndicator = hasPositions || hasOrders;

                // Determine indicator color based on content
                let indicatorColor = "";
                if (hasPositions) {
                  // Check if any Yes positions exist for emerald, otherwise red
                  const hasYesPos = marketPositions.some(p => p.outcome === "Yes");
                  indicatorColor = hasYesPos ? "bg-emerald-400" : "bg-red-400";
                } else if (hasOrders) {
                  indicatorColor = "bg-amber-400";
                }

                return (
                  <button
                    key={tab}
                    onClick={() => {
                      setCashingOutPositionId(null); // Cancel any cashout confirmation
                      cancelInlineEdit(); // Cancel any inline edit
                      setActiveTab(tab);
                    }}
                    className={cn(
                      "pb-2 font-medium transition-colors relative whitespace-nowrap flex items-center gap-1.5",
                      isMobile ? "text-xs" : "text-sm",
                      activeTab === tab
                        ? "text-blue-400"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab}
                    {showIndicator && (
                      <span className={cn("w-1.5 h-1.5 rounded-full", indicatorColor)} />
                    )}
                    {activeTab === tab && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Content */}
          <div className="transition-all duration-200">
            {/* Overview/Chart Tab - Chart and Order Book (desktop shows both, mobile shows chart only) */}
            {(activeTab === "Overview" || activeTab === "Chart") && (
              <div className="flex flex-col gap-1">
                {/* Chart and Order Book row */}
                <div className={cn("flex gap-3", isMobile ? "h-[160px]" : "h-[175px]")}>
                  {/* Mini Chart using TradingView Lightweight Charts */}
                  <div className="relative flex-1 min-w-0 rounded overflow-hidden">
                    <TradingViewMiniChart
                      market={market}
                      height={isMobile ? 160 : 175}
                      timeRange={activeTimeScale}
                      className="w-full h-full"
                    />
                  </div>

                {/* Order Book with slide animation - Desktop only */}
                {!isMobile && (
                <div
                  className={`transition-all duration-300 ease-in-out shrink-0 overflow-hidden ${
                    showOrderBook ? "w-[180px] opacity-100" : "w-0 opacity-0"
                  }`}
                >
                  <div className="text-[10px] w-[180px] h-full flex flex-col">
                    {/* Header */}
                    <div className="grid grid-cols-3 text-muted-foreground font-medium px-1 pb-1 border-b border-border/50 shrink-0">
                      <span>PRICE</span>
                      <span className="text-center">SIZE</span>
                      <span className="text-right">TOTAL</span>
                    </div>

                    {/* Scrollable container - shows all bids/asks, auto-centers on spread */}
                    <div
                      ref={orderBookScrollRef}
                      onScroll={handleOrderBookScroll}
                      className="flex-1 overflow-y-auto scrollbar-dark"
                    >
                      {/* Asks (Red) - reversed so lowest price is at bottom near spread */}
                      {/* Clicking an ask = buy at that price */}
                      {[...(orderBook?.asks || [])].reverse().map((ask, i) => (
                        <button
                          key={`ask-${i}`}
                          onClick={() => onOrderBookLevelClick?.({
                            market,
                            action: "buy",
                            priceCents: Math.round(ask.price * 100 * 10) / 10,
                            size: ask.size,
                          })}
                          className="grid grid-cols-3 px-1 py-0.5 hover:bg-red-500/20 w-full text-left cursor-pointer transition-colors"
                        >
                          <span className="text-red-400">
                            {(ask.price * 100).toFixed(1)}¢
                          </span>
                          <span className="text-center text-foreground">
                            {ask.size >= 1000
                              ? `${(ask.size / 1000).toFixed(1)}K`
                              : ask.size.toFixed(0)}
                          </span>
                          <span className="text-right text-muted-foreground">
                            $
                            {ask.total >= 1000
                              ? `${(ask.total / 1000).toFixed(1)}K`
                              : ask.total.toFixed(0)}
                          </span>
                        </button>
                      ))}

                      {/* Spread */}
                      <div className="flex items-center justify-center gap-2 py-0.5 my-0.5 bg-muted/30 text-[9px]">
                        <span className="text-muted-foreground">
                          Spread:{" "}
                          <span className="text-foreground">
                            {((orderBook?.spread || 0) * 100).toFixed(1)}¢
                          </span>
                        </span>
                        <span className="text-muted-foreground">
                          Mid:{" "}
                          <span className="text-foreground">
                            {((orderBook?.midPrice || 0) * 100).toFixed(1)}¢
                          </span>
                        </span>
                      </div>

                      {/* Bids (Green) */}
                      {/* Clicking a bid = sell at that price */}
                      {(orderBook?.bids || []).map((bid, i) => (
                        <button
                          key={`bid-${i}`}
                          onClick={() => onOrderBookLevelClick?.({
                            market,
                            action: "sell",
                            priceCents: Math.round(bid.price * 100 * 10) / 10,
                            size: bid.size,
                          })}
                          className="grid grid-cols-3 px-1 py-0.5 hover:bg-emerald-500/20 w-full text-left cursor-pointer transition-colors"
                        >
                          <span className="text-emerald-400">
                            {(bid.price * 100).toFixed(1)}¢
                          </span>
                          <span className="text-center text-foreground">
                            {bid.size >= 1000
                              ? `${(bid.size / 1000).toFixed(1)}K`
                              : bid.size.toFixed(0)}
                          </span>
                          <span className="text-right text-muted-foreground">
                            $
                            {bid.total >= 1000
                              ? `${(bid.total / 1000).toFixed(1)}K`
                              : bid.total.toFixed(0)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                )}
              </div>

                {/* Time Scale Buttons and Order Book Toggle - Below chart, centered */}
                <div className="flex items-center justify-center gap-3 pt-1.5">
                  <div className="flex items-center gap-1 bg-muted/50 rounded-lg px-1 py-0.5">
                    {timeScales.map((scale) => (
                      <button
                        key={scale}
                        onClick={() => {
                          setCashingOutPositionId(null);
                          setActiveTimeScale(scale);
                        }}
                        className={`px-2.5 py-1 text-[11px] rounded-md transition-colors ${
                          activeTimeScale === scale
                            ? "bg-blue-600 text-white"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {scale}
                      </button>
                    ))}
                  </div>
                  {/* Order Book Toggle Switch - Desktop only */}
                  {!isMobile && (
                    <button
                      onClick={() => {
                        setCashingOutPositionId(null);
                        setShowOrderBook(!showOrderBook);
                      }}
                      className="flex items-center gap-1.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-md bg-muted/50"
                    >
                      <span>Order Book</span>
                      <div
                        className={`relative w-7 h-3.5 rounded-full transition-colors ${
                          showOrderBook ? "bg-amber-500" : "bg-muted"
                        }`}
                      >
                        <div
                          className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-transform ${
                            showOrderBook ? "translate-x-3.5" : "translate-x-0.5"
                          }`}
                        />
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Order Book Tab - Mobile only */}
            {activeTab === "Order Book" && isMobile && (
              <div className="h-[200px]">
                <div className="text-[10px] h-full flex flex-col">
                  {/* Header */}
                  <div className="grid grid-cols-3 text-muted-foreground font-medium px-1 pb-1 border-b border-border/50 shrink-0">
                    <span>PRICE</span>
                    <span className="text-center">SIZE</span>
                    <span className="text-right">TOTAL</span>
                  </div>

                  {/* Scrollable container - uses same ref as desktop for auto-center */}
                  <div
                    ref={orderBookScrollRef}
                    className="flex-1 overflow-y-auto scrollbar-dark"
                    onScroll={(e) => {
                      if (!isAutoScrollingOrderBook.current) {
                        setHasUserScrolledOrderBook(true);
                      }
                    }}
                  >
                    {/* Asks (Red) - reversed so lowest price is at bottom near spread */}
                    {/* Clicking an ask = buy at that price */}
                    {[...(orderBook?.asks || [])].reverse().map((ask, i) => (
                      <button
                        key={`ask-${i}`}
                        onClick={() => onOrderBookLevelClick?.({
                          market,
                          action: "buy",
                          priceCents: Math.round(ask.price * 100 * 10) / 10,
                          size: ask.size,
                        })}
                        className="grid grid-cols-3 px-1 py-0.5 hover:bg-red-500/20 w-full text-left cursor-pointer transition-colors"
                      >
                        <span className="text-red-400">
                          {(ask.price * 100).toFixed(1)}¢
                        </span>
                        <span className="text-center text-foreground">
                          {ask.size >= 1000
                            ? `${(ask.size / 1000).toFixed(1)}K`
                            : ask.size.toFixed(0)}
                        </span>
                        <span className="text-right text-muted-foreground">
                          $
                          {ask.total >= 1000
                            ? `${(ask.total / 1000).toFixed(1)}K`
                            : ask.total.toFixed(0)}
                        </span>
                      </button>
                    ))}

                    {/* Spread */}
                    <div className="flex items-center justify-center gap-2 py-1 my-0.5 bg-muted/30 text-[9px]">
                      <span className="text-muted-foreground">
                        Spread:{" "}
                        <span className="text-foreground">
                          {((orderBook?.spread || 0) * 100).toFixed(1)}¢
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        Mid:{" "}
                        <span className="text-foreground">
                          {((orderBook?.midPrice || 0) * 100).toFixed(1)}¢
                        </span>
                      </span>
                    </div>

                    {/* Bids (Green) */}
                    {/* Clicking a bid = sell at that price */}
                    {(orderBook?.bids || []).map((bid, i) => (
                      <button
                        key={`bid-${i}`}
                        onClick={() => onOrderBookLevelClick?.({
                          market,
                          action: "sell",
                          priceCents: Math.round(bid.price * 100 * 10) / 10,
                          size: bid.size,
                        })}
                        className="grid grid-cols-3 px-1 py-0.5 hover:bg-emerald-500/20 w-full text-left cursor-pointer transition-colors"
                      >
                        <span className="text-emerald-400">
                          {(bid.price * 100).toFixed(1)}¢
                        </span>
                        <span className="text-center text-foreground">
                          {bid.size >= 1000
                            ? `${(bid.size / 1000).toFixed(1)}K`
                            : bid.size.toFixed(0)}
                        </span>
                        <span className="text-right text-muted-foreground">
                          $
                          {bid.total >= 1000
                            ? `${(bid.total / 1000).toFixed(1)}K`
                            : bid.total.toFixed(0)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Positions Tab */}
            {activeTab === "Positions" && (
              <div className="h-[160px] flex flex-col">
                <div className={cn(
                  "grid grid-cols-5 text-muted-foreground px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background font-medium",
                  isMobile ? "text-[9px]" : "text-xs"
                )}>
                  <span>Position</span>
                  <span>Outcome</span>
                  <span>Avg Price</span>
                  <span>Value</span>
                  <span className="text-right">Action</span>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-dark">
                  {marketPositions.length > 0 ? (
                    marketPositions.map((pos) => {
                      const isCashingOut = cashingOutPositionId === pos.id;
                      const pnlAmount = pos.change;
                      const pnlPercent = pos.pnlPercent;
                      const pnlColor = pnlAmount > 0 ? "text-emerald-400" : pnlAmount < 0 ? "text-red-400" : "text-muted-foreground";

                      // Calculate if there's actual price slippage (execution price vs best bid)
                      // True slippage occurs when selling causes price impact
                      const sellPrice = pos.value / pos.shares;
                      const bestBid = orderBook?.bids?.[0]?.price || sellPrice;
                      // Slippage if execution price is >0.5% below best bid
                      const hasSlippage = bestBid > 0 && sellPrice < bestBid * 0.995;

                      return isCashingOut ? (
                        // Confirmation row
                        <div
                          key={pos.id}
                          className="bg-emerald-950/50 border border-emerald-700/50 rounded p-2 mt-1"
                        >
                          <div className="flex items-center justify-between">
                            <div className={cn("text-muted-foreground", isMobile ? "text-[12px]" : "text-sm")}>
                              {"Selling "}
                              <span className="font-semibold text-foreground">{pos.shares.toFixed(2)}</span>
                              {" "}
                              <span className={cn(
                                "font-semibold",
                                pos.outcome === "Yes" ? "text-emerald-400" : "text-red-400"
                              )}>
                                {pos.outcome === "Yes" ? market.yesOutcome : market.noOutcome}
                              </span>
                              {" Shares at "}
                              <span className={cn(
                                "font-semibold",
                                hasSlippage ? "text-amber-400" : "text-foreground"
                              )}>
                                {(pos.value / pos.shares * 100).toFixed(1)}¢
                              </span>
                            </div>
                            <div className="flex items-center gap-4">
                              <div className={cn("text-muted-foreground", isMobile ? "text-[12px]" : "text-sm")}>
                                {"You'll receive "}
                                <span className="font-semibold text-foreground">${pos.value.toFixed(2)}</span>
                                {" ("}
                                <span className={cn("font-semibold", pnlColor)}>
                                  {pnlAmount >= 0 ? "+" : "-"}${Math.abs(pnlAmount).toFixed(2)}
                                </span>
                                {")"}
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className={cn("h-7 px-3 border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded font-medium", isMobile ? "text-[12px]" : "text-xs")}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCashingOutPositionId(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  size="sm"
                                  className={cn("h-7 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium", isMobile ? "text-[12px]" : "text-xs")}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCashingOutPositionId(null);
                                    onCashOut?.(pos, market);
                                  }}
                                >
                                  Confirm
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Normal row
                        <div
                          key={pos.id}
                          className="bg-muted/20 rounded p-2 mt-1"
                        >
                          <div className={cn("text-muted-foreground mb-1 flex items-center gap-1", isMobile ? "text-[9px]" : "text-xs")}>
                            {pos.market}
                          </div>
                          <div className={cn("grid grid-cols-5 items-center", isMobile ? "text-[12px]" : "text-sm")}>
                            <div>
                              <div className="font-medium">
                                {pos.shares.toFixed(2)} shares
                              </div>
                              <div className={cn("text-muted-foreground", isMobile ? "text-[9px]" : "text-xs")}>
                                Invested ${pos.invested.toFixed(2)}
                              </div>
                            </div>
                            <span
                              className={cn(
                                "font-medium",
                                pos.outcome === "Yes"
                                  ? "text-emerald-400"
                                  : "text-red-400"
                              )}
                            >
                              {pos.outcome === "Yes" ? market.yesOutcome : market.noOutcome}
                            </span>
                            <span>{pos.avgPrice.toFixed(1)}¢</span>
                            <div>
                              <div className="text-foreground font-medium">
                                ${pos.value.toFixed(2)}
                              </div>
                              <div
                                className={cn(
                                  "font-medium",
                                  isMobile ? "text-[9px]" : "text-xs",
                                  pos.change >= 0 ? "text-emerald-400" : "text-red-400"
                                )}
                              >
                                {pos.change >= 0 ? "+" : ""}$
                                {pos.change.toFixed(2)}
                              </div>
                            </div>
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                className={cn("h-6 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium", isMobile ? "text-[12px]" : "text-xs")}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCashingOutPositionId(pos.id);
                                }}
                              >
                                Cash Out
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      No positions in this market
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Open Orders Tab */}
            {activeTab === "Open Orders" && (
              <div className="h-[160px] flex flex-col">
                <div className={cn(
                  "grid grid-cols-6 text-muted-foreground px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background font-medium gap-2",
                  isMobile ? "text-[9px]" : "text-xs"
                )}>
                  <span>Order</span>
                  <span>Side</span>
                  <span>Filled</span>
                  <span>Price</span>
                  <span>Value</span>
                  <span className="text-right">Actions</span>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-dark">
                  {marketOrders.length > 0 ? (
                    marketOrders.map((order) => {
                      const isEditing = inlineEditingOrderId === order.id;
                      const fillPercent = order.totalShares > 0
                        ? (order.filledShares / order.totalShares) * 100
                        : 0;

                      // Edit mode UI - inline editing
                      if (isEditing) {
                        return (
                          <div
                            key={order.id}
                            className="bg-muted/30 rounded-lg p-3 mt-1 mx-2 border border-border/50"
                          >
                            {/* Header row with type info */}
                            <div className="flex items-center gap-2 mb-3">
                              <span
                                className={cn(
                                  "font-semibold text-sm",
                                  order.type === "Buy" ? "text-emerald-400" : "text-red-400"
                                )}
                              >
                                {order.type}
                              </span>
                              <span
                                className={cn(
                                  "font-semibold text-sm",
                                  order.order === "Yes" ? "text-emerald-400" : "text-red-400"
                                )}
                              >
                                {order.order === "Yes" ? market.yesOutcome : market.noOutcome}
                              </span>
                            </div>

                            {/* Inline edit form */}
                            <div className="flex items-center gap-3">
                              {/* Price input */}
                              <div className="flex items-center gap-1.5 bg-background/50 border border-border/50 rounded px-2 py-1.5">
                                <span className={cn("text-muted-foreground", isMobile ? "text-[10px]" : "text-xs")}>Price</span>
                                <input
                                  type="number"
                                  value={editPrice}
                                  onChange={(e) => setEditPrice(e.target.value)}
                                  className={cn(
                                    "w-12 bg-transparent text-foreground font-medium text-right outline-none",
                                    isMobile ? "text-[12px]" : "text-sm"
                                  )}
                                  min="1"
                                  max="99"
                                  step="1"
                                  onClick={(e) => e.stopPropagation()}
                                />
                                <span className={cn("text-muted-foreground", isMobile ? "text-[10px]" : "text-xs")}>¢</span>
                              </div>

                              {/* Shares input */}
                              <div className="flex items-center gap-1.5 bg-background/50 border border-border/50 rounded px-2 py-1.5">
                                <span className={cn("text-muted-foreground", isMobile ? "text-[10px]" : "text-xs")}>Shares</span>
                                <input
                                  type="number"
                                  value={editShares}
                                  onChange={(e) => setEditShares(e.target.value)}
                                  className={cn(
                                    "w-14 bg-transparent text-foreground font-medium text-right outline-none",
                                    isMobile ? "text-[12px]" : "text-sm"
                                  )}
                                  min="1"
                                  step="1"
                                  onClick={(e) => e.stopPropagation()}
                                />
                              </div>

                              {/* Total display */}
                              <div className="flex items-center gap-1.5">
                                <span className={cn("text-muted-foreground", isMobile ? "text-[10px]" : "text-xs")}>Total</span>
                                <span className={cn("text-foreground font-medium", isMobile ? "text-[12px]" : "text-sm")}>
                                  ${editTotal.toFixed(2)}
                                </span>
                              </div>

                              {/* Confirm/Cancel buttons */}
                              <div className="flex items-center gap-1.5 ml-auto">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    submitInlineEdit(order);
                                  }}
                                  disabled={isSubmittingEdit}
                                  className="w-9 h-9 flex items-center justify-center rounded-lg border-2 border-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                                >
                                  {isSubmittingEdit ? (
                                    <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    cancelInlineEdit();
                                  }}
                                  disabled={isSubmittingEdit}
                                  className="w-9 h-9 flex items-center justify-center rounded-lg border-2 border-red-500 bg-red-500/10 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                                >
                                  <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Normal display mode
                      return (
                        <div
                          key={order.id}
                          className="bg-muted/20 rounded p-2 mt-1 mx-2"
                        >
                          <div className={cn("grid grid-cols-6 items-center gap-2", isMobile ? "text-[12px]" : "text-sm")}>
                            {/* Order (Yes/No) */}
                            <span
                              className={cn(
                                "font-medium",
                                order.order === "Yes"
                                  ? "text-emerald-400"
                                  : "text-red-400"
                              )}
                            >
                              {order.order === "Yes" ? market.yesOutcome : market.noOutcome}
                            </span>
                            {/* Type (Buy/Sell) */}
                            <span
                              className={cn(
                                "font-medium",
                                order.type === "Buy"
                                  ? "text-emerald-400"
                                  : "text-red-400"
                              )}
                            >
                              {order.type}
                            </span>
                            {/* Progress bar and shares */}
                            <div className="flex flex-col gap-0.5">
                              <div className={cn("flex items-center gap-1", isMobile ? "text-[9px]" : "text-xs")}>
                                <span className="text-foreground font-medium">{order.filledShares.toFixed(1)}</span>
                                <span className="text-muted-foreground">/</span>
                                <span className="text-muted-foreground">{order.totalShares.toFixed(1)}</span>
                              </div>
                              {/* Progress bar */}
                              <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    order.type === "Buy" ? "bg-emerald-500" : "bg-red-500"
                                  )}
                                  style={{ width: `${fillPercent}%` }}
                                />
                              </div>
                            </div>
                            {/* Limit Price */}
                            <span>{order.limitPrice.toFixed(1)}¢</span>
                            {/* Value */}
                            <span className="text-muted-foreground">${order.value.toFixed(2)}</span>
                            {/* Actions */}
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className={cn(
                                  "h-6 px-2 rounded font-medium transition-all bg-transparent",
                                  isMobile ? "text-[12px]" : "text-xs"
                                )}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startInlineEdit(order);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                className={cn(
                                  "h-6 px-2 rounded font-medium bg-red-600 hover:bg-red-500 text-white",
                                  isMobile ? "text-[12px]" : "text-xs"
                                )}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCancelOrder?.(order);
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      No open orders
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Trade History Tab */}
            {activeTab === "Trade History" && (
              <div className="h-[160px] flex flex-col">
                <div className={cn(
                  "grid grid-cols-5 text-muted-foreground px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background font-medium",
                  isMobile ? "text-[9px]" : "text-xs"
                )}>
                  <span>Type</span>
                  <span>Amount</span>
                  <span>Outcome</span>
                  <span>Price</span>
                  <span className="text-right">Time</span>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-dark">
                  {!walletAddress ? (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      Connect wallet to view your trades
                    </div>
                  ) : isTradeHistoryLoading ? (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      Loading trades...
                    </div>
                  ) : tradeHistoryData && tradeHistoryData.trades.length > 0 ? (
                    tradeHistoryData.trades.map((trade) => (
                      <div
                        key={trade.id}
                        className={cn("grid grid-cols-5 items-center px-2 py-1.5 border-b border-border/30 hover:bg-muted/20 transition-colors", isMobile ? "text-[12px]" : "text-sm")}
                      >
                        <span
                          className={cn(
                            "font-semibold",
                            trade.type === "buy" ? "text-green-500" : "text-red-500"
                          )}
                        >
                          {trade.type === "buy" ? "Buy" : "Sell"}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-foreground font-medium">
                            ${trade.amount.toFixed(2)}
                          </span>
                          <span className={cn("text-muted-foreground", isMobile ? "text-[9px]" : "text-[10px]")}>
                            {trade.shares.toLocaleString(undefined, { maximumFractionDigits: 2 })} shares
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-medium truncate",
                            trade.outcome === "yes" ? "text-green-500" : "text-red-500"
                          )}
                          title={trade.outcome === "yes" ? market.yesOutcome : market.noOutcome}
                        >
                          {trade.outcome === "yes" ? market.yesOutcome : market.noOutcome}
                        </span>
                        <span className="text-muted-foreground">
                          {(trade.price * 100).toFixed(1)}¢
                        </span>
                        <span className="text-right text-muted-foreground">
                          {trade.relativeTime}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      No trades found
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Activity Tab - All trades from all users */}
            {activeTab === "Activity" && (
              <div className="h-[160px] flex flex-col">
                <div className={cn(
                  "grid grid-cols-5 text-muted-foreground px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background font-medium",
                  isMobile ? "text-[9px]" : "text-xs"
                )}>
                  <span>Type</span>
                  <span>Amount</span>
                  <span>Trader</span>
                  <span>Outcome</span>
                  <span className="text-right">Time</span>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-dark">
                  {isMarketActivityLoading ? (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      Loading activity...
                    </div>
                  ) : marketActivityData && marketActivityData.trades.length > 0 ? (
                    marketActivityData.trades.map((trade) => (
                      <div
                        key={trade.id}
                        className={cn("grid grid-cols-5 items-center px-2 py-1.5 border-b border-border/30 hover:bg-muted/20 transition-colors", isMobile ? "text-[12px]" : "text-sm")}
                      >
                        <span
                          className={cn(
                            "font-semibold",
                            trade.type === "buy" ? "text-green-500" : "text-red-500"
                          )}
                        >
                          {trade.type === "buy" ? "Buy" : "Sell"}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-foreground font-medium">
                            ${trade.amount.toFixed(2)}
                          </span>
                          <span className={cn("text-muted-foreground", isMobile ? "text-[9px]" : "text-[10px]")}>
                            {trade.shares.toLocaleString(undefined, { maximumFractionDigits: 1 })} @ {(trade.price * 100).toFixed(1)}¢
                          </span>
                        </div>
                        <Link
                          href={trade.traderAddress ? `/profile/${trade.traderAddress}` : "#"}
                          className="text-foreground hover:text-primary hover:underline truncate max-w-[80px]"
                          title={trade.traderUsername || trade.traderAddress || "Unknown"}
                        >
                          {trade.traderUsername || (trade.traderAddress ? `${trade.traderAddress.slice(0, 6)}...${trade.traderAddress.slice(-4)}` : "Unknown")}
                        </Link>
                        <span
                          className={cn(
                            "font-medium truncate",
                            trade.outcome === "yes" ? "text-green-500" : "text-red-500"
                          )}
                          title={trade.outcome === "yes" ? market.yesOutcome : market.noOutcome}
                        >
                          {trade.outcome === "yes" ? market.yesOutcome : market.noOutcome}
                        </span>
                        <span className="text-right text-muted-foreground">
                          {trade.relativeTime}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className={cn("text-center text-muted-foreground py-8", isMobile ? "text-[12px]" : "text-sm")}>
                      No activity yet
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Top Holders Tab */}
            {activeTab === "Top Holders" && (
              <div className={cn("flex flex-col overflow-hidden", isMobile ? "h-[280px]" : "h-[200px]")}>
                {isTopHoldersLoading ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    <div className="w-4 h-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin mr-2" />
                    Loading top holders...
                  </div>
                ) : topHoldersData?.unavailable ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    Top holders data not available
                  </div>
                ) : (topHoldersData?.yes?.length === 0 && topHoldersData?.no?.length === 0) ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                    No holders found for this market
                  </div>
                ) : isMobile ? (
                  /* Mobile: Single column with 2 sections stacked vertically */
                  <div className="flex-1 overflow-y-auto scrollbar-dark">
                    {/* Yes Holders Section */}
                    <div className="mb-3">
                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background z-10">
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-green-500/20 text-green-400 border border-green-500/30">
                          {market.yesOutcome}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {topHoldersData?.yesCount || 0} holders
                        </span>
                      </div>
                      {/* Column Headers */}
                      <div className="grid grid-cols-[18px_18px_1fr_50px_38px_55px] gap-1 px-2 py-1.5 text-[9px] text-muted-foreground border-b border-border/50 sticky top-0 bg-background font-medium">
                        <span></span>
                        <span></span>
                        <span>Holder</span>
                        <span className="text-right">Shares</span>
                        <span className="text-right">Avg</span>
                        <span className="text-right">P&L</span>
                      </div>
                      {(topHoldersData?.yes || []).length === 0 ? (
                        <div className="text-center text-muted-foreground text-[11px] py-3">No {market.yesOutcome} holders</div>
                      ) : (
                        (topHoldersData?.yes || []).map((holder, idx) => (
                          <Link
                            key={holder.address || idx}
                            href={`/profile/${holder.address}`}
                            className="grid grid-cols-[18px_18px_1fr_50px_38px_55px] gap-1 px-2 py-1 text-[11px] hover:bg-muted/30 items-center"
                          >
                            <span className="text-muted-foreground text-[9px]">#{idx + 1}</span>
                            {holder.avatar ? (
                              <img src={holder.avatar} alt="" className="w-4 h-4 rounded-full object-cover" />
                            ) : (
                              <div className="w-4 h-4 rounded-full bg-gradient-to-br from-green-500 to-teal-500 flex items-center justify-center text-[7px] font-bold text-white">
                                {(holder.username || holder.address).charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="truncate text-foreground hover:text-primary">
                              {holder.username || `${holder.address.slice(0, 6)}...${holder.address.slice(-4)}`}
                            </span>
                            <span className="text-right text-foreground font-medium">
                              {holder.shares >= 1000000 ? `${(holder.shares / 1000000).toFixed(1)}M` : holder.shares >= 1000 ? `${(holder.shares / 1000).toFixed(1)}K` : Math.round(holder.shares).toLocaleString()}
                            </span>
                            <span className="text-right text-muted-foreground">
                              {holder.avgEntry > 0 ? `${(holder.avgEntry * 100).toFixed(0)}¢` : "-"}
                            </span>
                            <span className={`text-right font-medium ${holder.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                              {holder.pnl !== 0 ? (holder.pnl >= 0 ? "+" : "-") + "$" + (Math.abs(holder.pnl) >= 1000000 ? `${(Math.abs(holder.pnl) / 1000000).toFixed(1)}M` : Math.abs(holder.pnl) >= 1000 ? `${(Math.abs(holder.pnl) / 1000).toFixed(1)}K` : `${Math.abs(holder.pnl).toFixed(0)}`) : "-"}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                    {/* No Holders Section */}
                    <div>
                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-border/50 sticky top-0 bg-background z-10">
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-red-500/20 text-red-400 border border-red-500/30">
                          {market.noOutcome}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {topHoldersData?.noCount || 0} holders
                        </span>
                      </div>
                      {/* Column Headers */}
                      <div className="grid grid-cols-[18px_18px_1fr_50px_38px_55px] gap-1 px-2 py-1.5 text-[9px] text-muted-foreground border-b border-border/50 sticky top-0 bg-background font-medium">
                        <span></span>
                        <span></span>
                        <span>Holder</span>
                        <span className="text-right">Shares</span>
                        <span className="text-right">Avg</span>
                        <span className="text-right">P&L</span>
                      </div>
                      {(topHoldersData?.no || []).length === 0 ? (
                        <div className="text-center text-muted-foreground text-[11px] py-3">No {market.noOutcome} holders</div>
                      ) : (
                        (topHoldersData?.no || []).map((holder, idx) => (
                          <Link
                            key={holder.address || idx}
                            href={`/profile/${holder.address}`}
                            className="grid grid-cols-[18px_18px_1fr_50px_38px_55px] gap-1 px-2 py-1 text-[11px] hover:bg-muted/30 items-center"
                          >
                            <span className="text-muted-foreground text-[9px]">#{idx + 1}</span>
                            {holder.avatar ? (
                              <img src={holder.avatar} alt="" className="w-4 h-4 rounded-full object-cover" />
                            ) : (
                              <div className="w-4 h-4 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-[7px] font-bold text-white">
                                {(holder.username || holder.address).charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="truncate text-foreground hover:text-primary">
                              {holder.username || `${holder.address.slice(0, 6)}...${holder.address.slice(-4)}`}
                            </span>
                            <span className="text-right text-foreground font-medium">
                              {holder.shares >= 1000000 ? `${(holder.shares / 1000000).toFixed(1)}M` : holder.shares >= 1000 ? `${(holder.shares / 1000).toFixed(1)}K` : Math.round(holder.shares).toLocaleString()}
                            </span>
                            <span className="text-right text-muted-foreground">
                              {holder.avgEntry > 0 ? `${(holder.avgEntry * 100).toFixed(0)}¢` : "-"}
                            </span>
                            <span className={`text-right font-medium ${holder.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                              {holder.pnl !== 0 ? (holder.pnl >= 0 ? "+" : "-") + "$" + (Math.abs(holder.pnl) >= 1000000 ? `${(Math.abs(holder.pnl) / 1000000).toFixed(1)}M` : Math.abs(holder.pnl) >= 1000 ? `${(Math.abs(holder.pnl) / 1000).toFixed(1)}K` : `${Math.abs(holder.pnl).toFixed(0)}`) : "-"}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  /* Desktop: 2 columns side by side */
                  <div className="grid grid-cols-2 gap-3 h-full overflow-hidden">
                    {/* Yes Holders Column */}
                    <div className="flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between px-2 py-1 border-b border-border/50">
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-green-500/20 text-green-400 border border-green-500/30">
                          {market.yesOutcome}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {topHoldersData?.yesCount || 0} holders
                        </span>
                      </div>
                      {/* Column Headers */}
                      <div className="grid grid-cols-[18px_18px_1fr_55px_42px_60px] gap-1 px-2 py-1.5 text-xs text-muted-foreground border-b border-border/50 sticky top-0 bg-background font-medium">
                        <span></span>
                        <span></span>
                        <span>Holder</span>
                        <span className="text-right">Shares</span>
                        <span className="text-right">Avg</span>
                        <span className="text-right">P&L</span>
                      </div>
                      <div className="flex-1 overflow-y-auto scrollbar-dark">
                        {(topHoldersData?.yes || []).length === 0 ? (
                          <div className="text-center text-muted-foreground text-sm py-4">No {market.yesOutcome} holders</div>
                        ) : (
                          (topHoldersData?.yes || []).map((holder, idx) => (
                            <Link
                              key={holder.address || idx}
                              href={`/profile/${holder.address}`}
                              className="grid grid-cols-[18px_18px_1fr_55px_42px_60px] gap-1 px-2 py-1 text-[13px] hover:bg-muted/30 items-center"
                            >
                              <span className="text-muted-foreground text-[11px]">#{idx + 1}</span>
                              {holder.avatar ? (
                                <img src={holder.avatar} alt="" className="w-4 h-4 rounded-full object-cover" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-gradient-to-br from-green-500 to-teal-500 flex items-center justify-center text-[8px] font-bold text-white">
                                  {(holder.username || holder.address).charAt(0).toUpperCase()}
                                </div>
                              )}
                              <span className="truncate text-foreground hover:text-primary max-w-[100px]">
                                {holder.username || `${holder.address.slice(0, 6)}...${holder.address.slice(-4)}`}
                              </span>
                              <span className="text-right text-foreground font-medium">
                                {holder.shares >= 1000000 ? `${(holder.shares / 1000000).toFixed(1)}M` : holder.shares >= 1000 ? `${(holder.shares / 1000).toFixed(1)}K` : Math.round(holder.shares).toLocaleString()}
                              </span>
                              <span className="text-right text-muted-foreground">
                                {holder.avgEntry > 0 ? `${(holder.avgEntry * 100).toFixed(0)}¢` : "-"}
                              </span>
                              <span className={`text-right font-medium ${holder.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                                {holder.pnl !== 0 ? (holder.pnl >= 0 ? "+$" : "-$") + (Math.abs(holder.pnl) >= 1000000 ? `${(Math.abs(holder.pnl) / 1000000).toFixed(1)}M` : Math.abs(holder.pnl) >= 1000 ? `${(Math.abs(holder.pnl) / 1000).toFixed(1)}K` : `${Math.abs(holder.pnl).toFixed(0)}`) : "-"}
                              </span>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                    {/* No Holders Column */}
                    <div className="flex flex-col overflow-hidden">
                      <div className="flex items-center justify-between px-2 py-1 border-b border-border/50">
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-red-500/20 text-red-400 border border-red-500/30">
                          {market.noOutcome}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {topHoldersData?.noCount || 0} holders
                        </span>
                      </div>
                      {/* Column Headers */}
                      <div className="grid grid-cols-[18px_18px_1fr_55px_42px_60px] gap-1 px-2 py-1.5 text-xs text-muted-foreground border-b border-border/50 sticky top-0 bg-background font-medium">
                        <span></span>
                        <span></span>
                        <span>Holder</span>
                        <span className="text-right">Shares</span>
                        <span className="text-right">Avg</span>
                        <span className="text-right">P&L</span>
                      </div>
                      <div className="flex-1 overflow-y-auto scrollbar-dark">
                        {(topHoldersData?.no || []).length === 0 ? (
                          <div className="text-center text-muted-foreground text-sm py-4">No {market.noOutcome} holders</div>
                        ) : (
                          (topHoldersData?.no || []).map((holder, idx) => (
                            <Link
                              key={holder.address || idx}
                              href={`/profile/${holder.address}`}
                              className="grid grid-cols-[18px_18px_1fr_55px_42px_60px] gap-1 px-2 py-1 text-[13px] hover:bg-muted/30 items-center"
                            >
                              <span className="text-muted-foreground text-[11px]">#{idx + 1}</span>
                              {holder.avatar ? (
                                <img src={holder.avatar} alt="" className="w-4 h-4 rounded-full object-cover" />
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-[8px] font-bold text-white">
                                  {(holder.username || holder.address).charAt(0).toUpperCase()}
                                </div>
                              )}
                              <span className="truncate text-foreground hover:text-primary max-w-[100px]">
                                {holder.username || `${holder.address.slice(0, 6)}...${holder.address.slice(-4)}`}
                              </span>
                              <span className="text-right text-foreground font-medium">
                                {holder.shares >= 1000000 ? `${(holder.shares / 1000000).toFixed(1)}M` : holder.shares >= 1000 ? `${(holder.shares / 1000).toFixed(1)}K` : Math.round(holder.shares).toLocaleString()}
                              </span>
                              <span className="text-right text-muted-foreground">
                                {holder.avgEntry > 0 ? `${(holder.avgEntry * 100).toFixed(0)}¢` : "-"}
                              </span>
                              <span className={`text-right font-medium ${holder.pnl >= 0 ? "text-green-400" : "text-red-400"}`}>
                                {holder.pnl !== 0 ? (holder.pnl >= 0 ? "+$" : "-$") + (Math.abs(holder.pnl) >= 1000000 ? `${(Math.abs(holder.pnl) / 1000000).toFixed(1)}M` : Math.abs(holder.pnl) >= 1000 ? `${(Math.abs(holder.pnl) / 1000).toFixed(1)}K` : `${Math.abs(holder.pnl).toFixed(0)}`) : "-"}
                              </span>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* About Tab */}
            {activeTab === "About" && (
              <div className="py-2">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {market.description ||
                    "No information available for this market."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// SuperDrawer Component
interface SuperDrawerItemProps {
  drawer: SuperDrawer;
  isExpanded: boolean;
  onToggle: () => void;
  expandedMarketId: string | null;
  setExpandedMarketId: (id: string | null) => void;
  selectedMarketId?: string;
  selectedOutcome: "yes" | "no";
  onMarketSelect: (market: UIMarket, outcome: "yes" | "no", priceCents?: number) => void;
  positions?: Position[];
  openOrders?: OpenOrder[];
  onCancelOrder?: (order: OpenOrder) => void;
  onEditOrder?: (order: OpenOrder, market: UIMarket) => void;
  onCashOut?: (position: Position, market: UIMarket) => void;
  editingOrderId?: string | null;
  onExitEditMode?: () => void;
  isMobile?: boolean;
  walletAddress?: string;
  isSportsEvent?: boolean;
  onSubmitOrder?: (params: {
    tokenId: string;
    side: "BUY" | "SELL";
    price: number;
    size: number;
    isMarketOrder: boolean;
  }) => Promise<{ success: boolean; orderId?: string; error?: string }>;
  onNotification?: (notification: { type: "success" | "error"; message: string }) => void;
  onOrderBookLevelClick?: (data: {
    market: UIMarket;
    action: "buy" | "sell";
    priceCents: number;
    size: number;
  }) => void;
  /** Polled batch prices for collapsed market live updates */
  polledPrices?: PriceMap;
  /** Current buy/sell action from TradingInterface */
  tradingAction?: "buy" | "sell";
}

function SuperDrawerItem({
  drawer,
  isExpanded,
  onToggle,
  expandedMarketId,
  setExpandedMarketId,
  selectedMarketId,
  selectedOutcome,
  onMarketSelect,
  positions = [],
  openOrders = [],
  onCancelOrder,
  onEditOrder,
  onCashOut,
  editingOrderId,
  onExitEditMode,
  isMobile = false,
  walletAddress,
  isSportsEvent = false,
  onSubmitOrder,
  onNotification,
  onOrderBookLevelClick,
  polledPrices,
  tradingAction = "buy",
}: SuperDrawerItemProps) {
  // For sports/esports events, default sort is A-Z; otherwise volume
  const [drawerSortBy, setDrawerSortBy] = useState<SortOption>(isSportsEvent ? "az" : "volume");
  const [drawerSortDirection, setDrawerSortDirection] = useState<"asc" | "desc">(isSportsEvent ? "asc" : "desc");

  // Handle sort button click - toggle direction if same option
  const handleDrawerSort = (option: SortOption) => {
    if (drawerSortBy === option) {
      setDrawerSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setDrawerSortBy(option);
      setDrawerSortDirection("desc");
    }
  };

  // Calculate totals
  const totalVolume = drawer.markets.reduce((acc, m) => {
    const val = parseFloat(m.volume.replace(/[$MK]/g, ""));
    const multiplier = m.volume.includes("M")
      ? 1000000
      : m.volume.includes("K")
      ? 1000
      : 1;
    return acc + val * multiplier;
  }, 0);

  const total24hVolume = drawer.markets.reduce((acc, m) => {
    const val = parseFloat(m.volume24h.replace(/[$MK]/g, ""));
    const multiplier = m.volume24h.includes("M")
      ? 1000000
      : m.volume24h.includes("K")
      ? 1000
      : 1;
    return acc + val * multiplier;
  }, 0);

  const totalPositions = drawer.markets.reduce((acc, m) => {
    return acc + (m.position ? 1 : 0);
  }, 0);

  const totalOrders = drawer.markets.reduce((acc, m) => {
    return acc + (m.openOrders || 0);
  }, 0);

  const formatVolume = (val: number) => {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(2)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(1)}K`;
    return `$${val.toFixed(0)}`;
  };

  const sortedMarkets = sortMarkets(drawer.markets, drawerSortBy, drawerSortDirection);

  return (
    <div className="border-b border-border">
      {/* Superdrawer Header */}
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3 transition-colors ${
          isExpanded
            ? "bg-gradient-to-r from-muted/40 to-muted/20"
            : "hover:bg-muted/20"
        }`}
      >
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <div
              className={`h-5 w-5 rounded flex items-center justify-center transition-colors shrink-0 ${
                isExpanded ? "bg-blue-600" : "bg-muted"
              }`}
            >
              <span
                className={`text-[10px] font-bold leading-none ${
                  isExpanded ? "text-white" : "text-foreground"
                }`}
              >
                {drawer.markets.length}
              </span>
            </div>
            <span className="font-semibold text-sm text-foreground">
              {drawer.name}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground ml-[26px]">
              <span>
                Vol{" "}
                <span className="text-foreground font-medium">
                  {formatVolume(totalVolume)}
                </span>
              </span>
              <span>
                24h{" "}
                <span className="text-foreground font-medium">
                  {formatVolume(total24hVolume)}
                </span>
              </span>
            </div>
          </div>
        <div className="flex items-center gap-2">
          {totalPositions > 0 && (
            <span className="bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded text-xs font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              {totalPositions} pos
            </span>
          )}
          {totalOrders > 0 && (
            <span className="bg-amber-500/20 text-amber-400 px-2 py-1 rounded text-xs font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              {totalOrders} ord
            </span>
          )}
          <div
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
              isExpanded ? "bg-muted" : ""
            }`}
          >
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>
      </button>

      {/* Expanded Content */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-in-out ${
          isExpanded ? "opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-muted/5">
          {/* Drawer Sort Bar */}
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border/50 bg-muted/10">
            <span className="text-xs text-muted-foreground">Sort:</span>
            {isMobile ? (
              /* Mobile: Dropdown */
              <Select
                value={drawerSortBy}
                onValueChange={(value) => value && handleDrawerSort(value as SortOption)}
              >
                <SelectTrigger className="h-7 w-[120px] text-xs bg-muted/50 border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="volume">Volume {drawerSortBy === "volume" ? (drawerSortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                  <SelectItem value="24h">24h Vol {drawerSortBy === "24h" ? (drawerSortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                  <SelectItem value="probability">Probability {drawerSortBy === "probability" ? (drawerSortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                  <SelectItem value="az">A-Z {drawerSortBy === "az" ? (drawerSortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              /* Desktop: Buttons */
              [
                { key: "volume" as SortOption, label: "Volume" },
                { key: "24h" as SortOption, label: "24h Vol" },
                { key: "probability" as SortOption, label: "Probability" },
                { key: "az" as SortOption, label: "A-Z" },
              ].map((option) => (
                <button
                  key={option.key}
                  onClick={() => handleDrawerSort(option.key)}
                  className={`px-2.5 py-0.5 text-xs rounded transition-colors flex items-center gap-1 ${
                    drawerSortBy === option.key
                      ? "bg-blue-600 text-white font-medium"
                      : "text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted/60"
                  }`}
                >
                  {option.label}
                  {drawerSortBy === option.key && (
                    <span className="text-[10px]">{drawerSortDirection === "desc" ? "↓" : "↑"}</span>
                  )}
                </button>
              ))
            )}
          </div>

          {/* Markets inside drawer */}
          <div className="pl-4 pr-2 py-2">
            {sortedMarkets.map((market) => (
              <MarketItem
                key={market.id}
                market={market}
                isExpanded={expandedMarketId === market.id}
                isSelected={selectedMarketId === market.id}
                selectedOutcome={selectedOutcome}
                onToggle={() => {
                  const isExpanding = expandedMarketId !== market.id;
                  setExpandedMarketId(isExpanding ? market.id : null);
                  if (isExpanding) {
                    onMarketSelect(market, "yes");
                  }
                }}
                onSelectYes={(price) => onMarketSelect(market, "yes", price)}
                isMobile={isMobile}
                onSelectNo={(price) => onMarketSelect(market, "no", price)}
                positions={positions}
                openOrders={openOrders}
                onCancelOrder={onCancelOrder}
                onEditOrder={onEditOrder}
                onCashOut={onCashOut}
                editingOrderId={editingOrderId}
                onExitEditMode={onExitEditMode}
                walletAddress={walletAddress}
                conditionId={market.conditionId}
                onSubmitOrder={onSubmitOrder}
                onNotification={onNotification}
                onOrderBookLevelClick={onOrderBookLevelClick}
                polledPrices={polledPrices}
                tradingAction={tradingAction}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Main MarketsList Component
interface MarketsListProps {
  markets: EventMarket[];
  selectedMarketId?: string;
  selectedOutcome: "yes" | "no";
  onMarketSelect: (market: UIMarket, outcome: "yes" | "no", priceCents?: number) => void;
  isSportsEvent?: boolean;
  positions?: PolymarketPosition[];
  orders?: PolymarketOrder[];
  onCancelOrder?: (order: OpenOrder) => void;
  onEditOrder?: (order: OpenOrder, market: UIMarket) => void;
  onCashOut?: (position: Position, market: UIMarket) => void;
  editingOrderId?: string | null;
  onExitEditMode?: () => void;
  isMobile?: boolean;
  walletAddress?: string;
  onSubmitOrder?: (params: {
    tokenId: string;
    side: "BUY" | "SELL";
    price: number;
    size: number;
    isMarketOrder: boolean;
  }) => Promise<{ success: boolean; orderId?: string; error?: string }>;
  onNotification?: (notification: { type: "success" | "error"; message: string }) => void;
  onOrderBookLevelClick?: (data: {
    market: UIMarket;
    action: "buy" | "sell";
    priceCents: number;
    size: number;
  }) => void;
  /** Current buy/sell action from TradingInterface */
  tradingAction?: "buy" | "sell";
}

export default function MarketsList({
  markets,
  selectedMarketId,
  selectedOutcome,
  onMarketSelect,
  isSportsEvent = false,
  positions,
  orders,
  onCancelOrder,
  onEditOrder,
  onCashOut,
  editingOrderId,
  onExitEditMode,
  isMobile = false,
  walletAddress,
  onSubmitOrder,
  onNotification,
  onOrderBookLevelClick,
  tradingAction = "buy",
}: MarketsListProps) {
  const [expandedDrawerId, setExpandedDrawerId] = useState<string | null>(null);
  const [expandedMarketId, setExpandedMarketId] = useState<string | null>(null);
  const [hideResolved, setHideResolved] = useState(true);

  // Check if probabilities sum to ~100% (multi-outcome event like elections)
  // This determines the default sort order
  const isProbabilitySumEvent = useMemo(() => {
    if (markets.length < 2) return false;
    const sum = markets.reduce((acc, m) => {
      try {
        const prices = m.outcomePrices ? JSON.parse(m.outcomePrices) : [];
        // Use the first outcome (Yes) price as probability
        return acc + (parseFloat(prices[0]) || 0);
      } catch {
        return acc;
      }
    }, 0);
    // Check if sum is approximately 100% (within 5% tolerance)
    return sum >= 0.95 && sum <= 1.05;
  }, [markets]);

  // Default sort: probability for multi-outcome events, volume otherwise
  const [sortBy, setSortBy] = useState<SortOption>(() => isProbabilitySumEvent ? "probability" : "volume");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Handle sort button click - toggle direction if same option
  const handleSort = (option: SortOption) => {
    if (sortBy === option) {
      setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(option);
      setSortDirection("desc");
    }
  };

  // Convert API markets to UI markets
  const uiMarkets = useMemo(() => {
    return markets
      .filter((m) => {
        // If hideResolved is true, exclude closed markets
        if (hideResolved && m.closed) return false;
        // For non-closed markets, require positive liquidity
        // For closed markets (when hideResolved is false), allow them regardless of liquidity
        if (!m.closed && parseFloat(String(m.liquidity || 0)) <= 0) return false;
        return true;
      })
      .map((m, i) => toUIMarket(m, i, positions, orders));
  }, [markets, hideResolved, positions, orders]);

  // Collect all Yes token IDs for batched price polling (collapsed markets)
  const allYesTokenIds = useMemo(
    () => uiMarkets.filter((m) => !m.closed).map((m) => m.yesTokenId),
    [uiMarkets]
  );

  // Poll batch prices for all visible markets every 8 seconds
  const { prices: polledPrices } = useMarketPrices({
    tokenIds: allYesTokenIds,
    enabled: allYesTokenIds.length > 0,
  });

  // Convert positions and orders to UI types
  const uiPositions = useMemo(() => {
    if (!positions) return [];
    return positions
      .filter((p) => p.size > 0)
      .map((p) => {
        // Find market for this position
        const market = uiMarkets.find(
          (m) => m.yesTokenId === p.asset || m.noTokenId === p.asset
        );
        const outcome = market?.yesTokenId === p.asset ? "Yes" : "No";
        return toUIPosition(
          p,
          market?.name || "Unknown",
          market?.id || "",
          outcome as "Yes" | "No"
        );
      });
  }, [positions, uiMarkets]);

  const uiOpenOrders = useMemo(() => {
    if (!orders) return [];
    return orders.map((o) => {
      const market = uiMarkets.find(
        (m) => m.yesTokenId === o.asset_id || m.noTokenId === o.asset_id
      );
      const outcome = market?.yesTokenId === o.asset_id ? "Yes" : "No";
      return toUIOpenOrder(o, market?.name || "Unknown", outcome as "Yes" | "No");
    });
  }, [orders, uiMarkets]);

  // Group markets into super drawers for sports events
  const superDrawers = useMemo(() => {
    return groupMarketsIntoDrawers(uiMarkets, isSportsEvent);
  }, [uiMarkets, isSportsEvent]);

  // Sorted markets for flat list
  const sortedMarkets = useMemo(() => {
    return sortMarkets(uiMarkets, sortBy, sortDirection);
  }, [uiMarkets, sortBy, sortDirection]);

  // Auto-expand single market events
  useEffect(() => {
    // Only auto-expand if there's exactly 1 market and no superdrawers
    if (!superDrawers && sortedMarkets.length === 1 && !expandedMarketId) {
      const singleMarket = sortedMarkets[0];
      setExpandedMarketId(singleMarket.id);
      onMarketSelect(singleMarket, "yes");
    }
  }, [sortedMarkets, superDrawers, expandedMarketId, onMarketSelect]);

  // Auto-expand Moneyline drawer on sports/esports events
  useEffect(() => {
    // Only auto-expand if it's a sports event and we have super drawers
    if (isSportsEvent && superDrawers && superDrawers.length > 0 && expandedDrawerId === null) {
      // Find the Moneyline drawer by name (id is like "sd-0", name is "Moneyline")
      const moneylineDrawer = superDrawers.find((d) => d.name === "Moneyline");
      if (moneylineDrawer) {
        setExpandedDrawerId(moneylineDrawer.id);
      }
    }
  }, [isSportsEvent, superDrawers, expandedDrawerId]);

  const handleDrawerToggle = (drawerId: string) => {
    if (expandedDrawerId === drawerId) {
      setExpandedDrawerId(null);
      setExpandedMarketId(null);
    } else {
      setExpandedDrawerId(drawerId);
      // Don't auto-expand any market when opening a drawer
      // User must click on a market to expand it
      setExpandedMarketId(null);
      // Still select the first market for the Order Element on the right
      const drawer = superDrawers?.find((d) => d.id === drawerId);
      if (drawer && drawer.markets.length > 0) {
        const sortedDrawerMarkets = sortMarkets(drawer.markets, sortBy, sortDirection);
        const firstMarket = sortedDrawerMarkets[0];
        onMarketSelect(firstMarket, "yes");
      }
    }
  };

  const resolvedCount = markets.filter((m) => m.closed).length;

  return (
    <Card className="rounded-lg border-border">
      <CardContent className="p-0">
        {/* Main Sort Bar - Hide when superdrawers are present (they have their own sort) */}
        {!superDrawers && (
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sort:</span>
              {isMobile ? (
                /* Mobile: Dropdown */
                <Select
                  value={sortBy}
                  onValueChange={(value) => value && handleSort(value as SortOption)}
                >
                  <SelectTrigger className="h-7 w-[120px] text-xs bg-muted/50 border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="volume">Volume {sortBy === "volume" ? (sortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                    <SelectItem value="24h">24h Vol {sortBy === "24h" ? (sortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                    <SelectItem value="probability">Probability {sortBy === "probability" ? (sortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                    <SelectItem value="az">A-Z {sortBy === "az" ? (sortDirection === "desc" ? "↓" : "↑") : ""}</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                /* Desktop: Buttons */
                [
                  { key: "volume" as SortOption, label: "Volume" },
                  { key: "24h" as SortOption, label: "24h Vol" },
                  { key: "probability" as SortOption, label: "Probability" },
                  { key: "az" as SortOption, label: "A-Z" },
                ].map((option) => (
                  <button
                    key={option.key}
                    onClick={() => handleSort(option.key)}
                    className={`px-2.5 py-1 text-xs rounded transition-colors flex items-center gap-1 ${
                      sortBy === option.key
                        ? "bg-blue-600 text-white font-medium"
                        : "text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted"
                    }`}
                  >
                    {option.label}
                    {sortBy === option.key && (
                      <span className="text-[10px]">{sortDirection === "desc" ? "↓" : "↑"}</span>
                    )}
                  </button>
                ))
              )}
            </div>
            {resolvedCount > 0 && (
              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="hideResolved"
                  checked={hideResolved}
                  onCheckedChange={(checked) => setHideResolved(checked as boolean)}
                  className="h-3.5 w-3.5"
                />
                <label
                  htmlFor="hideResolved"
                  className="text-xs text-muted-foreground cursor-pointer"
                >
                  Hide Resolved ({resolvedCount})
                </label>
              </div>
            )}
          </div>
        )}

        {/* SuperDrawers or Flat List */}
        <div className="pb-4">
          {superDrawers ? (
            superDrawers.map((drawer) => (
              <SuperDrawerItem
                key={drawer.id}
                drawer={drawer}
                isExpanded={expandedDrawerId === drawer.id}
                onToggle={() => handleDrawerToggle(drawer.id)}
                expandedMarketId={expandedMarketId}
                setExpandedMarketId={setExpandedMarketId}
                selectedMarketId={selectedMarketId}
                selectedOutcome={selectedOutcome}
                onMarketSelect={onMarketSelect}
                positions={uiPositions}
                openOrders={uiOpenOrders}
                onCancelOrder={onCancelOrder}
                onEditOrder={onEditOrder}
                onCashOut={onCashOut}
                editingOrderId={editingOrderId}
                onExitEditMode={onExitEditMode}
                isMobile={isMobile}
                walletAddress={walletAddress}
                isSportsEvent={isSportsEvent}
                onSubmitOrder={onSubmitOrder}
                onNotification={onNotification}
                onOrderBookLevelClick={onOrderBookLevelClick}
                polledPrices={polledPrices}
                tradingAction={tradingAction}
              />
            ))
          ) : (
            <div className="py-2">
              {sortedMarkets.map((market) => (
                <MarketItem
                  key={market.id}
                  market={market}
                  isExpanded={expandedMarketId === market.id}
                  isSelected={selectedMarketId === market.id}
                  selectedOutcome={selectedOutcome}
                  onToggle={() => {
                    const isExpanding = expandedMarketId !== market.id;
                    setExpandedMarketId(isExpanding ? market.id : null);
                    if (isExpanding) {
                      onMarketSelect(market, "yes");
                    }
                  }}
                  onSelectYes={(price) => onMarketSelect(market, "yes", price)}
                  onSelectNo={(price) => onMarketSelect(market, "no", price)}
                  positions={uiPositions}
                  openOrders={uiOpenOrders}
                  onCancelOrder={onCancelOrder}
                  onEditOrder={onEditOrder}
                  onCashOut={onCashOut}
                  editingOrderId={editingOrderId}
                  onExitEditMode={onExitEditMode}
                  isMobile={isMobile}
                  walletAddress={walletAddress}
                  conditionId={market.conditionId}
                  onSubmitOrder={onSubmitOrder}
                  onNotification={onNotification}
                  onOrderBookLevelClick={onOrderBookLevelClick}
                  polledPrices={polledPrices}
                  tradingAction={tradingAction}
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export type { UIMarket };
