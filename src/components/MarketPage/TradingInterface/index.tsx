"use client";

/**
 * TradingInterface - Order entry component
 * Connected to real Polymarket CLOB for order submission
 */

import type React from "react";
import { useState, useMemo, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, CheckCircle2 } from "lucide-react";

import { useTrading } from "@/providers/TradingProvider";
import usePolygonBalances from "@/hooks/usePolygonBalances";
import useClobOrder from "@/hooks/useClobOrder";
import useTickSize from "@/hooks/useTickSize";
import useOrderBookWS, { type ProcessedOrderBookLevel } from "@/hooks/useOrderBookWS";
import useMarketPriceWS from "@/hooks/useMarketPriceWS";
import useUserPositions from "@/hooks/useUserPositions";
import { useWallet } from "@/providers/WalletContext";
import { cn } from "@/utils/classNames";
import { isValidDecimalInput } from "@/utils/validation";
import RulesModal from "../RulesModal";

import type { UIMarket } from "../types";

// Type for editing an existing order
export interface EditingOrder {
  orderId: string;
  marketName: string;
  tokenId: string;
  side: "BUY" | "SELL";
  price: number; // In decimal (0-1)
  size: number; // Remaining shares
  outcome: "Yes" | "No";
}

/**
 * Calculate the average fill price for a market BUY order
 */
function calculateMarketBuyFill(
  amountToSpend: number,
  asks: ProcessedOrderBookLevel[]
): {
  avgPrice: number;
  totalCost: number;
  sharesFilled: number;
  priceImpact: number;
  bestPrice: number;
} {
  if (amountToSpend <= 0 || asks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const validAsks = asks.filter((ask) => ask.price > 0 && ask.price <= 1 && ask.size > 0);
  if (validAsks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const bestPrice = validAsks[0].price;
  let remainingAmount = amountToSpend;
  let totalSharesFilled = 0;
  let totalCostSpent = 0;

  for (const ask of validAsks) {
    if (remainingAmount <= 0) break;

    const pricePerShare = ask.price;
    const sharesAvailable = ask.size;
    const costForThisLevel = sharesAvailable * pricePerShare;

    if (remainingAmount >= costForThisLevel) {
      totalSharesFilled += sharesAvailable;
      totalCostSpent += costForThisLevel;
      remainingAmount -= costForThisLevel;
    } else {
      const sharesToBuy = remainingAmount / pricePerShare;
      totalSharesFilled += sharesToBuy;
      totalCostSpent += remainingAmount;
      remainingAmount = 0;
    }
  }

  if (totalSharesFilled === 0) {
    return { avgPrice: bestPrice, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice };
  }

  const avgPrice = totalCostSpent / totalSharesFilled;
  const priceImpact = bestPrice > 0 ? ((avgPrice - bestPrice) / bestPrice) * 100 : 0;

  return {
    avgPrice: Math.min(avgPrice, 0.9999),
    totalCost: totalCostSpent,
    sharesFilled: totalSharesFilled,
    priceImpact: Math.max(0, priceImpact),
    bestPrice,
  };
}

/**
 * Calculate the cost to buy a specific number of shares (market order)
 */
function calculateMarketBuyByShares(
  sharesToBuy: number,
  asks: ProcessedOrderBookLevel[]
): {
  avgPrice: number;
  totalCost: number;
  sharesFilled: number;
  priceImpact: number;
  bestPrice: number;
} {
  if (sharesToBuy <= 0 || asks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const validAsks = asks.filter((ask) => ask.price > 0 && ask.price <= 1 && ask.size > 0);
  if (validAsks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const bestPrice = validAsks[0].price;
  let remainingShares = sharesToBuy;
  let totalSharesFilled = 0;
  let totalCostSpent = 0;

  for (const ask of validAsks) {
    if (remainingShares <= 0) break;

    const pricePerShare = ask.price;
    const sharesAvailable = ask.size;

    if (remainingShares >= sharesAvailable) {
      totalSharesFilled += sharesAvailable;
      totalCostSpent += sharesAvailable * pricePerShare;
      remainingShares -= sharesAvailable;
    } else {
      totalSharesFilled += remainingShares;
      totalCostSpent += remainingShares * pricePerShare;
      remainingShares = 0;
    }
  }

  if (totalSharesFilled === 0) {
    return { avgPrice: bestPrice, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice };
  }

  const avgPrice = totalCostSpent / totalSharesFilled;
  const priceImpact = bestPrice > 0 ? ((avgPrice - bestPrice) / bestPrice) * 100 : 0;

  return {
    avgPrice: Math.min(avgPrice, 0.9999),
    totalCost: totalCostSpent,
    sharesFilled: totalSharesFilled,
    priceImpact: Math.max(0, priceImpact),
    bestPrice,
  };
}

/**
 * Calculate the average fill price for a market SELL order
 */
function calculateMarketSellFill(
  sharesToSell: number,
  bids: ProcessedOrderBookLevel[]
): {
  avgPrice: number;
  totalProceeds: number;
  sharesFilled: number;
  priceImpact: number;
  bestPrice: number;
} {
  if (sharesToSell <= 0 || bids.length === 0) {
    return { avgPrice: 0, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const validBids = bids.filter((bid) => bid.price > 0 && bid.price <= 1 && bid.size > 0);
  if (validBids.length === 0) {
    return { avgPrice: 0, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const bestPrice = validBids[0].price;
  let remainingShares = sharesToSell;
  let totalSharesFilled = 0;
  let totalProceeds = 0;

  for (const bid of validBids) {
    if (remainingShares <= 0) break;

    const pricePerShare = bid.price;
    const sharesAvailable = bid.size;

    if (remainingShares >= sharesAvailable) {
      totalSharesFilled += sharesAvailable;
      totalProceeds += sharesAvailable * pricePerShare;
      remainingShares -= sharesAvailable;
    } else {
      totalSharesFilled += remainingShares;
      totalProceeds += remainingShares * pricePerShare;
      remainingShares = 0;
    }
  }

  if (totalSharesFilled === 0) {
    return { avgPrice: bestPrice, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice };
  }

  const avgPrice = totalProceeds / totalSharesFilled;
  const priceImpact = bestPrice > 0 ? ((bestPrice - avgPrice) / bestPrice) * 100 : 0;

  return {
    avgPrice,
    totalProceeds,
    sharesFilled: totalSharesFilled,
    priceImpact: Math.max(0, priceImpact),
    bestPrice,
  };
}

// Type for pre-filling a limit order from order book click or market selection
export interface PrefillLimitOrder {
  action?: "buy" | "sell";
  priceCents: number;
  size?: number;
}

interface TradingInterfaceProps {
  selectedMarket?: UIMarket | null;
  selectedOutcome?: "yes" | "no";
  onOutcomeChange?: (outcome: "yes" | "no") => void;
  editingOrder?: EditingOrder | null;
  onExitEditMode?: () => void;
  onFinishEdit?: () => void;
  onNotification?: (notification: { type: "success" | "error"; message: string }) => void;
  stickyHeader?: boolean;
  scrollY?: number;
  /** Pre-fill limit order from order book click. Set to null after consumed. */
  prefillLimitOrder?: PrefillLimitOrder | null;
  /** Called after prefill is consumed to clear it */
  onPrefillConsumed?: () => void;
  /** Called when buy/sell action changes */
  onActionChange?: (action: "buy" | "sell") => void;
  /** When set, shows resolved state with this outcome name as the winner */
  resolvedWinner?: string | null;
}

export default function TradingInterface({
  selectedMarket,
  selectedOutcome: initialOutcome = "yes",
  onOutcomeChange,
  editingOrder,
  onExitEditMode,
  onFinishEdit,
  onNotification,
  stickyHeader = false,
  scrollY = 0,
  prefillLimitOrder,
  onPrefillConsumed,
  onActionChange,
  resolvedWinner,
}: TradingInterfaceProps) {
  const [outcome, setOutcome] = useState<"yes" | "no">(initialOutcome);
  const [action, setAction] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [amount, setAmount] = useState("0");
  const [limitPriceCents, setLimitPriceCents] = useState("50"); // Store as cents (1-99)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  // Input mode: "shares" = enter number of shares, "amount" = enter dollar amount
  // For market buy: default is "amount" (spend $X), can swap to "shares" (buy X shares)
  // For limit buy: default is "shares" (buy X shares), can swap to "amount" (spend $X)
  const [inputMode, setInputMode] = useState<"shares" | "amount">("amount");

  // Notify parent when action changes
  useEffect(() => {
    onActionChange?.(action);
  }, [action, onActionChange]);

  // Edit mode state
  const isEditMode = !!editingOrder;

  // Get trading context and wallet
  const { clobClient, safeAddress, isTradingSessionComplete } = useTrading();
  const { authenticated } = useWallet();

  // Get user balance
  const { usdcBalance, isLoading: isBalanceLoading } = usePolygonBalances(
    safeAddress as `0x${string}` | undefined
  );

  // Get user positions for sell mode
  const { data: positions } = useUserPositions(safeAddress || undefined);

  // Get tick size for the market
  const tokenId = selectedMarket
    ? outcome === "yes"
      ? selectedMarket.yesTokenId
      : selectedMarket.noTokenId
    : null;
  const { tickSize } = useTickSize(tokenId);

  // Get order book for market orders
  const { orderBook } = useOrderBookWS({ tokenId: tokenId || "" });

  // Get live prices for Yes/No buttons (always use Yes token for consistent pricing)
  const { price: livePrice } = useMarketPriceWS({
    tokenId: selectedMarket?.yesTokenId,
    initialPrice: selectedMarket ? selectedMarket.yesPrice / 100 : 0.5,
    enabled: !!selectedMarket,
  });

  // Order submission hook
  const { submitOrder, cancelOrder } = useClobOrder(clobClient, safeAddress);

  // Update outcome when prop changes
  useEffect(() => {
    setOutcome(initialOutcome);
  }, [initialOutcome]);

  // Initialize form when entering edit mode
  useEffect(() => {
    if (editingOrder) {
      setAction(editingOrder.side === "BUY" ? "buy" : "sell");
      setOrderType("limit"); // Editing always uses limit orders
      // Format shares without decimals if whole number
      const shares = editingOrder.size;
      setAmount(Number.isInteger(shares) ? String(shares) : shares.toFixed(2));
      // Convert price to cents
      setLimitPriceCents(String(Math.round(editingOrder.price * 100)));
      setOutcome(editingOrder.outcome === "Yes" ? "yes" : "no");
    }
  }, [editingOrder]);

  // Handle prefill from order book click or market selection
  useEffect(() => {
    if (prefillLimitOrder) {
      if (prefillLimitOrder.action) setAction(prefillLimitOrder.action);
      setOrderType("limit");
      // Set price in cents (with one decimal precision)
      const priceCentsStr = Number.isInteger(prefillLimitOrder.priceCents)
        ? String(prefillLimitOrder.priceCents)
        : prefillLimitOrder.priceCents.toFixed(1);
      setLimitPriceCents(priceCentsStr);
      // Prevent the default-price effect from overriding this prefilled price
      if (selectedMarket) {
        lastMarketIdRef.current = `${selectedMarket.id}-${outcome}`;
      }
      // Set amount as shares only if size is provided (order book click)
      if (prefillLimitOrder.size != null) {
        setInputMode("shares");
        const shares = prefillLimitOrder.size;
        setAmount(Number.isInteger(shares) ? String(shares) : shares.toFixed(2));
      }
      // Clear the prefill
      onPrefillConsumed?.();
    }
  }, [prefillLimitOrder, onPrefillConsumed, selectedMarket, outcome]);

  // Reset inputMode when switching order types
  // Market orders default to "amount" ($), Limit orders default to "shares"
  useEffect(() => {
    setInputMode(orderType === "limit" ? "shares" : "amount");
  }, [orderType]);

  // Get current position for this outcome
  const currentPosition = useMemo(() => {
    if (!positions || !selectedMarket) return null;
    const pos = positions.find(
      (p) =>
        p.asset ===
        (outcome === "yes" ? selectedMarket.yesTokenId : selectedMarket.noTokenId)
    );
    return pos && pos.size > 0 ? pos : null;
  }, [positions, selectedMarket, outcome]);

  // Market display info
  const marketName = selectedMarket?.name || "Select a market";
  
  // Get outcome names (may not be Yes/No)
  const yesOutcomeName = selectedMarket?.yesOutcome || "Yes";
  const noOutcomeName = selectedMarket?.noOutcome || "No";
  const currentOutcomeName = outcome === "yes" ? yesOutcomeName : noOutcomeName;

  // Use order book best price when available, fallback to live WebSocket price
  const bestAskPrice =
    orderBook && orderBook.asks.length > 0 ? orderBook.asks[0].price : outcome === "yes" ? livePrice.bestAsk : (1 - livePrice.yesPrice);
  const bestBidPrice =
    orderBook && orderBook.bids.length > 0 ? orderBook.bids[0].price : outcome === "yes" ? livePrice.bestBid : (1 - livePrice.yesPrice);

  const displayPrice = action === "buy" ? bestAskPrice : bestBidPrice;

  // Track last market ID to only set limit price once per market selection
  const lastMarketIdRef = useRef<string | null>(null);

  // Set default limit price when market or outcome changes
  // Uses market data price (what's shown on buttons) to avoid WebSocket race conditions
  useEffect(() => {
    if (!selectedMarket || editingOrder) return;

    // Only set price once per market+outcome combination
    const key = `${selectedMarket.id}-${outcome}`;
    if (lastMarketIdRef.current !== key) {
      lastMarketIdRef.current = key;
      const priceInCents = outcome === "yes"
        ? selectedMarket.yesPrice
        : selectedMarket.noPrice;
      if (priceInCents >= 1 && priceInCents < 100) {
        setLimitPriceCents(String(priceInCents));
      }
    }
  }, [selectedMarket, outcome, editingOrder]);

  // Convert cents to decimal for calculations (now supports decimals like 67.3)
  const limitPriceDecimal = (parseFloat(limitPriceCents) || 0) / 100;

  // Helper to format dollars without trailing zeros
  const formatDollars = (value: number): string => {
    if (Number.isInteger(value)) {
      return `$${value}`;
    }
    // Remove trailing zeros from decimal portion
    const formatted = value.toFixed(2);
    if (formatted.endsWith('0') && formatted.includes('.')) {
      return `$${parseFloat(formatted)}`;
    }
    return `$${formatted}`;
  };

  // Helper to format shares without unnecessary decimals
  const formatShares = (value: number): string => {
    if (Number.isInteger(value)) {
      return String(value);
    }
    return value.toFixed(2);
  };

  // Helper to format price in cents (supports decimals like 67.3¢)
  const formatCents = (value: number): string => {
    const cents = value * 100;
    if (Number.isInteger(cents)) {
      return `${cents}¢`;
    }
    return `${cents.toFixed(1)}¢`;
  };

  // Calculate order details
  const calculations = useMemo(() => {
    const amountNum = parseFloat(amount) || 0;
    const limitPriceNum = limitPriceDecimal;

    if (action === "buy") {
      if (orderType === "market") {
        // Market order: inputMode determines if user entered $ amount or shares
        if (inputMode === "amount") {
          // User entered dollar amount to spend
          const fillResult = calculateMarketBuyFill(amountNum, orderBook?.asks || []);
          const price = fillResult.avgPrice || bestAskPrice;
          const shares = fillResult.sharesFilled || amountNum / price;
          const totalCost = fillResult.totalCost || amountNum;
          const potentialPayout = shares;
          const pnl = potentialPayout - totalCost;
          const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

          return {
            shares: formatShares(shares),
            sharesNum: shares,
            avgPrice: formatCents(price),
            totalCost: formatDollars(totalCost),
            totalCostNum: totalCost,
            potentialPayout: formatDollars(potentialPayout),
            pnl,
            pnlPercent,
            priceImpact: fillResult.priceImpact,
          };
        } else {
          // User entered number of shares to buy
          const fillResult = calculateMarketBuyByShares(amountNum, orderBook?.asks || []);
          const price = fillResult.avgPrice || bestAskPrice;
          const shares = fillResult.sharesFilled || amountNum;
          const totalCost = fillResult.totalCost || amountNum * price;
          const potentialPayout = shares;
          const pnl = potentialPayout - totalCost;
          const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

          return {
            shares: formatShares(shares),
            sharesNum: shares,
            avgPrice: formatCents(price),
            totalCost: formatDollars(totalCost),
            totalCostNum: totalCost,
            potentialPayout: formatDollars(potentialPayout),
            pnl,
            pnlPercent,
            priceImpact: fillResult.priceImpact,
          };
        }
      } else {
        // Limit order: inputMode determines if user entered shares or $ amount
        if (inputMode === "shares") {
          // User entered number of shares
          const shares = amountNum;
          const price = limitPriceNum;
          const totalCost = shares * price;
          const potentialPayout = shares;
          const pnl = potentialPayout - totalCost;
          const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

          return {
            shares: formatShares(shares),
            sharesNum: shares,
            avgPrice: formatCents(price),
            totalCost: formatDollars(totalCost),
            totalCostNum: totalCost,
            potentialPayout: formatDollars(potentialPayout),
            pnl,
            pnlPercent,
            priceImpact: 0,
          };
        } else {
          // User entered dollar amount to spend
          const totalCost = amountNum;
          const price = limitPriceNum;
          const shares = price > 0 ? totalCost / price : 0;
          const potentialPayout = shares;
          const pnl = potentialPayout - totalCost;
          const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

          return {
            shares: formatShares(shares),
            sharesNum: shares,
            avgPrice: formatCents(price),
            totalCost: formatDollars(totalCost),
            totalCostNum: totalCost,
            potentialPayout: formatDollars(potentialPayout),
            pnl,
            pnlPercent,
            priceImpact: 0,
          };
        }
      }
    } else {
      // Sell (always enters shares, no inputMode toggle)
      if (orderType === "market") {
        const fillResult = calculateMarketSellFill(amountNum, orderBook?.bids || []);
        const price = fillResult.avgPrice || bestBidPrice;
        const proceeds = fillResult.totalProceeds || amountNum * price;
        const avgCost = currentPosition
          ? currentPosition.avgPrice * amountNum
          : price * amountNum;
        const pnl = proceeds - avgCost;
        const pnlPercent = avgCost > 0 ? (pnl / avgCost) * 100 : 0;

        return {
          shares: formatShares(amountNum),
          sharesNum: amountNum,
          avgPrice: formatCents(price),
          totalCost: formatDollars(proceeds),
          totalCostNum: proceeds,
          potentialPayout: formatDollars(proceeds),
          pnl,
          pnlPercent,
          priceImpact: fillResult.priceImpact,
        };
      } else {
        // Limit sell
        const shares = amountNum;
        const price = limitPriceNum;
        const proceeds = shares * price;
        const avgCost = currentPosition
          ? currentPosition.avgPrice * shares
          : price * shares;
        const pnl = proceeds - avgCost;
        const pnlPercent = avgCost > 0 ? (pnl / avgCost) * 100 : 0;

        return {
          shares: formatShares(shares),
          sharesNum: shares,
          avgPrice: formatCents(price),
          totalCost: formatDollars(proceeds),
          totalCostNum: proceeds,
          potentialPayout: formatDollars(proceeds),
          pnl,
          pnlPercent,
          priceImpact: 0,
        };
      }
    }
  }, [
    amount,
    limitPriceDecimal,
    action,
    orderType,
    orderBook,
    bestAskPrice,
    bestBidPrice,
    currentPosition,
    inputMode,
  ]);

  /**
   * Total shares available in the order book at the current price or better.
   * Buy: sums ask levels at or below the limit price (or all asks for market orders).
   * Sell: sums bid levels at or above the limit price (or all bids for market orders).
   */
  const availableShares = useMemo(() => {
    if (!orderBook) return 0;

    if (action === "buy") {
      const asks = orderBook.asks || [];
      if (orderType === "market") {
        return asks.reduce((sum, a) => sum + a.size, 0);
      }
      return asks
        .filter((a) => a.price <= limitPriceDecimal)
        .reduce((sum, a) => sum + a.size, 0);
    } else {
      const bids = orderBook.bids || [];
      if (orderType === "market") {
        return bids.reduce((sum, b) => sum + b.size, 0);
      }
      return bids
        .filter((b) => b.price >= limitPriceDecimal)
        .reduce((sum, b) => sum + b.size, 0);
    }
  }, [orderBook, action, orderType, limitPriceDecimal]);

  const handleOutcomeChange = (newOutcome: "yes" | "no") => {
    setOutcome(newOutcome);
    onOutcomeChange?.(newOutcome);
  };

  const handleQuickAmount = (value: number) => {
    if (action === "sell") {
      // For sell, value is percentage of position — floor to avoid exceeding on-chain balance
      if (currentPosition) {
        const shareAmount = Math.floor((currentPosition.size * value) / 100 * 100) / 100;
        setAmount(Number.isInteger(shareAmount) ? String(shareAmount) : shareAmount.toFixed(2));
      }
    } else {
      // For buy (both market and limit), add to current amount (supports negative values)
      const currentAmount = parseFloat(amount || "0");
      const newAmount = Math.max(0, currentAmount + value); // Don't go below 0
      // Only show decimals if the result has them
      setAmount(Number.isInteger(newAmount) ? String(newAmount) : newAmount.toFixed(2));
    }
  };

  const handleMax = () => {
    if (action === "sell" && currentPosition) {
      // Floor to 2 decimals to avoid exceeding on-chain balance
      const shares = Math.floor(currentPosition.size * 100) / 100;
      setAmount(Number.isInteger(shares) ? String(shares) : shares.toFixed(2));
    } else if (action === "buy") {
      if (inputMode === "amount") {
        // User is entering dollar amount - use full balance
        setAmount(usdcBalance.toFixed(2));
      } else {
        // User is entering shares - calculate max shares based on balance and price
        const price = orderType === "limit" ? limitPriceDecimal : bestAskPrice;
        if (price > 0) {
          const maxShares = Math.floor(usdcBalance / price);
          setAmount(String(maxShares));
        }
      }
    }
  };

  const handleSubmit = async () => {
    if (!selectedMarket || !tokenId || !clobClient || !safeAddress) {
      setError("Trading not ready. Please connect wallet and select a market.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const amountNum = parseFloat(amount);
      const price =
        orderType === "limit"
          ? limitPriceDecimal
          : action === "buy"
          ? bestAskPrice
          : bestBidPrice;

      // For buy orders, use calculated shares (handles both input modes)
      // For sell orders, floor to 2 decimals to never exceed on-chain balance
      const orderSize = action === "buy"
        ? calculations.sharesNum
        : Math.floor(amountNum * 100) / 100;

      const result = await submitOrder({
        tokenId,
        side: action === "buy" ? "BUY" : "SELL",
        price,
        size: orderSize,
        isMarketOrder: orderType === "market",
      });

      if (result.success) {
        // Reset form
        setAmount("0");
        setError(null);

        // Show success notification
        const orderTypeLabel = orderType === "market" ? "Market" : "Limit";
        const actionLabel = action === "buy" ? "Buy" : "Sell";

        onNotification?.({
          type: "success",
          message: `${orderTypeLabel} ${actionLabel} order placed\n${selectedMarket.name}\n${currentOutcomeName} · ${orderSize.toFixed(1)} shares @ ${(price * 100).toFixed(1)}¢`,
        });
      } else {
        setError("Order failed");
        onNotification?.({
          type: "error",
          message: "Order failed to execute",
        });
      }
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Order submission failed";
      // Parse known error types for user-friendly messages
      let errorMessage = rawMessage;
      if (rawMessage.includes("not enough balance") || rawMessage.includes("allowance")) {
        errorMessage = "Insufficient balance. Please deposit more funds.";
      } else if (rawMessage.includes("price")) {
        errorMessage = "Invalid price. Please adjust your limit price.";
      }
      setError(errorMessage);
      onNotification?.({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle edit submission - cancel old order and create new one
  const handleEditSubmit = async () => {
    if (!editingOrder || !clobClient || !safeAddress) {
      setError("Edit not ready.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Cancel the existing order first
      await cancelOrder(editingOrder.orderId);

      // Submit the new order with updated values
      const amountNum = parseFloat(amount);
      const price = limitPriceDecimal;

      const result = await submitOrder({
        tokenId: editingOrder.tokenId,
        side: action === "buy" ? "BUY" : "SELL",
        price,
        size: amountNum,
        isMarketOrder: false, // Edits are always limit orders
      });

      if (result.success) {
        setAmount("0");
        setError(null);
        onFinishEdit?.();
        onNotification?.({
          type: "success",
          message: `Order updated successfully\n${editingOrder.marketName}\n${editingOrder.outcome} · ${amountNum.toFixed(1)} shares @ ${(price * 100).toFixed(1)}¢`,
        });
      } else {
        setError("Failed to update order");
        onNotification?.({
          type: "error",
          message: "Failed to update order",
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Order update failed";
      setError(errorMessage);
      onNotification?.({
        type: "error",
        message: `Order update failed: ${errorMessage}`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPositivePnl = calculations.pnl >= 0;
  const isSellAction = action === "sell";
  const canTrade = isTradingSessionComplete && authenticated && selectedMarket;

  // Header sizing - when stickyHeader is true (mobile), always use small size
  // No shrinking animation on mobile, just always small
  const isCompact = stickyHeader; // Mobile: always compact, Desktop: never compact
  const imageSize = isCompact ? "h-7 w-7" : "h-10 w-10";
  const titleSize = isCompact ? "text-[13px]" : "text-[15px]";
  const headerPadding = isCompact ? "py-1.5 px-3" : "p-4";

  return (
    <Card className={cn("bg-card border-border rounded-lg", stickyHeader && "overflow-visible")}>
      {/* Header - sticky when stickyHeader prop is true */}
      <div
        className={cn(
          "flex items-start justify-between border-b border-border/40 transition-all duration-200",
          stickyHeader ? "sticky top-0 z-20 bg-card/95 backdrop-blur-sm rounded-t-lg" : "",
          stickyHeader ? headerPadding : "px-4 pt-4 pb-2",
          isCompact ? "min-h-[40px]" : "min-h-[52px]"
        )}
      >
        <div className="flex items-start gap-2 flex-1 min-w-0">
          {selectedMarket?.image ? (
            <img
              src={selectedMarket.image}
              alt=""
              className={cn(imageSize, "rounded-lg object-cover shrink-0 mt-0.5 transition-all duration-200")}
            />
          ) : (
            <div
              className={cn(imageSize, "rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-all duration-200")}
              style={{
                backgroundColor: selectedMarket ? selectedMarket.color + "30" : "#666",
              }}
            >
              <div
                className={cn(isCompact ? "w-3.5 h-3.5" : "w-5 h-5", "rounded transition-all duration-200")}
                style={{ backgroundColor: selectedMarket?.color || "#888" }}
              />
            </div>
          )}
          <span className={cn("font-semibold text-foreground leading-tight transition-all duration-200", titleSize, isCompact ? "line-clamp-1" : "line-clamp-2")}>
            {isEditMode ? `Editing ${editingOrder?.marketName} Order` : marketName}
          </span>
        </div>
        {isEditMode ? (
          <button
            onClick={onExitEditMode}
            className="h-6 w-6 flex items-center justify-center rounded bg-red-600/20 hover:bg-red-600/40 text-red-400 hover:text-red-300 border border-red-600/30 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-6 px-2 bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded"
            onClick={() => setShowRulesModal(true)}
          >
            Rules
          </Button>
        )}
      </div>
      {resolvedWinner != null ? (
        <CardContent className={cn(stickyHeader ? "p-3 pt-2" : "p-4 pt-0", "flex flex-col items-center justify-center py-10 gap-4")}>
          <CheckCircle2 className="h-16 w-16 text-blue-500" strokeWidth={1.5} />
          <div className="text-center space-y-1">
            <p className="text-lg font-semibold text-foreground">
              Outcome: {resolvedWinner}
            </p>
          </div>
        </CardContent>
      ) : (
      <CardContent className={cn(stickyHeader ? "p-3 pt-2" : "p-4 pt-0", "space-y-3.5")}>

        {/* Rules Modal */}
        <RulesModal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          title={marketName}
          rules={selectedMarket?.description}
        />

        {/* Buy/Sell Toggle + Order Type - MOVED ABOVE OUTCOMES */}
        <div className="flex items-center justify-between gap-2">
          <div className={`flex bg-muted/50 rounded p-0.5 ${isEditMode ? "ring-2 ring-blue-400 ring-offset-1 ring-offset-background" : ""}`} style={{ minWidth: '115px' }}>
            <button
              onClick={() => !isEditMode && setAction("buy")}
              disabled={isEditMode}
              className={`px-4 py-1 text-xs font-medium rounded transition-all cursor-pointer ${
                action === "buy"
                  ? isEditMode
                    ? "bg-emerald-600 text-white"
                    : "bg-card text-foreground"
                  : isEditMode
                    ? "text-muted-foreground/30"
                    : "text-muted-foreground hover:text-foreground"
              } ${isEditMode ? "cursor-default" : ""}`}
            >
              Buy
            </button>
            <button
              onClick={() => !isEditMode && setAction("sell")}
              disabled={isEditMode}
              className={`px-4 py-1 text-xs font-medium rounded transition-all cursor-pointer ${
                action === "sell"
                  ? isEditMode
                    ? "bg-red-600 text-white"
                    : "bg-card text-foreground"
                  : isEditMode
                    ? "text-muted-foreground/30"
                    : "text-muted-foreground hover:text-foreground"
              } ${isEditMode ? "cursor-default" : ""}`}
            >
              Sell
            </button>
          </div>
          <Select
            value={orderType}
            onValueChange={(v) => !isEditMode && setOrderType(v as "market" | "limit")}
            disabled={isEditMode}
          >
            <SelectTrigger className={`w-[80px] h-7 bg-muted/50 border-border text-xs rounded cursor-pointer ${isEditMode ? "cursor-not-allowed" : ""}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="market">Market</SelectItem>
              <SelectItem value="limit">Limit</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Outcome Toggle - NOW BELOW BUY/SELL */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => !isEditMode && handleOutcomeChange("yes")}
            disabled={isEditMode}
            className={`flex items-center justify-between px-3 py-2.5 rounded border transition-all cursor-pointer active:scale-[0.98] ${
              outcome === "yes"
                ? isEditMode
                  ? "bg-emerald-600 border-emerald-400 text-white ring-2 ring-emerald-400 ring-offset-1 ring-offset-background"
                  : "bg-emerald-600 border-emerald-500 text-white"
                : "bg-emerald-600/20 border-emerald-600/40 text-emerald-400 hover:bg-emerald-600/30"
            } ${isEditMode && outcome !== "yes" ? "opacity-30 cursor-not-allowed" : isEditMode ? "cursor-default" : ""}`}
          >
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-sm">{yesOutcomeName}</span>
              {outcome === "yes" && (
                <span className="w-1 h-1 rounded-full bg-white/80" />
              )}
            </div>
            <span className="font-semibold text-sm">
              {(() => {
                const cents = action === "buy" ? livePrice.bestAsk * 100 : livePrice.bestBid * 100;
                return Number.isInteger(Math.round(cents * 10) / 10) ? `${Math.round(cents)}¢` : `${cents.toFixed(1)}¢`;
              })()}
            </span>
          </button>
          <button
            onClick={() => !isEditMode && handleOutcomeChange("no")}
            disabled={isEditMode}
            className={`flex items-center justify-between px-3 py-2.5 rounded border transition-all cursor-pointer active:scale-[0.98] ${
              outcome === "no"
                ? isEditMode
                  ? "bg-red-600 border-red-400 text-white ring-2 ring-red-400 ring-offset-1 ring-offset-background"
                  : "bg-red-600 border-red-500 text-white"
                : "bg-red-600/20 border-red-600/40 text-red-400 hover:bg-red-600/30"
            } ${isEditMode && outcome !== "no" ? "opacity-30 cursor-not-allowed" : isEditMode ? "cursor-default" : ""}`}
          >
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-sm">{noOutcomeName}</span>
              {outcome === "no" && (
                <span className="w-1 h-1 rounded-full bg-white/80" />
              )}
            </div>
            <span className="font-semibold text-sm">
              {(() => {
                const cents = action === "buy" ? (1 - livePrice.bestBid) * 100 : (1 - livePrice.bestAsk) * 100;
                return Number.isInteger(Math.round(cents * 10) / 10) ? `${Math.round(cents)}¢` : `${cents.toFixed(1)}¢`;
              })()}
            </span>
          </button>
        </div>

        {/* Limit Price Input */}
        {orderType === "limit" && (
          <div className="space-y-1">
            <label className="text-sm text-muted-foreground">Limit Price</label>
            <div className="flex items-center gap-1">
              {/* -1¢ button */}
              <button
                onClick={() => {
                  const current = parseFloat(limitPriceCents) || 0;
                  if (current > 1) {
                    const newVal = Math.max(1, current - 1);
                    setLimitPriceCents(Number.isInteger(newVal) ? String(newVal) : newVal.toFixed(1));
                  }
                }}
                className="h-11 px-2 flex items-center justify-center bg-muted/50 hover:bg-muted border border-border rounded text-xs text-red-400 hover:text-red-300 transition-colors shrink-0"
              >
                -1¢
              </button>
              {/* -0.1¢ button */}
              <button
                onClick={() => {
                  const current = parseFloat(limitPriceCents) || 0;
                  if (current > 0.1) {
                    const newVal = Math.max(0.1, current - 0.1);
                    setLimitPriceCents(newVal.toFixed(1));
                  }
                }}
                className="h-11 px-2 flex items-center justify-center bg-muted/50 hover:bg-muted border border-border rounded text-xs text-red-400 hover:text-red-300 transition-colors shrink-0"
              >
                -0.1¢
              </button>
              {/* Input field */}
              <div className="relative flex-1">
                <Input
                  type="text"
                  value={limitPriceCents}
                  onChange={(e) => {
                    // Allow decimals like 67.3, max 99.9
                    const val = e.target.value;
                    // Allow empty, digits, and one decimal point
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      const numVal = parseFloat(val);
                      // Allow empty or valid range 0-99.9
                      if (val === '' || val === '.' || (numVal >= 0 && numVal <= 99.9)) {
                        setLimitPriceCents(val);
                      }
                    }
                  }}
                  className="bg-muted/30 border-border !text-[22px] font-medium rounded !h-11 text-center"
                  placeholder="50"
                  maxLength={4}
                />
              </div>
              {/* +0.1¢ button */}
              <button
                onClick={() => {
                  const current = parseFloat(limitPriceCents) || 0;
                  if (current < 99.9) {
                    const newVal = Math.min(99.9, current + 0.1);
                    setLimitPriceCents(newVal.toFixed(1));
                  }
                }}
                className="h-11 px-2 flex items-center justify-center bg-muted/50 hover:bg-muted border border-border rounded text-xs text-emerald-400 hover:text-emerald-300 transition-colors shrink-0"
              >
                +0.1¢
              </button>
              {/* +1¢ button */}
              <button
                onClick={() => {
                  const current = parseFloat(limitPriceCents) || 0;
                  if (current < 99) {
                    const newVal = Math.min(99, current + 1);
                    setLimitPriceCents(Number.isInteger(newVal) ? String(newVal) : newVal.toFixed(1));
                  }
                }}
                className="h-11 px-2 flex items-center justify-center bg-muted/50 hover:bg-muted border border-border rounded text-xs text-emerald-400 hover:text-emerald-300 transition-colors shrink-0"
              >
                +1¢
              </button>
            </div>
          </div>
        )}

        {/* Amount Input */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            {/* Shares/Amount label with swap button - combined as single clickable button in buy mode */}
            {action === "buy" ? (
              <button
                onClick={() => {
                  // Toggle input mode and reset amount
                  setInputMode(inputMode === "shares" ? "amount" : "shares");
                  setAmount("0");
                }}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                title="Swap between entering shares or dollar amount"
              >
                <span>{inputMode === "shares" ? "Shares" : "Amount"}</span>
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4" />
                </svg>
              </button>
            ) : (
              <label className="text-sm text-muted-foreground">Shares</label>
            )}
            <span className="text-xs text-muted-foreground">
              {action === "sell" && currentPosition ? (
                <>
                  Position:{" "}
                  <span className="text-foreground font-medium">
                    {currentPosition.size.toFixed(2)} shares
                  </span>
                </>
              ) : (
                <>
                  Balance:{" "}
                  <span className="text-foreground font-medium">
                    ${usdcBalance.toFixed(2)}
                  </span>
                </>
              )}
            </span>
          </div>
          <div className="relative">
            {/* Show $ prefix when entering dollar amount (buy mode with inputMode === "amount") */}
            {action === "buy" && inputMode === "amount" && (
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[26px] text-muted-foreground pointer-events-none">
                $
              </span>
            )}
            <Input
              type="text"
              value={amount}
              onChange={(e) => {
                if (isValidDecimalInput(e.target.value)) {
                  setAmount(e.target.value);
                }
              }}
              className={cn(
                "bg-muted/30 border-border !text-[26px] font-medium rounded !h-11 text-center pr-14",
                // In amount mode: pl-10 for $ prefix. In shares mode: pl-14 to match pr-14 for centering
                action === "buy" && inputMode === "amount" ? "pl-10" : "pl-14"
              )}
              placeholder="0"
            />
            {/* Max/All/Clear button inside input */}
            {parseFloat(amount) > 0 ? (
              <button
                onClick={() => setAmount("0")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-2.5 py-1 rounded transition-colors"
              >
                Clear
              </button>
            ) : (
              <button
                onClick={handleMax}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted px-2.5 py-1 rounded transition-colors"
              >
                {action === "sell" ? "All" : "Max"}
              </button>
            )}
          </div>
          {/* Available shares indicator — shows how many shares can be filled at current price */}
          {(() => {
            const amountNum = parseFloat(amount) || 0;
            if (amountNum <= 0 || availableShares <= 0) return null;

            // Compute how many shares the user is requesting
            const priceForConversion =
              orderType === "limit"
                ? limitPriceDecimal
                : action === "buy"
                  ? bestAskPrice
                  : bestBidPrice;
            const userShares =
              inputMode === "shares"
                ? amountNum
                : priceForConversion > 0
                  ? amountNum / priceForConversion
                  : 0;
            if (userShares <= 0) return null;

            const displayVal = Math.min(userShares, availableShares);

            // Round if .00, keep decimals otherwise
            let formatted: string;
            if (Number.isInteger(displayVal)) {
              formatted = String(displayVal);
            } else {
              const fixed = displayVal.toFixed(2);
              formatted = fixed.endsWith(".00")
                ? String(Math.round(displayVal))
                : fixed.replace(/0+$/, "");
            }

            return (
              <p
                className={cn(
                  "text-xs mt-1",
                  action === "buy" ? "text-green-500" : "text-red-500"
                )}
              >
                {formatted} shares
              </p>
            );
          })()}
        </div>

        {/* Quick Amount Buttons */}
        <div className="flex gap-1">
          {action === "sell" ? (
            /* Sell mode: percentage buttons (All is in input field) */
            <>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded"
                onClick={() => handleQuickAmount(25)}
              >
                25%
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded"
                onClick={() => handleQuickAmount(50)}
              >
                50%
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded"
                onClick={() => handleQuickAmount(75)}
              >
                75%
              </Button>
            </>
          ) : (
            /* Buy mode: buttons show $ prefix based on inputMode */
            <>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(-100)}
              >
                {inputMode === "amount" ? "-$100" : "-100"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(-25)}
              >
                {inputMode === "amount" ? "-$25" : "-25"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(-5)}
              >
                {inputMode === "amount" ? "-$5" : "-5"}
              </Button>
              {/* Subtle divider */}
              <div className="w-px bg-border/50 mx-0.5" />
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(5)}
              >
                {inputMode === "amount" ? "+$5" : "+5"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(25)}
              >
                {inputMode === "amount" ? "+$25" : "+25"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs bg-transparent border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded px-1"
                onClick={() => handleQuickAmount(100)}
              >
                {inputMode === "amount" ? "+$100" : "+100"}
              </Button>
            </>
          )}
        </div>

        {/* Order Summary - Italic, centered free-form text */}
        {parseFloat(amount) > 0 && (
          <div className="border-t border-border pt-3 space-y-1 text-center italic">
            {/* Line 1: Action summary */}
            <p className="text-xs text-muted-foreground leading-relaxed">
              {action === "buy" ? "Buying " : "Selling "}
              <span className={cn(
                "font-semibold",
                action === "sell"
                  ? outcome === "yes" ? "text-emerald-400" : "text-red-400"
                  : "text-foreground"
              )}>{calculations.shares}</span>
              {" shares for "}
              <span className="text-foreground font-semibold">{calculations.totalCost}</span>
              {" for Avg Price of "}
              <span className={cn(
                "font-semibold",
                calculations.priceImpact > 0.1 ? "text-amber-400" : "text-foreground"
              )}>
                {calculations.avgPrice}
              </span>
              .
            </p>

            {/* Line 2: Outcome summary */}
            <p className="text-xs text-muted-foreground leading-relaxed">
              {action === "buy" ? (
                <>
                  {"To win "}
                  <span className="text-emerald-400 font-semibold">{calculations.potentialPayout}</span>
                  {/* Only show percentage if > 1% */}
                  {Math.abs(calculations.pnlPercent) > 1 && (
                    <>
                      {" or "}
                      <span className="text-emerald-400 font-semibold">
                        +{calculations.pnlPercent.toFixed(0)}%
                      </span>
                    </>
                  )}
                  .
                </>
              ) : (
                <>
                  {"You'll receive "}
                  <span className={cn(
                    "font-semibold",
                    isPositivePnl ? "text-emerald-400" : "text-red-400"
                  )}>
                    {calculations.totalCost}
                  </span>
                  {/* Only show percentage if > 1% */}
                  {Math.abs(calculations.pnlPercent) > 1 && (
                    <>
                      {" or "}
                      <span className={cn(
                        "font-semibold",
                        isPositivePnl ? "text-emerald-400" : "text-red-400"
                      )}>
                        {isPositivePnl ? "+" : ""}{calculations.pnlPercent.toFixed(0)}%
                      </span>
                      {!isPositivePnl ? " less" : ""}
                    </>
                  )}
                  .
                </>
              )}
            </p>

            {/* Line 3: Price slippage warning (only shown if slippage > 0.1%) */}
            {calculations.priceImpact > 0.1 && (
              <p className="text-xs text-amber-400 leading-relaxed not-italic">
                {"⚠ Price Slippage of "}
                <span className="font-semibold">{calculations.priceImpact.toFixed(1)}%</span>
              </p>
            )}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="text-xs text-red-400 bg-red-400/10 px-2 py-1.5 rounded">
            {error}
          </div>
        )}

        {/* Submit Button */}
        <Button
          className={cn(
            "w-full font-medium py-5 text-sm rounded transition-all",
            isEditMode
              ? "bg-blue-600 hover:bg-blue-500 text-white"
              : outcome === "yes"
              ? "bg-emerald-600 hover:bg-emerald-500 text-white"
              : "bg-red-600 hover:bg-red-500 text-white",
            (!canTrade || isSubmitting || (action === "sell" && !currentPosition)) && "opacity-50 cursor-not-allowed"
          )}
          onClick={isEditMode ? handleEditSubmit : handleSubmit}
          disabled={!canTrade || isSubmitting || (action === "sell" && !currentPosition)}
        >
          {isSubmitting
            ? isEditMode ? "Updating..." : "Submitting..."
            : !authenticated
            ? "Connect Wallet"
            : !selectedMarket
            ? "Select a Market"
            : action === "sell" && !currentPosition
            ? "No shares to sell"
            : isEditMode
            ? "Finish Editing"
            : orderType === "limit"
            ? `${action === "buy" ? "Buy" : "Sell"} ${currentOutcomeName} @ ${limitPriceCents}¢`
            : `${action === "buy" ? "Buy" : "Sell"} ${currentOutcomeName} @ ${(() => {
                const cents = displayPrice * 100;
                return Number.isInteger(Math.round(cents * 10) / 10) ? Math.round(cents) : cents.toFixed(1);
              })()}¢`}
        </Button>
      </CardContent>
      )}
    </Card>
  );
}
