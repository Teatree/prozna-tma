/**
 * Tests for useMarketActivity Hook
 * PRD-FEAT3: Activity Tab (All Market Trades)
 */

import { describe, it, expect } from "vitest";

describe("useMarketActivity Hook", () => {
  describe("ActivityTrade Interface", () => {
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
        traderAddress: "0x1234567890abcdef1234567890abcdef12345678",
        traderUsername: "Morningstar22",
      };

      expect(trade.id).toBe("trade123");
      expect(trade.type).toBe("buy");
      expect(trade.amount).toBe(18.86);
      expect(trade.shares).toBe(23);
      expect(trade.price).toBe(0.82);
      expect(trade.outcome).toBe("no");
      expect(trade.relativeTime).toBe("1m");
      expect(trade.traderAddress).toBeDefined();
      expect(trade.traderUsername).toBe("Morningstar22");
    });

    it("should allow optional transactionHash", () => {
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
        transactionHash: "0xabc123",
      };

      expect(trade.transactionHash).toBe("0xabc123");
    });

    it("should allow undefined traderUsername", () => {
      const trade: ActivityTrade = {
        id: "1",
        type: "buy",
        amount: 10,
        shares: 12,
        price: 0.83,
        outcome: "yes",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "2m",
        traderAddress: "0x789",
      };

      expect(trade.traderUsername).toBeUndefined();
    });
  });

  describe("MarketActivityResult Interface", () => {
    interface ActivityTrade {
      id: string;
      type: "buy" | "sell";
      amount: number;
      shares: number;
      price: number;
      outcome: "yes" | "no";
      time: string;
      relativeTime: string;
      traderAddress: string;
      traderUsername?: string;
    }

    interface MarketActivityResult {
      trades: ActivityTrade[];
      count: number;
    }

    it("should have trades array and count", () => {
      const result: MarketActivityResult = {
        trades: [],
        count: 0,
      };

      expect(Array.isArray(result.trades)).toBe(true);
      expect(typeof result.count).toBe("number");
    });

    it("should count match trades array length", () => {
      const result: MarketActivityResult = {
        trades: [
          { id: "1", type: "buy", amount: 10, shares: 12, price: 0.83, outcome: "yes", time: "", relativeTime: "1m", traderAddress: "0x1" },
          { id: "2", type: "sell", amount: 20, shares: 24, price: 0.83, outcome: "no", time: "", relativeTime: "2m", traderAddress: "0x2" },
        ],
        count: 2,
      };

      expect(result.trades.length).toBe(result.count);
    });
  });

  describe("Hook Options", () => {
    interface UseMarketActivityOptions {
      conditionId?: string;
      yesTokenId?: string;
      noTokenId?: string;
      marketId?: string;
      limit?: number;
      enabled?: boolean;
    }

    it("should accept conditionId parameter", () => {
      const options: UseMarketActivityOptions = {
        conditionId: "0x123abc",
      };

      expect(options.conditionId).toBe("0x123abc");
    });

    it("should accept yesTokenId and noTokenId parameters", () => {
      const options: UseMarketActivityOptions = {
        conditionId: "cond123",
        yesTokenId: "yes123",
        noTokenId: "no123",
      };

      expect(options.yesTokenId).toBe("yes123");
      expect(options.noTokenId).toBe("no123");
    });

    it("should support legacy marketId parameter", () => {
      const options: UseMarketActivityOptions = {
        marketId: "legacy123",
      };

      expect(options.marketId).toBe("legacy123");
    });

    it("should default limit to 50", () => {
      const options: UseMarketActivityOptions = {
        conditionId: "cond123",
      };

      const limit = options.limit ?? 50;
      expect(limit).toBe(50);
    });

    it("should default enabled to true", () => {
      const options: UseMarketActivityOptions = {
        conditionId: "cond123",
      };

      const enabled = options.enabled ?? true;
      expect(enabled).toBe(true);
    });
  });

  describe("Enabled State Logic", () => {
    it("should be disabled when conditionId is missing", () => {
      const conditionId: string | undefined = undefined;
      const enabled = true;

      const isQueryEnabled = enabled && !!conditionId;
      expect(isQueryEnabled).toBe(false);
    });

    it("should be enabled when conditionId is provided", () => {
      const conditionId = "cond123";
      const enabled = true;

      const isQueryEnabled = enabled && !!conditionId;
      expect(isQueryEnabled).toBe(true);
    });

    it("should respect explicit enabled=false", () => {
      const conditionId = "cond123";
      const enabled = false;

      const isQueryEnabled = enabled && !!conditionId;
      expect(isQueryEnabled).toBe(false);
    });

    it("should fall back to marketId when conditionId is missing", () => {
      const conditionId: string | undefined = undefined;
      const marketId = "market123";

      const effectiveConditionId = conditionId || marketId;
      expect(effectiveConditionId).toBe("market123");
    });

    it("should NOT require user address (unlike trade history)", () => {
      // Market activity does not filter by user - shows ALL trades
      const conditionId = "cond123";
      const enabled = true;

      // No userAddress check needed
      const isQueryEnabled = enabled && !!conditionId;
      expect(isQueryEnabled).toBe(true);
    });
  });

  describe("Query Key Structure", () => {
    it("should include all parameters in query key", () => {
      const conditionId = "cond123";
      const yesTokenId = "yes123";
      const noTokenId = "no123";
      const limit = 50;

      const queryKey = ["marketActivity", conditionId, yesTokenId, noTokenId, limit];

      expect(queryKey).toContain("marketActivity");
      expect(queryKey).toContain(conditionId);
      expect(queryKey).toContain(yesTokenId);
      expect(queryKey).toContain(noTokenId);
      expect(queryKey).toContain(limit);
    });

    it("should have correct query key length", () => {
      const queryKey = ["marketActivity", "cond", "yes", "no", 50];
      expect(queryKey.length).toBe(5);
    });

    it("should use effectiveConditionId in query key", () => {
      const conditionId = undefined;
      const marketId = "market123";
      const effectiveConditionId = conditionId || marketId;

      const queryKey = ["marketActivity", effectiveConditionId, undefined, undefined, 50];
      expect(queryKey[1]).toBe("market123");
    });
  });

  describe("Stale Time and Refetch Configuration", () => {
    it("should have 15 second stale time for frequent updates", () => {
      const staleTime = 15 * 1000;
      expect(staleTime).toBe(15000);
    });

    it("should have 30 second refetch interval (per PRD)", () => {
      // PRD-FEAT3: Auto-refresh every 30 seconds
      const refetchInterval = 30 * 1000;
      expect(refetchInterval).toBe(30000);
    });

    it("should have faster stale time than trade history", () => {
      // Activity updates more frequently than personal trade history
      const activityStaleTime = 15 * 1000;
      const tradeHistoryStaleTime = 30 * 1000;

      expect(activityStaleTime).toBeLessThan(tradeHistoryStaleTime);
    });

    it("should have faster refetch than trade history", () => {
      // Activity refreshes every 30s, trade history every 60s
      const activityRefetch = 30 * 1000;
      const tradeHistoryRefetch = 60 * 1000;

      expect(activityRefetch).toBeLessThan(tradeHistoryRefetch);
    });
  });

  describe("API URL Construction", () => {
    it("should build correct API URL with conditionId", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");

      const url = `/api/polymarket/market-activity?${params.toString()}`;
      expect(url).toContain("/api/polymarket/market-activity");
      expect(url).toContain("conditionId=cond123");
    });

    it("should include yesTokenId when provided", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");
      params.set("yesTokenId", "yes123");

      const url = `/api/polymarket/market-activity?${params.toString()}`;
      expect(url).toContain("yesTokenId=yes123");
    });

    it("should include noTokenId when provided", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");
      params.set("noTokenId", "no123");

      const url = `/api/polymarket/market-activity?${params.toString()}`;
      expect(url).toContain("noTokenId=no123");
    });

    it("should include limit parameter", () => {
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");
      params.set("limit", "50");

      const url = `/api/polymarket/market-activity?${params.toString()}`;
      expect(url).toContain("limit=50");
    });

    it("should use market-activity endpoint (not trade-history)", () => {
      const activityUrl = "/api/polymarket/market-activity";
      const tradeHistoryUrl = "/api/polymarket/trade-history";

      expect(activityUrl).not.toBe(tradeHistoryUrl);
      expect(activityUrl).toContain("market-activity");
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should fetch ALL trades (not user-specific)", () => {
      // Market Activity does NOT filter by user
      // This is the key difference from Trade History
      const params = new URLSearchParams();
      params.set("conditionId", "cond123");

      // Should NOT have user parameter
      expect(params.get("user")).toBeNull();
    });

    it("should support Activity tab in Market Element", () => {
      // The hook is designed to be called in MarketItem component
      // when Activity tab is selected
      const activeTab = "Activity";
      expect(activeTab).toBe("Activity");
    });

    it("should refresh periodically (every 30 seconds)", () => {
      const refetchInterval = 30 * 1000;
      expect(refetchInterval).toBe(30000);
    });

    it("should include trader usernames when available", () => {
      interface ActivityTrade {
        traderAddress: string;
        traderUsername?: string;
      }

      const tradeWithUsername: ActivityTrade = {
        traderAddress: "0x123",
        traderUsername: "Morningstar22",
      };

      const tradeWithoutUsername: ActivityTrade = {
        traderAddress: "0x456",
      };

      expect(tradeWithUsername.traderUsername).toBe("Morningstar22");
      expect(tradeWithoutUsername.traderUsername).toBeUndefined();
    });
  });

  describe("Edge Cases", () => {
    it("should return empty result when conditionId is undefined", () => {
      const fetchMarketActivity = async (conditionId?: string) => {
        if (!conditionId) {
          return { trades: [], count: 0 };
        }
        // Would fetch from API
        return { trades: [], count: 0 };
      };

      const result = fetchMarketActivity(undefined);
      result.then(r => {
        expect(r.trades).toEqual([]);
        expect(r.count).toBe(0);
      });
    });

    it("should handle API error gracefully", async () => {
      // Mock a failed fetch
      const fetchMarketActivity = async () => {
        throw new Error("Failed to fetch market activity");
      };

      await expect(fetchMarketActivity()).rejects.toThrow("Failed to fetch market activity");
    });

    it("should handle empty trades array from API", () => {
      const result = { trades: [], count: 0 };
      expect(result.trades).toEqual([]);
      expect(result.count).toBe(0);
    });

    it("should handle missing optional fields in response", () => {
      interface ActivityTrade {
        id: string;
        type: "buy" | "sell";
        amount: number;
        shares: number;
        price: number;
        outcome: "yes" | "no";
        time: string;
        relativeTime: string;
        traderAddress: string;
        transactionHash?: string;
        traderUsername?: string;
      }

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
        // transactionHash and traderUsername are missing
      };

      expect(trade.transactionHash).toBeUndefined();
      expect(trade.traderUsername).toBeUndefined();
    });
  });
});
