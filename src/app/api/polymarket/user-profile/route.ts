import { NextRequest, NextResponse } from "next/server";

const GAMMA_API_URL = "https://gamma-api.polymarket.com";

/**
 * User profile response interface
 * Based on PRD Section 2.1.1
 */
export interface UserProfileResponse {
  address: string;
  username: string | null;
  avatar: string | null;
  bio: string | null;
  createdAt: string | null;
}

/**
 * Generate fallback username from address
 * Format: user_ + first 6 chars of address (lowercase)
 */
export function generateFallbackUsername(address: string): string {
  // Remove 0x prefix and take first 6 characters
  const shortAddress = address.toLowerCase().replace(/^0x/, "").slice(0, 6);
  return `user_${shortAddress}`;
}

/**
 * Validate Ethereum address format
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * GET /api/polymarket/user-profile?address=0x...
 * Fetches user profile from Gamma API
 *
 * Query Parameters:
 * - address: Ethereum wallet address (required)
 *
 * Returns:
 * - UserProfileResponse with username, avatar, bio, createdAt
 * - Falls back to generated username if no Polymarket profile exists
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address");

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
    // Fetch from Gamma API public-profile endpoint
    const response = await fetch(
      `${GAMMA_API_URL}/public-profile?address=${address}`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      // If profile not found or API error, return fallback profile
      if (response.status === 404) {
        const fallbackProfile: UserProfileResponse = {
          address,
          username: generateFallbackUsername(address),
          avatar: null,
          bio: null,
          createdAt: null,
        };
        return NextResponse.json(fallbackProfile);
      }

      throw new Error(`Gamma API error: ${response.status}`);
    }

    const data = await response.json();

    // Map Gamma API response to our interface
    const profile: UserProfileResponse = {
      address,
      username: data.username || data.name || data.pseudonym || generateFallbackUsername(address),
      avatar: data.profileImageOptimized || data.profileImage || null,
      bio: data.bio || null,
      createdAt: data.createdAt || null,
    };

    return NextResponse.json(profile, {
      headers: {
        // Cache for 5 minutes to reduce API calls
        "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("[user-profile] Error fetching profile:", error);

    // Return fallback profile on error
    const fallbackProfile: UserProfileResponse = {
      address,
      username: generateFallbackUsername(address),
      avatar: null,
      bio: null,
      createdAt: null,
    };

    return NextResponse.json(fallbackProfile, {
      headers: {
        // Shorter cache on error
        "Cache-Control": "public, max-age=60",
      },
    });
  }
}
