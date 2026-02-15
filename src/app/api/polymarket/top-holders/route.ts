import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const GAMMA_API_URL = "https://gamma-api.polymarket.com";

// Maximum holders to return per side
const MAX_HOLDERS_PER_SIDE = 20;

// Response structure from Polymarket /holders endpoint
interface HolderFromAPI {
  proxyWallet: string;
  bio?: string;
  asset?: string;
  pseudonym?: string;
  amount: number;
  displayUsernamePublic?: boolean;
  outcomeIndex?: number;
  name?: string;
  profileImage?: string;
  profileImageOptimized?: string;
}

interface HoldersResponse {
  token: string;
  holders: HolderFromAPI[];
}

interface HolderData {
  address: string;
  username?: string;
  avatar?: string;
  shares: number;
  avgEntry: number;
  pnl: number;
  pnlPercent?: number;
  isMarketMaker?: boolean;
}

// Simple in-memory cache for profile lookups
const profileCache = new Map<string, { username?: string; avatar?: string; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchProfile(address: string): Promise<{ username?: string; avatar?: string }> {
  // Check cache first
  const cached = profileCache.get(address);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return { username: cached.username, avatar: cached.avatar };
  }

  try {
    const response = await fetch(`${GAMMA_API_URL}/public-profile?address=${address}`, {
      headers: { Accept: "application/json" },
    });

    if (response.ok) {
      const data = await response.json();
      const result = {
        username: data.username || data.name || data.pseudonym || undefined,
        avatar: data.profileImageOptimized || data.profileImage || undefined,
      };
      profileCache.set(address, { ...result, timestamp: Date.now() });
      return result;
    }
  } catch (error) {
    console.error(`[top-holders] Failed to fetch profile for ${address}:`, error);
  }

  profileCache.set(address, { timestamp: Date.now() });
  return {};
}

// Fetch position data for a specific user to get avgPrice and pnl
async function fetchUserPosition(
  userAddress: string,
  tokenId: string
): Promise<{ avgPrice: number; curPrice: number; pnl: number } | null> {
  try {
    // Fetch all positions for user (API ignores asset param, we filter client-side)
    const url = `${POLYMARKET_DATA_API}/positions?user=${userAddress}`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (response.ok) {
      const data = await response.json();
      // Response is an array of positions
      const positions = Array.isArray(data) ? data : [];
      // Find the position matching our token
      const position = positions.find((p: any) => p.asset === tokenId);

      if (position) {
        // Total P&L = cashPnl (unrealized) + realizedPnl (realized from partial sells)
        const cashPnl = parseFloat(position.cashPnl || "0");
        const realizedPnl = parseFloat(position.realizedPnl || "0");
        const totalPnl = cashPnl + realizedPnl;

        return {
          avgPrice: parseFloat(position.avgPrice || "0"),
          curPrice: parseFloat(position.curPrice || position.avgPrice || "0"),
          pnl: totalPnl,
        };
      }
    }
  } catch (error) {
    // Silently fail - we'll just show 0 for avgEntry and pnl
    console.error(`[top-holders] Failed to fetch position for ${userAddress}:`, error);
  }
  return null;
}

async function fetchHoldersForMarket(
  conditionId: string,
  limit: number = MAX_HOLDERS_PER_SIDE
): Promise<HoldersResponse[]> {
  try {
    const params = new URLSearchParams({
      market: conditionId,
      limit: String(Math.min(limit, MAX_HOLDERS_PER_SIDE)),
      minBalance: "1",
    });

    const url = `${POLYMARKET_DATA_API}/holders?${params}`;
    console.log("[top-holders] Fetching holders:", url);

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[top-holders] Holders API error: ${response.status}`, errorText);
      return [];
    }

    const data = await response.json();
    console.log("[top-holders] Holders response sample:", JSON.stringify(data).slice(0, 500));

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("[top-holders] Failed to fetch holders:", error);
    return [];
  }
}

async function categorizeAndEnrichHolders(
  holdersData: HoldersResponse[],
  yesTokenId?: string,
  noTokenId?: string,
  limit: number = MAX_HOLDERS_PER_SIDE
): Promise<{ yesHolders: HolderData[]; noHolders: HolderData[] }> {
  const yesHoldersRaw: { holder: HolderFromAPI; tokenId: string }[] = [];
  const noHoldersRaw: { holder: HolderFromAPI; tokenId: string }[] = [];

  // Categorize holders by token
  for (const tokenData of holdersData) {
    const isYesToken = yesTokenId ? tokenData.token === yesTokenId : false;
    const isNoToken = noTokenId ? tokenData.token === noTokenId : false;
    const holders = tokenData.holders || [];

    for (const holder of holders) {
      if (holder.amount <= 0) continue;

      const item = { holder, tokenId: tokenData.token };

      if (isYesToken) {
        yesHoldersRaw.push(item);
      } else if (isNoToken) {
        noHoldersRaw.push(item);
      } else if (holder.outcomeIndex !== undefined) {
        // Fallback to outcomeIndex (0 = Yes, 1 = No)
        if (holder.outcomeIndex === 0) {
          yesHoldersRaw.push(item);
        } else if (holder.outcomeIndex === 1) {
          noHoldersRaw.push(item);
        }
      } else {
        // If we can't categorize, use token order (first = Yes, second = No)
        const tokenIndex = holdersData.indexOf(tokenData);
        if (tokenIndex === 0) {
          yesHoldersRaw.push(item);
        } else if (tokenIndex === 1) {
          noHoldersRaw.push(item);
        }
      }
    }
  }

  // Sort by shares descending
  yesHoldersRaw.sort((a, b) => b.holder.amount - a.holder.amount);
  noHoldersRaw.sort((a, b) => b.holder.amount - a.holder.amount);

  // Limit to top N
  const topYes = yesHoldersRaw.slice(0, limit);
  const topNo = noHoldersRaw.slice(0, limit);

  // Collect unique addresses for profile lookup
  const addresses = new Set<string>();
  for (const item of [...topYes, ...topNo]) {
    if (item.holder.proxyWallet) addresses.add(item.holder.proxyWallet);
  }

  // Fetch profiles in parallel (batch of 5 to avoid rate limits)
  const profileMap = new Map<string, { username?: string; avatar?: string }>();
  const addressArray = Array.from(addresses);

  for (let i = 0; i < addressArray.length; i += 5) {
    const batch = addressArray.slice(i, i + 5);
    const profiles = await Promise.all(batch.map(addr => fetchProfile(addr)));
    batch.forEach((addr, idx) => profileMap.set(addr, profiles[idx]));
  }

  // Fetch position data for ALL holders to get avgPrice and pnl
  const positionDataMap = new Map<string, { avgPrice: number; curPrice: number; pnl: number }>();

  // Combine all holders for position data fetching
  const topHoldersToEnrich = [
    ...topYes.map(item => ({ address: item.holder.proxyWallet, tokenId: item.tokenId })),
    ...topNo.map(item => ({ address: item.holder.proxyWallet, tokenId: item.tokenId })),
  ];

  // Fetch position data in larger batches (10 concurrent requests)
  for (let i = 0; i < topHoldersToEnrich.length; i += 10) {
    const batch = topHoldersToEnrich.slice(i, i + 10);
    const positions = await Promise.all(
      batch.map(item => fetchUserPosition(item.address, item.tokenId))
    );
    batch.forEach((item, idx) => {
      if (positions[idx]) {
        positionDataMap.set(`${item.address}-${item.tokenId}`, positions[idx]!);
      }
    });
  }

  // Convert to HolderData format
  const convertToHolderData = (item: { holder: HolderFromAPI; tokenId: string }): HolderData => {
    const { holder, tokenId } = item;
    const profile = profileMap.get(holder.proxyWallet) || {};
    const positionData = positionDataMap.get(`${holder.proxyWallet}-${tokenId}`);

    // Check if username should be displayed
    const shouldShowUsername = holder.displayUsernamePublic !== false;
    const username = shouldShowUsername
      ? (profile.username || holder.name || holder.pseudonym)
      : undefined;

    // Detect market makers: they have shares but avgPrice is 0 (acquired via minting/transfers, not trading)
    const hasShares = holder.amount > 0;
    const avgPrice = positionData?.avgPrice || 0;
    const isMarketMaker = hasShares && avgPrice === 0;

    return {
      address: holder.proxyWallet || "",
      username,
      avatar: profile.avatar || holder.profileImageOptimized || holder.profileImage,
      shares: holder.amount,
      avgEntry: avgPrice,
      pnl: positionData?.pnl || 0,
      pnlPercent: positionData && positionData.avgPrice > 0
        ? ((positionData.curPrice - positionData.avgPrice) / positionData.avgPrice) * 100
        : 0,
      isMarketMaker,
    };
  };

  return {
    yesHolders: topYes.map(convertToHolderData),
    noHolders: topNo.map(convertToHolderData),
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conditionId = searchParams.get("conditionId");
  const yesTokenId = searchParams.get("yesTokenId");
  const noTokenId = searchParams.get("noTokenId");
  const limitParam = searchParams.get("limit");
  const limit = Math.min(parseInt(limitParam || "20", 10), MAX_HOLDERS_PER_SIDE);

  // Also support legacy marketId parameter as fallback
  const marketId = searchParams.get("marketId");
  const effectiveConditionId = conditionId || marketId;

  if (!effectiveConditionId) {
    return NextResponse.json(
      { error: "conditionId (or marketId) is required" },
      { status: 400 }
    );
  }

  console.log("[top-holders] Request params:", {
    conditionId: effectiveConditionId,
    yesTokenId,
    noTokenId,
    limit,
  });

  try {
    // Fetch holders from the /holders endpoint (this was working)
    const holdersData = await fetchHoldersForMarket(effectiveConditionId, limit);

    if (holdersData.length === 0) {
      console.log("[top-holders] No holders data returned");
      return NextResponse.json({
        yes: [],
        no: [],
        yesCount: 0,
        noCount: 0,
      });
    }

    // Categorize and enrich with profile + position data
    const { yesHolders, noHolders } = await categorizeAndEnrichHolders(
      holdersData,
      yesTokenId || undefined,
      noTokenId || undefined,
      limit
    );

    console.log("[top-holders] Result:", {
      yesCount: yesHolders.length,
      noCount: noHolders.length,
    });

    return NextResponse.json({
      yes: yesHolders,
      no: noHolders,
      yesCount: yesHolders.length,
      noCount: noHolders.length,
    });
  } catch (error) {
    console.error("[top-holders] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch top holders" },
      { status: 500 }
    );
  }
}
