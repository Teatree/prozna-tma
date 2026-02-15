import { describe, it, expect } from "vitest";

/**
 * Tests for TASK-6: Live price polling for collapsed markets.
 * Validates the price display logic when polled batch prices are available.
 */

import type { PriceMap, BatchPrice } from "@/hooks/useMarketPrices";

/** Replicates the displayYesPrice/displayNoPrice logic from MarketItem */
function computeDisplayPrices(opts: {
  isExpanded: boolean;
  isWsConnected: boolean;
  wsPrice?: { bestBid: number; bestAsk: number; yesPrice: number };
  polledPrice?: BatchPrice;
  staticYesPrice: number; // in cents
  staticNoPrice: number;  // in cents
}) {
  const { isExpanded, isWsConnected, wsPrice, polledPrice, staticYesPrice, staticNoPrice } = opts;

  // Probability display
  const displayYesProbability = isExpanded && isWsConnected && wsPrice
    ? wsPrice.yesPrice * 100
    : polledPrice
      ? ((polledPrice.buy + polledPrice.sell) / 2) * 100
      : staticYesPrice;

  // Button prices: Yes = bestAsk, No = 1 - bestBid
  const displayYesPrice = isExpanded && isWsConnected && wsPrice
    ? wsPrice.bestAsk * 100
    : polledPrice
      ? polledPrice.sell * 100
      : staticYesPrice;

  const displayNoPrice = isExpanded && isWsConnected && wsPrice
    ? (1 - wsPrice.bestBid) * 100
    : polledPrice
      ? (1 - polledPrice.buy) * 100
      : staticNoPrice;

  return { displayYesProbability, displayYesPrice, displayNoPrice };
}

describe("Live price polling for collapsed markets", () => {
  describe("collapsed market with polled prices", () => {
    it("uses polled sell price for Yes button", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0.51, sell: 0.53 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayYesPrice).toBe(53);
    });

    it("uses polled buy price for No button (1 - bestBid)", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0.51, sell: 0.53 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayNoPrice).toBeCloseTo(49, 0);
    });

    it("uses midpoint for probability display", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0.60, sell: 0.64 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayYesProbability).toBe(62);
    });
  });

  describe("collapsed market without polled prices (fallback to static)", () => {
    it("uses static yesPrice for Yes button", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: undefined,
        staticYesPrice: 65,
        staticNoPrice: 35,
      });
      expect(result.displayYesPrice).toBe(65);
      expect(result.displayNoPrice).toBe(35);
    });
  });

  describe("expanded market with WebSocket (polled price ignored)", () => {
    it("uses WebSocket bestAsk for Yes button when expanded", () => {
      const result = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: true,
        wsPrice: { bestBid: 0.55, bestAsk: 0.57, yesPrice: 0.56 },
        polledPrice: { buy: 0.51, sell: 0.53 }, // should be ignored
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayYesPrice).toBeCloseTo(57, 0);
      expect(result.displayNoPrice).toBeCloseTo(45, 0);
      expect(result.displayYesProbability).toBeCloseTo(56, 0);
    });

    it("falls back to polled prices when WS not connected but expanded", () => {
      const result = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: false,
        polledPrice: { buy: 0.51, sell: 0.53 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      // WS not connected, so polled prices used as fallback
      expect(result.displayYesPrice).toBe(53);
    });
  });

  describe("price map operations", () => {
    it("retrieves correct price from PriceMap by token ID", () => {
      const priceMap: PriceMap = new Map([
        ["token-yes-1", { buy: 0.60, sell: 0.62 }],
        ["token-yes-2", { buy: 0.40, sell: 0.42 }],
      ]);

      const price1 = priceMap.get("token-yes-1");
      expect(price1).toEqual({ buy: 0.60, sell: 0.62 });

      const price2 = priceMap.get("token-yes-2");
      expect(price2).toEqual({ buy: 0.40, sell: 0.42 });

      // Non-existent token returns undefined
      expect(priceMap.get("token-missing")).toBeUndefined();
    });

    it("handles all markets having polled prices", () => {
      const markets = [
        { yesTokenId: "t1", staticYes: 50 },
        { yesTokenId: "t2", staticYes: 60 },
        { yesTokenId: "t3", staticYes: 70 },
      ];

      const priceMap: PriceMap = new Map([
        ["t1", { buy: 0.52, sell: 0.54 }],
        ["t2", { buy: 0.62, sell: 0.64 }],
        ["t3", { buy: 0.72, sell: 0.74 }],
      ]);

      for (const m of markets) {
        const polled = priceMap.get(m.yesTokenId);
        expect(polled).toBeDefined();
        // Polled yes price should differ from static
        const yesPrice = polled!.sell * 100;
        expect(yesPrice).not.toBe(m.staticYes);
      }
    });
  });

  describe("edge cases", () => {
    it("handles zero prices", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0, sell: 0 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayYesPrice).toBe(0);
      expect(result.displayNoPrice).toBe(100);
    });

    it("handles near-100% prices", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0.99, sell: 1.0 },
        staticYesPrice: 50,
        staticNoPrice: 50,
      });
      expect(result.displayYesPrice).toBe(100);
      expect(result.displayNoPrice).toBeCloseTo(1, 0);
    });
  });
});
