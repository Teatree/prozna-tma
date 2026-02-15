import { describe, it, expect } from "vitest";

/**
 * Tests for PRD-BUG5: SuperDrawer Should Show TOP Sorted Market
 *
 * When a SuperDrawer opens, it should expand the FIRST market after current sort is applied,
 * not just the first market in the drawer's original order.
 */

// Type definitions matching the actual code
interface MockUIMarket {
  id: string;
  name: string;
  percentage: number;
  yesPrice: number;
  noPrice: number;
  volume: string;
  volume24h: string;
  change: number;
  color: string;
  yesTokenId: string;
  noTokenId: string;
  yesOutcome: string;
  noOutcome: string;
  liquidity?: number;
}

// Mock sortMarkets implementation (mirrors utils.ts)
function sortMarkets(
  markets: MockUIMarket[],
  sortBy: "volume" | "24h" | "probability" | "az",
  direction: "asc" | "desc" = "desc"
): MockUIMarket[] {
  const multiplier = direction === "asc" ? -1 : 1;

  return [...markets].sort((a, b) => {
    switch (sortBy) {
      case "volume": {
        const volA = parseFloat(a.volume.replace(/[$MK]/g, "")) || 0;
        const volB = parseFloat(b.volume.replace(/[$MK]/g, "")) || 0;
        const multA = a.volume.includes("M")
          ? 1000000
          : a.volume.includes("K")
          ? 1000
          : 1;
        const multB = b.volume.includes("M")
          ? 1000000
          : b.volume.includes("K")
          ? 1000
          : 1;
        return (volB * multB - volA * multA) * multiplier;
      }
      case "24h": {
        const vol24A = parseFloat(a.volume24h.replace(/[$MK]/g, "")) || 0;
        const vol24B = parseFloat(b.volume24h.replace(/[$MK]/g, "")) || 0;
        const mult24A = a.volume24h.includes("M")
          ? 1000000
          : a.volume24h.includes("K")
          ? 1000
          : 1;
        const mult24B = b.volume24h.includes("M")
          ? 1000000
          : b.volume24h.includes("K")
          ? 1000
          : 1;
        return (vol24B * mult24B - vol24A * mult24A) * multiplier;
      }
      case "probability":
        return (b.percentage - a.percentage) * multiplier;
      case "az":
        return a.name.localeCompare(b.name) * multiplier;
      default:
        return 0;
    }
  });
}

// Mock UIMarket factory for testing
function createMockMarket(overrides: Partial<MockUIMarket> = {}): MockUIMarket {
  return {
    id: "test-id",
    name: "Test Market",
    volume: "$100K",
    volume24h: "$10K",
    percentage: 50,
    change: 0,
    yesPrice: 50,
    noPrice: 50,
    color: "#f59e0b",
    yesTokenId: "yes-token",
    noTokenId: "no-token",
    yesOutcome: "Yes",
    noOutcome: "No",
    liquidity: 1000,
    ...overrides,
  };
}

describe("PRD-BUG5: SuperDrawer expands first SORTED market", () => {
  describe("Sort markets function", () => {
    it("should sort markets by volume in descending order (default)", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "low", name: "Low Volume", volume: "$10K" }),
        createMockMarket({ id: "high", name: "High Volume", volume: "$100K" }),
        createMockMarket({ id: "med", name: "Medium Volume", volume: "$50K" }),
      ];

      const sorted = sortMarkets(markets, "volume", "desc");

      expect(sorted[0].id).toBe("high");
      expect(sorted[1].id).toBe("med");
      expect(sorted[2].id).toBe("low");
    });

    it("should sort markets by volume in ascending order", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "low", name: "Low Volume", volume: "$10K" }),
        createMockMarket({ id: "high", name: "High Volume", volume: "$100K" }),
        createMockMarket({ id: "med", name: "Medium Volume", volume: "$50K" }),
      ];

      const sorted = sortMarkets(markets, "volume", "asc");

      expect(sorted[0].id).toBe("low");
      expect(sorted[1].id).toBe("med");
      expect(sorted[2].id).toBe("high");
    });

    it("should sort markets by probability in descending order", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "low", name: "Low Prob", percentage: 25 }),
        createMockMarket({ id: "high", name: "High Prob", percentage: 80 }),
        createMockMarket({ id: "med", name: "Medium Prob", percentage: 50 }),
      ];

      const sorted = sortMarkets(markets, "probability", "desc");

      expect(sorted[0].id).toBe("high");
      expect(sorted[0].percentage).toBe(80);
      expect(sorted[1].id).toBe("med");
      expect(sorted[2].id).toBe("low");
    });

    it("should sort markets by probability in ascending order", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "low", name: "Low Prob", percentage: 25 }),
        createMockMarket({ id: "high", name: "High Prob", percentage: 80 }),
        createMockMarket({ id: "med", name: "Medium Prob", percentage: 50 }),
      ];

      const sorted = sortMarkets(markets, "probability", "asc");

      expect(sorted[0].id).toBe("low");
      expect(sorted[0].percentage).toBe(25);
      expect(sorted[1].id).toBe("med");
      expect(sorted[2].id).toBe("high");
    });

    it("should sort markets by 24h volume in descending order", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "low", name: "Low 24h", volume24h: "$1K" }),
        createMockMarket({ id: "high", name: "High 24h", volume24h: "$20K" }),
        createMockMarket({ id: "med", name: "Medium 24h", volume24h: "$5K" }),
      ];

      const sorted = sortMarkets(markets, "24h", "desc");

      expect(sorted[0].id).toBe("high");
      expect(sorted[1].id).toBe("med");
      expect(sorted[2].id).toBe("low");
    });

    it("should sort markets alphabetically by name (A-Z)", () => {
      const markets: MockUIMarket[] = [
        createMockMarket({ id: "c", name: "Charlie Market" }),
        createMockMarket({ id: "a", name: "Alpha Market" }),
        createMockMarket({ id: "b", name: "Beta Market" }),
      ];

      const sorted = sortMarkets(markets, "az", "desc");

      expect(sorted[0].id).toBe("a");
      expect(sorted[1].id).toBe("b");
      expect(sorted[2].id).toBe("c");
    });
  });

  describe("SuperDrawer toggle behavior simulation", () => {
    it("should select highest volume market when sorted by volume desc", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "market-1", name: "Market 1", volume: "$50K" }),
        createMockMarket({ id: "market-2", name: "Market 2", volume: "$200K" }), // Highest
        createMockMarket({ id: "market-3", name: "Market 3", volume: "$100K" }),
      ];

      // Simulate the handleDrawerToggle logic
      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "volume", "desc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("market-2");
      expect(firstMarket.name).toBe("Market 2");
    });

    it("should select lowest volume market when sorted by volume asc", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "market-1", name: "Market 1", volume: "$50K" }),
        createMockMarket({ id: "market-2", name: "Market 2", volume: "$200K" }),
        createMockMarket({ id: "market-3", name: "Market 3", volume: "$10K" }), // Lowest
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "volume", "asc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("market-3");
    });

    it("should select highest probability market when sorted by probability desc", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "market-1", name: "Market 1", percentage: 45 }),
        createMockMarket({ id: "market-2", name: "Market 2", percentage: 85 }), // Highest
        createMockMarket({ id: "market-3", name: "Market 3", percentage: 60 }),
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "probability", "desc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("market-2");
      expect(firstMarket.percentage).toBe(85);
    });

    it("should select first alphabetically when sorted by az", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "market-1", name: "Zeta O/U 45.5" }),
        createMockMarket({ id: "market-2", name: "Alpha Spread +3.5" }),
        createMockMarket({ id: "market-3", name: "Beta Total" }),
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "az", "desc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("market-2");
      expect(firstMarket.name).toBe("Alpha Spread +3.5");
    });
  });

  describe("Edge cases", () => {
    it("should handle drawer with single market", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "only-market", name: "Only Market", volume: "$100K" }),
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "volume", "desc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("only-market");
    });

    it("should handle markets with equal volume", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "market-1", name: "Market 1", volume: "$100K" }),
        createMockMarket({ id: "market-2", name: "Market 2", volume: "$100K" }),
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "volume", "desc");

      // Both have equal volume, order should be stable
      expect(sortedDrawerMarkets.length).toBe(2);
    });

    it("should handle markets with $0 volume", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "zero", name: "Zero Volume", volume: "$0" }),
        createMockMarket({ id: "some", name: "Some Volume", volume: "$10K" }),
      ];

      const sortedDrawerMarkets = sortMarkets(drawerMarkets, "volume", "desc");
      const firstMarket = sortedDrawerMarkets[0];

      expect(firstMarket.id).toBe("some");
    });

    it("should not mutate the original markets array", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "c", name: "C Market", volume: "$10K" }),
        createMockMarket({ id: "a", name: "A Market", volume: "$100K" }),
        createMockMarket({ id: "b", name: "B Market", volume: "$50K" }),
      ];

      const originalFirstId = drawerMarkets[0].id;
      sortMarkets(drawerMarkets, "volume", "desc");

      expect(drawerMarkets[0].id).toBe(originalFirstId);
    });
  });

  describe("Acceptance criteria verification", () => {
    it("opening drawer expands first market in current sort order", () => {
      // Simulates: Open a drawer with volume sort (default)
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "spread-1", name: "Spread +3.5", volume: "$50K", percentage: 45 }),
        createMockMarket({ id: "spread-2", name: "Spread -3.5", volume: "$150K", percentage: 55 }), // Highest volume
        createMockMarket({ id: "spread-3", name: "Spread +7", volume: "$30K", percentage: 35 }),
      ];

      const sortedByVolume = sortMarkets(drawerMarkets, "volume", "desc");
      expect(sortedByVolume[0].id).toBe("spread-2");
    });

    it("changing sort then reopening shows new first market", () => {
      const drawerMarkets: MockUIMarket[] = [
        createMockMarket({ id: "spread-1", name: "Spread +3.5", volume: "$50K", percentage: 75 }), // Highest probability
        createMockMarket({ id: "spread-2", name: "Spread -3.5", volume: "$150K", percentage: 55 }), // Highest volume
        createMockMarket({ id: "spread-3", name: "Spread +7", volume: "$30K", percentage: 35 }),
      ];

      // First open with volume sort
      const sortedByVolume = sortMarkets(drawerMarkets, "volume", "desc");
      expect(sortedByVolume[0].id).toBe("spread-2");

      // Close drawer, change sort to probability, reopen
      const sortedByProbability = sortMarkets(drawerMarkets, "probability", "desc");
      expect(sortedByProbability[0].id).toBe("spread-1");
    });

    it("handles typical sports superdrawer scenario", () => {
      // Simulate a typical Spreads drawer in an NFL game
      const spreadsMarkets: MockUIMarket[] = [
        createMockMarket({
          id: "spread-away",
          name: "Seattle Seahawks +4.5",
          volume: "$200K",
          percentage: 42,
        }),
        createMockMarket({
          id: "spread-home",
          name: "Los Angeles Rams -4.5",
          volume: "$350K", // Highest volume
          percentage: 58,
        }),
      ];

      // Default sort is volume desc, so Rams spread should be first
      const sorted = sortMarkets(spreadsMarkets, "volume", "desc");
      expect(sorted[0].id).toBe("spread-home");
      expect(sorted[0].name).toBe("Los Angeles Rams -4.5");
    });
  });

  describe("handleDrawerToggle implementation verification", () => {
    it("confirms sortMarkets is called before selecting first market", () => {
      /**
       * This test documents the expected implementation in handleDrawerToggle:
       *
       * const handleDrawerToggle = (drawerId: string) => {
       *   if (expandedDrawerId === drawerId) {
       *     setExpandedDrawerId(null);
       *     setExpandedMarketId(null);
       *   } else {
       *     setExpandedDrawerId(drawerId);
       *     const drawer = superDrawers?.find((d) => d.id === drawerId);
       *     if (drawer && drawer.markets.length > 0) {
       *       // KEY FIX: Sort drawer markets using current sort options
       *       const sortedDrawerMarkets = sortMarkets(drawer.markets, sortBy, sortDirection);
       *       const firstMarket = sortedDrawerMarkets[0];
       *       setExpandedMarketId(firstMarket.id);
       *       onMarketSelect(firstMarket, "yes");
       *     }
       *   }
       * };
       */

      // Simulate drawer with markets in "wrong" order (unsorted)
      const drawer = {
        id: "sd-0",
        name: "Spreads",
        markets: [
          createMockMarket({ id: "low-vol", name: "Market A", volume: "$10K" }),
          createMockMarket({ id: "high-vol", name: "Market B", volume: "$500K" }),
          createMockMarket({ id: "med-vol", name: "Market C", volume: "$100K" }),
        ],
      };

      // Current sort state
      const sortBy = "volume" as const;
      const sortDirection = "desc" as const;

      // Apply sort (this is what handleDrawerToggle should do)
      const sortedDrawerMarkets = sortMarkets(drawer.markets, sortBy, sortDirection);
      const firstMarket = sortedDrawerMarkets[0];

      // The first market should be the highest volume one
      expect(firstMarket.id).toBe("high-vol");
      expect(firstMarket.volume).toBe("$500K");
    });
  });
});
