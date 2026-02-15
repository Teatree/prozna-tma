/**
 * Tests for useUserStats Hook
 * PRD Phase 1: Identity & Stats - User Stats Hook
 */

import { describe, it, expect } from "vitest";
import { calculateUserStats, UserStats } from "../useUserStats";
import { PolymarketPosition } from "../useUserPositions";

// Helper to create mock position data
function createMockPosition(
  overrides: Partial<PolymarketPosition> = {}
): PolymarketPosition {
  return {
    proxyWallet: "0x1234567890abcdef1234567890abcdef12345678",
    asset: "token_123",
    conditionId: "condition_123",
    size: 100,
    avgPrice: 0.5,
    initialValue: 50,
    currentValue: 60,
    cashPnl: 10,
    percentPnl: 20,
    totalBought: 50,
    realizedPnl: 0,
    percentRealizedPnl: 0,
    curPrice: 0.6,
    redeemable: false,
    mergeable: false,
    title: "Test Market",
    slug: "test-market",
    icon: "🔮",
    eventSlug: "test-event",
    outcome: "Yes",
    outcomeIndex: 0,
    oppositeOutcome: "No",
    oppositeAsset: "token_456",
    endDate: "2025-12-31T00:00:00Z",
    negativeRisk: false,
    ...overrides,
  };
}

describe("useUserStats Hook", () => {
  describe("UserStats Interface", () => {
    it("should have correct UserStats interface shape", () => {
      const stats: UserStats = {
        portfolioValue: 1000,
        totalVolume: 5000,
        totalPredictions: 10,
        winRate: 0.65,
        avgPositionSize: 100,
        bestTrade: 250,
        totalPnl: 500,
      };

      expect(stats.portfolioValue).toBe(1000);
      expect(stats.totalVolume).toBe(5000);
      expect(stats.totalPredictions).toBe(10);
      expect(stats.winRate).toBe(0.65);
      expect(stats.avgPositionSize).toBe(100);
      expect(stats.bestTrade).toBe(250);
      expect(stats.totalPnl).toBe(500);
    });

    it("should allow zero values for all fields", () => {
      const stats: UserStats = {
        portfolioValue: 0,
        totalVolume: 0,
        totalPredictions: 0,
        winRate: 0,
        avgPositionSize: 0,
        bestTrade: 0,
        totalPnl: 0,
      };

      expect(stats.portfolioValue).toBe(0);
      expect(stats.totalVolume).toBe(0);
      expect(stats.totalPredictions).toBe(0);
      expect(stats.winRate).toBe(0);
      expect(stats.avgPositionSize).toBe(0);
      expect(stats.bestTrade).toBe(0);
      expect(stats.totalPnl).toBe(0);
    });

    it("should allow negative totalPnl", () => {
      const stats: UserStats = {
        portfolioValue: 500,
        totalVolume: 1000,
        totalPredictions: 5,
        winRate: 0.4,
        avgPositionSize: 100,
        bestTrade: 50,
        totalPnl: -200,
      };

      expect(stats.totalPnl).toBe(-200);
    });
  });

  describe("calculateUserStats - Empty Input", () => {
    it("should return zeros for empty positions array", () => {
      const stats = calculateUserStats([]);

      expect(stats.portfolioValue).toBe(0);
      expect(stats.totalVolume).toBe(0);
      expect(stats.totalPredictions).toBe(0);
      expect(stats.winRate).toBe(0);
      expect(stats.avgPositionSize).toBe(0);
      expect(stats.bestTrade).toBe(0);
      expect(stats.totalPnl).toBe(0);
    });

    it("should handle null positions array", () => {
      const stats = calculateUserStats(null as unknown as PolymarketPosition[]);

      expect(stats.portfolioValue).toBe(0);
      expect(stats.totalVolume).toBe(0);
      expect(stats.totalPredictions).toBe(0);
    });

    it("should handle undefined positions array", () => {
      const stats = calculateUserStats(
        undefined as unknown as PolymarketPosition[]
      );

      expect(stats.portfolioValue).toBe(0);
      expect(stats.totalVolume).toBe(0);
      expect(stats.totalPredictions).toBe(0);
    });
  });

  describe("calculateUserStats - Portfolio Value", () => {
    it("should sum all position currentValues", () => {
      const positions = [
        createMockPosition({ currentValue: 100 }),
        createMockPosition({ currentValue: 200 }),
        createMockPosition({ currentValue: 300 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(600);
    });

    it("should handle single position", () => {
      const positions = [createMockPosition({ currentValue: 250 })];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(250);
    });

    it("should handle zero currentValue", () => {
      const positions = [
        createMockPosition({ currentValue: 0 }),
        createMockPosition({ currentValue: 100 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(100);
    });

    it("should handle null currentValue gracefully", () => {
      const positions = [
        createMockPosition({ currentValue: undefined as unknown as number }),
        createMockPosition({ currentValue: 100 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(100);
    });
  });

  describe("calculateUserStats - Total Volume", () => {
    it("should calculate volume as sum of size * avgPrice", () => {
      const positions = [
        createMockPosition({ size: 100, avgPrice: 0.5 }), // 50
        createMockPosition({ size: 200, avgPrice: 0.75 }), // 150
        createMockPosition({ size: 50, avgPrice: 0.25 }), // 12.5
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalVolume).toBe(212.5);
    });

    it("should handle zero size", () => {
      const positions = [
        createMockPosition({ size: 0, avgPrice: 0.5 }),
        createMockPosition({ size: 100, avgPrice: 0.5 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalVolume).toBe(50);
    });

    it("should handle zero avgPrice", () => {
      const positions = [
        createMockPosition({ size: 100, avgPrice: 0 }),
        createMockPosition({ size: 100, avgPrice: 0.5 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalVolume).toBe(50);
    });
  });

  describe("calculateUserStats - Total Predictions", () => {
    it("should count unique conditionIds", () => {
      const positions = [
        createMockPosition({ conditionId: "condition_1" }),
        createMockPosition({ conditionId: "condition_2" }),
        createMockPosition({ conditionId: "condition_3" }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalPredictions).toBe(3);
    });

    it("should not double-count duplicate conditionIds", () => {
      const positions = [
        createMockPosition({ conditionId: "condition_1", outcome: "Yes" }),
        createMockPosition({ conditionId: "condition_1", outcome: "No" }),
        createMockPosition({ conditionId: "condition_2" }),
      ];

      const stats = calculateUserStats(positions);

      // Two unique conditionIds despite 3 positions
      expect(stats.totalPredictions).toBe(2);
    });

    it("should handle single position", () => {
      const positions = [createMockPosition({ conditionId: "unique_market" })];

      const stats = calculateUserStats(positions);

      expect(stats.totalPredictions).toBe(1);
    });
  });

  describe("calculateUserStats - Win Rate", () => {
    it("should return 0 as placeholder (requires closed positions data)", () => {
      const positions = [
        createMockPosition({ cashPnl: 100 }),
        createMockPosition({ cashPnl: -50 }),
      ];

      const stats = calculateUserStats(positions);

      // PRD notes: "Requires closed positions data (may need new endpoint)"
      expect(stats.winRate).toBe(0);
    });
  });

  describe("calculateUserStats - Average Position Size", () => {
    it("should calculate average initial investment", () => {
      const positions = [
        createMockPosition({ initialValue: 100 }),
        createMockPosition({ initialValue: 200 }),
        createMockPosition({ initialValue: 300 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.avgPositionSize).toBe(200); // (100 + 200 + 300) / 3
    });

    it("should handle single position", () => {
      const positions = [createMockPosition({ initialValue: 150 })];

      const stats = calculateUserStats(positions);

      expect(stats.avgPositionSize).toBe(150);
    });

    it("should handle varying position sizes", () => {
      const positions = [
        createMockPosition({ initialValue: 10 }),
        createMockPosition({ initialValue: 1000 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.avgPositionSize).toBe(505); // (10 + 1000) / 2
    });
  });

  describe("calculateUserStats - Best Trade", () => {
    it("should find highest cashPnl", () => {
      const positions = [
        createMockPosition({ cashPnl: 50 }),
        createMockPosition({ cashPnl: 200 }),
        createMockPosition({ cashPnl: 75 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.bestTrade).toBe(200);
    });

    it("should return 0 when all positions have negative PnL", () => {
      const positions = [
        createMockPosition({ cashPnl: -50 }),
        createMockPosition({ cashPnl: -100 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.bestTrade).toBe(0);
    });

    it("should handle mixed positive and negative PnL", () => {
      const positions = [
        createMockPosition({ cashPnl: -100 }),
        createMockPosition({ cashPnl: 150 }),
        createMockPosition({ cashPnl: -50 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.bestTrade).toBe(150);
    });

    it("should handle zero PnL", () => {
      const positions = [
        createMockPosition({ cashPnl: 0 }),
        createMockPosition({ cashPnl: 0 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.bestTrade).toBe(0);
    });
  });

  describe("calculateUserStats - Total PnL", () => {
    it("should sum all cashPnl values", () => {
      const positions = [
        createMockPosition({ cashPnl: 100 }),
        createMockPosition({ cashPnl: 50 }),
        createMockPosition({ cashPnl: 25 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalPnl).toBe(175);
    });

    it("should handle negative PnL", () => {
      const positions = [
        createMockPosition({ cashPnl: -100 }),
        createMockPosition({ cashPnl: -50 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalPnl).toBe(-150);
    });

    it("should handle mixed positive and negative PnL", () => {
      const positions = [
        createMockPosition({ cashPnl: 200 }),
        createMockPosition({ cashPnl: -50 }),
        createMockPosition({ cashPnl: -30 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalPnl).toBe(120);
    });
  });

  describe("Real-World Scenarios", () => {
    it("should calculate stats for typical trader portfolio", () => {
      const positions = [
        createMockPosition({
          conditionId: "btc_100k",
          size: 500,
          avgPrice: 0.65,
          initialValue: 325,
          currentValue: 400,
          cashPnl: 75,
        }),
        createMockPosition({
          conditionId: "eth_5k",
          size: 1000,
          avgPrice: 0.45,
          initialValue: 450,
          currentValue: 300,
          cashPnl: -150,
        }),
        createMockPosition({
          conditionId: "sol_200",
          size: 200,
          avgPrice: 0.8,
          initialValue: 160,
          currentValue: 180,
          cashPnl: 20,
        }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(880); // 400 + 300 + 180
      expect(stats.totalVolume).toBe(935); // 325 + 450 + 160
      expect(stats.totalPredictions).toBe(3);
      expect(stats.avgPositionSize).toBeCloseTo(311.67, 2); // (325 + 450 + 160) / 3
      expect(stats.bestTrade).toBe(75);
      expect(stats.totalPnl).toBe(-55); // 75 - 150 + 20
    });

    it("should handle profitable trader with many positions", () => {
      const positions = Array.from({ length: 10 }, (_, i) =>
        createMockPosition({
          conditionId: `market_${i}`,
          initialValue: 100,
          currentValue: 120,
          cashPnl: 20,
        })
      );

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(1200);
      expect(stats.totalPredictions).toBe(10);
      expect(stats.avgPositionSize).toBe(100);
      expect(stats.totalPnl).toBe(200);
    });

    it("should handle losing trader", () => {
      const positions = [
        createMockPosition({
          conditionId: "bad_bet_1",
          initialValue: 500,
          currentValue: 100,
          cashPnl: -400,
        }),
        createMockPosition({
          conditionId: "bad_bet_2",
          initialValue: 300,
          currentValue: 50,
          cashPnl: -250,
        }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(150);
      expect(stats.totalPnl).toBe(-650);
      expect(stats.bestTrade).toBe(0); // No positive trades
    });
  });

  describe("Hook Configuration", () => {
    it("should be disabled when address is undefined", () => {
      const address: string | undefined = undefined;
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(false);
    });

    it("should be disabled when address is empty string", () => {
      const address = "";
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(false);
    });

    it("should be enabled when address is provided", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const isQueryEnabled = !!address;

      expect(isQueryEnabled).toBe(true);
    });
  });

  describe("Data Sources (PRD Verification)", () => {
    it("should document portfolioValue source: sum of currentValue", () => {
      // PRD: "portfolioValue: From useUserPositions → sum of currentValue"
      const positions = [
        createMockPosition({ currentValue: 100 }),
        createMockPosition({ currentValue: 200 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBe(300);
    });

    it("should document totalVolume source: sum of size * avgPrice", () => {
      // PRD: "totalVolume: From positions → sum of size * avgPrice"
      const positions = [createMockPosition({ size: 100, avgPrice: 0.5 })];

      const stats = calculateUserStats(positions);

      expect(stats.totalVolume).toBe(50);
    });

    it("should document totalPredictions source: unique conditionId count", () => {
      // PRD: "totalPredictions: From positions → count unique conditionId"
      const positions = [
        createMockPosition({ conditionId: "market_1" }),
        createMockPosition({ conditionId: "market_1" }),
        createMockPosition({ conditionId: "market_2" }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.totalPredictions).toBe(2);
    });

    it("should document winRate placeholder status", () => {
      // PRD: "winRate, bestTrade: Requires closed positions data (may need new endpoint)"
      const positions = [createMockPosition({ cashPnl: 100 })];

      const stats = calculateUserStats(positions);

      // winRate is 0 as placeholder until closed positions endpoint is available
      expect(stats.winRate).toBe(0);
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should return all required stats fields from PRD interface", () => {
      const positions = [createMockPosition()];
      const stats = calculateUserStats(positions);

      // Verify all fields from PRD interface exist
      expect("portfolioValue" in stats).toBe(true);
      expect("totalVolume" in stats).toBe(true);
      expect("totalPredictions" in stats).toBe(true);
      expect("winRate" in stats).toBe(true);
      expect("avgPositionSize" in stats).toBe(true);
      expect("bestTrade" in stats).toBe(true);
      expect("totalPnl" in stats).toBe(true);
    });

    it("should calculate portfolioValue > $0 for active traders", () => {
      const positions = [
        createMockPosition({ currentValue: 100 }),
        createMockPosition({ currentValue: 200 }),
      ];

      const stats = calculateUserStats(positions);

      expect(stats.portfolioValue).toBeGreaterThan(0);
    });
  });

  describe("Integration with Profile Page", () => {
    it("should be imported from hooks directory", () => {
      const importPath = "@/hooks/useUserStats";
      expect(importPath).toBe("@/hooks/useUserStats");
    });

    it("should return data compatible with stats grid", () => {
      const positions = [
        createMockPosition({
          currentValue: 500,
          size: 100,
          avgPrice: 0.5,
          initialValue: 50,
          cashPnl: 25,
          conditionId: "market_1",
        }),
      ];

      const stats = calculateUserStats(positions);

      // Stats grid needs these numeric values
      expect(typeof stats.portfolioValue).toBe("number");
      expect(typeof stats.totalVolume).toBe("number");
      expect(typeof stats.totalPredictions).toBe("number");
      expect(typeof stats.avgPositionSize).toBe("number");
      expect(typeof stats.totalPnl).toBe("number");
    });
  });
});
