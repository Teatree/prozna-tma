"use client";

/**
 * OrderBook Component
 * 
 * Displays the order book for a market outcome showing:
 * - Asks (sell orders) at the top in red
 * - Spread indicator in the middle
 * - Bids (buy orders) at the bottom in green
 * 
 * Features:
 * - Real-time updates via WebSocket
 * - Price aggregation to whole cents (23.1¢, 23.2¢ → 23¢)
 * - Depth visualization with background bars
 * - Formatted prices in cents, sizes in shares
 * 
 * @see https://docs.polymarket.com/developers/CLOB/websocket/market-channel
 */

import { useMemo, useRef, useEffect, useState, useCallback } from "react"; // test 3
import useOrderBookWS, { type ProcessedOrderBookLevel } from "@/hooks/useOrderBookWS";
import { cn } from "@/utils/classNames";

interface OrderBookProps {
  /** The CLOB token ID for the selected outcome */
  tokenId: string | undefined;
  /** Outcome name for display (e.g., "Yes", "No") */
  outcomeName?: string;
  /** Maximum number of levels to display per side (default: 4) */
  maxLevels?: number;
  /** Whether to hide the header (default: false) */
  hideHeader?: boolean;
}

/** Format price as cents with one decimal (e.g., 0.231 -> "23.1¢") */
function formatPrice(price: number): string {
  return `${(price * 100).toFixed(1)}¢`;
}

/** Format size compactly and rounded (e.g., 1234.56 -> "1.2K", 24.2 -> "24") */
function formatSize(size: number): string {
  if (size >= 1_000_000) {
    return `${(size / 1_000_000).toFixed(1)}M`;
  }
  if (size >= 1_000) {
    return `${(size / 1_000).toFixed(1)}K`;
  }
  return Math.round(size).toString();
}

/** Format total value (price * size) */
function formatTotal(price: number, size: number): string {
  const total = price * size;
  if (total >= 1_000_000) {
    return `$${(total / 1_000_000).toFixed(1)}M`;
  }
  if (total >= 1_000) {
    return `$${(total / 1_000).toFixed(1)}K`;
  }
  return `$${total.toFixed(0)}`;
}

/** Single order book row */
function OrderBookRow({
  level,
  side,
  maxTotal,
}: {
  level: ProcessedOrderBookLevel;
  side: "bid" | "ask";
  maxTotal: number;
}) {
  // Calculate depth bar width as percentage of max total
  const depthPercent = maxTotal > 0 ? (level.total / maxTotal) * 100 : 0;
  
  const isBid = side === "bid";
  const bgColor = isBid ? "bg-green-500/20" : "bg-red-500/20";
  const textColor = isBid ? "text-green-400" : "text-red-400";

  return (
    <div className="relative h-7 flex items-center text-xs font-mono">
      {/* Depth visualization bar */}
      <div
        className={cn("absolute inset-y-0 right-0 transition-all", bgColor)}
        style={{ width: `${depthPercent}%` }}
      />
      
      {/* Row content */}
      <div className="relative z-10 flex items-center w-full px-2 gap-2">
        {/* Price */}
        <span className={cn("w-16 text-right font-medium", textColor)}>
          {formatPrice(level.price)}
        </span>
        
        {/* Size */}
        <span className="w-16 text-right text-foreground/80">
          {formatSize(level.size)}
        </span>
        
        {/* Total */}
        <span className="flex-1 text-right text-foreground/60">
          {formatTotal(level.price, level.size)}
        </span>
      </div>
    </div>
  );
}

/** Spread indicator between asks and bids */
function SpreadIndicator({
  spread,
  midPrice,
}: {
  spread: number | null;
  midPrice: number | null;
}) {
  // Calculate spread in cents for color thresholds
  const spreadCents = spread !== null ? spread * 100 : 0;

  // Color based on spread size:
  // > 25¢: red-orange (text-orange-600 dark:text-orange-500)
  // > 5¢: orange (text-amber-500 dark:text-amber-400)
  // <= 5¢: normal orange (text-orange-400)
  const spreadColorClass = spreadCents > 25
    ? "text-orange-600 dark:text-orange-500"
    : spreadCents > 5
      ? "text-amber-500 dark:text-amber-400"
      : "text-orange-400";

  return (
    <div className="h-8 flex items-center justify-center gap-4 bg-muted/30 border-y border-border text-xs">
      {spread !== null && (
        <span className="text-foreground/60">
          Spread:{" "}
          <span className={cn(spreadColorClass, "font-bold")}>
            {(spread * 100).toFixed(1)}¢
          </span>
        </span>
      )}
      {midPrice !== null && (
        <span className="text-foreground/60">
          Mid:{" "}
          <span className="text-foreground font-medium">
            {formatPrice(midPrice)}
          </span>
        </span>
      )}
    </div>
  );
}

/** Loading spinner */
function LoadingSpinner() {
  return (
    <svg
      className="w-4 h-4 animate-spin text-primary"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export default function OrderBook({
  tokenId,
  outcomeName = "Outcome",
  maxLevels = 4,
  hideHeader = false,
}: OrderBookProps) {
  const { orderBook, isLoading, isConnected, error } = useOrderBookWS({
    tokenId,
    enabled: !!tokenId,
    maxLevels: 50, // Fetch more levels for aggregation, display will be limited
  });

  // Ref for unified scroll container
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  // Track whether user has manually scrolled (don't auto-center after user interaction)
  const [hasUserScrolled, setHasUserScrolled] = useState(false);
  const isAutoScrolling = useRef(false);

  // Constants for layout calculation
  const ROW_HEIGHT = 28; // h-7 = 1.75rem ≈ 28px
  const SPREAD_HEIGHT = 32; // h-8 = 2rem = 32px
  const VISIBLE_HEIGHT = maxLevels * 2 * ROW_HEIGHT + SPREAD_HEIGHT; // Total visible area

  // Reset user scroll state when tokenId changes (new market selected)
  useEffect(() => {
    setHasUserScrolled(false);
  }, [tokenId]);

  // Handle user scroll - mark that user has interacted
  const handleScroll = useCallback(() => {
    // Ignore scroll events triggered by our auto-scroll
    if (isAutoScrolling.current) return;
    setHasUserScrolled(true);
  }, []);

  // Auto-scroll to center the spread indicator (only on initial load)
  useEffect(() => {
    if (!scrollContainerRef.current || !orderBook) return;
    // Don't auto-scroll if user has manually scrolled
    if (hasUserScrolled) return;

    const container = scrollContainerRef.current;
    const numAsks = orderBook.asks.length;

    // Use actual container height for accurate centering (works on desktop and mobile)
    const containerHeight = container.clientHeight;

    // Calculate spread position: it's after all the asks
    const spreadTop = numAsks * ROW_HEIGHT;

    // Center of the spread indicator
    const spreadCenter = spreadTop + (SPREAD_HEIGHT / 2);

    // Scroll position to center the spread in the container
    const scrollPosition = spreadCenter - (containerHeight / 2);

    // Mark that we're auto-scrolling to avoid triggering hasUserScrolled
    isAutoScrolling.current = true;
    container.scrollTop = Math.max(0, scrollPosition);
    // Reset flag after a short delay to allow the scroll event to fire
    requestAnimationFrame(() => {
      isAutoScrolling.current = false;
    });
  }, [orderBook, hasUserScrolled, ROW_HEIGHT, SPREAD_HEIGHT]);

  // Calculate max totals for depth visualization (using all data for consistent bars)
  const { maxBidTotal, maxAskTotal } = useMemo(() => {
    if (!orderBook) return { maxBidTotal: 0, maxAskTotal: 0 };
    
    const maxBid = orderBook.bids.length > 0 
      ? orderBook.bids[orderBook.bids.length - 1].total 
      : 0;
    const maxAsk = orderBook.asks.length > 0 
      ? orderBook.asks[orderBook.asks.length - 1].total 
      : 0;
    
    // Use same max for both sides for consistent visualization
    const maxTotal = Math.max(maxBid, maxAsk);
    return { maxBidTotal: maxTotal, maxAskTotal: maxTotal };
  }, [orderBook]);

  // Reverse asks so lowest price is at bottom (closest to spread)
  const reversedAsks = useMemo(() => {
    if (!orderBook) return [];
    return [...orderBook.asks].reverse();
  }, [orderBook]);

  // No token selected
  if (!tokenId) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
        Select an outcome to view order book
      </div>
    );
  }

  // Initial loading state
  if (isLoading && !orderBook) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
        <LoadingSpinner />
        <span className="text-sm">Loading order book...</span>
      </div>
    );
  }

  // Error state
  if (error && !orderBook) {
    return (
      <div className="h-full flex items-center justify-center text-destructive text-sm">
        Failed to load order book
      </div>
    );
  }

  // No data
  if (!orderBook || (orderBook.bids.length === 0 && orderBook.asks.length === 0)) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
        No orders available
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Header - conditionally shown */}
      {!hideHeader && (
        <div className="flex items-center justify-between px-2 py-2 border-b border-border">
          <span className="text-sm font-medium text-foreground">
            {outcomeName} Order Book
          </span>
          <div className="flex items-center gap-2">
            {isConnected && (
              <span className="w-2 h-2 rounded-full bg-green-500" title="Live" />
            )}
          </div>
        </div>
      )}

      {/* Column headers */}
      <div className="flex items-center px-2 py-1.5 text-[10px] text-muted-foreground uppercase tracking-wide border-b border-border/50">
        <span className="w-16 text-right">Price</span>
        <span className="w-16 text-right">Size</span>
        <span className="flex-1 text-right">Total</span>
      </div>

      {/* Unified scrollable container for asks, spread, and bids */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="overflow-y-auto scrollbar-dark" 
        style={{ height: `${VISIBLE_HEIGHT}px` }}
      >
        {/* Asks (sell orders) - reversed so lowest price is at bottom near spread */}
        <div className="flex flex-col">
          {reversedAsks.map((level, idx) => (
            <OrderBookRow
              key={`ask-${idx}-${level.price}`}
              level={level}
              side="ask"
              maxTotal={maxAskTotal}
            />
          ))}
        </div>

        {/* Spread indicator */}
        <SpreadIndicator spread={orderBook.spread} midPrice={orderBook.midPrice} />

        {/* Bids (buy orders) */}
        <div className="flex flex-col">
          {orderBook.bids.map((level, idx) => (
            <OrderBookRow
              key={`bid-${idx}-${level.price}`}
              level={level}
              side="bid"
              maxTotal={maxBidTotal}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
