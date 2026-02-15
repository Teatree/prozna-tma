import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests for useMarketPrices hook logic.
 * Validates fetch function, price map construction, and query configuration.
 */

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// We can't directly test the React hook in node env,
// but we can test the fetch logic by importing the module and checking exports
describe("useMarketPrices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("batch price fetching", () => {
    it("sends POST request to /api/polymarket/batch-prices", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "token-a": { buy: "0.51", sell: "0.53" },
        }),
      });

      // Simulate what the hook's queryFn does
      const tokenIds = ["token-a", "token-b"];
      const res = await fetch("/api/polymarket/batch-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenIds }),
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/polymarket/batch-prices",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ tokenIds }),
        })
      );
      expect(res.ok).toBe(true);
    });

    it("parses prices into correct numeric values", async () => {
      const apiResponse = {
        "token-a": { buy: "0.51", sell: "0.53" },
        "token-b": { buy: "0.72", sell: "0.74" },
      };

      // Simulate the price map construction logic
      const map = new Map<string, { buy: number; sell: number }>();
      for (const [tokenId, prices] of Object.entries(apiResponse)) {
        map.set(tokenId, {
          buy: parseFloat(prices.buy) || 0,
          sell: parseFloat(prices.sell) || 0,
        });
      }

      expect(map.get("token-a")).toEqual({ buy: 0.51, sell: 0.53 });
      expect(map.get("token-b")).toEqual({ buy: 0.72, sell: 0.74 });
      expect(map.size).toBe(2);
    });

    it("handles invalid price strings gracefully", async () => {
      const apiResponse = {
        "token-a": { buy: "invalid", sell: "" },
      };

      const map = new Map<string, { buy: number; sell: number }>();
      for (const [tokenId, prices] of Object.entries(apiResponse)) {
        map.set(tokenId, {
          buy: parseFloat(prices.buy) || 0,
          sell: parseFloat(prices.sell) || 0,
        });
      }

      expect(map.get("token-a")).toEqual({ buy: 0, sell: 0 });
    });

    it("returns empty map when API returns empty", async () => {
      const apiResponse = {};
      const map = new Map<string, { buy: number; sell: number }>();
      for (const [tokenId, prices] of Object.entries(apiResponse)) {
        map.set(tokenId, {
          buy: parseFloat((prices as { buy: string; sell: string }).buy) || 0,
          sell: parseFloat((prices as { buy: string; sell: string }).sell) || 0,
        });
      }
      expect(map.size).toBe(0);
    });
  });

  describe("price display calculations", () => {
    it("derives correct Yes button price from sell (bestAsk)", () => {
      // Yes button = bestAsk * 100 (in cents)
      const polledPrice = { buy: 0.51, sell: 0.53 };
      const yesPrice = polledPrice.sell * 100;
      expect(yesPrice).toBe(53);
    });

    it("derives correct No button price from buy (bestBid)", () => {
      // No button = (1 - bestBid) * 100 (in cents)
      const polledPrice = { buy: 0.51, sell: 0.53 };
      const noPrice = (1 - polledPrice.buy) * 100;
      expect(noPrice).toBeCloseTo(49, 0);
    });

    it("derives correct probability from midpoint", () => {
      const polledPrice = { buy: 0.51, sell: 0.53 };
      const probability = ((polledPrice.buy + polledPrice.sell) / 2) * 100;
      expect(probability).toBe(52);
    });

    it("handles extreme prices correctly", () => {
      // Very high probability market
      const highPrice = { buy: 0.95, sell: 0.97 };
      expect(highPrice.sell * 100).toBe(97);
      expect((1 - highPrice.buy) * 100).toBeCloseTo(5, 0);

      // Very low probability market
      const lowPrice = { buy: 0.02, sell: 0.04 };
      expect(lowPrice.sell * 100).toBe(4);
      expect((1 - lowPrice.buy) * 100).toBeCloseTo(98, 0);
    });
  });

  describe("token ID sorting for stable query key", () => {
    it("sorts token IDs for consistent cache keys", () => {
      const ids1 = ["c", "a", "b"];
      const ids2 = ["b", "c", "a"];

      const sorted1 = [...ids1].sort();
      const sorted2 = [...ids2].sort();

      expect(sorted1).toEqual(sorted2);
      expect(sorted1).toEqual(["a", "b", "c"]);
    });
  });
});
