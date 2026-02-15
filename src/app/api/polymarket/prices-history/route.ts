import { NextRequest, NextResponse } from "next/server";

/**
 * API route to fetch price history for a token from Polymarket CLOB API
 *
 * Query params:
 * - tokenId: The CLOB token ID
 * - timeRange: Time range to fetch (1h, 6h, 1d, 1w, 1m, max)
 *
 * The API tries multiple fidelity values to find the best data:
 * - Recent markets need small fidelity (1-5 min) for granular data
 * - Older markets work better with larger fidelity (1440 = daily)
 *
 * For "max" time range:
 * - Fetches ALL available data for the market's entire lifetime
 * - Tries multiple fidelities and picks the one with best coverage
 * - New markets (< 7 days) use finer granularity for better visualization
 * - Older markets use daily data to keep data manageable
 */

const CLOB_API_URL = "https://clob.polymarket.com";

// Fidelity values to try, from most granular to least
// We try granular first for recent data, then fall back to daily for historical
// More fidelity options for better data coverage
const FIDELITY_OPTIONS = {
  "1h": [1, 2, 5, 15, 60, 1440],   // Try 1-min first for ~60 data points over 1h
  "6h": [5, 15, 30, 60, 360, 1440],
  "1d": [15, 30, 60, 360, 1440],
  "1w": [60, 120, 360, 1440],
  "1m": [120, 360, 720, 1440],     // Try 2hr, 6hr, 12hr, daily
  "max": [60, 360, 1440],          // For max, we'll use special logic below
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenId = searchParams.get("tokenId");
  const timeRange = searchParams.get("timeRange") || "1d";

  if (!tokenId) {
    return NextResponse.json(
      { error: "tokenId is required" },
      { status: 400 }
    );
  }

  // Calculate time boundaries based on timeRange
  const now = Math.floor(Date.now() / 1000);
  let targetStartTime: number;
  switch (timeRange) {
    case "1h":
      targetStartTime = now - 60 * 60;
      break;
    case "6h":
      targetStartTime = now - 6 * 60 * 60;
      break;
    case "1d":
      targetStartTime = now - 24 * 60 * 60;
      break;
    case "1w":
      targetStartTime = now - 7 * 24 * 60 * 60;
      break;
    case "1m":
      targetStartTime = now - 30 * 24 * 60 * 60;
      break;
    case "max":
    default:
      targetStartTime = now - 365 * 24 * 60 * 60;
      break;
  }

  try {
    // Special handling for "max" - get ALL available data with optimal fidelity
    if (timeRange === "max") {
      return await handleMaxTimeRange(tokenId, now);
    }

    // For other time ranges, use standard logic
    const fidelityOptions = FIDELITY_OPTIONS[timeRange as keyof typeof FIDELITY_OPTIONS] || [1440];
    let bestHistory: { t: number; p: number }[] = [];

    // Try each fidelity option and use the one that gives best results
    for (const fidelity of fidelityOptions) {
      const apiUrl = `${CLOB_API_URL}/prices-history?market=${tokenId}&interval=all&fidelity=${fidelity}`;

      const response = await fetch(apiUrl, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!response.ok) continue;

      const data = await response.json();
      const rawHistory: { t: number; p: number }[] = data.history || [];

      if (rawHistory.length === 0) continue;

      // Filter to target time range
      const filtered = rawHistory.filter(
        (point) => point.t >= targetStartTime && point.t <= now
      );

      // If we got good data for the target range, use it
      if (filtered.length >= 2) {
        console.log(
          `[prices-history] ${timeRange}: ${filtered.length} points (fidelity=${fidelity})`
        );
        return NextResponse.json({ history: filtered });
      }

      // Keep track of best result so far (most points)
      if (rawHistory.length > bestHistory.length) {
        bestHistory = rawHistory;
      }
    }

    // If no good filtered data, return the best we have
    if (bestHistory.length >= 2) {
      // Return all available data sorted by timestamp
      // This ensures complete data even if market is newer than requested range
      const sorted = [...bestHistory].sort((a, b) => a.t - b.t);

      // Sample if we have too many points (> 200)
      const MAX_POINTS = 200;
      let result = sorted;
      if (sorted.length > MAX_POINTS) {
        const step = Math.ceil(sorted.length / MAX_POINTS);
        result = sorted.filter((_, i) => i % step === 0);
        // Always include first and last
        if (result[0]?.t !== sorted[0]?.t) result.unshift(sorted[0]);
        if (result[result.length - 1]?.t !== sorted[sorted.length - 1]?.t) {
          result.push(sorted[sorted.length - 1]);
        }
      }

      console.log(
        `[prices-history] ${timeRange}: using all ${result.length} available points (fallback)`
      );
      return NextResponse.json({ history: result });
    }

    console.log(`[prices-history] ${timeRange}: no data available`);
    return NextResponse.json({ history: [] });
  } catch (error) {
    console.error("Error fetching price history:", error);
    return NextResponse.json(
      { error: "Failed to fetch price history", history: [] },
      { status: 500 }
    );
  }
}

/**
 * Special handler for "max" time range
 * Gets ALL available data for the market's entire lifetime
 * Fetches multiple fidelities in parallel and picks the best one
 */
async function handleMaxTimeRange(
  tokenId: string,
  now: number
): Promise<NextResponse> {
  // Fetch all fidelities in parallel for speed
  // Order: finest to coarsest granularity
  const fidelitiesToTry = [5, 15, 60, 360, 1440]; // 5min, 15min, hourly, 6h, daily

  const fetchPromises = fidelitiesToTry.map(async (fidelity) => {
    try {
      const apiUrl = `${CLOB_API_URL}/prices-history?market=${tokenId}&interval=all&fidelity=${fidelity}`;
      const response = await fetch(apiUrl, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!response.ok) return { fidelity, history: [] };

      const data = await response.json();
      const rawHistory: { t: number; p: number }[] = data.history || [];

      // Sort by timestamp and return
      const sorted = rawHistory.length > 0
        ? [...rawHistory].sort((a, b) => a.t - b.t)
        : [];

      return { fidelity, history: sorted };
    } catch {
      return { fidelity, history: [] };
    }
  });

  const allResults = await Promise.all(fetchPromises);

  // Find the result with the longest TIME SPAN (not just most points)
  // This ensures we get the full history, not just granular recent data
  let bestResult: { fidelity: number; history: { t: number; p: number }[] } | null = null;
  let longestTimeSpan = 0;

  for (const result of allResults) {
    if (result.history.length < 2) continue;

    const timeSpan = result.history[result.history.length - 1].t - result.history[0].t;

    // Prefer longer time span, but if equal, prefer more points
    if (timeSpan > longestTimeSpan ||
        (timeSpan === longestTimeSpan && (!bestResult || result.history.length > bestResult.history.length))) {
      longestTimeSpan = timeSpan;
      bestResult = result;
    }
  }

  if (!bestResult || bestResult.history.length < 2) {
    // Fallback: just pick the one with most points
    for (const result of allResults) {
      if (!bestResult || result.history.length > bestResult.history.length) {
        bestResult = result;
      }
    }
  }

  if (!bestResult || bestResult.history.length === 0) {
    console.log(`[prices-history] max: no data available for token ${tokenId}`);
    return NextResponse.json({ history: [] });
  }

  const marketAgeDays = longestTimeSpan / (24 * 60 * 60);
  console.log(
    `[prices-history] max: token=${tokenId}, age=${marketAgeDays.toFixed(1)}d, ` +
    `fidelity=${bestResult.fidelity}, points=${bestResult.history.length}, ` +
    `timespan=${(longestTimeSpan / 3600).toFixed(1)}h`
  );

  // Sample if we have too many points (> 300)
  const MAX_POINTS = 300;
  let finalHistory = bestResult.history;

  if (finalHistory.length > MAX_POINTS) {
    const step = Math.ceil(finalHistory.length / MAX_POINTS);
    const sampled = finalHistory.filter((_, i) => i % step === 0);
    // Always include first and last points
    if (sampled[0] !== finalHistory[0]) {
      sampled.unshift(finalHistory[0]);
    }
    if (sampled[sampled.length - 1] !== finalHistory[finalHistory.length - 1]) {
      sampled.push(finalHistory[finalHistory.length - 1]);
    }
    finalHistory = sampled;
    console.log(`[prices-history] max: sampled to ${finalHistory.length} points`);
  }

  return NextResponse.json({ history: finalHistory });
}
