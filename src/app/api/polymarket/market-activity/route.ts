import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const GAMMA_API_URL = "https://gamma-api.polymarket.com";

// Profile cache to avoid repeated requests for the same address
const profileCache = new Map<string, { username?: string; profileImage?: string }>();

// Polymarket trades API response fields
// The API may return different field names depending on the endpoint version
interface TradeData {
  // ID fields
  id?: string;
  taker_order_id?: string;

  // Market/asset identification
  market?: string;
  conditionId?: string;
  asset?: string;        // Token ID (current API)
  asset_id?: string;     // Token ID (legacy)

  // Trade details
  side?: "BUY" | "SELL" | "buy" | "sell";
  size?: string;
  price?: string;

  // Timestamps - API may use different field names
  timestamp?: string | number;  // Current API uses this
  match_time?: string;          // Legacy field
  last_update?: string;         // Legacy field
  createdAt?: string;           // Alternative field

  // Outcome info
  outcome?: string;
  outcomeName?: string;
  bucket_index?: string;
  outcomeIndex?: string | number;

  // Trader info - API may use different field names
  proxyWallet?: string;   // Current API uses this
  owner?: string;         // Legacy field
  maker_address?: string; // Legacy field
  maker?: string;         // Alternative
  taker?: string;         // Alternative

  // Additional fields
  transaction_hash?: string;
  transactionHash?: string;
  status?: string;
  fee_rate_bps?: string;
  trader_side?: "TAKER" | "MAKER";
}

export interface ActivityTrade {
  id: string;
  type: "buy" | "sell";
  amount: number; // USD value
  shares: number;
  price: number; // Price per share (0-1)
  outcome: "yes" | "no";
  time: string; // ISO timestamp
  relativeTime: string; // e.g., "1m", "54s", "2m"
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

  // Very short format for activity feed
  if (diffSeconds < 60) return `${diffSeconds}s`;
  if (diffMinutes < 60) return `${diffMinutes}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return `${diffWeeks}w`;
}

function determineOutcome(trade: TradeData, yesTokenId?: string, noTokenId?: string): "yes" | "no" {
  // Get the asset/token ID from the trade (handle different field names)
  const assetId = trade.asset || trade.asset_id || "";

  // Prefer token ID matching if available
  if (yesTokenId && assetId === yesTokenId) return "yes";
  if (noTokenId && assetId === noTokenId) return "no";

  // Fallback to outcome field
  const outcome = (trade.outcome || trade.outcomeName || "").toLowerCase();
  if (outcome === "yes" || outcome === "true" || outcome === "1") return "yes";
  if (outcome === "no" || outcome === "false" || outcome === "0") return "no";

  // Check outcomeIndex (0 = Yes, 1 = No typically for binary markets)
  const outcomeIdx = trade.outcomeIndex ?? trade.bucket_index;
  if (outcomeIdx === 0 || outcomeIdx === "0") return "yes";
  if (outcomeIdx === 1 || outcomeIdx === "1") return "no";

  // Default to "yes" if we can't determine
  return "yes";
}

async function fetchMarketTrades(
  conditionId: string,
  limit: number = 50
): Promise<TradeData[]> {
  try {
    const params = new URLSearchParams({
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
    const trades = Array.isArray(data) ? data : [];

    // Debug: Log the first trade to understand API response structure
    if (trades.length > 0) {
      console.log("[market-activity] Sample trade structure:", JSON.stringify(trades[0], null, 2));
    }

    return trades;
  } catch (error) {
    console.error("Failed to fetch market trades:", error);
    return [];
  }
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

async function processTrades(
  trades: TradeData[],
  yesTokenId?: string,
  noTokenId?: string
): Promise<ActivityTrade[]> {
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

      const activityTrade: ActivityTrade = {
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

      return activityTrade;
    })
  );

  return processed;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conditionId = searchParams.get("conditionId");
  const yesTokenId = searchParams.get("yesTokenId");
  const noTokenId = searchParams.get("noTokenId");
  const limitParam = searchParams.get("limit");
  const limit = Math.min(parseInt(limitParam || "50", 10), 100);

  // Also support legacy marketId parameter as fallback
  const marketId = searchParams.get("marketId");
  const effectiveConditionId = conditionId || marketId;

  if (!effectiveConditionId) {
    return NextResponse.json(
      { error: "conditionId (or marketId) is required" },
      { status: 400 }
    );
  }

  try {
    // Fetch ALL trades for this market (not filtered by user)
    const trades = await fetchMarketTrades(effectiveConditionId, limit);

    if (trades.length === 0) {
      // No trades found - return empty but valid response
      return NextResponse.json({
        trades: [],
        count: 0,
      });
    }

    // Process trades to get formatted data with profile info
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
    console.error("Error fetching market activity:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch market activity" },
      { status: 500 }
    );
  }
}
