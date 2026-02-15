"use client";

/**
 * WebSocket-based Market Price Hook
 * 
 * Subscribes to Polymarket's WebSocket for real-time price updates.
 * Returns current best bid/ask which represents the market price.
 * 
 * @see https://docs.polymarket.com/developers/CLOB/websocket/market-channel
 */

import { useState, useEffect, useRef, useCallback } from "react";

export type MarketPrice = {
  yesPrice: number;      // Best bid price for Yes (probability)
  noPrice: number;       // 1 - yesPrice
  bestBid: number;       // Highest buy order
  bestAsk: number;       // Lowest sell order
  midPrice: number;      // (bestBid + bestAsk) / 2
};

// WebSocket message types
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

type BookMessage = {
  event_type: "book";
  asset_id: string;
  market: string;
  bids: { price: string; size: string }[];
  asks: { price: string; size: string }[];
  timestamp: string;
  hash: string;
};

type WSMessage = BookMessage | PriceChangeMessage | { event_type: string };

interface UseMarketPriceWSOptions {
  /** The CLOB token ID for the Yes outcome */
  tokenId: string | undefined;
  /** Initial price to use before WebSocket connects */
  initialPrice?: number;
  /** Whether to enable the connection (default: true) */
  enabled?: boolean;
}

// Polymarket WebSocket URL
const WS_URL = "wss://ws-subscriptions-clob.polymarket.com/ws/market";

export default function useMarketPriceWS(options: UseMarketPriceWSOptions) {
  const { tokenId, initialPrice = 0.5, enabled = true } = options;

  const [price, setPrice] = useState<MarketPrice>({
    yesPrice: initialPrice,
    noPrice: 1 - initialPrice,
    bestBid: initialPrice,
    bestAsk: initialPrice,
    midPrice: initialPrice,
  });
  
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Track starting price for change calculation
  const startingPriceRef = useRef<number | null>(null);
  const [priceChange, setPriceChange] = useState<number>(0);

  // WebSocket ref
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentTokenIdRef = useRef<string | undefined>(tokenId);

  // Update ref when tokenId changes
  useEffect(() => {
    currentTokenIdRef.current = tokenId;
  }, [tokenId]);

  // Update price from best bid/ask
  const updatePrice = useCallback((bestBid: string, bestAsk: string) => {
    const bid = parseFloat(bestBid);
    const ask = parseFloat(bestAsk);
    
    if (isNaN(bid) || isNaN(ask)) return;

    const midPrice = (bid + ask) / 2;
    const yesPrice = midPrice; // Use mid price as the display price

    // Set starting price on first update
    if (startingPriceRef.current === null) {
      startingPriceRef.current = yesPrice;
    }

    // Calculate price change from starting price (in percentage points)
    const change = (yesPrice - startingPriceRef.current) * 100;
    setPriceChange(change);

    setPrice({
      yesPrice,
      noPrice: 1 - yesPrice,
      bestBid: bid,
      bestAsk: ask,
      midPrice,
    });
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
        setError(null);
        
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
              // Get best bid and ask from the full book
              const bids = bookMsg.bids || [];
              const asks = bookMsg.asks || [];
              
              if (bids.length > 0 && asks.length > 0) {
                // Best bid is highest, best ask is lowest
                const sortedBids = [...bids].sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
                const sortedAsks = [...asks].sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
                
                updatePrice(sortedBids[0].price, sortedAsks[0].price);
              }
            }
          } else if (message.event_type === "price_change") {
            const priceMsg = message as PriceChangeMessage;
            // Find price change for our token
            for (const change of priceMsg.price_changes) {
              if (change.asset_id === currentTokenIdRef.current) {
                updatePrice(change.best_bid, change.best_ask);
                break;
              }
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
  }, [enabled, updatePrice]);

  // Effect: Initialize on tokenId change
  useEffect(() => {
    if (!tokenId || !enabled) {
      // Reset state
      setPrice({
        yesPrice: initialPrice,
        noPrice: 1 - initialPrice,
        bestBid: initialPrice,
        bestAsk: initialPrice,
        midPrice: initialPrice,
      });
      setIsConnected(false);
      startingPriceRef.current = null;
      setPriceChange(0);
      
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    // Reset starting price for new token
    startingPriceRef.current = null;
    setPriceChange(0);
    
    // Set initial price
    setPrice({
      yesPrice: initialPrice,
      noPrice: 1 - initialPrice,
      bestBid: initialPrice,
      bestAsk: initialPrice,
      midPrice: initialPrice,
    });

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
  }, [tokenId, enabled, initialPrice, connectWebSocket]);

  return {
    price,
    priceChange,
    isConnected,
    error,
  };
}
