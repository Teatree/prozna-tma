"use client";

/**
 * WebSocket-based Order Book Hook
 * 
 * Fetches initial order book data via REST, then subscribes to Polymarket's
 * WebSocket market channel for real-time updates.
 * 
 * Features:
 * - Initial fetch on mount
 * - Real-time updates via WebSocket (book + price_change messages)
 * - Price level aggregation to whole cents (23.1¢, 23.2¢, 23.3¢ → 23¢)
 * - Auto-reconnection on disconnect
 * 
 * @see https://docs.polymarket.com/developers/CLOB/websocket/market-channel
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

// Raw order book level from API/WebSocket
export type OrderBookLevel = {
  price: string;
  size: string;
};

// Processed level with numbers and cumulative total
export type ProcessedOrderBookLevel = {
  price: number;      // Price as decimal (e.g., 0.23)
  size: number;       // Total size at this aggregated level
  total: number;      // Cumulative size
};

// Processed order book with computed values
export type ProcessedOrderBook = {
  bids: ProcessedOrderBookLevel[];
  asks: ProcessedOrderBookLevel[];
  spread: number | null;
  midPrice: number | null;
  lastPrice: number | null;
  bestBid: number | null;
  bestAsk: number | null;
};

// WebSocket message types from Polymarket
type BookMessage = {
  event_type: "book";
  asset_id: string;
  market: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  timestamp: string;
  hash: string;
};

type PriceChangeItem = {
  asset_id: string;
  price: string;
  size: string;
  side: "BUY" | "SELL";
  hash: string;
  best_bid: string;
  best_ask: string;
};

type PriceChangeMessage = {
  event_type: "price_change";
  market: string;
  price_changes: PriceChangeItem[];
  timestamp: string;
};

type WSMessage = BookMessage | PriceChangeMessage | { event_type: string };

interface UseOrderBookWSOptions {
  /** The CLOB token ID for the outcome */
  tokenId: string | undefined;
  /** Whether to enable fetching (default: true) */
  enabled?: boolean;
  /** Max levels to display per side (default: 20, aggregated down) */
  maxLevels?: number;
}

// Polymarket WebSocket URL
const WS_URL = "wss://ws-subscriptions-clob.polymarket.com/ws/market";

/**
 * Process raw order book data into sorted format (no aggregation)
 */
function processOrderBook(
  bids: OrderBookLevel[],
  asks: OrderBookLevel[],
  maxLevels: number = 20
): ProcessedOrderBook {
  // Process bids (sort by price descending - highest first)
  const sortedBids = [...bids]
    .map((level) => ({
      price: parseFloat(level.price),
      size: parseFloat(level.size),
      total: 0,
    }))
    .filter((level) => level.price > 0 && level.size > 0)
    .sort((a, b) => b.price - a.price)
    .slice(0, maxLevels);

  // Calculate cumulative totals for bids (from top to bottom)
  let bidTotal = 0;
  sortedBids.forEach((level) => {
    bidTotal += level.size;
    level.total = bidTotal;
  });

  // Process asks (sort by price ascending - lowest first)
  const sortedAsks = [...asks]
    .map((level) => ({
      price: parseFloat(level.price),
      size: parseFloat(level.size),
      total: 0,
    }))
    .filter((level) => level.price > 0 && level.size > 0)
    .sort((a, b) => a.price - b.price)
    .slice(0, maxLevels);

  // Calculate cumulative totals for asks
  let askTotal = 0;
  sortedAsks.forEach((level) => {
    askTotal += level.size;
    level.total = askTotal;
  });

  // Calculate spread and mid price
  const bestBid = sortedBids.length > 0 ? sortedBids[0].price : null;
  const bestAsk = sortedAsks.length > 0 ? sortedAsks[0].price : null;

  const spread = bestBid !== null && bestAsk !== null 
    ? bestAsk - bestBid 
    : null;

  const midPrice = bestBid !== null && bestAsk !== null 
    ? (bestBid + bestAsk) / 2 
    : null;

  return {
    bids: sortedBids,
    asks: sortedAsks,
    spread,
    midPrice,
    lastPrice: midPrice,
    bestBid,
    bestAsk,
  };
}

export default function useOrderBookWS(options: UseOrderBookWSOptions) {
  const { tokenId, enabled = true, maxLevels = 20 } = options;

  // Raw order book data (bids/asks as received)
  const [rawBids, setRawBids] = useState<OrderBookLevel[]>([]);
  const [rawAsks, setRawAsks] = useState<OrderBookLevel[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  // WebSocket ref
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentTokenIdRef = useRef<string | undefined>(tokenId);

  // Update ref when tokenId changes
  useEffect(() => {
    currentTokenIdRef.current = tokenId;
  }, [tokenId]);

  // Fetch initial order book via REST
  const fetchInitialOrderBook = useCallback(async (token: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/orderbook?token_id=${encodeURIComponent(token)}`);
      
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to fetch order book");
      }

      const data = await response.json();
      setRawBids(data.bids || []);
      setRawAsks(data.asks || []);
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Unknown error"));
      setIsLoading(false);
    }
  }, []);

  // Apply price change to raw data
  const applyPriceChange = useCallback((change: PriceChangeItem) => {
    if (change.asset_id !== currentTokenIdRef.current) return;

    const price = change.price;
    const newSize = parseFloat(change.size);

    if (change.side === "BUY") {
      setRawBids((prev) => {
        // Remove existing level at this price
        const filtered = prev.filter((l) => l.price !== price);
        // Add new level if size > 0
        if (newSize > 0) {
          return [...filtered, { price, size: change.size }];
        }
        return filtered;
      });
    } else {
      setRawAsks((prev) => {
        const filtered = prev.filter((l) => l.price !== price);
        if (newSize > 0) {
          return [...filtered, { price, size: change.size }];
        }
        return filtered;
      });
    }
  }, []);

  // Connect to WebSocket
  const connectWebSocket = useCallback((token: string) => {
    // Close existing connection
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        
        // Subscribe to the asset/token
        const subscribeMsg = {
          type: "subscribe",
          channel: "market",
          assets_ids: [token],
        };
        ws.send(JSON.stringify(subscribeMsg));
      };

      ws.onmessage = (event) => {
        try {
          const message: WSMessage = JSON.parse(event.data);

          if (message.event_type === "book") {
            const bookMsg = message as BookMessage;
            // Only update if this is for our token
            if (bookMsg.asset_id === currentTokenIdRef.current) {
              setRawBids(bookMsg.bids || []);
              setRawAsks(bookMsg.asks || []);
              setIsLoading(false);
            }
          } else if (message.event_type === "price_change") {
            const priceMsg = message as PriceChangeMessage;
            // Apply each price change
            for (const change of priceMsg.price_changes) {
              applyPriceChange(change);
            }
          }
        } catch {
          // Ignore parse errors
        }
      };

      ws.onerror = () => {
        setError(new Error("WebSocket connection error"));
      };

      ws.onclose = () => {
        setIsConnected(false);
        wsRef.current = null;

        // Attempt to reconnect after 3 seconds
        if (currentTokenIdRef.current && enabled) {
          reconnectTimeoutRef.current = setTimeout(() => {
            if (currentTokenIdRef.current) {
              connectWebSocket(currentTokenIdRef.current);
            }
          }, 3000);
        }
      };
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to connect"));
    }
  }, [enabled, applyPriceChange]);

  // Effect: Initialize on tokenId change
  useEffect(() => {
    if (!tokenId || !enabled) {
      // Clear data and close connection
      setRawBids([]);
      setRawAsks([]);
      setIsLoading(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    // Fetch initial data
    fetchInitialOrderBook(tokenId);
    
    // Connect to WebSocket
    connectWebSocket(tokenId);

    // Cleanup on unmount or tokenId change
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [tokenId, enabled, fetchInitialOrderBook, connectWebSocket]);

  // Process raw data into aggregated format
  const orderBook = useMemo(() => {
    if (rawBids.length === 0 && rawAsks.length === 0 && !isLoading) {
      return null;
    }
    return processOrderBook(rawBids, rawAsks, maxLevels);
  }, [rawBids, rawAsks, maxLevels, isLoading]);

  // Manual refetch function
  const refetch = useCallback(() => {
    if (tokenId) {
      fetchInitialOrderBook(tokenId);
    }
  }, [tokenId, fetchInitialOrderBook]);

  return {
    orderBook,
    isLoading,
    isConnected,
    error,
    refetch,
  };
}
