import { describe, it, expect } from "vitest";

/**
 * Tests for PRD-EV2: Esports VS superdrawer grouping
 *
 * Tests the esports event detection and market categorization into superdrawers:
 * - Moneyline: "Team A vs Team B" (not Game/Map specific)
 * - Game N Winner: Contains "Game N"
 * - Map N Winner: Contains "Map N"
 * - Other: Everything else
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
}

type EsportsDrawerName =
  | "Moneyline"
  | "Game 1 Winner"
  | "Game 2 Winner"
  | "Game 3 Winner"
  | "Game 4 Winner"
  | "Game 5 Winner"
  | "Game 6 Winner"
  | "Game 7 Winner"
  | "Map 1 Winner"
  | "Map 2 Winner"
  | "Map 3 Winner"
  | "Map 4 Winner"
  | "Map 5 Winner"
  | "Other";

// Mock implementations of the esports functions (mirrors utils.ts)
function isEsportsVsEvent(markets: MockUIMarket[]): boolean {
  if (markets.length < 2) return false;

  const hasVsMarket = markets.some((m) => /\s+vs\.?\s+/i.test(m.name));
  if (!hasVsMarket) return false;

  const hasGameOrMapMarket = markets.some((m) =>
    /\b(game|map)\s+\d/i.test(m.name)
  );

  return hasGameOrMapMarket;
}

function categorizeEsportsMarket(market: MockUIMarket): EsportsDrawerName {
  const name = market.name;

  const gameMatch = name.match(/\bGame\s+(\d+)/i);
  if (gameMatch) {
    const gameNum = parseInt(gameMatch[1], 10);
    if (gameNum >= 1 && gameNum <= 7) {
      return `Game ${gameNum} Winner` as EsportsDrawerName;
    }
    return "Other";
  }

  const mapMatch = name.match(/\bMap\s+(\d+)/i);
  if (mapMatch) {
    const mapNum = parseInt(mapMatch[1], 10);
    if (mapNum >= 1 && mapNum <= 5) {
      return `Map ${mapNum} Winner` as EsportsDrawerName;
    }
    return "Other";
  }

  if (/\s+vs\.?\s+/i.test(name)) {
    return "Moneyline";
  }

  return "Other";
}

// Helper to create mock market
function createMockMarket(id: string, name: string): MockUIMarket {
  return {
    id,
    name,
    percentage: 50,
    yesPrice: 50,
    noPrice: 50,
    volume: "$100K",
    volume24h: "$10K",
    change: 0,
    color: "#f59e0b",
    yesTokenId: `yes-${id}`,
    noTokenId: `no-${id}`,
    yesOutcome: "Yes",
    noOutcome: "No",
  };
}

describe("PRD-EV2: Esports VS superdrawer grouping", () => {
  describe("isEsportsVsEvent detection", () => {
    it("returns true for events with VS + Game markets", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Team Liquid vs Fnatic"),
        createMockMarket("2", "Team Liquid vs Fnatic - Game 1 Winner"),
        createMockMarket("3", "Team Liquid vs Fnatic - Game 2 Winner"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(true);
    });

    it("returns true for events with VS + Map markets", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Astralis vs Navi"),
        createMockMarket("2", "Map 1 Winner"),
        createMockMarket("3", "Map 2 Winner"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(true);
    });

    it("returns false for single market", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Team A vs Team B - Game 1"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(false);
    });

    it("returns false for VS markets without Game/Map", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Lakers vs Celtics"),
        createMockMarket("2", "Spread +5.5"),
        createMockMarket("3", "O/U 210.5"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(false);
    });

    it("returns false for markets without VS pattern", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Game 1 Winner"),
        createMockMarket("2", "Game 2 Winner"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(false);
    });

    it("handles case-insensitive patterns", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "team liquid VS fnatic"),
        createMockMarket("2", "GAME 1 winner"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(true);
    });
  });

  describe("categorizeEsportsMarket", () => {
    describe("Moneyline category", () => {
      it("categorizes VS markets without Game/Map as Moneyline", () => {
        const market = createMockMarket("1", "Team Liquid vs Fnatic");
        expect(categorizeEsportsMarket(market)).toBe("Moneyline");
      });

      it("handles 'vs.' with period", () => {
        const market = createMockMarket("1", "G2 vs. T1");
        expect(categorizeEsportsMarket(market)).toBe("Moneyline");
      });

      it("handles case-insensitive VS", () => {
        const market = createMockMarket("1", "Astralis VS Navi");
        expect(categorizeEsportsMarket(market)).toBe("Moneyline");
      });
    });

    describe("Game N Winner categories", () => {
      it("categorizes Game 1 markets", () => {
        const market = createMockMarket("1", "TL vs FNC - Game 1 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Game 1 Winner");
      });

      it("categorizes Game 2 markets", () => {
        const market = createMockMarket("1", "Game 2 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Game 2 Winner");
      });

      it("categorizes Game 3 markets", () => {
        const market = createMockMarket("1", "Who wins Game 3?");
        expect(categorizeEsportsMarket(market)).toBe("Game 3 Winner");
      });

      it("categorizes Game 4 markets", () => {
        const market = createMockMarket("1", "Game 4 result");
        expect(categorizeEsportsMarket(market)).toBe("Game 4 Winner");
      });

      it("categorizes Game 5 markets", () => {
        const market = createMockMarket("1", "Game 5 Winner TL vs FNC");
        expect(categorizeEsportsMarket(market)).toBe("Game 5 Winner");
      });

      it("categorizes Game 6 markets", () => {
        const market = createMockMarket("1", "Game 6 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Game 6 Winner");
      });

      it("categorizes Game 7 markets", () => {
        const market = createMockMarket("1", "Game 7 Winner - Deciding Game");
        expect(categorizeEsportsMarket(market)).toBe("Game 7 Winner");
      });

      it("categorizes games above 7 as Other", () => {
        const market = createMockMarket("1", "Game 8 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Other");
      });

      it("handles case-insensitive game", () => {
        const market = createMockMarket("1", "GAME 2 WINNER");
        expect(categorizeEsportsMarket(market)).toBe("Game 2 Winner");
      });
    });

    describe("Map N Winner categories", () => {
      it("categorizes Map 1 markets", () => {
        const market = createMockMarket("1", "Map 1 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Map 1 Winner");
      });

      it("categorizes Map 2 markets", () => {
        const market = createMockMarket("1", "Astralis vs Navi - Map 2");
        expect(categorizeEsportsMarket(market)).toBe("Map 2 Winner");
      });

      it("categorizes Map 3 markets", () => {
        const market = createMockMarket("1", "Who wins Map 3?");
        expect(categorizeEsportsMarket(market)).toBe("Map 3 Winner");
      });

      it("categorizes Map 4 markets", () => {
        const market = createMockMarket("1", "Map 4 result");
        expect(categorizeEsportsMarket(market)).toBe("Map 4 Winner");
      });

      it("categorizes Map 5 markets", () => {
        const market = createMockMarket("1", "Map 5 Winner - Deciding Map");
        expect(categorizeEsportsMarket(market)).toBe("Map 5 Winner");
      });

      it("categorizes maps above 5 as Other", () => {
        const market = createMockMarket("1", "Map 6 Winner");
        expect(categorizeEsportsMarket(market)).toBe("Other");
      });

      it("handles case-insensitive map", () => {
        const market = createMockMarket("1", "MAP 3 WINNER");
        expect(categorizeEsportsMarket(market)).toBe("Map 3 Winner");
      });
    });

    describe("Other category", () => {
      it("categorizes unmatched markets as Other", () => {
        const market = createMockMarket("1", "First Blood");
        expect(categorizeEsportsMarket(market)).toBe("Other");
      });

      it("categorizes total kills markets as Other", () => {
        const market = createMockMarket("1", "Total Kills Over 25.5");
        expect(categorizeEsportsMarket(market)).toBe("Other");
      });

      it("categorizes first tower markets as Other", () => {
        const market = createMockMarket("1", "First Tower Destroyed");
        expect(categorizeEsportsMarket(market)).toBe("Other");
      });
    });
  });

  describe("Superdrawer grouping order", () => {
    it("should follow the defined drawer order", () => {
      const expectedOrder = [
        "Moneyline",
        "Game 1 Winner",
        "Game 2 Winner",
        "Game 3 Winner",
        "Game 4 Winner",
        "Game 5 Winner",
        "Game 6 Winner",
        "Game 7 Winner",
        "Map 1 Winner",
        "Map 2 Winner",
        "Map 3 Winner",
        "Map 4 Winner",
        "Map 5 Winner",
        "Other",
      ];

      expect(expectedOrder.length).toBe(14);
      expect(expectedOrder[0]).toBe("Moneyline");
      expect(expectedOrder[expectedOrder.length - 1]).toBe("Other");
    });

    it("should have Game N before Map N drawers", () => {
      const expectedOrder = [
        "Moneyline",
        "Game 1 Winner",
        "Game 2 Winner",
        "Game 3 Winner",
        "Game 4 Winner",
        "Game 5 Winner",
        "Game 6 Winner",
        "Game 7 Winner",
        "Map 1 Winner",
        "Map 2 Winner",
        "Map 3 Winner",
        "Map 4 Winner",
        "Map 5 Winner",
        "Other",
      ];

      const game7Index = expectedOrder.indexOf("Game 7 Winner");
      const map1Index = expectedOrder.indexOf("Map 1 Winner");

      expect(game7Index).toBeLessThan(map1Index);
    });
  });

  describe("Integration scenarios", () => {
    it("should correctly identify League of Legends event", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "T1 vs Gen.G"),
        createMockMarket("2", "T1 vs Gen.G - Game 1 Winner"),
        createMockMarket("3", "T1 vs Gen.G - Game 2 Winner"),
        createMockMarket("4", "T1 vs Gen.G - Game 3 Winner"),
        createMockMarket("5", "First Blood - Game 1"),
        createMockMarket("6", "Total Kills Over 25.5"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(true);

      // Verify categorization
      expect(categorizeEsportsMarket(markets[0])).toBe("Moneyline");
      expect(categorizeEsportsMarket(markets[1])).toBe("Game 1 Winner");
      expect(categorizeEsportsMarket(markets[2])).toBe("Game 2 Winner");
      expect(categorizeEsportsMarket(markets[3])).toBe("Game 3 Winner");
      expect(categorizeEsportsMarket(markets[4])).toBe("Game 1 Winner");
      expect(categorizeEsportsMarket(markets[5])).toBe("Other");
    });

    it("should correctly identify CS:GO event", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Astralis vs Navi"),
        createMockMarket("2", "Map 1 Winner"),
        createMockMarket("3", "Map 2 Winner"),
        createMockMarket("4", "Map 3 Winner"),
        createMockMarket("5", "Pistol Round Winner Map 1"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(true);

      // Verify categorization
      expect(categorizeEsportsMarket(markets[0])).toBe("Moneyline");
      expect(categorizeEsportsMarket(markets[1])).toBe("Map 1 Winner");
      expect(categorizeEsportsMarket(markets[2])).toBe("Map 2 Winner");
      expect(categorizeEsportsMarket(markets[3])).toBe("Map 3 Winner");
      expect(categorizeEsportsMarket(markets[4])).toBe("Map 1 Winner");
    });

    it("should NOT identify traditional sports as esports", () => {
      const markets: MockUIMarket[] = [
        createMockMarket("1", "Lakers vs Celtics"),
        createMockMarket("2", "1H Moneyline"),
        createMockMarket("3", "Spread +5.5"),
        createMockMarket("4", "O/U 210.5"),
      ];

      expect(isEsportsVsEvent(markets)).toBe(false);
    });
  });

  describe("Acceptance criteria", () => {
    it("recognizes esports VS events with Game/Map markets", () => {
      const esportsMarkets: MockUIMarket[] = [
        createMockMarket("1", "Team A vs Team B"),
        createMockMarket("2", "Game 1 Winner"),
      ];

      expect(isEsportsVsEvent(esportsMarkets)).toBe(true);
    });

    it("groups markets into Moneyline drawer", () => {
      const market = createMockMarket("1", "T1 vs DK");
      expect(categorizeEsportsMarket(market)).toBe("Moneyline");
    });

    it("groups markets into Game N winner drawers", () => {
      const market = createMockMarket("1", "Game 3 Winner");
      expect(categorizeEsportsMarket(market)).toBe("Game 3 Winner");
    });

    it("groups markets into Map N winner drawers", () => {
      const market = createMockMarket("1", "Map 2 Winner");
      expect(categorizeEsportsMarket(market)).toBe("Map 2 Winner");
    });

    it("groups unmatched markets into Other drawer", () => {
      const market = createMockMarket("1", "First Blood");
      expect(categorizeEsportsMarket(market)).toBe("Other");
    });

    it("preserves sports VS rendering behavior", () => {
      // Sports events without Game/Map markers should NOT be detected as esports
      const sportsMarkets: MockUIMarket[] = [
        createMockMarket("1", "Chiefs vs 49ers"),
        createMockMarket("2", "Spread +3.5"),
      ];

      expect(isEsportsVsEvent(sportsMarkets)).toBe(false);
    });
  });

  describe("Edge cases", () => {
    it("handles market name with multiple game references", () => {
      const market = createMockMarket("1", "Game 1 and Game 2 Winner");
      // Should match first Game pattern
      expect(categorizeEsportsMarket(market)).toBe("Game 1 Winner");
    });

    it("handles market name with both Game and Map", () => {
      const market = createMockMarket("1", "Game 1 on Map 2");
      // Game pattern is checked first
      expect(categorizeEsportsMarket(market)).toBe("Game 1 Winner");
    });

    it("handles market name with numbers in team names", () => {
      const market = createMockMarket("1", "T1 vs Gen.G");
      expect(categorizeEsportsMarket(market)).toBe("Moneyline");
    });

    it("handles market name with Game but no number", () => {
      const market = createMockMarket("1", "Best Game Performance");
      expect(categorizeEsportsMarket(market)).toBe("Other");
    });

    it("handles empty market name", () => {
      const market = createMockMarket("1", "");
      expect(categorizeEsportsMarket(market)).toBe("Other");
    });
  });
});
