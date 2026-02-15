import { NextRequest, NextResponse } from "next/server";

const POLYMARKET_DATA_API = "https://data-api.polymarket.com";

/**
 * Validate Ethereum address format
 */
function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * GET /api/polymarket/portfolio-value?address=0x...
 *
 * Fetches the total portfolio value from Polymarket's /value endpoint.
 * This returns the actual portfolio value as displayed on Polymarket profile.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address") || searchParams.get("user");

  if (!address) {
    return NextResponse.json(
      { error: "Address is required" },
      { status: 400 }
    );
  }

  if (!isValidAddress(address)) {
    return NextResponse.json(
      { error: "Invalid Ethereum address format" },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(
      `${POLYMARKET_DATA_API}/value?user=${address}`,
      {
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      // Return 0 if endpoint fails
      return NextResponse.json({ value: 0 });
    }

    const data = await response.json();

    // API returns an array like [{"user":"...","value":593205.4293}]
    const valueData = Array.isArray(data) ? data[0] : data;

    return NextResponse.json({
      user: address,
      value: valueData?.value || 0,
    });
  } catch (error) {
    console.error("[portfolio-value] Error:", error);
    return NextResponse.json({ value: 0 });
  }
}
