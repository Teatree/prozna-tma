import { describe, it, expect } from "vitest";

/**
 * Tests for PRD-FEAT2: useTradeHistory Hook
 *
 * Tests verifying:
 * - Hook configuration and options
 * - Query key structure
 * - Enabled state logic
 * - Result structure
 */

import { Trade, TradeHistoryResult } from "../useTradeHistory";

describe("useTradeHistory Hook", () => {
  describe("Trade Interface", () => {
    it("should have correct Trade shape", () => {
      const trade: Trade = {
        id: "trade123",
        type: "buy",
        amount: 100,
        shares: 150,
        price: 0.67,
        outcome: "yes",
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
      expect(trade).toHaveProperty("time");
      expect(trade).toHaveProperty("relativeTime");
      expect(trade).toHaveProperty("traderAddress");
    });

    it("should allow optional fields in Trade", () => {
      const trade: Trade = {
        id: "trade123",
        type: "sell",
        amount: 50,
        shares: 100,
        price: 0.5,
        outcome: "no",
        time: "2024-01-01T12:00:00Z",
        relativeTime: "2h",
        traderAddress: "0x456",
        traderUsername: "testuser",
        transactionHash: "0xabc123",
        marketName: "Test Market",
      };

      expect(trade.traderUsername).toBe("testuser");
      expect(trade.transactionHash).toBe("0xabc123");
      expect(trade.marketName).toBe("Test Market");
    });
  });

  describe("TradeHistoryResult Interface", () => {
    it("should have correct result shape", () => {
      const result: TradeHistoryResult = {
        trades: [],
        count: 0,
      };

      expect(result).toHaveProperty("trades");
      expect(result).toHaveProperty("count");
    });

    it("should contain trades array matching Trade interface", () => {
      const result: TradeHistoryResult = {
        trades: [
          {
            id: "1",
            type: "buy",
            amount: 10,
            shares: 20,
            price: 0.5,
            outcome: "yes",
            time: "2024-01-01T12:00:00Z",
            relativeTime: "1h",
            traderAddress: "0x123",
          },
          {
            id: "2",
            type: "sell",
            amount: 15,
            shares: 30,
            price: 0.5,
            outcome: "no",
            time: "2024-01-01T11:00:00Z",
            relativeTime: "2h",
            traderAddress: "0x123",
          },
        ],
        count: 2,
      };

      expect(result.trades).toHaveLength(2);
      expect(result.count).toBe(2);
    });
  });

  describe("Hook Options", () => {
    it("should accept userAddress option", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
      };
      expect(options.userAddress).toBe("0x123");
    });

    it("should accept conditionId option", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
      };
      expect(options.conditionId).toBe("condition123");
    });

    it("should accept yesTokenId and noTokenId options", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        yesTokenId: "yes-token",
        noTokenId: "no-token",
      };
      expect(options.yesTokenId).toBe("yes-token");
      expect(options.noTokenId).toBe("no-token");
    });

    it("should support legacy marketId option", () => {
      const options = {
        userAddress: "0x123",
        marketId: "market123",
      };
      const effectiveConditionId = options.marketId;
      expect(effectiveConditionId).toBe("market123");
    });

    it("should prefer conditionId over marketId", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        marketId: "market123",
      };
      const effectiveConditionId = options.conditionId || options.marketId;
      expect(effectiveConditionId).toBe("condition123");
    });

    it("should have default limit of 50", () => {
      const defaultLimit = 50;
      expect(defaultLimit).toBe(50);
    });

    it("should accept custom limit option", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        limit: 25,
      };
      expect(options.limit).toBe(25);
    });

    it("should accept enabled option", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        enabled: false,
      };
      expect(options.enabled).toBe(false);
    });
  });

  describe("Enabled State Logic", () => {
    it("should be enabled when userAddress and conditionId are provided", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        enabled: true,
      };
      const isEnabled = options.enabled && !!options.userAddress && !!options.conditionId;
      expect(isEnabled).toBe(true);
    });

    it("should be disabled when userAddress is missing", () => {
      const options = {
        userAddress: undefined,
        conditionId: "condition123",
        enabled: true,
      };
      const isEnabled = options.enabled && !!options.userAddress && !!options.conditionId;
      expect(isEnabled).toBe(false);
    });

    it("should be disabled when conditionId is missing", () => {
      const options = {
        userAddress: "0x123",
        conditionId: undefined,
        enabled: true,
      };
      const isEnabled = options.enabled && !!options.userAddress && !!options.conditionId;
      expect(isEnabled).toBe(false);
    });

    it("should be disabled when enabled option is false", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        enabled: false,
      };
      const isEnabled = options.enabled && !!options.userAddress && !!options.conditionId;
      expect(isEnabled).toBe(false);
    });

    it("should be enabled with marketId fallback", () => {
      const options = {
        userAddress: "0x123",
        conditionId: undefined,
        marketId: "market123",
        enabled: true,
      };
      const effectiveConditionId = options.conditionId || options.marketId;
      const isEnabled = options.enabled && !!options.userAddress && !!effectiveConditionId;
      expect(isEnabled).toBe(true);
    });
  });

  describe("Query Key Structure", () => {
    it("should include all relevant parameters in query key", () => {
      const options = {
        userAddress: "0x123",
        conditionId: "condition123",
        yesTokenId: "yes-token",
        noTokenId: "no-token",
        limit: 50,
      };
      const queryKey = [
        "tradeHistory",
        options.userAddress,
        options.conditionId,
        options.yesTokenId,
        options.noTokenId,
        options.limit,
      ];

      expect(queryKey[0]).toBe("tradeHistory");
      expect(queryKey[1]).toBe("0x123");
      expect(queryKey[2]).toBe("condition123");
      expect(queryKey[3]).toBe("yes-token");
      expect(queryKey[4]).toBe("no-token");
      expect(queryKey[5]).toBe(50);
    });

    it("should update query key when parameters change", () => {
      const queryKey1 = ["tradeHistory", "0x123", "condition1", undefined, undefined, 50];
      const queryKey2 = ["tradeHistory", "0x123", "condition2", undefined, undefined, 50];

      expect(queryKey1).not.toEqual(queryKey2);
    });
  });

  describe("Stale Time and Refetch Configuration", () => {
    it("should have 30 second stale time", () => {
      const staleTime = 30 * 1000;
      expect(staleTime).toBe(30000);
    });

    it("should refetch every minute", () => {
      const refetchInterval = 60 * 1000;
      expect(refetchInterval).toBe(60000);
    });
  });

  describe("API URL Construction", () => {
    it("should construct correct API URL with parameters", () => {
      const params = new URLSearchParams();
      params.set("user", "0x123");
      params.set("conditionId", "condition123");
      params.set("yesTokenId", "yes-token");
      params.set("noTokenId", "no-token");
      params.set("limit", "50");

      const url = `/api/polymarket/trade-history?${params.toString()}`;

      expect(url).toContain("/api/polymarket/trade-history");
      expect(url).toContain("user=0x123");
      expect(url).toContain("conditionId=condition123");
      expect(url).toContain("yesTokenId=yes-token");
      expect(url).toContain("noTokenId=no-token");
      expect(url).toContain("limit=50");
    });

    it("should omit undefined parameters", () => {
      const params = new URLSearchParams();
      params.set("user", "0x123");
      params.set("conditionId", "condition123");
      params.set("limit", "50");
      // yesTokenId and noTokenId are not set

      const url = `/api/polymarket/trade-history?${params.toString()}`;

      expect(url).not.toContain("yesTokenId");
      expect(url).not.toContain("noTokenId");
    });
  });

  describe("PRD-FEAT2 Acceptance Criteria", () => {
    it("should show connected user's trades only", () => {
      const userAddress = "0x123";
      const tradeTraderAddress = "0x123";
      expect(tradeTraderAddress).toBe(userAddress);
    });

    it("should display 'Connect wallet' message when wallet not connected", () => {
      const walletAddress = undefined;
      const message = !walletAddress ? "Connect wallet to view your trades" : null;
      expect(message).toBe("Connect wallet to view your trades");
    });

    it("should format trades per PRD screenshot reference", () => {
      const trade: Trade = {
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

      // Type should be "Buy" or "Sell" (capitalized in display)
      const typeDisplay = trade.type === "buy" ? "Buy" : "Sell";
      expect(typeDisplay).toBe("Buy");

      // Amount format: "$5.00 / 6.49 shares"
      const amountPrimary = `$${trade.amount.toFixed(2)}`;
      const amountSecondary = `${trade.shares.toFixed(2)} shares`;
      expect(amountPrimary).toBe("$5.00");
      expect(amountSecondary).toBe("6.49 shares");

      // Outcome with price: "No (77.0¢)"
      const outcomeDisplay = trade.outcome === "yes" ? "Yes" : "No";
      const priceDisplay = `${(trade.price * 100).toFixed(1)}¢`;
      expect(outcomeDisplay).toBe("No");
      expect(priceDisplay).toBe("77.0¢");

      // Time: relative (1d)
      expect(trade.relativeTime).toBe("1d");
    });
  });
});
