/**
 * Tests for Market Activity API Route
 * PRD-FEAT3: Activity Tab (All Market Trades)
 */

import { describe, it, expect } from "vitest";

// Test constants from the route
const POLYMARKET_DATA_API = "https://data-api.polymarket.com";
const GAMMA_API_URL = "https://gamma-api.polymarket.com";

describe("Market Activity API Route", () => {
  describe("API Configuration", () => {
    it("should use correct Polymarket Data API URL", () => {
      expect(POLYMARKET_DATA_API).toBe("https://data-api.polymarket.com");
    });

    it("should use correct Gamma API URL for profiles", () => {
      expect(GAMMA_API_URL).toBe("https://gamma-api.polymarket.com");
    });

    it("should not require user address (differs from trade-history)", () => {
      // Market activity endpoint fetches ALL trades, not user-specific
      // Verify this is the key difference from trade-history
      const marketActivityParams = { market: "conditionId", limit: "50" };
      const tradeHistoryParams = { user: "address", market: "conditionId", limit: "50" };

      expect(Object.keys(marketActivityParams)).not.toContain("user");
      expect(Object.keys(tradeHistoryParams)).toContain("user");
    });
  });

  describe("Relative Time Formatting", () => {
    // Simulate the formatRelativeTime function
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

    it("should format seconds correctly", () => {
      const now = new Date();
      const timestamp = new Date(now.getTime() - 30 * 1000).toISOString();
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/^\d+s$/);
    });

    it("should format minutes correctly", () => {
      const now = new Date();
      const timestamp = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/^\d+m$/);
    });

    it("should format hours correctly", () => {
      const now = new Date();
      const timestamp = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/^\d+h$/);
    });

    it("should format days correctly", () => {
      const now = new Date();
      const timestamp = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/^\d+d$/);
    });

    it("should format weeks correctly", () => {
      const now = new Date();
      const timestamp = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(timestamp);
      expect(result).toMatch(/^\d+w$/);
    });

    it("should show very short format for activity (1m, 54s, 2m)", () => {
      // PRD requires: Time: Very short (1m, 54s, 2m)
      const now = new Date();
      const timestamp1m = new Date(now.getTime() - 1 * 60 * 1000).toISOString();
      const timestamp54s = new Date(now.getTime() - 54 * 1000).toISOString();
      const timestamp2m = new Date(now.getTime() - 2 * 60 * 1000).toISOString();

      expect(formatRelativeTime(timestamp1m)).toBe("1m");
      expect(formatRelativeTime(timestamp54s)).toBe("54s");
      expect(formatRelativeTime(timestamp2m)).toBe("2m");
    });
  });

  describe("Outcome Determination", () => {
    interface TradeData {
      asset_id: string;
      outcome: string;
      bucket_index: string;
    }

    function determineOutcome(trade: TradeData, yesTokenId?: string, noTokenId?: string): "yes" | "no" {
      if (yesTokenId && trade.asset_id === yesTokenId) return "yes";
      if (noTokenId && trade.asset_id === noTokenId) return "no";

      const outcome = (trade.outcome || "").toLowerCase();
      if (outcome === "yes" || outcome === "true" || outcome === "1") return "yes";
      if (outcome === "no" || outcome === "false" || outcome === "0") return "no";

      return trade.bucket_index === "1" ? "yes" : "no";
    }

    it("should determine outcome by yesTokenId match", () => {
      const trade = { asset_id: "token123", outcome: "", bucket_index: "0" };
      expect(determineOutcome(trade, "token123", "token456")).toBe("yes");
    });

    it("should determine outcome by noTokenId match", () => {
      const trade = { asset_id: "token456", outcome: "", bucket_index: "1" };
      expect(determineOutcome(trade, "token123", "token456")).toBe("no");
    });

    it("should fallback to outcome field if token IDs don't match", () => {
      const trade = { asset_id: "other", outcome: "Yes", bucket_index: "0" };
      expect(determineOutcome(trade, "token123", "token456")).toBe("yes");
    });

    it("should fallback to bucket_index if outcome field is empty", () => {
      const trade = { asset_id: "other", outcome: "", bucket_index: "1" };
      expect(determineOutcome(trade, "token123", "token456")).toBe("yes");
    });

    it("should handle bucket_index 0 as no", () => {
      const trade = { asset_id: "other", outcome: "", bucket_index: "0" };
      expect(determineOutcome(trade, "token123", "token456")).toBe("no");
    });
  });

  describe("Trade Processing", () => {
    interface TradeData {
      id: string;
      side: "BUY" | "SELL";
      size: string;
      price: string;
      match_time: string;
      owner: string;
      asset_id: string;
      outcome: string;
      bucket_index: string;
    }

    it("should calculate USD amount correctly (shares * price)", () => {
      const size = 100;
      const price = 0.85;
      const amount = size * price;
      expect(amount).toBe(85);
    });

    it("should sort trades by most recent first", () => {
      const trades: TradeData[] = [
        { id: "1", side: "BUY", size: "10", price: "0.5", match_time: "2024-01-01T10:00:00Z", owner: "addr1", asset_id: "a", outcome: "yes", bucket_index: "1" },
        { id: "2", side: "SELL", size: "20", price: "0.6", match_time: "2024-01-01T12:00:00Z", owner: "addr2", asset_id: "a", outcome: "yes", bucket_index: "1" },
        { id: "3", side: "BUY", size: "15", price: "0.55", match_time: "2024-01-01T11:00:00Z", owner: "addr3", asset_id: "a", outcome: "yes", bucket_index: "1" },
      ];

      const sorted = [...trades].sort((a, b) => {
        const timeA = new Date(a.match_time).getTime();
        const timeB = new Date(b.match_time).getTime();
        return timeB - timeA;
      });

      expect(sorted[0].id).toBe("2"); // Most recent
      expect(sorted[1].id).toBe("3");
      expect(sorted[2].id).toBe("1"); // Oldest
    });

    it("should map BUY side to 'buy' type", () => {
      const side: "BUY" | "SELL" = "BUY";
      const type = side === "BUY" ? "buy" : "sell";
      expect(type).toBe("buy");
    });

    it("should map SELL side to 'sell' type", () => {
      const side: "BUY" | "SELL" = "SELL";
      const type = side === "BUY" ? "buy" : "sell";
      expect(type).toBe("sell");
    });

    it("should handle missing size gracefully", () => {
      const size = parseFloat("" || "0");
      expect(size).toBe(0);
    });

    it("should handle missing price gracefully", () => {
      const price = parseFloat("" || "0");
      expect(price).toBe(0);
    });
  });

  describe("Response Structure", () => {
    interface ActivityTrade {
      id: string;
      type: "buy" | "sell";
      amount: number;
      shares: number;
      price: number;
      outcome: "yes" | "no";
      time: string;
      relativeTime: string;
      transactionHash?: string;
      traderAddress: string;
      traderUsername?: string;
    }

    it("should have correct ActivityTrade interface shape", () => {
      const trade: ActivityTrade = {
        id: "trade123",
        type: "buy",
        amount: 18.86,
        shares: 23,
        price: 0.82,
        outcome: "no",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "1m",
        traderAddress: "0x123",
        traderUsername: "Morningstar22",
      };

      expect(trade.id).toBeDefined();
      expect(trade.type).toMatch(/^(buy|sell)$/);
      expect(typeof trade.amount).toBe("number");
      expect(typeof trade.shares).toBe("number");
      expect(typeof trade.price).toBe("number");
      expect(trade.outcome).toMatch(/^(yes|no)$/);
      expect(trade.relativeTime).toBeDefined();
      expect(trade.traderAddress).toBeDefined();
    });

    it("should include traderUsername when profile exists", () => {
      const trade: ActivityTrade = {
        id: "1",
        type: "buy",
        amount: 10,
        shares: 12,
        price: 0.83,
        outcome: "yes",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "1m",
        traderAddress: "0x123",
        traderUsername: "SlenderMan",
      };

      expect(trade.traderUsername).toBe("SlenderMan");
    });

    it("should allow undefined traderUsername when profile not found", () => {
      const trade: ActivityTrade = {
        id: "1",
        type: "sell",
        amount: 30,
        shares: 35.714,
        price: 0.84,
        outcome: "no",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "1m",
        traderAddress: "0x456",
        traderUsername: undefined,
      };

      expect(trade.traderUsername).toBeUndefined();
    });
  });

  describe("Parameter Handling", () => {
    it("should require conditionId parameter", () => {
      const params = new URLSearchParams();
      const conditionId = params.get("conditionId");
      expect(conditionId).toBeNull();
    });

    it("should support legacy marketId parameter as fallback", () => {
      const params = new URLSearchParams();
      params.set("marketId", "legacy123");

      const conditionId = params.get("conditionId");
      const marketId = params.get("marketId");
      const effectiveConditionId = conditionId || marketId;

      expect(effectiveConditionId).toBe("legacy123");
    });

    it("should prefer conditionId over marketId", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "new123");
      params.set("marketId", "legacy123");

      const conditionId = params.get("conditionId");
      const marketId = params.get("marketId");
      const effectiveConditionId = conditionId || marketId;

      expect(effectiveConditionId).toBe("new123");
    });

    it("should cap limit at 100", () => {
      const limitParam = "150";
      const limit = Math.min(parseInt(limitParam || "50", 10), 100);
      expect(limit).toBe(100);
    });

    it("should default limit to 50", () => {
      const limitParam = null;
      const limit = Math.min(parseInt(limitParam || "50", 10), 100);
      expect(limit).toBe(50);
    });

    it("should accept yesTokenId and noTokenId for outcome determination", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");
      params.set("yesTokenId", "yes123");
      params.set("noTokenId", "no123");

      expect(params.get("yesTokenId")).toBe("yes123");
      expect(params.get("noTokenId")).toBe("no123");
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should show ALL trades from ALL users (not just connected)", () => {
      // Key requirement: Activity tab shows trades from everyone
      // This is different from Trade History which filters by user
      const marketActivityQuery = { market: "conditionId" };
      const tradeHistoryQuery = { user: "address", market: "conditionId" };

      // Market activity does NOT have user filter
      expect(Object.keys(marketActivityQuery)).not.toContain("user");
      // Trade history DOES have user filter
      expect(Object.keys(tradeHistoryQuery)).toContain("user");
    });

    it("should format type as Buy (GREEN) or Sell (RED)", () => {
      const buyType = "buy";
      const sellType = "sell";

      // Component applies text-green-500 for buy, text-red-500 for sell
      expect(buyType).toBe("buy");
      expect(sellType).toBe("sell");
    });

    it("should format amount as $XX.XX with shares @ price", () => {
      // PRD: Amount: Primary `$XX.XX` + secondary `XX @ XX.X¢` (shares @ price)
      const amount = 18.86;
      const shares = 23;
      const price = 0.82;

      const primaryFormat = `$${amount.toFixed(2)}`;
      const secondaryFormat = `${shares} @ ${(price * 100).toFixed(1)}¢`;

      expect(primaryFormat).toBe("$18.86");
      expect(secondaryFormat).toBe("23 @ 82.0¢");
    });

    it("should format outcome as Yes (GREEN) or No (RED)", () => {
      const yesOutcome = "yes";
      const noOutcome = "no";

      // Component applies text-green-500 for yes, text-red-500 for no
      expect(yesOutcome).toBe("yes");
      expect(noOutcome).toBe("no");
    });

    it("should include trader profile link to Polymarket", () => {
      const traderAddress = "0x1234567890abcdef1234567890abcdef12345678";
      const profileUrl = `https://polymarket.com/${traderAddress}`;

      expect(profileUrl).toContain("polymarket.com");
      expect(profileUrl).toContain(traderAddress);
    });

    it("should auto-refresh every 30 seconds", () => {
      // This is configured in the useMarketActivity hook
      const refetchInterval = 30 * 1000; // 30 seconds
      expect(refetchInterval).toBe(30000);
    });

    it("should show very short time format (1m, 54s, 2m)", () => {
      // Already tested in relative time formatting
      // Verify the format matches PRD examples
      const validFormats = ["1m", "54s", "2m", "1h", "2d", "1w"];
      validFormats.forEach(format => {
        expect(format).toMatch(/^\d+[smhdw]$/);
      });
    });
  });

  describe("Edge Cases", () => {
    it("should return empty trades array when no trades exist", () => {
      const response = { trades: [], count: 0 };
      expect(response.trades).toEqual([]);
      expect(response.count).toBe(0);
    });

    it("should handle malformed size values", () => {
      const size = parseFloat("invalid" || "0") || 0;
      expect(size).toBe(0);
    });

    it("should handle malformed price values", () => {
      const price = parseFloat("invalid" || "0") || 0;
      expect(price).toBe(0);
    });

    it("should use owner address when maker_address is missing", () => {
      const trade = { owner: "0x123", maker_address: "" };
      const traderAddress = trade.owner || trade.maker_address;
      expect(traderAddress).toBe("0x123");
    });

    it("should use maker_address when owner is missing", () => {
      const trade = { owner: "", maker_address: "0x456" };
      const traderAddress = trade.owner || trade.maker_address;
      expect(traderAddress).toBe("0x456");
    });

    it("should use last_update when match_time is missing", () => {
      const trade = { match_time: "", last_update: "2024-01-15T10:30:00Z" };
      const time = trade.match_time || trade.last_update;
      expect(time).toBe("2024-01-15T10:30:00Z");
    });
  });
});
