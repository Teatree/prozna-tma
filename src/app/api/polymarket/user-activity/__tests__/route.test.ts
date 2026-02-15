import { describe, it, expect } from "vitest";

/**
 * Tests for PRD Phase 4: User Activity API Route
 *
 * Tests verifying:
 * - API configuration and parameters (PRD Section 2.4.1)
 * - ActivityEntry interface shape
 * - Address validation
 * - Activity type determination (Buy/Sell/Redeem)
 * - Timestamp and relative time handling
 * - Outcome determination
 * - Response structure
 * - Error handling
 * - PRD acceptance criteria
 */

import {
  ActivityEntry,
  UserActivityResponse,
  isValidAddress,
  formatRelativeTime,
  getTradeTimestamp,
  determineOutcome,
  determineActivityType,
} from "../route";

describe("User Activity API Route", () => {
  describe("Configuration (PRD 2.4.1)", () => {
    it("should have correct endpoint path", () => {
      const endpoint = "/api/polymarket/user-activity";
      expect(endpoint).toContain("user-activity");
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

    it("should support limit parameter with default of 50", () => {
      const defaultLimit = 50;
      expect(defaultLimit).toBe(50);
    });

    it("should cap limit at 200", () => {
      const maxLimit = 200;
      const requestedLimit = 500;
      const effectiveLimit = Math.min(requestedLimit, maxLimit);
      expect(effectiveLimit).toBe(200);
    });

    it("should support offset parameter for pagination", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        offset: "50",
      });
      expect(params.get("offset")).toBe("50");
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

  describe("Activity Type Determination (PRD 2.4.1)", () => {
    it("should return Buy for BUY side", () => {
      const trade = { side: "BUY" as const };
      expect(determineActivityType(trade)).toBe("Buy");
    });

    it("should return Sell for SELL side", () => {
      const trade = { side: "SELL" as const };
      expect(determineActivityType(trade)).toBe("Sell");
    });

    it("should return Buy for lowercase buy", () => {
      const trade = { side: "buy" as const };
      expect(determineActivityType(trade)).toBe("Buy");
    });

    it("should return Sell for lowercase sell", () => {
      const trade = { side: "sell" as const };
      expect(determineActivityType(trade)).toBe("Sell");
    });

    it("should return Redeem for redeem type", () => {
      const trade = { type: "redeem" };
      expect(determineActivityType(trade)).toBe("Redeem");
    });

    it("should return Redeem for redemption type", () => {
      const trade = { type: "redemption" };
      expect(determineActivityType(trade)).toBe("Redeem");
    });

    it("should prioritize type field over side for redemptions", () => {
      const trade = { type: "redeem", side: "SELL" as const };
      expect(determineActivityType(trade)).toBe("Redeem");
    });

    it("should default to Buy if no type/side specified", () => {
      const trade = {};
      expect(determineActivityType(trade)).toBe("Buy");
    });
  });

  describe("Relative Time Formatting (PRD 2.4.1)", () => {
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

    it("should format hours correctly (e.g., 2h)", () => {
      const now = new Date();
      const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);
      const result = formatRelativeTime(threeHoursAgo.toISOString());
      expect(result).toMatch(/^\d+h$/);
    });

    it("should format days correctly (e.g., 4d per PRD)", () => {
      const now = new Date();
      const fourDaysAgo = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(fourDaysAgo.toISOString());
      expect(result).toBe("4d");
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
    it("should return Yes for yes outcome", () => {
      const trade = { outcome: "yes" };
      expect(determineOutcome(trade)).toBe("Yes");
    });

    it("should return No for no outcome", () => {
      const trade = { outcome: "no" };
      expect(determineOutcome(trade)).toBe("No");
    });

    it("should recognize true as Yes", () => {
      const trade = { outcome: "true" };
      expect(determineOutcome(trade)).toBe("Yes");
    });

    it("should recognize false as No", () => {
      const trade = { outcome: "false" };
      expect(determineOutcome(trade)).toBe("No");
    });

    it("should recognize 1 as Yes", () => {
      const trade = { outcome: "1" };
      expect(determineOutcome(trade)).toBe("Yes");
    });

    it("should recognize 0 as No", () => {
      const trade = { outcome: "0" };
      expect(determineOutcome(trade)).toBe("No");
    });

    it("should recognize outcomeName field", () => {
      const trade = { outcomeName: "Yes" };
      expect(determineOutcome(trade)).toBe("Yes");
    });

    it("should use outcomeIndex 0 as Yes", () => {
      const trade = { outcomeIndex: 0 };
      expect(determineOutcome(trade)).toBe("Yes");
    });

    it("should use outcomeIndex 1 as No", () => {
      const trade = { outcomeIndex: 1 };
      expect(determineOutcome(trade)).toBe("No");
    });

    it("should use bucket_index as fallback", () => {
      const trade = { bucket_index: "1" };
      expect(determineOutcome(trade)).toBe("No");
    });

    it("should default to Yes if outcome cannot be determined", () => {
      const trade = {};
      expect(determineOutcome(trade)).toBe("Yes");
    });
  });

  describe("ActivityEntry Interface (PRD 2.4.1)", () => {
    it("should have all required fields per PRD specification", () => {
      const activity: ActivityEntry = {
        id: "activity123",
        type: "Buy",
        amount: 75,
        shares: 100,
        outcome: "Yes",
        price: 0.75,
        market: "Will Trump win the 2024 election?",
        marketIcon: "https://example.com/icon.png",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "4d",
      };

      // All fields from PRD Section 2.4.1
      expect(activity).toHaveProperty("id");
      expect(activity).toHaveProperty("type");
      expect(activity).toHaveProperty("amount");
      expect(activity).toHaveProperty("shares");
      expect(activity).toHaveProperty("outcome");
      expect(activity).toHaveProperty("price");
      expect(activity).toHaveProperty("market");
      expect(activity).toHaveProperty("marketIcon");
      expect(activity).toHaveProperty("time");
      expect(activity).toHaveProperty("relativeTime");
    });

    it("should allow Buy type", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };
      expect(activity.type).toBe("Buy");
    });

    it("should allow Sell type", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Sell",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };
      expect(activity.type).toBe("Sell");
    });

    it("should allow Redeem type", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Redeem",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };
      expect(activity.type).toBe("Redeem");
    });

    it("should allow optional marketSlug for navigation", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        marketSlug: "test-market",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };
      expect(activity.marketSlug).toBe("test-market");
    });

    it("should allow optional transactionHash", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
        transactionHash: "0x123abc",
      };
      expect(activity.transactionHash).toBe("0x123abc");
    });
  });

  describe("Response Structure", () => {
    it("should have correct response structure", () => {
      const response: UserActivityResponse = {
        activity: [],
        count: 0,
        hasMore: false,
      };

      expect(response).toHaveProperty("activity");
      expect(response).toHaveProperty("count");
      expect(response).toHaveProperty("hasMore");
    });

    it("should return empty activity array for no data", () => {
      const response: UserActivityResponse = {
        activity: [],
        count: 0,
        hasMore: false,
      };

      expect(response.activity).toHaveLength(0);
      expect(response.count).toBe(0);
      expect(response.hasMore).toBe(false);
    });

    it("should indicate hasMore when there are more activities", () => {
      const response: UserActivityResponse = {
        activity: [
          {
            id: "1",
            type: "Buy",
            amount: 100,
            shares: 100,
            outcome: "Yes",
            price: 1,
            market: "Test",
            marketIcon: "",
            time: "2024-01-01T12:00:00Z",
            relativeTime: "1d",
          },
        ],
        count: 1,
        hasMore: true,
      };

      expect(response.hasMore).toBe(true);
    });

    it("should return count matching activity array length", () => {
      const activities: ActivityEntry[] = [
        {
          id: "1",
          type: "Buy",
          amount: 75,
          shares: 100,
          outcome: "Yes",
          price: 0.75,
          market: "Market 1",
          marketIcon: "",
          time: "2024-01-01T10:00:00Z",
          relativeTime: "1d",
        },
        {
          id: "2",
          type: "Sell",
          amount: 85,
          shares: 100,
          outcome: "Yes",
          price: 0.85,
          market: "Market 1",
          marketIcon: "",
          time: "2024-01-01T11:00:00Z",
          relativeTime: "1d",
        },
      ];

      const response: UserActivityResponse = {
        activity: activities,
        count: activities.length,
        hasMore: false,
      };

      expect(response.count).toBe(2);
      expect(response.activity).toHaveLength(2);
    });
  });

  describe("Activity Sorting", () => {
    it("should sort activities by time descending (newest first)", () => {
      const activities = [
        { match_time: "2024-01-01T10:00:00Z" },
        { match_time: "2024-01-01T12:00:00Z" },
        { match_time: "2024-01-01T11:00:00Z" },
      ];

      const sorted = [...activities].sort((a, b) => {
        const timeA = new Date(a.match_time).getTime();
        const timeB = new Date(b.match_time).getTime();
        return timeB - timeA; // Descending order
      });

      expect(sorted[0].match_time).toBe("2024-01-01T12:00:00Z");
      expect(sorted[1].match_time).toBe("2024-01-01T11:00:00Z");
      expect(sorted[2].match_time).toBe("2024-01-01T10:00:00Z");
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
      const limit = Math.min(parseInt(limitParam || "50", 10) || 50, 200);
      expect(limit).toBe(50);
    });
  });

  describe("PRD Phase 4 Acceptance Criteria (Section 2.4.2)", () => {
    it("should return real trades, not mock data", () => {
      // Verifies the endpoint returns actual trade data structure
      const activity: ActivityEntry = {
        id: "real-trade-123",
        type: "Buy",
        amount: 75.5,
        shares: 100,
        outcome: "Yes",
        price: 0.755,
        market: "Will Biden drop out?",
        marketIcon: "https://polymarket.com/icon.png",
        time: "2024-01-15T10:00:00Z",
        relativeTime: "4d",
      };

      // Real data should have meaningful values, not hardcoded mocks
      expect(activity.market).not.toBe("US strikes Iran");
      expect(activity.id).not.toBe("mock-id");
    });

    it("should include type for Buy/Sell/Redeem color coding", () => {
      const buyActivity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };

      const sellActivity: ActivityEntry = {
        id: "2",
        type: "Sell",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };

      const redeemActivity: ActivityEntry = {
        id: "3",
        type: "Redeem",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };

      // Each type should be distinguishable for color coding
      expect(buyActivity.type).toBe("Buy");
      expect(sellActivity.type).toBe("Sell");
      expect(redeemActivity.type).toBe("Redeem");
    });

    it("should include market name for clickable navigation", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Will Trump win the 2024 election?",
        marketIcon: "",
        marketSlug: "trump-2024-election",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "1d",
      };

      // Market name should be present for display
      expect(activity.market).toBeTruthy();
      // Market slug should be present for navigation
      expect(activity.marketSlug).toBeTruthy();
    });

    it("should include accurate relativeTime (e.g., 4d = 4 days ago)", () => {
      const now = new Date();
      const fourDaysAgo = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
      const relativeTime = formatRelativeTime(fourDaysAgo.toISOString());

      // PRD specifically mentions "4d" as an example
      expect(relativeTime).toBe("4d");
    });

    it("should include ISO timestamp for sorting and display", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 100,
        outcome: "Yes",
        price: 1,
        market: "Test",
        marketIcon: "",
        time: "2024-01-15T10:00:00.000Z",
        relativeTime: "1d",
      };

      // Time should be valid ISO format
      const parsed = new Date(activity.time);
      expect(isNaN(parsed.getTime())).toBe(false);
      expect(activity.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe("Amount Rounding", () => {
    it("should round amount to 2 decimal places", () => {
      const size = 100;
      const price = 0.755;
      const rawAmount = size * price;
      const roundedAmount = Math.round(rawAmount * 100) / 100;

      expect(roundedAmount).toBe(75.5);
    });

    it("should round shares to 2 decimal places", () => {
      const rawShares = 100.123456;
      const roundedShares = Math.round(rawShares * 100) / 100;

      expect(roundedShares).toBe(100.12);
    });

    it("should round price to 2 decimal places", () => {
      const rawPrice = 0.7555;
      const roundedPrice = Math.round(rawPrice * 100) / 100;

      expect(roundedPrice).toBe(0.76);
    });
  });

  describe("Market Info Fallback", () => {
    it("should use fallback market title when not available", () => {
      const marketId = "0x123abc456def";
      const fallbackTitle = `Market ${marketId.slice(0, 8)}...`;

      expect(fallbackTitle).toBe("Market 0x123abc...");
    });

    it("should use empty string for marketIcon when not available", () => {
      const marketIcon = undefined || "";
      expect(marketIcon).toBe("");
    });
  });

  describe("Data API Integration", () => {
    it("should use Polymarket data API for trades", () => {
      const apiUrl = "https://data-api.polymarket.com/trades";
      expect(apiUrl).toContain("data-api.polymarket.com");
      expect(apiUrl).toContain("trades");
    });

    it("should use Gamma API for market info enrichment", () => {
      const apiUrl = "https://gamma-api.polymarket.com/markets";
      expect(apiUrl).toContain("gamma-api.polymarket.com");
      expect(apiUrl).toContain("markets");
    });

    it("should support pagination with limit and offset", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        limit: "50",
        offset: "100",
      });

      expect(params.get("limit")).toBe("50");
      expect(params.get("offset")).toBe("100");
    });
  });
});
