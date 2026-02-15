import { NextRequest, NextResponse } from "next/server";

const GAMMA_API = "https://gamma-api.polymarket.com";

/**
 * Batch-fetch market info for a set of CLOB token IDs (asset_ids from orders).
 * Used by the profile page to enrich open orders with market name, slug, image.
 *
 * Uses the Gamma API's `clob_token_ids` filter (NOT `condition_id` which is
 * silently ignored and returns default results).
 *
 * GET /api/polymarket/order-markets?tokenIds=12345,67890
 * Returns: { [tokenId]: { question, slug, image, eventSlug } }
 */
export async function GET(request: NextRequest) {
  const tokenIdsParam = request.nextUrl.searchParams.get("tokenIds");
  if (!tokenIdsParam) {
    return NextResponse.json(
      { error: "tokenIds parameter is required" },
      { status: 400 }
    );
  }

  const ids = [...new Set(tokenIdsParam.split(",").filter(Boolean))];
  if (ids.length === 0) {
    return NextResponse.json({});
  }

  // Cap at 50 to avoid excessive requests
  const capped = ids.slice(0, 50);

  try {
    const results: Record<
      string,
      { question: string; slug: string; image: string; eventSlug: string; outcomeName: string }
    > = {};

    // Fetch in parallel (batches of 10)
    for (let i = 0; i < capped.length; i += 10) {
      const batch = capped.slice(i, i + 10);
      const fetches = batch.map(async (tokenId) => {
        // Skip if we already have this token from a previous lookup
        // (Yes/No tokens of the same market share a Gamma market record)
        if (results[tokenId]) return;

        try {
          const res = await fetch(
            `${GAMMA_API}/markets?clob_token_ids=${tokenId}`,
            {
              headers: { "Content-Type": "application/json" },
              next: { revalidate: 300 },
            }
          );
          if (!res.ok) return;
          const markets = await res.json();
          if (!Array.isArray(markets) || markets.length === 0) return;

          const m = markets[0];
          const baseInfo = {
            question: m.question || m.groupItemTitle || "Unknown Market",
            slug: m.slug || "",
            image: m.image || "",
            eventSlug: m.events?.[0]?.slug || m.groupSlug || m.slug || "",
          };

          // Parse outcomes (e.g. '["T1","FOX1"]') and token IDs to map each
          // token to its specific outcome name
          let outcomeNames: string[] = [];
          try {
            outcomeNames = JSON.parse(m.outcomes || "[]");
          } catch {
            // outcomes parse failed
          }

          // Key by all CLOB token IDs with per-token outcome name
          try {
            const allTokenIds: string[] = JSON.parse(m.clobTokenIds || "[]");
            for (let idx = 0; idx < allTokenIds.length; idx++) {
              results[allTokenIds[idx]] = {
                ...baseInfo,
                outcomeName: outcomeNames[idx] || (idx === 0 ? "Yes" : "No"),
              };
            }
          } catch {
            // Fallback: key by the requested token ID only
            results[tokenId] = { ...baseInfo, outcomeName: "Yes" };
          }
        } catch {
          // Skip failed lookups
        }
      });
      await Promise.all(fetches);
    }

    return NextResponse.json(results);
  } catch (error) {
    console.error("Error batch fetching order markets:", error);
    return NextResponse.json(
      { error: "Failed to fetch market info" },
      { status: 500 }
    );
  }
}
