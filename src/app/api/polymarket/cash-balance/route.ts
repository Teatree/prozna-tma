import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, http, erc20Abi, formatUnits } from "viem";
import { polygon } from "viem/chains";

// USDC.e on Polygon
const USDC_E_ADDRESS = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174";
const USDC_E_DECIMALS = 6;

/**
 * Validate Ethereum address format
 */
function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * GET /api/polymarket/cash-balance?address=0x...
 *
 * Fetches the USDC.e balance for any wallet address.
 * This is the "cash" balance that hasn't been invested in positions.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address") || searchParams.get("user");

  if (!address) {
    return NextResponse.json({ error: "Address is required" }, { status: 400 });
  }

  if (!isValidAddress(address)) {
    return NextResponse.json(
      { error: "Invalid Ethereum address format" },
      { status: 400 }
    );
  }

  try {
    // Create a public client for Polygon
    const rpcUrl = process.env.NEXT_PUBLIC_POLYGON_RPC_URL || "https://polygon-rpc.com";
    const client = createPublicClient({
      chain: polygon,
      transport: http(rpcUrl),
    });

    // Fetch USDC.e balance
    const balance = await client.readContract({
      address: USDC_E_ADDRESS,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address as `0x${string}`],
    });

    const formattedBalance = parseFloat(formatUnits(balance, USDC_E_DECIMALS));

    return NextResponse.json({
      user: address,
      balance: formattedBalance,
      raw: balance.toString(),
    });
  } catch (error) {
    console.error("[cash-balance] Error:", error);
    return NextResponse.json({ balance: 0 });
  }
}
