import { NextRequest, NextResponse } from "next/server";
import { CLOB_API_URL } from "@/constants/api";

/**
 * Order Book API Route
 * 
 * Proxies requests to the Polymarket CLOB API to fetch order book data.
 * The CLOB API requires a token_id parameter to identify the specific outcome.
 * 
 * Query Parameters:
 * - token_id: The CLOB token ID for the outcome (required)
 * 
 * Returns:
 * - bids: Array of buy orders [price, size]
 * - asks: Array of sell orders [price, size]
 * - hash: Order book state hash
 * - timestamp: Server timestamp
 */

export type OrderBookLevel = {
  price: string;
  size: string;
};

export type OrderBookResponse = {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  hash: string;
  timestamp: string;
  market: string;
  asset_id: string;
};

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tokenId = searchParams.get("token_id");

  // Validate required parameter
  if (!tokenId) {
    return NextResponse.json(
      { error: "token_id parameter is required" },
      { status: 400 }
    );
  }

  try {
    // Fetch order book from Polymarket CLOB API
    const url = `${CLOB_API_URL}/book?token_id=${encodeURIComponent(tokenId)}`;
    
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
      },
      // Don't cache - we want real-time data
      cache: "no-store",
    });

    if (!response.ok) {
      // Handle specific error cases
      if (response.status === 404) {
        return NextResponse.json(
          { error: "Order book not found for this token" },
          { status: 404 }
        );
      }
      
      const errorText = await response.text();
      console.error("CLOB API error:", response.status, errorText);
      throw new Error(`CLOB API error: ${response.status}`);
    }

    const orderBook: OrderBookResponse = await response.json();

    // Return with no-cache headers for real-time updates
    return NextResponse.json(orderBook, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error fetching order book:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fetch order book",
      },
      { status: 500 }
    );
  }
}
