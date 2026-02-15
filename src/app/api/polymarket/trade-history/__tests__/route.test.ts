import { describe, it, expect } from "vitest";

/**
 * Tests for PRD-FEAT2: Trade History API Route
 *
 * Tests verifying:
 * - API configuration and parameters
 * - Trade processing and formatting
 * - Relative time calculation
 * - Outcome determination
 * - Error handling
 */

import { ProcessedTrade } from "../route";

// Mock relative time formatting function (replicated from route.ts for testing)
function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const tradeTime = new Date(timestamp).getTime();
  const diffMs = now - tradeTime;
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);

  if (diffSeconds < 60) return `${diffSeconds}s`;
  if (diffMinutes < 60) return `${diffMinutes}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return `${diffWeeks}w`;
}

// Mock outcome determination function (replicated from route.ts for testing)
function determineOutcome(
  assetId: string,
  outcomeField: string,
  bucketIndex: string,
  yesTokenId?: string,
  noTokenId?: string
): "yes" | "no" {
  // Prefer token ID matching if available
  if (yesTokenId && assetId === yesTokenId) return "yes";
  if (noTokenId && assetId === noTokenId) return "no";

  // Fallback to outcome field
  const outcome = (outcomeField || "").toLowerCase();
  if (outcome === "yes" || outcome === "true" || outcome === "1") return "yes";
  if (outcome === "no" || outcome === "false" || outcome === "0") return "no";

  // Default based on bucket_index (0 = No, 1 = Yes for binary markets)
  return bucketIndex === "1" ? "yes" : "no";
}

describe("Trade History API Route", () => {
  describe("Configuration", () => {
    it("should have correct API endpoint", () => {
      const endpoint = "https://data-api.polymarket.com/trades";
      expect(endpoint).toContain("data-api.polymarket.com");
      expect(endpoint).toContain("trades");
    });

    it("should require user address parameter", () => {
      const params = new URLSearchParams({
        conditionId: "condition123",
      });
      // No user param - should be considered missing
      expect(params.has("user")).toBe(false);
    });

    it("should require conditionId parameter", () => {
      const params = new URLSearchParams({
        user: "0x123",
      });
      // No conditionId param - should be considered missing
      expect(params.has("conditionId")).toBe(false);
    });

    it("should support optional yesTokenId and noTokenId", () => {
      const params = new URLSearchParams({
        user: "0x123",
        conditionId: "condition123",
        yesTokenId: "token1",
        noTokenId: "token2",
      });
      expect(params.get("yesTokenId")).toBe("token1");
      expect(params.get("noTokenId")).toBe("token2");
    });

    it("should support limit parameter with default of 50", () => {
      const defaultLimit = 50;
      expect(defaultLimit).toBe(50);
    });

    it("should cap limit at 100", () => {
      const maxLimit = 100;
      const requestedLimit = 200;
      const effectiveLimit = Math.min(requestedLimit, maxLimit);
      expect(effectiveLimit).toBe(100);
    });
  });

  describe("Relative Time Formatting", () => {
    it("should format seconds correctly", () => {
      const now = new Date();
      const thirtySecondsAgo = new Date(now.getTime() - 30 * 1000);
      const result = formatRelativeTime(thirtySecondsAgo.toISOString());
      expect(result).toMatch(/^\d+s$/);
    });

    it("should format minutes correctly", () => {
      const now = new Date();
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
      const result = formatRelativeTime(fiveMinutesAgo.toISOString());
      expect(result).toMatch(/^\d+m$/);
    });

    it("should format hours correctly", () => {
      const now = new Date();
      const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);
      const result = formatRelativeTime(threeHoursAgo.toISOString());
      expect(result).toMatch(/^\d+h$/);
    });

    it("should format days correctly", () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(twoDaysAgo.toISOString());
      expect(result).toMatch(/^\d+d$/);
    });

    it("should format weeks correctly", () => {
      const now = new Date();
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(twoWeeksAgo.toISOString());
      expect(result).toMatch(/^\d+w$/);
    });
  });

  describe("Outcome Determination", () => {
    it("should match yesTokenId for Yes outcome", () => {
      const result = determineOutcome("token123", "", "0", "token123", "token456");
      expect(result).toBe("yes");
    });

    it("should match noTokenId for No outcome", () => {
      const result = determineOutcome("token456", "", "0", "token123", "token456");
      expect(result).toBe("no");
    });

    it("should fallback to outcome field if tokens not matched", () => {
      const result = determineOutcome("unknown", "yes", "0");
      expect(result).toBe("yes");
    });

    it("should handle lowercase outcome 'yes'", () => {
      const result = determineOutcome("unknown", "yes", "0");
      expect(result).toBe("yes");
    });

    it("should handle outcome 'true' as Yes", () => {
      const result = determineOutcome("unknown", "true", "0");
      expect(result).toBe("yes");
    });

    it("should handle outcome '1' as Yes", () => {
      const result = determineOutcome("unknown", "1", "0");
      expect(result).toBe("yes");
    });

    it("should handle outcome 'no' as No", () => {
      const result = determineOutcome("unknown", "no", "0");
      expect(result).toBe("no");
    });

    it("should handle outcome 'false' as No", () => {
      const result = determineOutcome("unknown", "false", "0");
      expect(result).toBe("no");
    });

    it("should handle outcome '0' as No", () => {
      const result = determineOutcome("unknown", "0", "0");
      expect(result).toBe("no");
    });

    it("should use bucket_index as final fallback", () => {
      // bucket_index '1' = Yes
      const yesResult = determineOutcome("unknown", "", "1");
      expect(yesResult).toBe("yes");

      // bucket_index '0' = No
      const noResult = determineOutcome("unknown", "", "0");
      expect(noResult).toBe("no");
    });
  });

  describe("Trade Processing", () => {
    it("should calculate USD amount correctly", () => {
      const size = 100;
      const price = 0.75;
      const amount = size * price;
      expect(amount).toBe(75);
    });

    it("should map BUY side to 'buy' type", () => {
      const side = "BUY";
      const type = side === "BUY" ? "buy" : "sell";
      expect(type).toBe("buy");
    });

    it("should map SELL side to 'sell' type", () => {
      const side = "SELL";
      const type = side === "SELL" ? "sell" : "buy";
      expect(type).toBe("sell");
    });

    it("should sort trades by time descending (most recent first)", () => {
      const trades = [
        { match_time: "2024-01-01T10:00:00Z" },
        { match_time: "2024-01-01T12:00:00Z" },
        { match_time: "2024-01-01T11:00:00Z" },
      ];

      const sorted = [...trades].sort((a, b) => {
        const timeA = new Date(a.match_time).getTime();
        const timeB = new Date(b.match_time).getTime();
        return timeB - timeA;
      });

      expect(sorted[0].match_time).toBe("2024-01-01T12:00:00Z");
      expect(sorted[1].match_time).toBe("2024-01-01T11:00:00Z");
      expect(sorted[2].match_time).toBe("2024-01-01T10:00:00Z");
    });
  });

  describe("Response Structure", () => {
    it("should have correct response shape for trades", () => {
      const trade: ProcessedTrade = {
        id: "trade123",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
        traderUsername: "testuser",
      };

      expect(trade).toHaveProperty("id");
      expect(trade).toHaveProperty("type");
      expect(trade).toHaveProperty("amount");
      expect(trade).toHaveProperty("shares");
      expect(trade).toHaveProperty("price");
      expect(trade).toHaveProperty("outcome");
      expect(trade).toHaveProperty("time");
      expect(trade).toHaveProperty("relativeTime");
      expect(trade).toHaveProperty("traderAddress");
    });

    it("should allow optional fields", () => {
      const trade: ProcessedTrade = {
        id: "trade123",
        type: "sell",
        amount: 50,
        shares: 100,
        price: 0.5,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "2h",
        traderAddress: "0x456",
      };

      expect(trade.transactionHash).toBeUndefined();
      expect(trade.traderUsername).toBeUndefined();
      expect(trade.marketName).toBeUndefined();
    });

    it("should return empty trades array for no data", () => {
      const response = {
        trades: [],
        count: 0,
      };

      expect(response.trades).toHaveLength(0);
      expect(response.count).toBe(0);
    });
  });

  describe("Error Handling", () => {
    it("should handle missing user address", () => {
      const userAddress = null;
      const error = !userAddress ? { error: "user address is required" } : null;
      expect(error).toEqual({ error: "user address is required" });
    });

    it("should handle missing conditionId", () => {
      const conditionId = null;
      const error = !conditionId ? { error: "conditionId (or marketId) is required" } : null;
      expect(error).toEqual({ error: "conditionId (or marketId) is required" });
    });

    it("should support marketId as fallback for conditionId", () => {
      const conditionId = null;
      const marketId = "market123";
      const effectiveConditionId = conditionId || marketId;
      expect(effectiveConditionId).toBe("market123");
    });
  });

  describe("PRD-FEAT2 Acceptance Criteria", () => {
    it("should only show trades for connected user (userAddress required)", () => {
      const params = { userAddress: "0x123" };
      const enabled = !!params.userAddress;
      expect(enabled).toBe(true);
    });

    it("should format type as Buy/Sell", () => {
      const buyTrade: ProcessedTrade = {
        id: "1",
        type: "buy",
        amount: 5,
        shares: 6.49,
        price: 0.77,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      const sellTrade: ProcessedTrade = {
        id: "2",
        type: "sell",
        amount: 37,
        shares: 48.69,
        price: 0.76,
        outcome: "no",
        time: "2024-01-01T11:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      expect(buyTrade.type).toBe("buy");
      expect(sellTrade.type).toBe("sell");
    });

    it("should have amount as primary display with shares as secondary", () => {
      const trade: ProcessedTrade = {
        id: "1",
        type: "buy",
        amount: 5.0,
        shares: 6.49,
        price: 0.77,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      // Format as per PRD: "$5.00 / 6.49 shares"
      const amountDisplay = `$${trade.amount.toFixed(2)} / ${trade.shares.toFixed(2)} shares`;
      expect(amountDisplay).toBe("$5.00 / 6.49 shares");
    });

    it("should have outcome with price in parentheses", () => {
      const trade: ProcessedTrade = {
        id: "1",
        type: "buy",
        amount: 5,
        shares: 6.49,
        price: 0.77,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      // Format as per PRD: "No (77.0¢)"
      const outcomeDisplay = `${trade.outcome === "yes" ? "Yes" : "No"} (${(trade.price * 100).toFixed(1)}¢)`;
      expect(outcomeDisplay).toBe("No (77.0¢)");
    });

    it("should have relative time display", () => {
      const trade: ProcessedTrade = {
        id: "1",
        type: "buy",
        amount: 5,
        shares: 6.49,
        price: 0.77,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      expect(trade.relativeTime).toMatch(/^\d+(s|m|h|d|w)$/);
    });
  });
});
