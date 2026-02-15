import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const GAMMA_API_URL = "https://gamma-api.polymarket.com";

// Profile cache to avoid repeated requests for the same address
const profileCache = new Map<
  string,
  { username?: string; profileImage?: string }
>();

// Market cache to avoid repeated requests for the same market
const marketCache = new Map<
  string,
  { title?: string; icon?: string; slug?: string }
>();

// Polymarket trades API response fields
interface TradeData {
  // ID fields
  id?: string;
  taker_order_id?: string;

  // Market/asset identification
  market?: string;
  conditionId?: string;
  asset?: string;
  asset_id?: string;

  // Trade details
  side?: "BUY" | "SELL" | "buy" | "sell";
  size?: string;
  price?: string;

  // Timestamps
  timestamp?: string | number;
  match_time?: string;
  last_update?: string;
  createdAt?: string;

  // Outcome info
  outcome?: string;
  outcomeName?: string;
  bucket_index?: string;
  outcomeIndex?: string | number;

  // Trader info
  proxyWallet?: string;
  owner?: string;
  maker_address?: string;
  maker?: string;
  taker?: string;

  // Additional fields
  transaction_hash?: string;
  transactionHash?: string;
  status?: string;
  fee_rate_bps?: string;
  trader_side?: "TAKER" | "MAKER";
}

/**
 * Processed trade for PNL history calculation
 */
export interface UserTrade {
  id: string;
  type: "buy" | "sell";
  amount: number; // USD value (size * price)
  shares: number;
  price: number; // Price per share (0-1)
  outcome: "yes" | "no";
  marketId: string; // conditionId / market
  marketTitle?: string;
  marketIcon?: string;
  marketSlug?: string;
  time: string; // ISO timestamp
  relativeTime: string; // e.g., "1d", "2h"
  transactionHash?: string;
  traderAddress: string;
  traderUsername?: string;
}

/**
 * Response structure for user trades
 */
export interface UserTradesResponse {
  trades: UserTrade[];
  count: number;
  hasMore: boolean;
}

/**
 * Validate Ethereum address format
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Format relative time from timestamp
 */
export function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const tradeTime = new Date(timestamp).getTime();

  if (isNaN(tradeTime)) {
    return "?";
  }

  const diffMs = now - tradeTime;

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

/**
 * Extract timestamp from trade (handles different field names and formats)
 */
export function getTradeTimestamp(trade: TradeData): string {
  let timestamp =
    trade.timestamp || trade.match_time || trade.last_update || trade.createdAt;

  if (!timestamp) {
    return new Date().toISOString();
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

  return new Date().toISOString();
}

/**
 * Extract trader address from trade (handles different field names)
 */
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

/**
 * Get market ID from trade
 */
function getMarketId(trade: TradeData): string {
  return trade.market || trade.conditionId || "";
}

/**
 * Determine outcome from trade data
 */
export function determineOutcome(trade: TradeData): "yes" | "no" {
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

/**
 * Fetch user profile from Gamma API
 */
async function fetchProfile(
  address: string
): Promise<{ username?: string; profileImage?: string }> {
  if (profileCache.has(address)) {
    return profileCache.get(address)!;
  }

  try {
    const response = await fetch(
      `${GAMMA_API_URL}/public-profile?address=${address}`,
      {
        headers: { "Content-Type": "application/json" },
        next: { revalidate: 300 },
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
    console.error(`[user-trades] Failed to fetch profile for ${address}:`, error);
    profileCache.set(address, {});
    return {};
  }
}

/**
 * Fetch market info from Gamma API
 */
async function fetchMarketInfo(
  conditionId: string
): Promise<{ title?: string; icon?: string; slug?: string }> {
  if (marketCache.has(conditionId)) {
    return marketCache.get(conditionId)!;
  }

  try {
    const response = await fetch(
      `${GAMMA_API_URL}/markets?condition_id=${conditionId}`,
      {
        headers: { "Content-Type": "application/json" },
        next: { revalidate: 600 },
      }
    );

    if (!response.ok) {
      marketCache.set(conditionId, {});
      return {};
    }

    const data = await response.json();
    const markets = Array.isArray(data) ? data : [];

    if (markets.length === 0) {
      marketCache.set(conditionId, {});
      return {};
    }

    const market = markets[0];
    const info = {
      title: market.question || market.title || undefined,
      icon: market.icon || market.image || undefined,
      slug: market.slug || market.eventSlug || undefined,
    };
    marketCache.set(conditionId, info);
    return info;
  } catch (error) {
    console.error(
      `[user-trades] Failed to fetch market info for ${conditionId}:`,
      error
    );
    marketCache.set(conditionId, {});
    return {};
  }
}

/**
 * Fetch all trades for a user across all markets
 */
async function fetchUserTrades(
  userAddress: string,
  limit: number = 100,
  offset: number = 0
): Promise<TradeData[]> {
  try {
    const params = new URLSearchParams({
      user: userAddress,
      limit: String(limit),
      offset: String(offset),
    });

    const response = await fetch(`${POLYMARKET_DATA_API}/trades?${params}`, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      console.error(`[user-trades] API error: ${response.status}`);
      return [];
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("[user-trades] Failed to fetch trades:", error);
    return [];
  }
}

/**
 * Process raw trades into structured UserTrade objects
 */
async function processTrades(
  trades: TradeData[],
  includeMarketInfo: boolean = false
): Promise<UserTrade[]> {
  // Sort by timestamp ascending (oldest first) for PNL calculation
  const sorted = [...trades].sort((a, b) => {
    const timeA = new Date(getTradeTimestamp(a)).getTime();
    const timeB = new Date(getTradeTimestamp(b)).getTime();
    return timeA - timeB;
  });

  // Collect unique market IDs for batch fetching
  const marketIds = [...new Set(sorted.map((t) => getMarketId(t)).filter(Boolean))];

  // Pre-fetch market info if needed
  if (includeMarketInfo && marketIds.length > 0) {
    await Promise.all(marketIds.slice(0, 50).map(fetchMarketInfo));
  }

  // Process each trade
  const processed = await Promise.all(
    sorted.map(async (trade, index) => {
      const size = parseFloat(trade.size || "0");
      const price = parseFloat(trade.price || "0");
      const amount = size * price;

      const traderAddress = getTraderAddress(trade);
      const marketId = getMarketId(trade);
      const tradeTime = getTradeTimestamp(trade);

      // Fetch profile only if we have an address
      const profile = traderAddress ? await fetchProfile(traderAddress) : {};

      // Get market info from cache
      const marketInfo = includeMarketInfo ? marketCache.get(marketId) || {} : {};

      // Determine trade side
      const side = (trade.side || "").toUpperCase();
      const isBuy = side === "BUY";

      // Generate unique ID
      const tradeId =
        trade.id || trade.taker_order_id || `${tradeTime}-${traderAddress}-${index}`;

      const userTrade: UserTrade = {
        id: tradeId,
        type: isBuy ? "buy" : "sell",
        amount,
        shares: size,
        price,
        outcome: determineOutcome(trade),
        marketId,
        marketTitle: marketInfo.title,
        marketIcon: marketInfo.icon,
        marketSlug: marketInfo.slug,
        time: tradeTime,
        relativeTime: formatRelativeTime(tradeTime),
        transactionHash: trade.transaction_hash || trade.transactionHash,
        traderAddress,
        traderUsername: profile.username,
      };

      return userTrade;
    })
  );

  return processed;
}

/**
 * GET /api/polymarket/user-trades?address={address}
 *
 * Fetches all trades for a user across all markets.
 * Used for PNL history calculation.
 *
 * Query Parameters:
 * - address: Ethereum wallet address (required)
 * - limit: Maximum number of trades (default: 500, max: 1000)
 * - offset: Pagination offset (default: 0)
 * - includeMarketInfo: Include market titles and icons (default: false)
 *
 * Returns:
 * - trades: Array of UserTrade objects sorted by time (oldest first)
 * - count: Number of trades returned
 * - hasMore: Whether there are more trades to fetch
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address");
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");
  const includeMarketInfo = searchParams.get("includeMarketInfo") === "true";

  // Also support "user" parameter for consistency with other endpoints
  const userAddress = address || searchParams.get("user");

  if (!userAddress) {
    return NextResponse.json(
      { error: "Address is required" },
      { status: 400 }
    );
  }

  if (!isValidAddress(userAddress)) {
    return NextResponse.json(
      { error: "Invalid Ethereum address format" },
      { status: 400 }
    );
  }

  const limit = Math.min(parseInt(limitParam || "500", 10), 1000);
  const offset = Math.max(parseInt(offsetParam || "0", 10), 0);

  try {
    // Fetch trades for the user
    const trades = await fetchUserTrades(userAddress, limit + 1, offset);

    // Check if there are more trades
    const hasMore = trades.length > limit;
    const tradesToProcess = hasMore ? trades.slice(0, limit) : trades;

    if (tradesToProcess.length === 0) {
      return NextResponse.json({
        trades: [],
        count: 0,
        hasMore: false,
      });
    }

    // Process trades to get formatted data
    const processedTrades = await processTrades(tradesToProcess, includeMarketInfo);

    const response: UserTradesResponse = {
      trades: processedTrades,
      count: processedTrades.length,
      hasMore,
    };

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  } catch (error) {
    console.error("[user-trades] Error fetching trades:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fetch user trades",
      },
      { status: 500 }
    );
  }
}
