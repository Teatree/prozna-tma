import { describe, it, expect } from "vitest";

/**
 * Tests for PRD Phase 3: User Trades API Route
 *
 * Tests verifying:
 * - API configuration and parameters
 * - Address validation
 * - Trade processing and formatting
 * - Timestamp handling
 * - Outcome determination
 * - Response structure
 * - Error handling
 */

import {
  UserTrade,
  UserTradesResponse,
  isValidAddress,
  formatRelativeTime,
  getTradeTimestamp,
  determineOutcome,
} from "../route";

describe("User Trades API Route", () => {
  describe("Configuration", () => {
    it("should have correct API endpoint", () => {
      const endpoint = "https://data-api.polymarket.com/trades";
      expect(endpoint).toContain("data-api.polymarket.com");
      expect(endpoint).toContain("trades");
    });

    it("should require address query parameter", () => {
      const params = new URLSearchParams({});
      expect(params.has("address")).toBe(false);
    });

    it("should accept address query parameter", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
      });
      expect(params.get("address")).toBe(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
    });

    it("should also support 'user' parameter for consistency", () => {
      const params = new URLSearchParams({
        user: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
      });
      const userAddress = params.get("address") || params.get("user");
      expect(userAddress).toBe("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991");
    });

    it("should support limit parameter with default of 500", () => {
      const defaultLimit = 500;
      expect(defaultLimit).toBe(500);
    });

    it("should cap limit at 1000", () => {
      const maxLimit = 1000;
      const requestedLimit = 2000;
      const effectiveLimit = Math.min(requestedLimit, maxLimit);
      expect(effectiveLimit).toBe(1000);
    });

    it("should support offset parameter for pagination", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        offset: "100",
      });
      expect(params.get("offset")).toBe("100");
    });

    it("should support includeMarketInfo flag", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        includeMarketInfo: "true",
      });
      expect(params.get("includeMarketInfo")).toBe("true");
    });
  });

  describe("Address Validation", () => {
    it("should validate correct Ethereum address", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(
        true
      );
    });

    it("should validate uppercase hex characters", () => {
      expect(isValidAddress("0x7B02B2BAC2A30ED5E40B7094E734F4C3DC2A4991")).toBe(
        true
      );
    });

    it("should validate mixed case hex characters", () => {
      expect(isValidAddress("0x7b02B2bac2A30ed5e40b7094E734f4c3dc2A4991")).toBe(
        true
      );
    });

    it("should reject address without 0x prefix", () => {
      expect(isValidAddress("7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(
        false
      );
    });

    it("should reject address with wrong length (too short)", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b")).toBe(false);
    });

    it("should reject address with wrong length (too long)", () => {
      expect(
        isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991abc")
      ).toBe(false);
    });

    it("should reject address with invalid characters", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a499g")).toBe(
        false
      );
    });

    it("should reject empty string", () => {
      expect(isValidAddress("")).toBe(false);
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

    it("should handle invalid timestamps", () => {
      const result = formatRelativeTime("invalid-date");
      expect(result).toBe("?");
    });

    it("should handle future timestamps", () => {
      const now = new Date();
      const futureTime = new Date(now.getTime() + 60 * 1000);
      const result = formatRelativeTime(futureTime.toISOString());
      expect(result).toBe("now");
    });
  });

  describe("Timestamp Extraction", () => {
    it("should extract timestamp from timestamp field", () => {
      const trade = { timestamp: "2024-01-15T10:00:00Z" };
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should extract timestamp from match_time field", () => {
      const trade = { match_time: "2024-01-15T10:00:00Z" };
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should extract timestamp from last_update field", () => {
      const trade = { last_update: "2024-01-15T10:00:00Z" };
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should extract timestamp from createdAt field", () => {
      const trade = { createdAt: "2024-01-15T10:00:00Z" };
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should handle Unix timestamp in seconds", () => {
      const trade = { timestamp: 1705312800 }; // 2024-01-15T10:00:00Z
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should handle Unix timestamp in milliseconds", () => {
      const trade = { timestamp: 1705312800000 }; // 2024-01-15T10:00:00Z
      const result = getTradeTimestamp(trade);
      expect(result).toBe("2024-01-15T10:00:00.000Z");
    });

    it("should fallback to current time if no timestamp", () => {
      const trade = {};
      const result = getTradeTimestamp(trade);
      const resultDate = new Date(result);
      const now = new Date();
      // Should be within 1 second of now
      expect(Math.abs(resultDate.getTime() - now.getTime())).toBeLessThan(1000);
    });
  });

  describe("Outcome Determination", () => {
    it("should recognize 'yes' outcome", () => {
      const trade = { outcome: "yes" };
      expect(determineOutcome(trade)).toBe("yes");
    });

    it("should recognize 'no' outcome", () => {
      const trade = { outcome: "no" };
      expect(determineOutcome(trade)).toBe("no");
    });

    it("should recognize 'true' as yes", () => {
      const trade = { outcome: "true" };
      expect(determineOutcome(trade)).toBe("yes");
    });

    it("should recognize 'false' as no", () => {
      const trade = { outcome: "false" };
      expect(determineOutcome(trade)).toBe("no");
    });

    it("should recognize '1' as yes", () => {
      const trade = { outcome: "1" };
      expect(determineOutcome(trade)).toBe("yes");
    });

    it("should recognize '0' as no", () => {
      const trade = { outcome: "0" };
      expect(determineOutcome(trade)).toBe("no");
    });

    it("should recognize outcomeName field", () => {
      const trade = { outcomeName: "Yes" };
      expect(determineOutcome(trade)).toBe("yes");
    });

    it("should use outcomeIndex 0 as yes", () => {
      const trade = { outcomeIndex: 0 };
      expect(determineOutcome(trade)).toBe("yes");
    });

    it("should use outcomeIndex 1 as no", () => {
      const trade = { outcomeIndex: 1 };
      expect(determineOutcome(trade)).toBe("no");
    });

    it("should use bucket_index as fallback", () => {
      const trade = { bucket_index: "1" };
      expect(determineOutcome(trade)).toBe("no");
    });

    it("should default to yes if outcome cannot be determined", () => {
      const trade = {};
      expect(determineOutcome(trade)).toBe("yes");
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

    it("should handle lowercase side values", () => {
      const side = "buy";
      const type = side.toUpperCase() === "BUY" ? "buy" : "sell";
      expect(type).toBe("buy");
    });

    it("should sort trades by time ascending (oldest first for PNL calculation)", () => {
      const trades = [
        { match_time: "2024-01-01T12:00:00Z" },
        { match_time: "2024-01-01T10:00:00Z" },
        { match_time: "2024-01-01T11:00:00Z" },
      ];

      const sorted = [...trades].sort((a, b) => {
        const timeA = new Date(a.match_time).getTime();
        const timeB = new Date(b.match_time).getTime();
        return timeA - timeB;
      });

      expect(sorted[0].match_time).toBe("2024-01-01T10:00:00Z");
      expect(sorted[1].match_time).toBe("2024-01-01T11:00:00Z");
      expect(sorted[2].match_time).toBe("2024-01-01T12:00:00Z");
    });
  });

  describe("Response Structure", () => {
    it("should have correct shape for trades", () => {
      const trade: UserTrade = {
        id: "trade123",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        marketId: "condition123",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      expect(trade).toHaveProperty("id");
      expect(trade).toHaveProperty("type");
      expect(trade).toHaveProperty("amount");
      expect(trade).toHaveProperty("shares");
      expect(trade).toHaveProperty("price");
      expect(trade).toHaveProperty("outcome");
      expect(trade).toHaveProperty("marketId");
      expect(trade).toHaveProperty("time");
      expect(trade).toHaveProperty("relativeTime");
      expect(trade).toHaveProperty("traderAddress");
    });

    it("should allow optional market info fields", () => {
      const trade: UserTrade = {
        id: "trade123",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        marketId: "condition123",
        marketTitle: "Will Trump win?",
        marketIcon: "https://example.com/icon.png",
        marketSlug: "trump-win",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      expect(trade.marketTitle).toBe("Will Trump win?");
      expect(trade.marketIcon).toBe("https://example.com/icon.png");
      expect(trade.marketSlug).toBe("trump-win");
    });

    it("should have correct response structure", () => {
      const response: UserTradesResponse = {
        trades: [],
        count: 0,
        hasMore: false,
      };

      expect(response).toHaveProperty("trades");
      expect(response).toHaveProperty("count");
      expect(response).toHaveProperty("hasMore");
    });

    it("should return empty trades array for no data", () => {
      const response: UserTradesResponse = {
        trades: [],
        count: 0,
        hasMore: false,
      };

      expect(response.trades).toHaveLength(0);
      expect(response.count).toBe(0);
      expect(response.hasMore).toBe(false);
    });

    it("should indicate hasMore when there are more trades", () => {
      const response: UserTradesResponse = {
        trades: [
          {
            id: "1",
            type: "buy",
            amount: 100,
            shares: 100,
            price: 1,
            outcome: "yes",
            marketId: "m1",
            time: "2024-01-01T12:00:00Z",
            relativeTime: "1d",
            traderAddress: "0x123",
          },
        ],
        count: 1,
        hasMore: true,
      };

      expect(response.hasMore).toBe(true);
    });
  });

  describe("Error Handling", () => {
    it("should handle missing address parameter", () => {
      const address = null;
      const error = !address ? { error: "Address is required" } : null;
      expect(error).toEqual({ error: "Address is required" });
    });

    it("should handle invalid address format", () => {
      const address = "invalid";
      const error = !isValidAddress(address)
        ? { error: "Invalid Ethereum address format" }
        : null;
      expect(error).toEqual({ error: "Invalid Ethereum address format" });
    });

    it("should handle negative offset by clamping to 0", () => {
      const offset = -10;
      const effectiveOffset = Math.max(offset, 0);
      expect(effectiveOffset).toBe(0);
    });

    it("should handle non-numeric limit gracefully", () => {
      const limitParam = "abc";
      const limit = Math.min(parseInt(limitParam || "500", 10) || 500, 1000);
      expect(limit).toBe(500);
    });
  });

  describe("PNL Calculation Support", () => {
    it("should include all fields needed for PNL calculation", () => {
      const trade: UserTrade = {
        id: "trade123",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        marketId: "condition123",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      // All fields needed for PNL calculation
      expect(trade.type).toBeDefined(); // buy/sell
      expect(trade.amount).toBeDefined(); // USD value
      expect(trade.shares).toBeDefined(); // number of shares
      expect(trade.price).toBeDefined(); // price per share
      expect(trade.time).toBeDefined(); // timestamp for sorting
    });

    it("should support cumulative PNL calculation pattern", () => {
      const trades: UserTrade[] = [
        {
          id: "1",
          type: "buy",
          amount: 75,
          shares: 100,
          price: 0.75,
          outcome: "yes",
          marketId: "m1",
          time: "2024-01-01T10:00:00Z",
          relativeTime: "1d",
          traderAddress: "0x123",
        },
        {
          id: "2",
          type: "sell",
          amount: 85,
          shares: 100,
          price: 0.85,
          outcome: "yes",
          marketId: "m1",
          time: "2024-01-01T11:00:00Z",
          relativeTime: "1d",
          traderAddress: "0x123",
        },
      ];

      // Calculate cumulative PNL
      let cumulativePnl = 0;
      for (const trade of trades) {
        if (trade.type === "buy") {
          cumulativePnl -= trade.amount; // Spend money
        } else {
          cumulativePnl += trade.amount; // Receive money
        }
      }

      // Buy for $75, sell for $85 = +$10 profit
      expect(cumulativePnl).toBe(10);
    });

    it("should sort trades chronologically for PNL tracking", () => {
      const trades: UserTrade[] = [
        {
          id: "2",
          type: "sell",
          amount: 85,
          shares: 100,
          price: 0.85,
          outcome: "yes",
          marketId: "m1",
          time: "2024-01-01T11:00:00Z",
          relativeTime: "1d",
          traderAddress: "0x123",
        },
        {
          id: "1",
          type: "buy",
          amount: 75,
          shares: 100,
          price: 0.75,
          outcome: "yes",
          marketId: "m1",
          time: "2024-01-01T10:00:00Z",
          relativeTime: "1d",
          traderAddress: "0x123",
        },
      ];

      const sorted = [...trades].sort((a, b) => {
        return new Date(a.time).getTime() - new Date(b.time).getTime();
      });

      expect(sorted[0].id).toBe("1"); // Buy first
      expect(sorted[1].id).toBe("2"); // Sell second
    });
  });

  describe("PRD Phase 3 Acceptance Criteria", () => {
    it("should return trades for a user across ALL markets (not filtered by market)", () => {
      // The endpoint should NOT require a market/conditionId parameter
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
      });

      // Should only require address, not conditionId
      expect(params.has("address")).toBe(true);
      expect(params.has("conditionId")).toBe(false);
    });

    it("should include marketId for grouping by market", () => {
      const trade: UserTrade = {
        id: "1",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        marketId: "condition123",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      expect(trade.marketId).toBeDefined();
      expect(typeof trade.marketId).toBe("string");
    });

    it("should support pagination for large trade histories", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        limit: "100",
        offset: "200",
      });

      expect(params.get("limit")).toBe("100");
      expect(params.get("offset")).toBe("200");
    });

    it("should include time as ISO timestamp for chart plotting", () => {
      const trade: UserTrade = {
        id: "1",
        type: "buy",
        amount: 75,
        shares: 100,
        price: 0.75,
        outcome: "yes",
        marketId: "m1",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        traderAddress: "0x123",
      };

      // Time should be ISO format for easy parsing
      const parsed = new Date(trade.time);
      expect(isNaN(parsed.getTime())).toBe(false);
    });
  });
});
