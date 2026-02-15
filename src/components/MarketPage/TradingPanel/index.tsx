"use client";

/**
 * TradingPanel - Inline trading interface for the Market Page
 * 
 * Features:
 * - Outcome selection buttons (Yes/No) integrated into the panel
 * - Buy/Sell mode toggle
 * - Market/Limit order types
 * - Real-time cost calculations with price impact
 * - Potential return display
 * - Balance checking with deposit prompt
 */

import { useState, useEffect, useMemo } from "react";
import { useTrading } from "@/providers/TradingProvider";
import usePolygonBalances from "@/hooks/usePolygonBalances";
import useClobOrder from "@/hooks/useClobOrder";
import useTickSize from "@/hooks/useTickSize";
import useOrderBookWS, { type ProcessedOrderBookLevel } from "@/hooks/useOrderBookWS";
import useUserPositions from "@/hooks/useUserPositions";
import { useWallet } from "@/providers/WalletContext";
import { cn } from "@/utils/classNames";
import { isValidDecimalInput } from "@/utils/validation";

/**
 * Calculate the average fill price for a market BUY order by walking through the order book asks
 * Returns { avgPrice, totalCost, sharesFilled, priceImpact }
 * 
 * Price impact is calculated as the percentage increase from the BEST ASK price.
 */
function calculateMarketBuyFill(
  amountToSpend: number,
  asks: ProcessedOrderBookLevel[]
): { avgPrice: number; totalCost: number; sharesFilled: number; priceImpact: number; bestPrice: number } {
  if (amountToSpend <= 0 || asks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  // Filter valid asks (price should be between 0 and 1 for prediction markets)
  const validAsks = asks.filter(ask => ask.price > 0 && ask.price <= 1 && ask.size > 0);
  if (validAsks.length === 0) {
    return { avgPrice: 0, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const bestPrice = validAsks[0].price; // Lowest ask price (already sorted)
  let remainingAmount = amountToSpend;
  let totalSharesFilled = 0;
  let totalCostSpent = 0;

  // Walk through asks from lowest to highest price
  for (const ask of validAsks) {
    if (remainingAmount <= 0) break;

    const pricePerShare = ask.price;
    const sharesAvailable = ask.size;
    const costForThisLevel = sharesAvailable * pricePerShare;

    if (remainingAmount >= costForThisLevel) {
      // Take all shares at this level
      totalSharesFilled += sharesAvailable;
      totalCostSpent += costForThisLevel;
      remainingAmount -= costForThisLevel;
    } else {
      // Partial fill at this level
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
  
  // Calculate price impact as percentage increase from BEST ASK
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
 * Calculate the average fill price for a market SELL order by walking through the order book bids
 * Returns { avgPrice, totalProceeds, sharesFilled, priceImpact }
 * 
 * For sells, we walk through bids from highest to lowest (best bids first).
 * Price impact is calculated as the percentage decrease from the BEST BID price.
 */
function calculateMarketSellFill(
  sharesToSell: number,
  bids: ProcessedOrderBookLevel[]
): { avgPrice: number; totalProceeds: number; sharesFilled: number; priceImpact: number; bestPrice: number } {
  if (sharesToSell <= 0 || bids.length === 0) {
    return { avgPrice: 0, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  // Filter valid bids (price should be between 0 and 1 for prediction markets)
  const validBids = bids.filter(bid => bid.price > 0 && bid.price <= 1 && bid.size > 0);
  if (validBids.length === 0) {
    return { avgPrice: 0, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice: 0 };
  }

  const bestPrice = validBids[0].price; // Highest bid price (already sorted descending)
  let remainingShares = sharesToSell;
  let totalSharesFilled = 0;
  let totalProceeds = 0;

  // Walk through bids from highest to lowest price
  for (const bid of validBids) {
    if (remainingShares <= 0) break;

    const pricePerShare = bid.price;
    const sharesAvailable = bid.size;

    if (remainingShares >= sharesAvailable) {
      // Sell all shares at this level
      totalSharesFilled += sharesAvailable;
      totalProceeds += sharesAvailable * pricePerShare;
      remainingShares -= sharesAvailable;
    } else {
      // Partial fill at this level
      totalSharesFilled += remainingShares;
      totalProceeds += remainingShares * pricePerShare;
      remainingShares = 0;
    }
  }

  if (totalSharesFilled === 0) {
    return { avgPrice: bestPrice, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice };
  }

  const avgPrice = totalProceeds / totalSharesFilled;
  
  // Calculate price impact as percentage decrease from BEST BID (negative impact = worse price)
  const priceImpact = bestPrice > 0 ? ((bestPrice - avgPrice) / bestPrice) * 100 : 0;

  return {
    avgPrice: Math.max(avgPrice, 0.0001),
    totalProceeds,
    sharesFilled: totalSharesFilled,
    priceImpact: Math.max(0, priceImpact),
    bestPrice,
  };
}

interface TradingPanelProps {
  /** Token IDs for each outcome [yes, no] */
  tokenIds: [string | undefined, string | undefined];
  /** Current market prices for each outcome [yes, no] */
  prices: [number, number];
  /** Outcome names [yes, no] */
  outcomes: [string, string];
  /** Whether this is a negRisk market */
  negRisk?: boolean;
  /** Currently selected outcome */
  selectedOutcome: "yes" | "no";
  /** Callback when outcome changes */
  onOutcomeChange: (outcome: "yes" | "no") => void;
}

type OrderType = "market" | "limit";
type TradeMode = "buy" | "sell";

/** Format currency with $ prefix */
function formatCurrency(value: number, decimals = 2): string {
  return `$${value.toFixed(decimals)}`;
}

/** Get decimal places from tick size */
function getDecimalPlaces(tickSize: number): number {
  if (tickSize >= 1) return 0;
  const str = tickSize.toString();
  const decimalPart = str.split(".")[1];
  return decimalPart ? decimalPart.length : 0;
}

/** Validate price is on valid tick */
function isValidTickPrice(price: number, tickSize: number): boolean {
  if (tickSize <= 0) return false;
  const multiplier = Math.round(price / tickSize);
  const expectedPrice = multiplier * tickSize;
  return Math.abs(price - expectedPrice) < 1e-10;
}

/** Validate price input format */
function isValidPriceInput(value: string, maxDecimals: number): boolean {
  if (value === "" || value === "0" || value === "0.") return true;
  const regex = new RegExp(`^(0?\\.[0-9]{0,${maxDecimals}}|0)$`);
  return regex.test(value);
}

export default function TradingPanel({
  tokenIds,
  prices,
  outcomes,
  negRisk = false,
  selectedOutcome,
  onOutcomeChange,
}: TradingPanelProps) {
  // State
  const [tradeMode, setTradeMode] = useState<TradeMode>("buy");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [amount, setAmount] = useState<string>("");
  const [limitPrice, setLimitPrice] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Derived values based on selected outcome
  const tokenId = selectedOutcome === "yes" ? tokenIds[0] : tokenIds[1];
  const staticPrice = selectedOutcome === "yes" ? prices[0] : prices[1];
  const outcomeName = selectedOutcome === "yes" ? outcomes[0] : outcomes[1];

  // Hooks
  const { clobClient, safeAddress, isGeoblocked } = useTrading();
  const { eoaAddress } = useWallet();
  const { usdcBalance } = usePolygonBalances(safeAddress);
  const { tickSize, isLoading: isLoadingTickSize } = useTickSize(tokenId || null);
  const decimalPlaces = getDecimalPlaces(tickSize);
  
  // Fetch user's positions to know how many shares they own
  const { data: positions } = useUserPositions(safeAddress);
  
  // Find user's position for the selected token
  const userPosition = useMemo(() => {
    if (!positions || !tokenId) return null;
    return positions.find(p => p.asset === tokenId) || null;
  }, [positions, tokenId]);
  
  // Number of shares user owns for this outcome
  const ownedShares = userPosition?.size || 0;
  // Average price user paid for these shares
  const avgPurchasePrice = userPosition?.avgPrice || 0;
  
  // Fetch order book for price impact calculation (also provides real-time prices)
  const { orderBook, isConnected: isOrderBookConnected } = useOrderBookWS({
    tokenId,
    enabled: !!tokenId,
  });

  // Get best Ask (for buying) and best Bid (for selling) from order book
  const bestAsk = orderBook?.bestAsk ?? staticPrice;
  const bestBid = orderBook?.bestBid ?? staticPrice;
  
  // Current price depends on trade mode:
  // - Buy mode: use best Ask (lowest price you can buy at)
  // - Sell mode: use best Bid (highest price you can sell at)
  const currentPrice = tradeMode === "buy" ? bestAsk : bestBid;

  // Calculate live prices for Yes/No buttons based on trade mode
  // For Buy: show best Ask prices (what you pay to buy)
  // For Sell: show best Bid prices (what you get when selling)
  const livePrices = useMemo(() => {
    if (isOrderBookConnected && orderBook) {
      const relevantPrice = tradeMode === "buy" ? orderBook.bestAsk : orderBook.bestBid;
      if (relevantPrice !== null) {
        // For the selected outcome, use the order book price
        // For the other outcome, approximate as 1 - price
        if (selectedOutcome === "yes") {
          return [relevantPrice, 1 - relevantPrice];
        } else {
          return [1 - relevantPrice, relevantPrice];
        }
      }
    }
    return prices;
  }, [isOrderBookConnected, orderBook, tradeMode, selectedOutcome, prices]);

  // Probability is calculated from mid-price (average of best bid and ask)
  const probability = orderBook?.midPrice ?? staticPrice;

  const {
    submitOrder,
    isSubmitting,
    error: orderError,
    orderId,
  } = useClobOrder(clobClient, eoaAddress);

  // Reset form when outcome changes
  useEffect(() => {
    setAmount("");
    setLimitPrice("");
    setError(null);
  }, [selectedOutcome, tokenId]);

  // Show success message when order is placed
  useEffect(() => {
    if (orderId) {
      setShowSuccess(true);
      setAmount("");
      const timer = setTimeout(() => setShowSuccess(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [orderId]);

  // Calculations
  const amountNum = parseFloat(amount) || 0;
  const limitPriceNum = parseFloat(limitPrice) || 0;
  
  // Extract asks and bids from order book
  const asks = orderBook?.asks;
  const bids = orderBook?.bids;
  
  // Calculate market BUY order fill using asks
  const marketBuyFill = useMemo(() => {
    if (orderType !== "market" || tradeMode !== "buy" || amountNum <= 0 || !asks || asks.length === 0) {
      return { avgPrice: bestAsk, totalCost: 0, sharesFilled: 0, priceImpact: 0, bestPrice: bestAsk };
    }
    return calculateMarketBuyFill(amountNum, asks);
  }, [orderType, tradeMode, amountNum, asks, bestAsk]);

  // Calculate market SELL order fill using bids
  const marketSellFill = useMemo(() => {
    if (orderType !== "market" || tradeMode !== "sell" || amountNum <= 0 || !bids || bids.length === 0) {
      return { avgPrice: bestBid, totalProceeds: 0, sharesFilled: 0, priceImpact: 0, bestPrice: bestBid };
    }
    return calculateMarketSellFill(amountNum, bids);
  }, [orderType, tradeMode, amountNum, bids, bestBid]);

  // Determine if we're in "shares input mode" (limit orders always, sell orders always)
  const isSharesInputMode = orderType === "limit" || tradeMode === "sell";
  
  // Calculate effective price based on order type and trade mode
  const effectivePrice = useMemo(() => {
    if (orderType === "limit") {
      return limitPriceNum;
    }
    // Market order
    if (tradeMode === "buy") {
      return marketBuyFill.avgPrice;
    } else {
      return marketSellFill.avgPrice;
    }
  }, [orderType, tradeMode, limitPriceNum, marketBuyFill.avgPrice, marketSellFill.avgPrice]);

  // For shares input mode: amount = number of shares
  // For market buy orders: amount = dollars to spend, shares = calculated from order book
  const shares = isSharesInputMode 
    ? amountNum  // In shares mode, amountNum IS the number of shares
    : marketBuyFill.sharesFilled;
  
  // Calculate total cost/proceeds based on trade mode
  const totalCost = useMemo(() => {
    if (orderType === "market") {
      if (tradeMode === "buy") {
        return marketBuyFill.totalCost;
      } else {
        // For market sell, totalCost = proceeds from selling
        return marketSellFill.totalProceeds;
      }
    }
    // Limit order: shares * price
    return effectivePrice > 0 ? amountNum * effectivePrice : 0;
  }, [orderType, tradeMode, marketBuyFill.totalCost, marketSellFill.totalProceeds, effectivePrice, amountNum]);
  
  const priceImpact = useMemo(() => {
    if (orderType !== "market") return 0;
    return tradeMode === "buy" ? marketBuyFill.priceImpact : marketSellFill.priceImpact;
  }, [orderType, tradeMode, marketBuyFill.priceImpact, marketSellFill.priceImpact]);
  
  // Check if order exceeds available liquidity
  const exceedsLiquidity = useMemo(() => {
    if (orderType !== "market" || amountNum <= 0) return false;
    if (tradeMode === "buy") {
      // For buy: check if we can fill the dollar amount
      return marketBuyFill.totalCost < amountNum * 0.99; // Allow 1% slippage
    } else {
      // For sell: check if we can fill the shares
      return marketSellFill.sharesFilled < amountNum * 0.99;
    }
  }, [orderType, tradeMode, amountNum, marketBuyFill.totalCost, marketSellFill.sharesFilled]);
  
  const maxFillableAmount = tradeMode === "buy" ? marketBuyFill.totalCost : marketSellFill.sharesFilled;
  
  // Check if trying to sell more shares than owned
  const exceedsOwnedShares = tradeMode === "sell" && amountNum > ownedShares;
  
  // Potential return calculation
  // For BUY: potential return = payout if win - cost
  // For SELL: profit/loss = sell price - avg purchase price (per share) * shares
  const potentialReturn = useMemo(() => {
    if (shares <= 0) return 0;
    if (tradeMode === "buy") {
      const payout = shares * 1; // $1 per share if outcome wins
      return payout - totalCost;
    } else {
      // Sell: PnL = (sell price - avg purchase price) * shares
      const sellPrice = effectivePrice;
      return (sellPrice - avgPurchasePrice) * shares;
    }
  }, [shares, totalCost, tradeMode, effectivePrice, avgPurchasePrice]);

  // Check if user has enough balance (for buy orders)
  const hasInsufficientBalance = tradeMode === "buy" && amountNum > 0 && totalCost > usdcBalance;

  // Quick amount buttons for buy orders
  const quickAmounts = [1, 10, 25, 100];
  
  // Percentage buttons for sell orders
  const sellPercentages = [
    { label: "25%", value: 0.25 },
    { label: "50%", value: 0.50 },
    { label: "ALL", value: 1 },
  ];

  // Handle amount input
  const handleAmountChange = (value: string) => {
    if (isValidDecimalInput(value)) {
      setAmount(value);
      setError(null);
    }
  };

  // Handle limit price input
  const handleLimitPriceChange = (value: string) => {
    if (isValidPriceInput(value, decimalPlaces)) {
      setLimitPrice(value);
      setError(null);
    }
  };

  // Handle quick amount click (for buy orders - adds to current amount)
  const handleQuickAmount = (quickAmount: number) => {
    const newAmount = (amountNum + quickAmount).toFixed(2);
    setAmount(newAmount);
    setError(null);
  };

  // Handle Max button - set amount to full balance (only for market buy orders)
  const handleMaxAmount = () => {
    if (tradeMode === "buy" && usdcBalance > 0) {
      setAmount(usdcBalance.toFixed(2));
      setError(null);
    }
  };
  
  // Handle percentage button for sell orders (replaces amount with percentage of owned shares)
  const handleSellPercentage = (percentage: number) => {
    const sharesToSell = Math.floor(ownedShares * percentage * 100) / 100; // Round down to 2 decimals
    setAmount(sharesToSell.toString());
    setError(null);
  };

  // Place order
  const handlePlaceOrder = async () => {
    if (!tokenId) {
      setError("No outcome selected");
      return;
    }

    // For shares input mode (limit orders or sell orders), amountNum is shares
    // For market buy orders, amount is dollars and we use calculated shares
    const orderSize = isSharesInputMode ? amountNum : shares;

    if (orderSize <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    if (orderType === "limit") {
      if (!limitPrice || limitPriceNum <= 0) {
        setError("Limit price is required");
        return;
      }

      if (limitPriceNum < tickSize || limitPriceNum > 1 - tickSize) {
        setError(
          `Price must be between ${tickSize.toFixed(decimalPlaces)} and ${(1 - tickSize).toFixed(decimalPlaces)}`
        );
        return;
      }

      if (!isValidTickPrice(limitPriceNum, tickSize)) {
        setError(`Price must be a multiple of tick size (${tickSize})`);
        return;
      }
    }

    if (hasInsufficientBalance) {
      setError("Insufficient balance");
      return;
    }
    
    if (exceedsOwnedShares) {
      setError(`Cannot sell more shares than you own (${ownedShares.toFixed(2)})`);
      return;
    }

    try {
      await submitOrder({
        tokenId,
        size: orderSize,
        price: orderType === "limit" ? limitPriceNum : undefined,
        side: tradeMode === "buy" ? "BUY" : "SELL",
        negRisk,
        isMarketOrder: orderType === "market",
      });
    } catch (err) {
      console.error("Error placing order:", err);
    }
  };

  const priceInCents = Math.round(currentPrice * 100);

  // Determine button text and style
  const getButtonConfig = () => {
    if (isSubmitting) {
      return { text: "Placing Order...", disabled: true };
    }
    if (isGeoblocked) {
      return { text: "Geoblocked", disabled: true };
    }
    if (!clobClient) {
      return { text: "Connect Wallet to Trade", disabled: true };
    }
    if (exceedsLiquidity) {
      return { text: "Insufficient Liquidity", disabled: true };
    }
    if (exceedsOwnedShares) {
      return { text: "Exceeds Owned Shares", disabled: true };
    }
    if (hasInsufficientBalance) {
      return { text: "Deposit (WIP)", disabled: true };
    }
    if (tradeMode === "sell" && ownedShares <= 0) {
      return { text: "No Shares to Sell", disabled: true };
    }
    if (amountNum <= 0) {
      return { text: `${tradeMode === "buy" ? "Buy" : "Sell"} ${outcomeName}`, disabled: true };
    }
    
    // For limit orders, show the limit price; for market orders, show market price
    const displayPrice = orderType === "limit" 
      ? (limitPriceNum > 0 ? Math.round(limitPriceNum * 100) : "...") 
      : priceInCents;
    
    // For limit orders without a price set, disable the button
    if (orderType === "limit" && limitPriceNum <= 0) {
      return { text: `${tradeMode === "buy" ? "Buy" : "Sell"} ${outcomeName} @ ...`, disabled: true };
    }
    
    return {
      text: `${tradeMode === "buy" ? "Buy" : "Sell"} ${outcomeName} @ ${displayPrice}¢`,
      disabled: false,
    };
  };

  const buttonConfig = getButtonConfig();

  return (
    <div className="space-y-4">
      {/* Outcome Selector Buttons */}
      <div className="flex gap-3">
        <button
          onClick={() => onOutcomeChange("yes")}
          className={cn(
            "flex-1 py-5 px-6 rounded-xl font-semibold text-lg transition-all border-2 flex items-center justify-between",
            selectedOutcome === "yes"
              ? "bg-green-600/20 border-green-500 text-green-400"
              : "bg-card border-border text-foreground/60 hover:border-green-500/50 hover:bg-green-600/5"
          )}
        >
          <span className="flex items-center gap-2">
            {outcomes[0] || "Yes"}
            {selectedOutcome === "yes" && isOrderBookConnected && (
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" title="Live price" />
            )}
          </span>
          <span className={cn(
            "text-2xl font-bold",
            selectedOutcome === "yes" ? "text-green-400" : "text-foreground/50"
          )}>
            {Math.round(livePrices[0] * 100)}¢
          </span>
        </button>
        <button
          onClick={() => onOutcomeChange("no")}
          className={cn(
            "flex-1 py-5 px-6 rounded-xl font-semibold text-lg transition-all border-2 flex items-center justify-between",
            selectedOutcome === "no"
              ? "bg-red-600/20 border-red-500 text-red-400"
              : "bg-card border-border text-foreground/60 hover:border-red-500/50 hover:bg-red-600/5"
          )}
        >
          <span className="flex items-center gap-2">
            {outcomes[1] || "No"}
            {selectedOutcome === "no" && isOrderBookConnected && (
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" title="Live price" />
            )}
          </span>
          <span className={cn(
            "text-2xl font-bold",
            selectedOutcome === "no" ? "text-red-400" : "text-foreground/50"
          )}>
            {Math.round(livePrices[1] * 100)}¢
          </span>
        </button>
      </div>

      {/* Buy/Sell & Order Type Row */}
      <div className="flex gap-2 items-center">
        {/* Buy/Sell Toggle */}
        <div className="flex bg-muted rounded-lg p-1">
          <button
            onClick={() => setTradeMode("buy")}
            className={cn(
              "px-4 py-1.5 rounded text-sm font-medium transition-colors",
              tradeMode === "buy"
                ? "bg-green-600 text-white"
                : "text-foreground/60 hover:text-foreground"
            )}
          >
            Buy
          </button>
          <button
            onClick={() => setTradeMode("sell")}
            className={cn(
              "px-4 py-1.5 rounded text-sm font-medium transition-colors",
              tradeMode === "sell"
                ? "bg-red-600 text-white"
                : "text-foreground/60 hover:text-foreground"
            )}
          >
            Sell
          </button>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Order Type Dropdown - Right aligned */}
        <select
          value={orderType}
          onChange={(e) => setOrderType(e.target.value as OrderType)}
          className="bg-muted border border-border rounded-lg px-3 py-1.5 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          <option value="market">Market</option>
          <option value="limit">Limit</option>
        </select>
      </div>

      {/* Limit Price Input (only for limit orders) */}
      {orderType === "limit" && (
        <div className="space-y-1.5">
          <label className="text-sm text-muted-foreground flex items-center gap-2">
            Limit Price
            {isLoadingTickSize && (
              <span className="text-xs text-primary animate-pulse">Loading...</span>
            )}
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={limitPrice}
            onChange={(e) => handleLimitPriceChange(e.target.value)}
            placeholder={`e.g., ${currentPrice.toFixed(decimalPlaces)}`}
            className="w-full px-3 py-2 bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground"
            disabled={isSubmitting || isLoadingTickSize}
          />
          <p className="text-xs text-muted-foreground">
            Tick: {tickSize.toFixed(decimalPlaces)} • Range: {tickSize.toFixed(decimalPlaces)} - {(1 - tickSize).toFixed(decimalPlaces)}
          </p>
        </div>
      )}

      {/* Amount Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-sm text-muted-foreground">
            {isSharesInputMode ? "Shares" : "Amount ($)"}
          </label>
          {tradeMode === "sell" ? (
            <span className="text-xs text-muted-foreground">
              You own: <span className="text-foreground font-medium">{ownedShares.toFixed(2)} shares</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Balance: <span className="text-foreground font-medium">{formatCurrency(usdcBalance)}</span>
            </span>
          )}
        </div>
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => handleAmountChange(e.target.value)}
          placeholder={isSharesInputMode ? "0" : "0.00"}
          className={cn(
            "w-full px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground text-lg font-medium",
            (hasInsufficientBalance || exceedsOwnedShares) ? "border-destructive" : "border-border"
          )}
          disabled={isSubmitting}
        />
        
        {/* Quick Amount Buttons - different for buy vs sell mode */}
        <div className="flex gap-2">
          {tradeMode === "sell" ? (
            // Sell mode: Show percentage buttons (25%, 50%, ALL)
            <>
              {sellPercentages.map(({ label, value }) => (
                <button
                  key={label}
                  onClick={() => handleSellPercentage(value)}
                  className="flex-1 py-1.5 text-sm font-medium bg-muted hover:bg-muted/80 rounded transition-colors disabled:opacity-50"
                  disabled={isSubmitting || ownedShares <= 0}
                >
                  {label}
                </button>
              ))}
            </>
          ) : (
            // Buy mode: Show add buttons (+1, +10, etc.)
            <>
              {quickAmounts.map((quickAmount) => (
                <button
                  key={quickAmount}
                  onClick={() => handleQuickAmount(quickAmount)}
                  className="flex-1 py-1.5 text-sm font-medium bg-muted hover:bg-muted/80 rounded transition-colors"
                  disabled={isSubmitting}
                >
                  {isSharesInputMode ? `+${quickAmount}` : `+$${quickAmount}`}
                </button>
              ))}
              {/* Max button only shown for market buy orders */}
              {orderType === "market" && (
                <button
                  onClick={handleMaxAmount}
                  className="flex-1 py-1.5 text-sm font-medium bg-muted hover:bg-muted/80 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={isSubmitting || usdcBalance <= 0}
                  title={`Set to full balance: ${formatCurrency(usdcBalance)}`}
                >
                  Max
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Order Summary */}
      {amountNum > 0 && effectivePrice > 0 && (
        <div className="bg-muted/30 rounded-lg p-3 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Shares</span>
            <span className="font-medium">{shares.toFixed(2)}</span>
          </div>
          
          {tradeMode === "sell" ? (
            // Sell order summary
            <>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Your Avg Cost</span>
                <span className="font-medium">{(avgPurchasePrice * 100).toFixed(1)}¢</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Sell Price</span>
                <span className={cn(
                  "font-medium",
                  effectivePrice > avgPurchasePrice ? "text-green-400" : effectivePrice < avgPurchasePrice ? "text-red-400" : ""
                )}>
                  {(effectivePrice * 100).toFixed(1)}¢
                </span>
              </div>
              <div className="flex justify-between text-sm border-t border-border pt-2">
                <span className="text-muted-foreground">Total Proceeds</span>
                <span className="font-semibold">{formatCurrency(totalCost)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">PnL</span>
                <span className={cn(
                  "font-semibold",
                  potentialReturn > 0 ? "text-green-400" : potentialReturn < 0 ? "text-red-400" : "text-foreground"
                )}>
                  {potentialReturn >= 0 ? "+" : ""}{formatCurrency(potentialReturn)} 
                  {avgPurchasePrice > 0 && ` (${potentialReturn >= 0 ? "+" : ""}${((effectivePrice - avgPurchasePrice) / avgPurchasePrice * 100).toFixed(0)}%)`}
                </span>
              </div>
            </>
          ) : (
            // Buy order summary
            <>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Avg Price</span>
                <span className={cn(
                  "font-medium",
                  priceImpact > 10 ? "text-red-400 font-bold" : priceImpact > 0.01 ? "text-orange-400 font-bold" : ""
                )}>
                  {(effectivePrice * 100).toFixed(1)}¢
                  {orderType === "market" && priceImpact > 0.01 && (
                    <span className="ml-1">
                      (+{priceImpact.toFixed(1)}%)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm border-t border-border pt-2">
                <span className="text-muted-foreground">Total Cost</span>
                <span className="font-semibold">{formatCurrency(totalCost)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Potential Payout</span>
                <span className="font-semibold text-foreground">
                  {formatCurrency(shares * 1)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">PnL</span>
                <span className={cn(
                  "font-semibold",
                  potentialReturn > 0 ? "text-green-400" : potentialReturn < 0 ? "text-red-400" : "text-foreground"
                )}>
                  {potentialReturn >= 0 ? "+" : ""}{formatCurrency(potentialReturn)} ({totalCost > 0.01 ? ((potentialReturn / totalCost) * 100).toFixed(0) : 0}%)
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Insufficient Liquidity Warning */}
      {exceedsLiquidity && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
          <p className="text-sm text-red-400">
            {tradeMode === "buy" 
              ? `⚠ Insufficient Liquidity! The order book can only fill ${formatCurrency(maxFillableAmount)} of your order. Please reduce your amount.`
              : `⚠ Insufficient Liquidity! The order book can only buy ${maxFillableAmount.toFixed(2)} shares. Please reduce your amount.`
            }
          </p>
        </div>
      )}

      {/* Error Message */}
      {(error || orderError) && !hasInsufficientBalance && !exceedsLiquidity && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2">
          <p className="text-sm text-destructive">{error || orderError?.message}</p>
        </div>
      )}

      {/* Success Message */}
      {showSuccess && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg px-3 py-2">
          <p className="text-sm text-green-400 font-medium">Order placed successfully!</p>
        </div>
      )}

      {/* Insufficient Balance Warning */}
      {hasInsufficientBalance && !exceedsLiquidity && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
          <p className="text-sm text-amber-400">
            Insufficient balance. You need {formatCurrency(totalCost - usdcBalance)} more.
          </p>
        </div>
      )}
      
      {/* Exceeds Owned Shares Warning */}
      {exceedsOwnedShares && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
          <p className="text-sm text-red-400">
            You only own {ownedShares.toFixed(2)} shares. Cannot sell more than you own.
          </p>
        </div>
      )}

      {/* Place Order Button */}
      <button
        onClick={handlePlaceOrder}
        disabled={buttonConfig.disabled}
        className={cn(
          "w-full py-3 rounded-lg font-bold text-white transition-all",
          buttonConfig.disabled
            ? "bg-muted text-muted-foreground cursor-not-allowed"
            : tradeMode === "buy"
            ? selectedOutcome === "yes"
              ? "bg-green-600 hover:bg-green-500"
              : "bg-red-600 hover:bg-red-500"
            : "bg-orange-600 hover:bg-orange-500"
        )}
      >
        {buttonConfig.text}
      </button>

      {/* Not connected hint */}
      {!clobClient && !isGeoblocked && (
        <p className="text-xs text-muted-foreground text-center">
          Connect your wallet and initialize a trading session to place orders
        </p>
      )}
    </div>
  );
}
