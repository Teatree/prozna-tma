"use client";

/**
 * Dashboard - Main layout component for the Market Page
 * Orchestrates state flow between components
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import TopNavBar from "@/components/TopNavBar";

import { useTrading } from "@/providers/TradingProvider";
import { useWallet } from "@/providers/WalletContext";
import useUserPositions from "@/hooks/useUserPositions";
import useActiveOrders from "@/hooks/useActiveOrders";
import useClobOrder from "@/hooks/useClobOrder";
import type { EventData, EventMarket } from "@/hooks/useEvent";
import type { GameStatus } from "../ShortcutDisplay";

import TradingViewChart from "../TradingViewChart";
import MarketsList, { type UIMarket } from "../MarketsList";
import type { TimeRange } from "../types";
import TradingInterface from "../TradingInterface";
import type { EditingOrder, PrefillLimitOrder } from "../TradingInterface";
import RelatedMarkets from "../RelatedMarkets";
import Notification, { type NotificationData } from "../Notification";
import ShortcutDisplay, {
  isShortcutEligible,
  getMoneylineMarket,
  marketToShortcutOutcomes,
  is3WayMoneylineWithSeparateMarkets,
  get3WayMoneylineMarkets,
  separateMarketsToShortcutOutcomes,
} from "../ShortcutDisplay";
import { toUIMarket, isEsportsVsEvent } from "../utils";
import type { OpenOrder, Position } from "../types";

/**
 * Event classification types for determining Overview chart visibility
 *
 * PRD-EV1: Event-type rendering rules (Section 5)
 */
type EventClassification =
  | "single-yes-no"     // Single market, binary yes/no → hide Overview
  | "single-outcomes"   // Single market, non-binary outcomes → show Overview
  | "multi-candidates"  // Multiple markets, probabilities sum ≈ 100% → show Overview
  | "multi-other";      // Multiple markets, probabilities don't sum to 100% → hide Overview

/**
 * Check if a market is binary yes/no
 */
function isBinaryYesNo(market: EventMarket): boolean {
  if (!market.outcomes) return true; // Default assumption for markets without explicit outcomes

  try {
    const outcomes = JSON.parse(market.outcomes) as string[];
    if (outcomes.length !== 2) return false;

    const normalized = outcomes.map(o => o.toLowerCase().trim());
    return (
      (normalized.includes("yes") && normalized.includes("no")) ||
      (normalized[0] === "yes" && normalized[1] === "no") ||
      (normalized[0] === "no" && normalized[1] === "yes")
    );
  } catch {
    return true; // If parsing fails, assume binary yes/no
  }
}

/**
 * Calculate sum of probabilities from market prices
 * Returns the sum as a percentage (0-100)
 * Only considers active (non-closed) markets
 */
function calculateProbabilitySum(markets: EventMarket[]): number {
  let sum = 0;

  for (const market of markets) {
    // Skip closed markets - they shouldn't contribute to probability sum
    if (market.closed) continue;
    if (!market.outcomePrices) continue;

    try {
      const prices = JSON.parse(market.outcomePrices) as string[];
      // For binary markets, just use the first price (Yes probability)
      // For multi-outcome markets, this would need different handling
      const yesPrice = parseFloat(prices[0]) || 0;
      sum += yesPrice * 100; // Convert to percentage
    } catch {
      continue;
    }
  }

  return sum;
}

/**
 * Classify an event to determine Overview chart visibility
 *
 * Rules (from PRD Section 5):
 * - Events with " - More Markets" in title → "multi-other" (aggregation events, hide Overview)
 * - Single market yes/no → "single-yes-no" (hide Overview)
 * - Single market with other outcomes → "single-outcomes" (show Overview)
 * - Multiple markets where probabilities sum ≈ 100% (±10%) → "multi-candidates" (show Overview)
 * - Multiple markets where probabilities don't sum to 100% → "multi-other" (hide Overview)
 */
function classifyEvent(markets: EventMarket[], eventTitle?: string): EventClassification {
  const TOLERANCE = 10; // ±10% tolerance for probability sum (more forgiving)

  // Check for " - More Markets" pattern in event title
  // These are aggregation events that shouldn't show the Overview chart
  if (eventTitle && eventTitle.includes(" - More Markets")) {
    return "multi-other";
  }

  if (!markets || markets.length === 0) {
    return "multi-other";
  }

  // Count active (non-closed) markets
  const activeMarkets = markets.filter(m => !m.closed);

  if (activeMarkets.length === 0) {
    return "multi-other";
  }

  if (activeMarkets.length === 1) {
    return isBinaryYesNo(activeMarkets[0]) ? "single-yes-no" : "single-outcomes";
  }

  // Multiple markets
  const probabilitySum = calculateProbabilitySum(markets);

  // Check if sum is close to 100% (within tolerance)
  if (probabilitySum >= 100 - TOLERANCE && probabilitySum <= 100 + TOLERANCE) {
    return "multi-candidates";
  }

  return "multi-other";
}

/**
 * Determine if Overview chart should be shown based on event classification
 */
function shouldShowOverview(classification: EventClassification): boolean {
  switch (classification) {
    case "single-yes-no":
      return false; // Hide for single binary yes/no markets
    case "single-outcomes":
      return true;  // Show for single markets with non-binary outcomes
    case "multi-candidates":
      return true;  // Show for candidate-style events (sum ≈ 100%)
    case "multi-other":
      return false; // Hide for multi-market events where sum ≠ 100%
    default:
      return true;
  }
}

/**
 * Parse game time from event description, interpreting times as ET (UTC-5).
 * Handles "scheduled for April 16, 2024, 7:30 PM ET" and
 * "scheduled for February 1 at 7:00PM ET" patterns.
 */
function parseGameTimeET(description: string): Date | null {
  // Normalize time string: ensure space before AM/PM (e.g. "7:00PM" → "7:00 PM")
  const normalize = (time: string) => time.replace(/(\d)(AM|PM)/i, "$1 $2");

  // Try "Month Day, Year, Time ET" pattern first
  const fullMatch = description.match(
    /scheduled for (\w+ \d+,?\s*\d{4}),?\s*(\d+:\d+\s*(?:AM|PM))\s*ET/i
  );
  if (fullMatch) {
    const dateStr = `${fullMatch[1]} ${normalize(fullMatch[2])}`;
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      // Date parsed as local time — shift to treat it as ET (UTC-5)
      // ET getTimezoneOffset = 300 (standard) or 240 (daylight)
      // Using standard ET (UTC-5 = 300 min offset)
      parsed.setMinutes(parsed.getMinutes() + (300 - parsed.getTimezoneOffset()));
      return parsed;
    }
  }

  // Try "Month Day at Time ET" pattern (no year)
  const shortMatch = description.match(
    /scheduled for (\w+ \d+) at (\d+:\d+\s*(?:AM|PM))\s*ET/i
  );
  if (shortMatch) {
    const year = new Date().getFullYear();
    const dateStr = `${shortMatch[1]}, ${year} ${normalize(shortMatch[2])}`;
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      parsed.setMinutes(parsed.getMinutes() + (300 - parsed.getTimezoneOffset()));
      return parsed;
    }
  }

  return null;
}

interface DashboardProps {
  event: EventData;
  preselectedMarketSlug?: string;
  preselectedOutcome?: string;
}

/** Mobile tab for Overview section when Shortcut is applicable */
type MobileOverviewTab = "overview" | "chart";

export default function Dashboard({ event, preselectedMarketSlug, preselectedOutcome }: DashboardProps) {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isHeaderExpanded, setIsHeaderExpanded] = useState(false); // Mobile header fold state
  const [selectedMarket, setSelectedMarket] = useState<UIMarket | null>(null);
  const [selectedOutcome, setSelectedOutcome] = useState<"yes" | "no">("yes");
  const [tradingAction, setTradingAction] = useState<"buy" | "sell">("buy");
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  // Mobile tab state for Overview section (only used when Shortcut is applicable)
  const [mobileOverviewTab, setMobileOverviewTab] = useState<MobileOverviewTab>("overview");
  // Time range state for the Overview chart (TradingView)
  const [chartTimeRange, setChartTimeRange] = useState<TimeRange>("1d");
  // Hovered chart values state (for ShortcutDisplay synchronization)
  const [chartHoveredValues, setChartHoveredValues] = useState<Map<string, number>>(new Map());
  const [isChartHovering, setIsChartHovering] = useState(false);

  // Mobile scroll state for bottom section header shrinking
  const [bottomScrollY, setBottomScrollY] = useState(0);
  const bottomScrollRef = useRef<HTMLDivElement>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [editingOrder, setEditingOrder] = useState<EditingOrder | null>(null);
  const [prefillLimitOrder, setPrefillLimitOrder] = useState<PrefillLimitOrder | null>(null);

  // Add notification helper
  const addNotification = useCallback((notification: Omit<NotificationData, "id">) => {
    const newNotification: NotificationData = {
      ...notification,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    };
    setNotifications((prev) => [...prev, newNotification]);
  }, []);

  // Handle chart hover values change (for ShortcutDisplay synchronization)
  const handleChartHoverChange = useCallback((data: { values: Map<string, number>; isHovering: boolean }) => {
    setChartHoveredValues(data.values);
    setIsChartHovering(data.isHovering);
  }, []);

  // Remove notification helper
  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Get trading context and wallet
  const { clobClient, safeAddress, endTradingSession } = useTrading();
  const { eoaAddress } = useWallet();

  // Order management hook
  const { cancelOrder, submitOrder } = useClobOrder(clobClient, safeAddress);

  // Get user positions and orders
  const { data: positions } = useUserPositions(safeAddress as string | undefined);
  const { data: orders } = useActiveOrders(
    clobClient,
    safeAddress as `0x${string}` | undefined
  );

  // Scroll effect removed - columns scroll independently now

  // Handle dark mode
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  // Mobile: Handle bottom scroll area scroll for header shrinking effect
  useEffect(() => {
    const scrollContainer = bottomScrollRef.current;
    if (!scrollContainer) return;

    const handleScroll = () => {
      setBottomScrollY(scrollContainer.scrollTop);
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  }, []);

  // Mobile: Handle keyboard visibility for shifting bottom scroll
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Use visualViewport API for keyboard detection (supported on iOS/Android)
    const handleResize = () => {
      if (window.visualViewport) {
        const viewportHeight = window.visualViewport.height;
        const windowHeight = window.innerHeight;
        const keyboardVisible = windowHeight - viewportHeight > 100;
        const newKeyboardHeight = keyboardVisible ? windowHeight - viewportHeight : 0;
        setKeyboardHeight(newKeyboardHeight);

        // When keyboard appears, scroll the focused input into view
        if (keyboardVisible && document.activeElement) {
          const activeElement = document.activeElement as HTMLElement;
          if (activeElement.tagName === "INPUT" || activeElement.tagName === "TEXTAREA") {
            setTimeout(() => {
              activeElement.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 100);
          }
        }
      }
    };

    // Also handle focus events to detect when keyboard should appear
    const handleFocusIn = () => {
      // Trigger resize check shortly after focus
      setTimeout(handleResize, 300);
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize);
      window.visualViewport.addEventListener("scroll", handleResize);
      document.addEventListener("focusin", handleFocusIn);
      return () => {
        window.visualViewport?.removeEventListener("resize", handleResize);
        window.visualViewport?.removeEventListener("scroll", handleResize);
        document.removeEventListener("focusin", handleFocusIn);
      };
    }
  }, []);

  // Convert markets to UI format
  const uiMarkets = useMemo(() => {
    if (!event.markets) return [];
    return event.markets.map((m, i) => toUIMarket(m, i, positions, orders, event.icon));
  }, [event.markets, positions, orders, event.icon]);

  // Determine resolved winner — when no active markets remain, find the winning outcome
  const resolvedWinner = useMemo(() => {
    if (!uiMarkets.length) return null;
    const hasActive = uiMarkets.some((m) => !m.closed);
    if (hasActive) return null;

    // All markets closed — find winner from moneyline (first market by convention)
    const ml = uiMarkets[0];
    // For 3+ outcome markets, find the outcome at 100%
    if (ml.allOutcomes?.length) {
      const winner = ml.allOutcomes.find((o) => o.price >= 95);
      if (winner) return winner.name;
    }
    // For 2-outcome markets
    if (ml.yesPrice >= 95) return ml.yesOutcome;
    if (ml.noPrice >= 95) return ml.noOutcome;
    return "Resolved";
  }, [uiMarkets]);

  // Set initial selected market (with optional preselection from query params)
  useEffect(() => {
    if (uiMarkets.length > 0 && !selectedMarket) {
      // Try preselection by market slug
      if (preselectedMarketSlug) {
        const match = uiMarkets.find((m) => m.slug === preselectedMarketSlug);
        if (match) {
          setSelectedMarket(match);
          // Preselect outcome if provided
          if (preselectedOutcome) {
            const lower = preselectedOutcome.toLowerCase();
            if (lower === "no" || lower === match.noOutcome?.toLowerCase()) {
              setSelectedOutcome("no");
            } else {
              setSelectedOutcome("yes");
            }
          }
          return;
        }
      }

      // Default: select highest volume active market
      const activeMarkets = uiMarkets.filter((m) => !m.closed);
      const sorted = [...activeMarkets].sort((a, b) => {
        const volA =
          parseFloat(a.volume.replace(/[$MK]/g, "")) *
          (a.volume.includes("M") ? 1000000 : a.volume.includes("K") ? 1000 : 1);
        const volB =
          parseFloat(b.volume.replace(/[$MK]/g, "")) *
          (b.volume.includes("M") ? 1000000 : b.volume.includes("K") ? 1000 : 1);
        return volB - volA;
      });
      if (sorted.length > 0) {
        setSelectedMarket(sorted[0]);
      }
    }
  }, [uiMarkets, selectedMarket, preselectedMarketSlug, preselectedOutcome]);

  // Check if this is a sports event (by tag or esports pattern detection)
  const isSportsEvent = useMemo(() => {
    // Check for sports/esports tag
    const hasTag = event.tags?.some(
      (tag) => tag.slug === "sports" || tag.slug === "esports"
    );
    if (hasTag) return true;

    // Also check for esports VS events by pattern (has "vs" + "Game/Map N" markets)
    return isEsportsVsEvent(uiMarkets);
  }, [event.tags, uiMarkets]);

  // Check if Shortcut display is applicable (Sports VS, Esports VS, Tennis VS)
  // Per SHORTCUT_IMPLEMENTATION.md Section 1.1
  const isShortcutApplicable = useMemo(() => {
    return isShortcutEligible(uiMarkets, isSportsEvent);
  }, [uiMarkets, isSportsEvent]);

  // Get the Moneyline market for Shortcut display
  const moneylineMarket = useMemo(() => {
    if (!isShortcutApplicable) return null;
    return getMoneylineMarket(uiMarkets);
  }, [isShortcutApplicable, uiMarkets]);

  // Check for 3-way separate markets (soccer style: Team1/Draw/Team2 as separate binary markets)
  const markets3Way = useMemo(() => {
    if (!isShortcutApplicable) return null;
    return get3WayMoneylineMarkets(uiMarkets);
  }, [isShortcutApplicable, uiMarkets]);

  // Get shortcut outcomes - prioritize 3-way separate markets over single moneyline
  const shortcutOutcomes = useMemo(() => {
    // If we have 3 separate markets (soccer style), use those
    if (markets3Way) {
      return separateMarketsToShortcutOutcomes(markets3Way);
    }
    // Otherwise use single moneyline market
    if (!moneylineMarket) return [];
    return marketToShortcutOutcomes(moneylineMarket);
  }, [markets3Way, moneylineMarket]);

  // Compute game status locally from market data (no external API dependency)
  const localGameStatus = useMemo((): { gameTime: string | null; status: GameStatus } | null => {
    if (!isShortcutApplicable || !isSportsEvent) return null;

    // 1. Parse game time from event description
    //    Pattern: "scheduled for April 16, 2024, 7:30 PM ET"
    //    or "scheduled for February 1 at 7:00PM ET"
    let gameTime: Date | null = null;
    if (event.description) {
      gameTime = parseGameTimeET(event.description);
    }

    // 2. Determine status from local market state
    //    Priority: closed → upcoming → live
    if (event.closed) {
      return { gameTime: gameTime?.toISOString() || null, status: "finished" };
    }

    // Check if moneyline market itself is closed
    const ml = moneylineMarket;
    if (ml?.closed) {
      return { gameTime: gameTime?.toISOString() || null, status: "finished" };
    }

    // Use end date to determine live vs upcoming
    // Rule: "Live" = end time reached AND market still active (pending resolution)
    if (event.endDate) {
      const endDate = new Date(event.endDate);
      if (!isNaN(endDate.getTime())) {
        const now = new Date();
        if (now >= endDate) {
          // End time reached, market still active → live (pending resolution)
          return { gameTime: gameTime?.toISOString() || null, status: "live" };
        }
        // End time not reached → show as upcoming with end time countdown
        return { gameTime: endDate.toISOString(), status: "upcoming" };
      }
    }

    // Fallback: no end date, use game start time
    if (gameTime) {
      const now = new Date();
      if (now < gameTime) {
        return { gameTime: gameTime.toISOString(), status: "upcoming" };
      }
      // Game time passed but no end date → assume live
      return { gameTime: gameTime.toISOString(), status: "live" };
    }

    // No game time or end date — event is active, assume live for sports
    return { gameTime: null, status: "live" };
  }, [isShortcutApplicable, isSportsEvent, event.description, event.closed, event.endDate, moneylineMarket]);

  // PRD-EV1: Classify event and determine if Overview should be shown
  const eventClassification = useMemo(() => {
    return classifyEvent(event.markets || [], event.title);
  }, [event.markets, event.title]);

  const showOverviewChart = useMemo(() => {
    // Sports events always show Overview (with Moneyline as 2 team lines)
    if (isSportsEvent) return true;
    return shouldShowOverview(eventClassification);
  }, [eventClassification, isSportsEvent]);

  // Markets to display in the Overview chart
  // For sports events with 3-way separate markets, pass all 3 markets
  // For sports events with single moneyline, pass just that market (2-3 outcomes)
  // For non-sports events, show all markets (up to 5)
  const overviewChartMarkets = useMemo(() => {
    if (isSportsEvent) {
      // If we have 3 separate moneyline markets (soccer style), pass all 3
      if (markets3Way) {
        return [markets3Way.team1, markets3Way.team2, markets3Way.draw];
      }
      // Otherwise, if we have a single moneyline market, pass just that
      if (moneylineMarket) {
        return [moneylineMarket];
      }
    }
    // For non-sports events, pass all markets
    return uiMarkets;
  }, [isSportsEvent, markets3Way, moneylineMarket, uiMarkets]);

  // Handle market selection from MarketsList
  const handleMarketSelect = (market: UIMarket, outcome: "yes" | "no", priceCents?: number) => {
    // Auto-exit edit mode when selecting a different market
    if (editingOrder) {
      setEditingOrder(null);
    }
    setSelectedMarket(market);
    setSelectedOutcome(outcome);

    // Set limit price to the displayed price from the button click
    if (priceCents != null && priceCents >= 1 && priceCents < 100) {
      setPrefillLimitOrder({ priceCents });
    }
  };

  // Handle order cancellation
  const handleCancelOrder = useCallback(async (order: OpenOrder) => {
    try {
      await cancelOrder(order.id);
      addNotification({
        type: "success",
        message: `Order cancelled successfully\n${order.marketName}\n${order.type} ${order.order} @ ${order.limitPrice.toFixed(1)}¢ · ${order.totalShares.toFixed(1)} shares`,
      });
    } catch (err) {
      addNotification({
        type: "error",
        message: `Failed to cancel order: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  }, [cancelOrder, addNotification]);

  // Handle order edit - sets up TradingInterface in edit mode
  const handleEditOrder = useCallback((order: OpenOrder, market: UIMarket) => {
    setSelectedMarket(market);
    setSelectedOutcome(order.order === "Yes" ? "yes" : "no");
    setEditingOrder({
      orderId: order.id,
      marketName: order.marketName,
      tokenId: order.tokenId,
      side: order.type === "Buy" ? "BUY" : "SELL",
      price: order.limitPrice / 100, // Convert cents to decimal
      size: order.totalShares - order.filledShares, // Remaining shares
      outcome: order.order,
    });
  }, []);

  // Handle exiting edit mode
  const handleExitEditMode = useCallback(() => {
    setEditingOrder(null);
  }, []);

  // Handle finishing edit (order update)
  const handleFinishEdit = useCallback(() => {
    setEditingOrder(null);
    addNotification({
      type: "success",
      message: "Order updated successfully",
    });
  }, [addNotification]);

  // Handle cash out (market sell of position)
  const handleCashOut = useCallback(async (position: Position, market: UIMarket) => {
    try {
      // Determine the token ID based on the position outcome
      const tokenId = position.outcome === "Yes" ? market.yesTokenId : market.noTokenId;

      // Perform a market sell order
      await submitOrder({
        tokenId,
        side: "SELL",
        size: position.shares,
        isMarketOrder: true,
      });

      addNotification({
        type: "success",
        message: `Position closed\n${market.name}\n${position.outcome} · ${position.shares.toFixed(1)} shares`,
      });
    } catch (err) {
      addNotification({
        type: "error",
        message: `Failed to cash out: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  }, [submitOrder, addNotification]);

  // Handle order book level click - prefills TradingInterface with limit order
  const handleOrderBookLevelClick = useCallback((data: {
    market: UIMarket;
    action: "buy" | "sell";
    priceCents: number;
    size: number;
  }) => {
    // Select the market if not already selected
    if (selectedMarket?.id !== data.market.id) {
      setSelectedMarket(data.market);
    }
    // Exit edit mode if active
    if (editingOrder) {
      setEditingOrder(null);
    }
    // Set the prefill for TradingInterface
    setPrefillLimitOrder({
      action: data.action,
      priceCents: data.priceCents,
      size: data.size,
    });
  }, [selectedMarket, editingOrder]);

  // Clear the prefill after it's consumed
  const handlePrefillConsumed = useCallback(() => {
    setPrefillLimitOrder(null);
  }, []);

  // Format large numbers with K/M suffixes
  const formatLargeNumber = (value: number): string => {
    if (value >= 1000000) {
      return `$${(value / 1000000).toFixed(2)}M`;
    } else if (value >= 1000) {
      return `$${(value / 1000).toFixed(1)}K`;
    }
    return `$${value.toFixed(0)}`;
  };

  // Market data for header
  const marketData = {
    title: event.title,
    volume: formatLargeNumber(parseFloat(String(event.volume || 0))),
    volume24h: formatLargeNumber(parseFloat(String(event.volume24hr || 0))),
    liquidity: formatLargeNumber(parseFloat(String(event.liquidity || 0))),
    startDate: event.startDate
      ? new Date(event.startDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
      : "N/A",
    endDate: event.endDate
      ? new Date(event.endDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
      : "N/A",
    timeRemaining: event.endDate ? calculateTimeRemaining(event.endDate) : "N/A",
  };

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <TopNavBar isDarkMode={isDarkMode} onToggleDarkMode={() => setIsDarkMode(!isDarkMode)} />

      {/* Desktop: Fixed header + side-by-side columns */}
      {/* Mobile: Two scroll areas - content and trading interface */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Desktop Market Header - Fixed */}
        <div className="hidden lg:block shrink-0 container mx-auto px-3 pt-3">
          <div className="bg-background border border-border rounded-lg px-4 py-3">
            <div className="flex items-start gap-3">
              {/* Icon + Title/Stats Column */}
              <div className="flex items-start gap-2">
                {event.icon && (
                  <img
                    src={event.icon}
                    alt=""
                    className="h-8 w-8 rounded-lg object-cover mt-0.5"
                  />
                )}
                <div className="flex flex-col gap-0.5">
                  <h1 className="font-semibold text-foreground text-[22px] leading-tight">
                    {marketData.title}
                  </h1>
                  {/* Stats - Underneath title */}
                  <div className="flex items-center gap-1.5 text-sm">
                    <span className="text-muted-foreground">Vol</span>
                    <span className="text-foreground font-medium">
                      {marketData.volume}
                    </span>
                    <span className="text-muted-foreground/40 mx-1">·</span>
                    <span className="text-muted-foreground">24h</span>
                    <span className="text-foreground font-medium">
                      {marketData.volume24h}
                    </span>
                    <span className="text-muted-foreground/40 mx-1">·</span>
                    <span className="text-muted-foreground">Liq</span>
                    <span className="text-foreground font-medium">
                      {marketData.liquidity}
                    </span>
                  </div>
                </div>
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Dates - Right aligned */}
              <div className="flex items-center gap-1.5 text-sm shrink-0">
                <span className="text-muted-foreground">Start</span>
                <span className="text-foreground">{marketData.startDate}</span>
                <span className="text-muted-foreground/40 mx-1">·</span>
                <span className="text-muted-foreground">End</span>
                <span className="text-foreground">{marketData.endDate}</span>
                <span className="text-amber-500 font-semibold ml-1">
                  ({marketData.timeRemaining})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop: Two columns side by side */}
        <div className="hidden lg:flex flex-1 min-h-0 container mx-auto px-3 pb-3 pt-3 gap-3">
          {/* Left Column - Chart and Markets List - scrollable */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-hidden">
            {/* Overview Section - conditional based on event classification (PRD-EV1) and Shortcut eligibility */}
            {showOverviewChart && overviewChartMarkets.length >= 1 && (
              <Card className="rounded-lg" data-event-classification={process.env.NODE_ENV === "development" ? eventClassification : undefined}>
                <CardContent className="p-4">
                  {/* Desktop: When Shortcut is applicable, show side-by-side layout */}
                  {isShortcutApplicable && shortcutOutcomes.length >= 2 ? (
                    <div className="flex gap-4">
                      {/* Chart - takes 70% of space, labels hidden (Shortcut shows this info) */}
                      <div className="flex-1 min-w-0">
                        <TradingViewChart
                          markets={overviewChartMarkets}
                          timeRange={chartTimeRange}
                          onTimeRangeChange={setChartTimeRange}
                          isSportsEvent={isSportsEvent}
                          hideLabels={true}
                          onHoverValuesChange={handleChartHoverChange}
                        />
                      </div>
                      {/* Shortcut Display - 30% of space, min 250px */}
                      <div className="w-[30%] min-w-[250px] shrink-0">
                        <ShortcutDisplay
                          outcomes={shortcutOutcomes}
                          marketImage={moneylineMarket?.image}
                          hoveredProbabilities={chartHoveredValues}
                          isHovering={isChartHovering}
                          eventSlug={event.slug}
                          eventDescription={event.description}
                          isClosed={event.closed}
                          gameTime={localGameStatus?.gameTime || undefined}
                          gameStatus={localGameStatus?.status}
                        />
                      </div>
                    </div>
                  ) : (
                    /* Standard chart view when Shortcut is not applicable */
                    <TradingViewChart
                      markets={overviewChartMarkets}
                      timeRange={chartTimeRange}
                      onTimeRangeChange={setChartTimeRange}
                      isSportsEvent={isSportsEvent}
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {/* Markets List */}
            <MarketsList
              markets={event.markets || []}
              selectedMarketId={selectedMarket?.id}
              selectedOutcome={selectedOutcome}
              tradingAction={tradingAction}
              onMarketSelect={handleMarketSelect}
              isSportsEvent={isSportsEvent}
              positions={positions}
              orders={orders}
              onCancelOrder={handleCancelOrder}
              onEditOrder={handleEditOrder}
              onCashOut={handleCashOut}
              editingOrderId={editingOrder?.orderId}
              onExitEditMode={handleExitEditMode}
              walletAddress={safeAddress}
              onSubmitOrder={submitOrder}
              onNotification={addNotification}
              onOrderBookLevelClick={handleOrderBookLevelClick}
            />
          </div>

          {/* Right Column - scrollable independently */}
          <div className="w-[350px] shrink-0 overflow-y-auto space-y-3 pl-1 scrollbar-hidden">
            <TradingInterface
              selectedMarket={selectedMarket}
              selectedOutcome={selectedOutcome}
              onOutcomeChange={setSelectedOutcome}
              editingOrder={editingOrder}
              onExitEditMode={handleExitEditMode}
              onFinishEdit={handleFinishEdit}
              onNotification={addNotification}
              prefillLimitOrder={prefillLimitOrder}
              onPrefillConsumed={handlePrefillConsumed}
              onActionChange={setTradingAction}
              resolvedWinner={resolvedWinner}
            />
            <RelatedMarkets
              currentEventSlug={event.slug || event.id}
              currentEventTitle={event.title}
              isSportsVsEvent={isSportsEvent}
              tags={event.tags}
            />
          </div>
        </div>

        {/* Mobile: Two separate scroll areas */}
        <div className="lg:hidden flex-1 flex flex-col min-h-0">
          {/* Mobile Top Section - Header, Chart, Markets List - scrollable */}
          <div className="flex-[3] overflow-y-auto scrollbar-hidden min-h-0 border-b border-border">
            {/* Mobile Market Header - Sticky at top of scroll view, collapsible */}
            <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm">
              <div className="container mx-auto px-2 pt-2">
                <button
                  onClick={() => setIsHeaderExpanded(!isHeaderExpanded)}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    {event.icon && (
                      <img
                        src={event.icon}
                        alt=""
                        className="h-6 w-6 rounded-lg shrink-0 object-cover"
                      />
                    )}
                    <h1 className="font-semibold text-foreground text-base leading-tight flex-1 line-clamp-2">
                      {marketData.title}
                    </h1>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${isHeaderExpanded ? 'rotate-180' : ''}`} />
                  </div>

                  {/* Expanded info section */}
                  {isHeaderExpanded && (
                    <div className="mt-2 pt-2 border-t border-border/50 space-y-1.5 text-[11px]">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground">Vol</span>
                          <span className="text-foreground font-medium">{marketData.volume}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground">24h</span>
                          <span className="text-foreground font-medium">{marketData.volume24h}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground">Liq</span>
                          <span className="text-foreground font-medium">{marketData.liquidity}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground">Start</span>
                          <span className="text-foreground">{marketData.startDate}</span>
                        </div>
                        <span className="text-muted-foreground/40">·</span>
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground">End</span>
                          <span className="text-foreground">{marketData.endDate}</span>
                        </div>
                        <span className="text-amber-500 font-medium">
                          ({marketData.timeRemaining})
                        </span>
                      </div>
                    </div>
                  )}
                </button>
              </div>
            </div>

            {/* Mobile Overview Section - Tabbed when Shortcut is applicable */}
            {showOverviewChart && overviewChartMarkets.length >= 1 && (
              <div className="container mx-auto px-2 pt-2">
                <Card className="rounded-lg">
                  <CardContent className="p-2">
                    {/* Mobile: When Shortcut is applicable, show tabbed interface */}
                    {isShortcutApplicable && shortcutOutcomes.length >= 2 ? (
                      <div>
                        {/* Tab Switcher */}
                        <div className="flex items-center gap-1 mb-3 bg-muted/30 rounded-lg p-1 w-fit">
                          <button
                            onClick={() => setMobileOverviewTab("overview")}
                            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${mobileOverviewTab === "overview"
                              ? "bg-blue-600 text-white"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                              }`}
                          >
                            Overview
                          </button>
                          <button
                            onClick={() => setMobileOverviewTab("chart")}
                            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${mobileOverviewTab === "chart"
                              ? "bg-blue-600 text-white"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                              }`}
                          >
                            Chart
                          </button>
                        </div>

                        {/* Tab Content */}
                        {mobileOverviewTab === "overview" ? (
                          /* Overview Tab: Show Shortcut only */
                          <ShortcutDisplay
                            outcomes={shortcutOutcomes}
                            marketImage={moneylineMarket?.image}
                            compact={true}
                            eventSlug={event.slug}
                            eventDescription={event.description}
                            isClosed={event.closed}
                            gameTime={localGameStatus?.gameTime || undefined}
                            gameStatus={localGameStatus?.status}
                          />
                        ) : (
                          /* Chart Tab: Show Chart with labels visible */
                          <TradingViewChart
                            markets={overviewChartMarkets}
                            timeRange={chartTimeRange}
                            onTimeRangeChange={setChartTimeRange}
                            isSportsEvent={isSportsEvent}
                            hideLabels={false}
                          />
                        )}
                      </div>
                    ) : (
                      /* Standard chart view when Shortcut is not applicable */
                      <TradingViewChart
                        markets={overviewChartMarkets}
                        timeRange={chartTimeRange}
                        onTimeRangeChange={setChartTimeRange}
                        isSportsEvent={isSportsEvent}
                      />
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Mobile Markets List */}
            <div className="container mx-auto px-2 pt-2 pb-2">
              <MarketsList
                markets={event.markets || []}
                selectedMarketId={selectedMarket?.id}
                selectedOutcome={selectedOutcome}
                tradingAction={tradingAction}
                onMarketSelect={handleMarketSelect}
                isSportsEvent={isSportsEvent}
                positions={positions}
                orders={orders}
                onCancelOrder={handleCancelOrder}
                onEditOrder={handleEditOrder}
                onCashOut={handleCashOut}
                editingOrderId={editingOrder?.orderId}
                onExitEditMode={handleExitEditMode}
                isMobile={true}
                walletAddress={safeAddress}
                onSubmitOrder={submitOrder}
                onNotification={addNotification}
                onOrderBookLevelClick={handleOrderBookLevelClick}
              />
            </div>
          </div>

          {/* Mobile Bottom Section - Trading Interface + Related Markets - scrollable */}
          <div
            ref={bottomScrollRef}
            className="flex-[2] overflow-y-auto scrollbar-hidden min-h-0 transition-all duration-200"
            style={{
              // When keyboard is visible, reduce height so content shifts up above keyboard
              maxHeight: keyboardHeight > 0 ? `calc(100% - ${keyboardHeight}px)` : undefined,
            }}
          >
            <div className="container mx-auto px-2 py-2 space-y-2">
              <TradingInterface
                selectedMarket={selectedMarket}
                selectedOutcome={selectedOutcome}
                onOutcomeChange={setSelectedOutcome}
                editingOrder={editingOrder}
                onExitEditMode={handleExitEditMode}
                onFinishEdit={handleFinishEdit}
                onNotification={addNotification}
                stickyHeader={true}
                scrollY={bottomScrollY}
                prefillLimitOrder={prefillLimitOrder}
                onPrefillConsumed={handlePrefillConsumed}
                onActionChange={setTradingAction}
                resolvedWinner={resolvedWinner}
              />
              <RelatedMarkets
                currentEventSlug={event.slug || event.id}
                currentEventTitle={event.title}
                isSportsVsEvent={isSportsEvent}
                tags={event.tags}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Notification Toasts */}
      <Notification
        notifications={notifications}
        onDismiss={removeNotification}
      />
    </div>
  );
}

// Helper function to calculate time remaining
function calculateTimeRemaining(endDate: string): string {
  const end = new Date(endDate).getTime();
  const now = Date.now();
  const diff = end - now;

  if (diff <= 0) return "Ended";

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  return `${hours}h`;
}
