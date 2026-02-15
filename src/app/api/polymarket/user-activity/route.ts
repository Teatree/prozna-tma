import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";

// Raw activity item from Polymarket's /activity endpoint
interface RawActivity {
  proxyWallet: string;
  timestamp: number; // Unix seconds
  conditionId: string;
  type: string; // "TRADE" | "REDEEM"
  size: number;
  usdcSize: number;
  transactionHash: string;
  price: number;
  asset: string;
  side: string; // "BUY" | "SELL" | ""
  outcomeIndex: number;
  title: string;
  slug: string;
  icon: string;
  eventSlug: string;
  outcome: string;
  name: string;
}

export interface ActivityEntry {
  id: string;
  type: "Buy" | "Sell" | "Redeem";
  amount: number;
  shares: number;
  outcome: string;
  price: number;
  market: string;
  marketIcon: string;
  marketSlug?: string;
  eventSlug?: string;
  time: string;
  relativeTime: string;
  transactionHash?: string;
}

export interface UserActivityResponse {
  activity: ActivityEntry[];
  count: number;
  hasMore: boolean;
}

function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function formatRelativeTime(isoTime: string): string {
  const diffMs = Date.now() - new Date(isoTime).getTime();
  if (diffMs < 0) return "now";
  const s = Math.floor(diffMs / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return `${Math.floor(d / 7)}w`;
}

function mapType(raw: RawActivity): "Buy" | "Sell" | "Redeem" {
  if (raw.type === "REDEEM") return "Redeem";
  if (raw.side === "BUY") return "Buy";
  if (raw.side === "SELL") return "Sell";
  return "Buy";
}

function toActivityEntry(raw: RawActivity): ActivityEntry {
  const time = new Date(raw.timestamp * 1000).toISOString();
  return {
    id: raw.transactionHash || `${raw.timestamp}-${raw.conditionId}`,
    type: mapType(raw),
    amount: Math.round(raw.usdcSize * 100) / 100,
    shares: Math.round(raw.size * 100) / 100,
    outcome: raw.outcome || "",
    price: Math.round(raw.price * 100) / 100,
    market: raw.title || "Unknown Market",
    marketIcon: raw.icon || "",
    marketSlug: raw.slug || undefined,
    eventSlug: raw.eventSlug || undefined,
    time,
    relativeTime: formatRelativeTime(time),
    transactionHash: raw.transactionHash,
  };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address");
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");

  if (!address) {
    return NextResponse.json({ error: "Address is required" }, { status: 400 });
  }
  if (!isValidAddress(address)) {
    return NextResponse.json({ error: "Invalid Ethereum address format" }, { status: 400 });
  }

  const limit = Math.min(parseInt(limitParam || "50", 10), 200);
  const offset = Math.max(parseInt(offsetParam || "0", 10), 0);

  try {
    const resp = await fetch(
      `${POLYMARKET_DATA_API}/activity?user=${address}&limit=${limit + 1}&offset=${offset}`,
      { cache: "no-store" }
    );

    if (!resp.ok) {
      console.error(`[user-activity] API error: ${resp.status}`);
      return NextResponse.json({ activity: [], count: 0, hasMore: false });
    }

    const raw: RawActivity[] = await resp.json();
    if (!Array.isArray(raw)) {
      return NextResponse.json({ activity: [], count: 0, hasMore: false });
    }

    const hasMore = raw.length > limit;
    const items = hasMore ? raw.slice(0, limit) : raw;
    const activity = items.map(toActivityEntry);

    return NextResponse.json(
      { activity, count: activity.length, hasMore } as UserActivityResponse,
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } }
    );
  } catch (error) {
    console.error("[user-activity] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch user activity" },
      { status: 500 }
    );
  }
}
