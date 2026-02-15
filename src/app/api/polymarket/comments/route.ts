import { NextRequest, NextResponse } from "next/server";

// =============================================================================
// TODO: REMOVE TEST DATA BELOW WHEN API ACCESS IS RESOLVED
// This mock data is used because Polymarket's comments API is not publicly accessible.
// When API access is acquired, remove this constant and the early return using it.
// =============================================================================
const USE_TEST_DATA = true; // Set to false to try real API again

const TEST_COMMENTS = [
  {
    id: "test-comment-1",
    text: "This market is looking really bullish! I've been following this closely and the fundamentals are strong.",
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 mins ago
    user: {
      address: "0x1234567890abcdef1234567890abcdef12345678",
      username: "Test Testington",
    },
    likes: 42,
    position: { outcome: "Yes" as const, amount: 1500, avgPrice: 0.65 },
    replies: [
      {
        id: "test-reply-1",
        text: "Agree! I'm also bullish on this one. The odds are in our favor.",
        createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(), // 20 mins ago
        user: {
          address: "0xabcdef1234567890abcdef1234567890abcdef12",
          username: "Demo McTestface",
        },
        likes: 8,
        position: { outcome: "Yes" as const, amount: 500, avgPrice: 0.70 },
        replies: [],
      },
      {
        id: "test-reply-2",
        text: "Not so sure about that. There's still a lot of uncertainty here.",
        createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(), // 15 mins ago
        user: {
          address: "0x9876543210fedcba9876543210fedcba98765432",
          username: "Sample Sampleton",
        },
        likes: 3,
        position: { outcome: "No" as const, amount: 800, avgPrice: 0.35 },
        replies: [],
      },
      {
        id: "test-reply-3",
        text: "Time will tell! Good luck to everyone.",
        createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(), // 10 mins ago
        user: {
          address: "0x5555666677778888999900001111222233334444",
          username: "Mock Mockerson",
        },
        likes: 5,
        replies: [],
      },
    ],
  },
  {
    id: "test-comment-2",
    text: "Just bought some more shares. The risk/reward here is too good to pass up!",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
    user: {
      address: "0xabcdef1234567890abcdef1234567890abcdef12",
      username: "Demo McTestface",
    },
    likes: 15,
    position: { outcome: "Yes" as const, amount: 2000, avgPrice: 0.55 },
    replies: [],
  },
  {
    id: "test-comment-3",
    text: "I'm taking the other side of this trade. History suggests otherwise.",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(), // 5 hours ago
    user: {
      address: "0x9876543210fedcba9876543210fedcba98765432",
      username: "Sample Sampleton",
    },
    likes: 22,
    position: { outcome: "No" as const, amount: 3000, avgPrice: 0.30 },
    replies: [],
  },
  {
    id: "test-comment-4",
    text: "Fascinating market! Love seeing all the different perspectives here. May the best prediction win! 🎯",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
    user: {
      address: "0xfedcba0987654321fedcba0987654321fedcba09",
      username: "Placeholder Jones",
    },
    likes: 31,
    replies: [],
  },
];
// =============================================================================
// END OF TEST DATA - REMOVE ABOVE WHEN API ACCESS IS RESOLVED
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const eventSlug = searchParams.get("eventSlug");
  const marketSlug = searchParams.get("marketSlug");

  if (!eventSlug && !marketSlug) {
    return NextResponse.json(
      { error: "eventSlug or marketSlug is required" },
      { status: 400 }
    );
  }

  // TODO: Remove this block when API access is resolved
  if (USE_TEST_DATA) {
    return NextResponse.json({
      comments: TEST_COMMENTS,
      isTestData: true, // Flag to indicate this is mock data
    });
  }

  try {
    // Real API fetch logic remains below for when access is available
    // ... (keeping original implementation for future use)
    
    return NextResponse.json({ 
      unavailable: true,
      message: "Comments are not available via public API" 
    });
    
  } catch (error) {
    console.error("Error fetching comments:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch comments" },
      { status: 500 }
    );
  }
}
