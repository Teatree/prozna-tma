import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const USER_PNL_API = "https://user-pnl-api.polymarket.com";

// ============ Types ============

interface RawPnlPoint {
  t: number; // Unix timestamp
  p: number; // PNL value
}

interface PnlDataPoint {
  time: string; // ISO timestamp
  value: number;
}

// ============ Helpers ============

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Period config matching Polymarket's frontend
const PERIOD_CONFIG = {
  "1D": { interval: "1d", fidelity: "1h" },
  "1W": { interval: "1w", fidelity: "1h" },
  "1M": { interval: "1m", fidelity: "3h" },
  ALL: { interval: "all", fidelity: "12h" },
} as const;

// ============ Data Fetching ============

/**
 * Fetch PNL timeseries from Polymarket's user-pnl API.
 */
async function fetchPnlTimeseries(
  address: string,
  period: keyof typeof PERIOD_CONFIG
): Promise<PnlDataPoint[]> {
  const { interval, fidelity } = PERIOD_CONFIG[period];
  try {
    const resp = await fetch(
      `${USER_PNL_API}/user-pnl?user_address=${address}&interval=${interval}&fidelity=${fidelity}`,
      { cache: "no-store" }
    );
    if (!resp.ok) return [];
    const data: RawPnlPoint[] = await resp.json();
    if (!Array.isArray(data)) return [];
    return data.map((pt) => ({
      time: new Date(pt.t * 1000).toISOString(),
      value: r2(pt.p),
    }));
  } catch {
    return [];
  }
}

/**
 * Fetch leaderboard PNL for all time periods.
 */
async function fetchLeaderboardPnl(
  address: string
): Promise<Map<string, number>> {
  const results = new Map<string, number>();
  const periods = ["DAY", "WEEK", "MONTH", "ALL"];

  await Promise.all(
    periods.map(async (period) => {
      try {
        const resp = await fetch(
          `${POLYMARKET_DATA_API}/v1/leaderboard?user=${address}&timePeriod=${period}`,
          { cache: "no-store" }
        );
        if (!resp.ok) return;
        const data = await resp.json();
        const pnl = data?.[0]?.pnl ? parseFloat(data[0].pnl) : null;
        if (pnl !== null) results.set(period, pnl);
      } catch {
        // skip
      }
    })
  );

  return results;
}

/**
 * Fetch portfolio value from Polymarket value API.
 */
async function fetchPortfolioValue(address: string): Promise<number> {
  try {
    const resp = await fetch(
      `${POLYMARKET_DATA_API}/value?user=${address}`,
      { cache: "no-store" }
    );
    if (!resp.ok) return 0;
    const data = await resp.json();
    return data?.[0]?.value ? parseFloat(data[0].value) : 0;
  } catch {
    return 0;
  }
}

// ============ Route Handler ============

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get("address");

  if (!address) {
    return NextResponse.json(
      { error: "Missing address parameter" },
      { status: 400 }
    );
  }

  try {
    // Fetch all data in parallel: 4 PNL timeseries + leaderboard + portfolio value
    const [ts1D, ts1W, ts1M, tsALL, leaderboard, portfolioValue] =
      await Promise.all([
        fetchPnlTimeseries(address, "1D"),
        fetchPnlTimeseries(address, "1W"),
        fetchPnlTimeseries(address, "1M"),
        fetchPnlTimeseries(address, "ALL"),
        fetchLeaderboardPnl(address),
        fetchPortfolioValue(address),
      ]);

    const pnlTimeseries = {
      "1D": ts1D,
      "1W": ts1W,
      "1M": ts1M,
      ALL: tsALL,
    };

    // Total PNL from leaderboard
    const totalPnl = r2(leaderboard.get("ALL") ?? 0);

    // Period PNL: change within each period (last - first of timeseries)
    const periodChange = (pts: PnlDataPoint[]) =>
      pts.length >= 2 ? r2(pts[pts.length - 1].value - pts[0].value) : 0;
    const pnl1d = periodChange(ts1D);
    const pnl7d = periodChange(ts1W);
    const pnl30d = periodChange(ts1M);

    // Percentages relative to portfolio value at start of period
    const startVal = (pts: PnlDataPoint[]) =>
      pts.length > 0 ? Math.abs(portfolioValue - pts[pts.length - 1].value + pts[0].value) : portfolioValue;
    const pnl1dPercent = r2((pnl1d / Math.max(startVal(ts1D), 1)) * 100);
    const pnl7dPercent = r2((pnl7d / Math.max(startVal(ts1W), 1)) * 100);
    const pnl30dPercent = r2((pnl30d / Math.max(startVal(ts1M), 1)) * 100);

    console.log(
      `[pnl-history] Done. 1D:${ts1D.length} 1W:${ts1W.length} 1M:${ts1M.length} ALL:${tsALL.length} pts, totalPnl:$${totalPnl}`
    );

    return NextResponse.json({
      user: address,
      totalPnl,
      realizedPnl: 0,
      unrealizedPnl: 0,
      predictionsCount: 0,
      positionsCount: 0,
      currentPositionsCount: 0,
      portfolioValue: r2(portfolioValue),
      pnl1d,
      pnl7d,
      pnl30d,
      pnl1dPercent,
      pnl7dPercent,
      pnl30dPercent,
      pnlTimeseries,
      dataSource: tsALL.length > 0 ? "polymarket_api" : "leaderboard_only",
      activityCount: 0,
      timeseriesDays: tsALL.length,
    });
  } catch (error) {
    console.error("[pnl-history] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch PNL history" },
      { status: 500 }
    );
  }
}
