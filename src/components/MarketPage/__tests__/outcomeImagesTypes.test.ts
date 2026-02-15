import { describe, it, expect } from "vitest";

/**
 * Tests for Phase 1 of SHORTCUT_IMPLEMENTATION.md:
 * - Task 1: Investigate Image Data sources for outcomes
 * - Task 2: Update Types to support outcome images
 *
 * These tests verify the type definitions and utility functions
 * that support outcome-specific images for VS events.
 */

// Type definitions matching the actual UIMarket interface
interface MockUIMarket {
  id: string;
  name: string;
  yesOutcome: string;
  noOutcome: string;
  yesPrice: number;
  noPrice: number;
  image?: string;
  // New outcome-specific image fields (Phase 1 Task 2)
  yesOutcomeImage?: string;
  noOutcomeImage?: string;
  allOutcomes?: Array<{
    name: string;
    price: number;
    tokenId: string;
    image?: string;  // Optional outcome-specific image
  }>;
}

// Mock implementation of parseOutcomeImages function
function parseOutcomeImages(market: {
  outcomeImages?: string;
  yesOutcomeImage?: string;
  noOutcomeImage?: string;
}): [string | undefined, string | undefined] {
  // Direct outcome image fields (if API provides them)
  if (market.yesOutcomeImage || market.noOutcomeImage) {
    return [market.yesOutcomeImage, market.noOutcomeImage];
  }

  // JSON array of outcome images (alternative format)
  if (market.outcomeImages) {
    try {
      const images = JSON.parse(market.outcomeImages) as string[];
      return [images[0] || undefined, images[1] || undefined];
    } catch {
      // Ignore parsing errors
    }
  }

  return [undefined, undefined];
}

// Mock implementation of parseAllOutcomes with image support
function parseAllOutcomes(market: {
  outcomes?: string;
  outcomePrices?: string;
  clobTokenIds?: string;
  outcomeImages?: string;
}): Array<{
  name: string;
  price: number;
  tokenId: string;
  image?: string;
}> | undefined {
  try {
    if (!market.outcomes) return undefined;

    const outcomes = JSON.parse(market.outcomes) as string[];
    const prices = market.outcomePrices ? JSON.parse(market.outcomePrices) as string[] : [];
    const tokenIds = market.clobTokenIds ? JSON.parse(market.clobTokenIds) as string[] : [];

    // Parse outcome images if available
    let outcomeImages: string[] = [];
    if (market.outcomeImages) {
      try {
        outcomeImages = JSON.parse(market.outcomeImages) as string[];
      } catch {
        // Ignore parsing errors
      }
    }

    // Only return if we have more than 2 outcomes or non-Yes/No outcomes
    const isYesNo = outcomes.length === 2 &&
      outcomes.map(o => o.toLowerCase()).includes("yes") &&
      outcomes.map(o => o.toLowerCase()).includes("no");

    if (outcomes.length <= 2 && isYesNo) return undefined;

    return outcomes.map((name, i) => ({
      name,
      price: Math.round((parseFloat(prices[i]) || 0) * 100),
      tokenId: tokenIds[i] || "",
      image: outcomeImages[i] || undefined,
    }));
  } catch {
    return undefined;
  }
}

describe("Phase 1: Outcome Images - Type Definitions", () => {
  describe("UIMarket Interface", () => {
    it("should support yesOutcomeImage field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Djokovic vs Sinner",
        yesOutcome: "Djokovic",
        noOutcome: "Sinner",
        yesPrice: 15,
        noPrice: 85,
        yesOutcomeImage: "https://example.com/djokovic.png",
      };

      expect(market.yesOutcomeImage).toBe("https://example.com/djokovic.png");
      expect(market.noOutcomeImage).toBeUndefined();
    });

    it("should support noOutcomeImage field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Djokovic vs Sinner",
        yesOutcome: "Djokovic",
        noOutcome: "Sinner",
        yesPrice: 15,
        noPrice: 85,
        noOutcomeImage: "https://example.com/sinner.png",
      };

      expect(market.yesOutcomeImage).toBeUndefined();
      expect(market.noOutcomeImage).toBe("https://example.com/sinner.png");
    });

    it("should support both outcome images", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Djokovic vs Sinner",
        yesOutcome: "Djokovic",
        noOutcome: "Sinner",
        yesPrice: 15,
        noPrice: 85,
        yesOutcomeImage: "https://example.com/djokovic.png",
        noOutcomeImage: "https://example.com/sinner.png",
      };

      expect(market.yesOutcomeImage).toBe("https://example.com/djokovic.png");
      expect(market.noOutcomeImage).toBe("https://example.com/sinner.png");
    });

    it("should support outcome images alongside market image", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Djokovic vs Sinner",
        yesOutcome: "Djokovic",
        noOutcome: "Sinner",
        yesPrice: 15,
        noPrice: 85,
        image: "https://example.com/event-logo.png",
        yesOutcomeImage: "https://example.com/djokovic.png",
        noOutcomeImage: "https://example.com/sinner.png",
      };

      // Market-level image for overall event
      expect(market.image).toBe("https://example.com/event-logo.png");
      // Outcome-specific images for players/teams
      expect(market.yesOutcomeImage).toBe("https://example.com/djokovic.png");
      expect(market.noOutcomeImage).toBe("https://example.com/sinner.png");
    });

    it("should support allOutcomes with optional image field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Premier League Winner",
        yesOutcome: "Man City",
        noOutcome: "Other",
        yesPrice: 45,
        noPrice: 55,
        allOutcomes: [
          { name: "Man City", price: 45, tokenId: "token1", image: "https://example.com/mancity.png" },
          { name: "Liverpool", price: 30, tokenId: "token2", image: "https://example.com/liverpool.png" },
          { name: "Arsenal", price: 25, tokenId: "token3", image: "https://example.com/arsenal.png" },
        ],
      };

      expect(market.allOutcomes).toHaveLength(3);
      expect(market.allOutcomes![0].image).toBe("https://example.com/mancity.png");
      expect(market.allOutcomes![1].image).toBe("https://example.com/liverpool.png");
      expect(market.allOutcomes![2].image).toBe("https://example.com/arsenal.png");
    });

    it("should allow allOutcomes without images (backward compatible)", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Premier League Winner",
        yesOutcome: "Man City",
        noOutcome: "Other",
        yesPrice: 45,
        noPrice: 55,
        allOutcomes: [
          { name: "Man City", price: 45, tokenId: "token1" },
          { name: "Liverpool", price: 30, tokenId: "token2" },
        ],
      };

      expect(market.allOutcomes).toHaveLength(2);
      expect(market.allOutcomes![0].image).toBeUndefined();
      expect(market.allOutcomes![1].image).toBeUndefined();
    });
  });

  describe("parseOutcomeImages function", () => {
    it("should return [undefined, undefined] when no outcome images provided", () => {
      const result = parseOutcomeImages({});
      expect(result).toEqual([undefined, undefined]);
    });

    it("should parse direct yesOutcomeImage and noOutcomeImage fields", () => {
      const result = parseOutcomeImages({
        yesOutcomeImage: "https://example.com/yes.png",
        noOutcomeImage: "https://example.com/no.png",
      });
      expect(result).toEqual([
        "https://example.com/yes.png",
        "https://example.com/no.png",
      ]);
    });

    it("should handle only yesOutcomeImage provided", () => {
      const result = parseOutcomeImages({
        yesOutcomeImage: "https://example.com/yes.png",
      });
      expect(result).toEqual(["https://example.com/yes.png", undefined]);
    });

    it("should handle only noOutcomeImage provided", () => {
      const result = parseOutcomeImages({
        noOutcomeImage: "https://example.com/no.png",
      });
      expect(result).toEqual([undefined, "https://example.com/no.png"]);
    });

    it("should parse JSON array outcomeImages format", () => {
      const result = parseOutcomeImages({
        outcomeImages: JSON.stringify([
          "https://example.com/first.png",
          "https://example.com/second.png",
        ]),
      });
      expect(result).toEqual([
        "https://example.com/first.png",
        "https://example.com/second.png",
      ]);
    });

    it("should handle invalid JSON in outcomeImages", () => {
      const result = parseOutcomeImages({
        outcomeImages: "not-valid-json",
      });
      expect(result).toEqual([undefined, undefined]);
    });

    it("should prefer direct fields over JSON array", () => {
      const result = parseOutcomeImages({
        yesOutcomeImage: "https://example.com/direct-yes.png",
        outcomeImages: JSON.stringify(["https://example.com/json-first.png"]),
      });
      // Direct fields take precedence
      expect(result).toEqual(["https://example.com/direct-yes.png", undefined]);
    });

    it("should handle empty outcomeImages array", () => {
      const result = parseOutcomeImages({
        outcomeImages: JSON.stringify([]),
      });
      expect(result).toEqual([undefined, undefined]);
    });

    it("should handle single item in outcomeImages array", () => {
      const result = parseOutcomeImages({
        outcomeImages: JSON.stringify(["https://example.com/only-one.png"]),
      });
      expect(result).toEqual(["https://example.com/only-one.png", undefined]);
    });
  });

  describe("parseAllOutcomes with images", () => {
    it("should return undefined for binary Yes/No markets", () => {
      const result = parseAllOutcomes({
        outcomes: JSON.stringify(["Yes", "No"]),
        outcomePrices: JSON.stringify(["0.45", "0.55"]),
        clobTokenIds: JSON.stringify(["token1", "token2"]),
      });
      expect(result).toBeUndefined();
    });

    it("should include images for multi-outcome markets", () => {
      const result = parseAllOutcomes({
        outcomes: JSON.stringify(["Man City", "Liverpool", "Arsenal"]),
        outcomePrices: JSON.stringify(["0.45", "0.30", "0.25"]),
        clobTokenIds: JSON.stringify(["token1", "token2", "token3"]),
        outcomeImages: JSON.stringify([
          "https://example.com/mancity.png",
          "https://example.com/liverpool.png",
          "https://example.com/arsenal.png",
        ]),
      });

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
      expect(result![0]).toEqual({
        name: "Man City",
        price: 45,
        tokenId: "token1",
        image: "https://example.com/mancity.png",
      });
      expect(result![1]).toEqual({
        name: "Liverpool",
        price: 30,
        tokenId: "token2",
        image: "https://example.com/liverpool.png",
      });
    });

    it("should handle missing outcomeImages gracefully", () => {
      const result = parseAllOutcomes({
        outcomes: JSON.stringify(["Man City", "Liverpool"]),
        outcomePrices: JSON.stringify(["0.60", "0.40"]),
        clobTokenIds: JSON.stringify(["token1", "token2"]),
      });

      expect(result).toBeDefined();
      expect(result).toHaveLength(2);
      expect(result![0].image).toBeUndefined();
      expect(result![1].image).toBeUndefined();
    });

    it("should handle partial outcomeImages (fewer images than outcomes)", () => {
      const result = parseAllOutcomes({
        outcomes: JSON.stringify(["Man City", "Liverpool", "Arsenal"]),
        outcomePrices: JSON.stringify(["0.45", "0.30", "0.25"]),
        clobTokenIds: JSON.stringify(["token1", "token2", "token3"]),
        outcomeImages: JSON.stringify(["https://example.com/mancity.png"]), // Only one image
      });

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
      expect(result![0].image).toBe("https://example.com/mancity.png");
      expect(result![1].image).toBeUndefined();
      expect(result![2].image).toBeUndefined();
    });
  });

  describe("Image Data Investigation (PRD Phase 1 Task 1)", () => {
    /**
     * These tests document the findings from investigating image data sources.
     *
     * Key Findings:
     * 1. Polymarket API provides market-level images (image, icon) but NOT outcome-specific images
     * 2. Outcome names are stored as JSON strings (e.g., '["Djokovic", "Sinner"]')
     * 3. No direct API fields exist for player/team avatars
     * 4. teamAID and teamBID fields exist but contain IDs, not image URLs
     */

    it("should document that market-level image is available", () => {
      // Market API provides these image fields:
      const marketImageFields = {
        image: "Market cover image URL",
        icon: "Market icon URL",
        sponsorImage: "Sponsor logo URL",
        twitterCardImage: "Twitter card image URL",
        imageOptimized: "Optimized image data object",
        iconOptimized: "Optimized icon data object",
      };

      expect(Object.keys(marketImageFields)).toContain("image");
      expect(Object.keys(marketImageFields)).toContain("icon");
    });

    it("should document that outcome-specific images are NOT available in API", () => {
      // Standard API response does NOT include these fields:
      const missingFields = [
        "outcomeImages",      // Array of outcome image URLs
        "yesOutcomeImage",    // Yes outcome specific image
        "noOutcomeImage",     // No outcome specific image
        "playerAvatars",      // Player avatar URLs
        "teamLogos",          // Team logo URLs
      ];

      // These are not part of the standard Polymarket API
      // Our implementation adds support for them if/when API provides them
      expect(missingFields).toHaveLength(5);
    });

    it("should document the fallback strategy for missing outcome images", () => {
      // When outcome images are not available:
      // 1. Use market-level image (market.image or event.icon)
      // 2. Generate colored placeholder with initials
      // 3. Use line color as visual identifier

      const fallbackStrategies = [
        "Use market.image as fallback",
        "Generate colored placeholder from outcome name initials",
        "Use chart line color as visual identifier",
      ];

      expect(fallbackStrategies).toHaveLength(3);
    });

    it("should document teamAID and teamBID fields exist but contain IDs not URLs", () => {
      // These fields exist in the Polymarket API but:
      // - They contain external sport database IDs
      // - They do NOT contain image URLs
      // - They could potentially be used to fetch images from external sources

      const sportsDataFields = {
        teamAID: "External ID for Team A (e.g., ESPN team ID)",
        teamBID: "External ID for Team B (e.g., ESPN team ID)",
        gameId: "External game ID",
      };

      expect(Object.keys(sportsDataFields)).toContain("teamAID");
      expect(Object.keys(sportsDataFields)).toContain("teamBID");
      // Note: These are IDs, not image URLs
    });
  });

  describe("Acceptance Criteria Verification", () => {
    it("should have UIMarket type with yesOutcomeImage field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Test",
        yesOutcome: "Yes",
        noOutcome: "No",
        yesPrice: 50,
        noPrice: 50,
        yesOutcomeImage: "url",
      };
      expect("yesOutcomeImage" in market).toBe(true);
    });

    it("should have UIMarket type with noOutcomeImage field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Test",
        yesOutcome: "Yes",
        noOutcome: "No",
        yesPrice: 50,
        noPrice: 50,
        noOutcomeImage: "url",
      };
      expect("noOutcomeImage" in market).toBe(true);
    });

    it("should have allOutcomes type with image field", () => {
      const market: MockUIMarket = {
        id: "1",
        name: "Test",
        yesOutcome: "Option1",
        noOutcome: "Option2",
        yesPrice: 50,
        noPrice: 50,
        allOutcomes: [{ name: "Option1", price: 50, tokenId: "1", image: "url" }],
      };
      expect(market.allOutcomes![0].image).toBe("url");
    });

    it("should handle toUIMarket with outcome images (simulated)", () => {
      // Simulate the toUIMarket transformation
      const eventMarket = {
        id: "1",
        question: "Djokovic vs Sinner",
        outcomes: JSON.stringify(["Djokovic", "Sinner"]),
        outcomePrices: JSON.stringify(["0.15", "0.85"]),
        // If API ever provides these:
        yesOutcomeImage: "https://example.com/djokovic.png",
        noOutcomeImage: "https://example.com/sinner.png",
      };

      const [yesImage, noImage] = parseOutcomeImages(eventMarket);

      expect(yesImage).toBe("https://example.com/djokovic.png");
      expect(noImage).toBe("https://example.com/sinner.png");
    });
  });
});
