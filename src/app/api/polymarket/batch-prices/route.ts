/**
 * POST /api/polymarket/batch-prices
 *
 * Proxies to the CLOB API POST /prices endpoint to get current
 * best bid (BUY) and best ask (SELL) for multiple tokens at once.
 * Used for live price updates on collapsed market elements.
 *
 * Body: { tokenIds: string[] }
 * Returns: { [tokenId]: { buy: string, sell: string } }
 */

import { NextRequest, NextResponse } from "next/server";

const CLOB_API_URL = "https://clob.polymarket.com";
const MAX_TOKENS = 500; // CLOB API limit

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tokenIds: string[] = body.tokenIds;

    if (!Array.isArray(tokenIds) || tokenIds.length === 0) {
      return NextResponse.json(
        { error: "tokenIds must be a non-empty array" },
        { status: 400 }
      );
    }

    if (tokenIds.length > MAX_TOKENS) {
      return NextResponse.json(
        { error: `Maximum ${MAX_TOKENS} tokens per request` },
        { status: 400 }
      );
    }

    // Build the request body for CLOB /prices
    // Each token needs both BUY and SELL prices
    const priceRequests = tokenIds.flatMap((token_id) => [
      { token_id, side: "BUY" },
      { token_id, side: "SELL" },
    ]);

    const response = await fetch(`${CLOB_API_URL}/prices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(priceRequests),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("[batch-prices] CLOB API error:", response.status, text);
      return NextResponse.json(
        { error: "CLOB API error", status: response.status },
        { status: 502 }
      );
    }

    // CLOB response: { [tokenId]: { BUY: "0.51", SELL: "0.53" } }
    const data = await response.json();

    // Normalize to lowercase keys for client convenience
    const result: Record<string, { buy: string; sell: string }> = {};
    for (const tokenId of tokenIds) {
      if (data[tokenId]) {
        result[tokenId] = {
          buy: data[tokenId].BUY || "0",
          sell: data[tokenId].SELL || "0",
        };
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[batch-prices] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
