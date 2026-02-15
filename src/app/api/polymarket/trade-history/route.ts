import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const GAMMA_API_URL = "https://gamma-api.polymarket.com";

// Profile cache to avoid repeated requests for the same address
const profileCache = new Map<string, { username?: string; profileImage?: string }>();

interface TradeData {
  id?: string;
  taker_order_id?: string;
  market?: string;
  asset_id?: string;
  side?: "BUY" | "SELL" | "buy" | "sell";
  size?: string;
  fee_rate_bps?: string;
  price?: string;
  status?: string;
  // Timestamps - API may use different field names
  timestamp?: string | number;  // Current API uses this
  match_time?: string;          // Legacy field
  last_update?: string;         // Legacy field
  createdAt?: string;           // Alternative field
  outcome?: string;
  bucket_index?: string;
  outcomeIndex?: string | number;
  owner?: string;
  maker_address?: string;
  proxyWallet?: string;
  maker?: string;
  taker?: string;
  transaction_hash?: string;
  transactionHash?: string;
  trader_side?: "TAKER" | "MAKER";
}

export interface ProcessedTrade {
  id: string;
  type: "buy" | "sell";
  amount: number; // USD value
  shares: number;
  price: number; // Price per share (0-1)
  outcome: "yes" | "no";
  marketName?: string;
  time: string; // ISO timestamp
  relativeTime: string; // e.g., "1d", "2h"
  transactionHash?: string;
  traderAddress: string;
  traderUsername?: string;
}

async function fetchProfile(address: string): Promise<{ username?: string; profileImage?: string }> {
  // Check cache first
  if (profileCache.has(address)) {
    return profileCache.get(address)!;
  }

  try {
    const response = await fetch(
      `${GAMMA_API_URL}/public-profile?address=${address}`,
      {
        headers: { "Content-Type": "application/json" },
        next: { revalidate: 300 }, // Cache for 5 minutes
      }
    );

    if (!response.ok) {
      profileCache.set(address, {});
      return {};
    }

    const data = await response.json();
    const profile = {
      username: data.username || data.name || undefined,
      profileImage: data.profileImage || data.avatar || undefined,
    };
    profileCache.set(address, profile);
    return profile;
  } catch (error) {
    console.error(`Failed to fetch profile for ${address}:`, error);
    profileCache.set(address, {});
    return {};
  }
}

function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const tradeTime = new Date(timestamp).getTime();

  // Handle invalid timestamps
  if (isNaN(tradeTime)) {
    return "?";
  }

  const diffMs = now - tradeTime;

  // Handle future timestamps or very recent
  if (diffMs < 0) return "now";

  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);

  if (diffSeconds < 60) return `${diffSeconds}s`;
  if (diffMinutes < 60) return `${diffMinutes}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return `${diffWeeks}w`;
}

// Helper to extract timestamp from trade (handles different field names and formats)
function getTradeTimestamp(trade: TradeData): string {
  // Try different timestamp fields
  let timestamp = trade.timestamp || trade.match_time || trade.last_update || trade.createdAt;

  if (!timestamp) {
    return new Date().toISOString(); // Fallback to now
  }

  // If timestamp is a number (Unix epoch in seconds or milliseconds)
  if (typeof timestamp === "number") {
    // If it's in seconds (< year 3000 in seconds), convert to ms
    if (timestamp < 100000000000) {
      timestamp = timestamp * 1000;
    }
    return new Date(timestamp).toISOString();
  }

  // If it's a string, try to parse it
  const parsed = new Date(timestamp);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString(); // Fallback
}

// Helper to extract trader address from trade (handles different field names)
function getTraderAddress(trade: TradeData): string {
  return (
    trade.proxyWallet ||
    trade.taker ||
    trade.maker ||
    trade.owner ||
    trade.maker_address ||
    ""
  );
}

function determineOutcome(trade: TradeData, yesTokenId?: string, noTokenId?: string): "yes" | "no" {
  // Prefer token ID matching if available
  if (yesTokenId && trade.asset_id === yesTokenId) return "yes";
  if (noTokenId && trade.asset_id === noTokenId) return "no";

  // Fallback to outcome field
  const outcome = (trade.outcome || "").toLowerCase();
  if (outcome === "yes" || outcome === "true" || outcome === "1") return "yes";
  if (outcome === "no" || outcome === "false" || outcome === "0") return "no";

  // Check outcomeIndex (0 = Yes, 1 = No typically for binary markets)
  const outcomeIdx = trade.outcomeIndex ?? trade.bucket_index;
  if (outcomeIdx === 0 || outcomeIdx === "0") return "yes";
  if (outcomeIdx === 1 || outcomeIdx === "1") return "no";

  // Default to "yes" if we can't determine
  return "yes";
}

async function fetchUserTrades(
  userAddress: string,
  conditionId: string,
  limit: number = 50
): Promise<TradeData[]> {
  try {
    const params = new URLSearchParams({
      user: userAddress,
      market: conditionId,
      limit: String(limit),
    });

    const response = await fetch(`${POLYMARKET_DATA_API}/trades?${params}`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      console.error(`Trades API error: ${response.status}`);
      return [];
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Failed to fetch trades:", error);
    return [];
  }
}

async function processTrades(
  trades: TradeData[],
  yesTokenId?: string,
  noTokenId?: string
): Promise<ProcessedTrade[]> {
  // Sort by timestamp descending (most recent first)
  const sorted = [...trades].sort((a, b) => {
    const timeA = new Date(getTradeTimestamp(a)).getTime();
    const timeB = new Date(getTradeTimestamp(b)).getTime();
    return timeB - timeA;
  });

  // Process each trade with profile lookup
  const processed = await Promise.all(
    sorted.map(async (trade, index) => {
      const size = parseFloat(trade.size || "0");
      const price = parseFloat(trade.price || "0");
      const amount = size * price; // USD value = shares * price

      // Determine trader address (handle different field names)
      const traderAddress = getTraderAddress(trade);

      // Fetch profile for the trader (only if we have an address)
      const profile = traderAddress ? await fetchProfile(traderAddress) : {};

      // Get timestamp in ISO format
      const tradeTime = getTradeTimestamp(trade);

      // Determine trade side (handle different casing)
      const side = (trade.side || "").toUpperCase();
      const isBuy = side === "BUY";

      // Generate unique ID (combine available fields to ensure uniqueness)
      const tradeId =
        trade.id ||
        trade.taker_order_id ||
        `${tradeTime}-${traderAddress}-${index}`;

      const processedTrade: ProcessedTrade = {
        id: tradeId,
        type: isBuy ? "buy" : "sell",
        amount,
        shares: size,
        price,
        outcome: determineOutcome(trade, yesTokenId, noTokenId),
        time: tradeTime,
        relativeTime: formatRelativeTime(tradeTime),
        transactionHash: trade.transaction_hash || trade.transactionHash,
        traderAddress,
        traderUsername: profile.username,
      };

      return processedTrade;
    })
  );

  return processed;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const userAddress = searchParams.get("user");
  const conditionId = searchParams.get("conditionId");
  const yesTokenId = searchParams.get("yesTokenId");
  const noTokenId = searchParams.get("noTokenId");
  const limitParam = searchParams.get("limit");
  const limit = Math.min(parseInt(limitParam || "50", 10), 100);

  // Also support legacy marketId parameter as fallback
  const marketId = searchParams.get("marketId");
  const effectiveConditionId = conditionId || marketId;

  if (!userAddress) {
    return NextResponse.json(
      { error: "user address is required" },
      { status: 400 }
    );
  }

  if (!effectiveConditionId) {
    return NextResponse.json(
      { error: "conditionId (or marketId) is required" },
      { status: 400 }
    );
  }

  try {
    // Fetch trades for the user in this market
    const trades = await fetchUserTrades(userAddress, effectiveConditionId, limit);

    if (trades.length === 0) {
      // No trades found - return empty but valid response
      return NextResponse.json({
        trades: [],
        count: 0,
      });
    }

    // Process trades to get formatted data
    const processedTrades = await processTrades(
      trades,
      yesTokenId || undefined,
      noTokenId || undefined
    );

    return NextResponse.json({
      trades: processedTrades,
      count: processedTrades.length,
    });
  } catch (error) {
    console.error("Error fetching trade history:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch trade history" },
      { status: 500 }
    );
  }
}
