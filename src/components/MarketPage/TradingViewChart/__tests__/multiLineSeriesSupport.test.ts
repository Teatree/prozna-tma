/**
 * Tests for Phase 2: Multi-Line Support in TradingViewChart
 *
 * PRD Section 2.3 & Phase 2 Requirements:
 * - Implement multiple line series (up to 5)
 * - Apply correct color assignment logic
 * - Handle sports vs non-sports color schemes
 * - Implement market selection logic (top 5 by probability)
 */

import { describe, it, expect } from "vitest";
import {
  selectMarketsForChart,
  assignMarketColors,
  SPORTS_OUTCOME_COLORS,
  MAX_CHART_LINES,
} from "../index";
import { CHART_COLORS } from "../../types";
import type { UIMarket } from "../../types";

// Helper to create mock UIMarket
function createMockMarket(overrides: Partial<UIMarket> = {}): UIMarket {
  return {
    id: `market-${Math.random().toString(36).substring(7)}`,
    name: "Test Market",
    volume: "$1.2M",
    volume24h: "$100K",
    percentage: 50,
    change: 0,
    yesPrice: 50,
    noPrice: 50,
    color: "",
    yesTokenId: "token123",
    noTokenId: "token456",
    yesOutcome: "Yes",
    noOutcome: "No",
    liquidity: 10000,  // Required by isValidMarketForChart
    closed: false,     // Required by isValidMarketForChart
    ...overrides,
  };
}

describe("Multi-Line Series Support", () => {
  describe("MAX_CHART_LINES constant", () => {
    it("should be 5 as specified in PRD Section 2.3", () => {
      expect(MAX_CHART_LINES).toBe(5);
    });
  });

  describe("SPORTS_OUTCOME_COLORS", () => {
    it("should have team1 as green (#22c55e)", () => {
      expect(SPORTS_OUTCOME_COLORS.team1).toBe("#22c55e");
    });

    it("should have team2 as red (#ef4444)", () => {
      expect(SPORTS_OUTCOME_COLORS.team2).toBe("#ef4444");
    });

    it("should have draw as gray (#6b7280)", () => {
      expect(SPORTS_OUTCOME_COLORS.draw).toBe("#6b7280");
    });

    it("should match PRD Section 2.2 Sports/Esports/Tennis Events colors", () => {
      // PRD specifies these exact colors for sports events
      const expectedColors = {
        team1: "#22c55e",  // Green - First team/player (Yes outcome)
        team2: "#ef4444",  // Red - Second team/player (No outcome)
        draw: "#6b7280",   // Gray - Draw/Tie outcome
      };
      expect(SPORTS_OUTCOME_COLORS).toEqual(expectedColors);
    });
  });
});

describe("selectMarketsForChart", () => {
  it("should return all markets when count is <= MAX_CHART_LINES", () => {
    const markets = [
      createMockMarket({ id: "1", percentage: 30 }),
      createMockMarket({ id: "2", percentage: 50 }),
      createMockMarket({ id: "3", percentage: 20 }),
    ];

    const result = selectMarketsForChart(markets);
    expect(result).toHaveLength(3);
    // Results are always sorted by probability descending: 50%, 30%, 20%
    expect(result.map((m) => m.id)).toEqual(["2", "1", "3"]);
  });

  it("should select exactly 5 markets when more than 5 are provided", () => {
    const markets = [
      createMockMarket({ id: "1", percentage: 10 }),
      createMockMarket({ id: "2", percentage: 20 }),
      createMockMarket({ id: "3", percentage: 30 }),
      createMockMarket({ id: "4", percentage: 40 }),
      createMockMarket({ id: "5", percentage: 50 }),
      createMockMarket({ id: "6", percentage: 60 }),
      createMockMarket({ id: "7", percentage: 70 }),
    ];

    const result = selectMarketsForChart(markets);
    expect(result).toHaveLength(MAX_CHART_LINES);
  });

  it("should select top 5 markets by probability (descending)", () => {
    const markets = [
      createMockMarket({ id: "1", percentage: 10 }),
      createMockMarket({ id: "2", percentage: 25 }),
      createMockMarket({ id: "3", percentage: 35 }),
      createMockMarket({ id: "4", percentage: 15 }),
      createMockMarket({ id: "5", percentage: 50 }),
      createMockMarket({ id: "6", percentage: 60 }),
      createMockMarket({ id: "7", percentage: 5 }),
    ];

    const result = selectMarketsForChart(markets);

    // Should be sorted by probability descending: 60, 50, 35, 25, 15
    expect(result.map((m) => m.percentage)).toEqual([60, 50, 35, 25, 15]);
    expect(result.map((m) => m.id)).toEqual(["6", "5", "3", "2", "4"]);
  });

  it("should handle empty markets array", () => {
    const result = selectMarketsForChart([]);
    expect(result).toHaveLength(0);
  });

  it("should handle exactly 5 markets", () => {
    const markets = [
      createMockMarket({ id: "1", percentage: 20 }),
      createMockMarket({ id: "2", percentage: 40 }),
      createMockMarket({ id: "3", percentage: 30 }),
      createMockMarket({ id: "4", percentage: 50 }),
      createMockMarket({ id: "5", percentage: 10 }),
    ];

    const result = selectMarketsForChart(markets);
    expect(result).toHaveLength(5);
    // Results are always sorted by probability descending: 50%, 40%, 30%, 20%, 10%
    expect(result.map((m) => m.id)).toEqual(["4", "2", "3", "1", "5"]);
  });

  it("should not modify the original markets array", () => {
    const markets = [
      createMockMarket({ id: "1", percentage: 10 }),
      createMockMarket({ id: "2", percentage: 30 }),
      createMockMarket({ id: "3", percentage: 20 }),
    ];
    const originalIds = markets.map((m) => m.id);

    selectMarketsForChart(markets);

    // Original array should be unchanged
    expect(markets.map((m) => m.id)).toEqual(originalIds);
  });
});

describe("assignMarketColors", () => {
  describe("Sports Events (isSportsEvent = true)", () => {
    it("should assign green to first market (team1)", () => {
      const markets = [createMockMarket({ id: "1" })];
      const colors = assignMarketColors(markets, true);

      expect(colors[0]).toBe(SPORTS_OUTCOME_COLORS.team1);
      expect(colors[0]).toBe("#22c55e");
    });

    it("should assign red to second market (team2)", () => {
      const markets = [
        createMockMarket({ id: "1" }),
        createMockMarket({ id: "2" }),
      ];
      const colors = assignMarketColors(markets, true);

      expect(colors[1]).toBe(SPORTS_OUTCOME_COLORS.team2);
      expect(colors[1]).toBe("#ef4444");
    });

    it("should assign gray to third market (draw)", () => {
      const markets = [
        createMockMarket({ id: "1" }),
        createMockMarket({ id: "2" }),
        createMockMarket({ id: "3" }),
      ];
      const colors = assignMarketColors(markets, true);

      expect(colors[2]).toBe(SPORTS_OUTCOME_COLORS.draw);
      expect(colors[2]).toBe("#6b7280");
    });

    it("should use rotating palette for markets beyond 3", () => {
      const markets = [
        createMockMarket({ id: "1" }),
        createMockMarket({ id: "2" }),
        createMockMarket({ id: "3" }),
        createMockMarket({ id: "4" }),
        createMockMarket({ id: "5" }),
      ];
      const colors = assignMarketColors(markets, true);

      // First 3 use sports colors
      expect(colors[0]).toBe(SPORTS_OUTCOME_COLORS.team1);
      expect(colors[1]).toBe(SPORTS_OUTCOME_COLORS.team2);
      expect(colors[2]).toBe(SPORTS_OUTCOME_COLORS.draw);

      // Markets beyond 3 use CHART_COLORS palette (starting at index 0)
      expect(colors[3]).toBe(CHART_COLORS[0]);
      expect(colors[4]).toBe(CHART_COLORS[1]);
    });

    it("should handle 2-way sports match (no draw)", () => {
      const markets = [
        createMockMarket({ id: "team1" }),
        createMockMarket({ id: "team2" }),
      ];
      const colors = assignMarketColors(markets, true);

      expect(colors).toEqual([
        SPORTS_OUTCOME_COLORS.team1,  // green
        SPORTS_OUTCOME_COLORS.team2,  // red
      ]);
    });

    it("should handle 3-way sports match (with draw)", () => {
      const markets = [
        createMockMarket({ id: "team1" }),
        createMockMarket({ id: "team2" }),
        createMockMarket({ id: "draw" }),
      ];
      const colors = assignMarketColors(markets, true);

      expect(colors).toEqual([
        SPORTS_OUTCOME_COLORS.team1,  // green
        SPORTS_OUTCOME_COLORS.team2,  // red
        SPORTS_OUTCOME_COLORS.draw,   // gray
      ]);
    });
  });

  describe("Non-Sports Events (isSportsEvent = false)", () => {
    it("should use market's pre-assigned color when available", () => {
      const markets = [
        createMockMarket({ id: "1", color: "#ff0000" }),
        createMockMarket({ id: "2", color: "#00ff00" }),
        createMockMarket({ id: "3", color: "#0000ff" }),
      ];
      const colors = assignMarketColors(markets, false);

      expect(colors).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    });

    it("should use CHART_COLORS palette when market has no color", () => {
      const markets = [
        createMockMarket({ id: "1", color: "" }),
        createMockMarket({ id: "2", color: "" }),
        createMockMarket({ id: "3", color: "" }),
      ];
      const colors = assignMarketColors(markets, false);

      expect(colors[0]).toBe(CHART_COLORS[0]);
      expect(colors[1]).toBe(CHART_COLORS[1]);
      expect(colors[2]).toBe(CHART_COLORS[2]);
    });

    it("should cycle through palette when markets exceed palette length", () => {
      // Create more markets than palette colors
      const markets = CHART_COLORS.map((_, i) =>
        createMockMarket({ id: `market-${i}`, color: "" })
      );
      // Add one more to test cycling
      markets.push(createMockMarket({ id: "extra", color: "" }));

      const colors = assignMarketColors(markets, false);

      // Last color should cycle back to first palette color
      expect(colors[colors.length - 1]).toBe(CHART_COLORS[0]);
    });

    it("should mix pre-assigned and palette colors", () => {
      const markets = [
        createMockMarket({ id: "1", color: "#custom1" }),
        createMockMarket({ id: "2", color: "" }),  // Should use CHART_COLORS[1]
        createMockMarket({ id: "3", color: "#custom3" }),
      ];
      const colors = assignMarketColors(markets, false);

      expect(colors[0]).toBe("#custom1");
      expect(colors[1]).toBe(CHART_COLORS[1]);
      expect(colors[2]).toBe("#custom3");
    });

    it("should handle empty markets array", () => {
      const colors = assignMarketColors([], false);
      expect(colors).toEqual([]);
    });

    it("should return 5 colors for 5 markets", () => {
      const markets = Array.from({ length: 5 }, (_, i) =>
        createMockMarket({ id: `${i}`, color: "" })
      );
      const colors = assignMarketColors(markets, false);

      expect(colors).toHaveLength(5);
      colors.forEach((color) => {
        expect(CHART_COLORS).toContain(color);
      });
    });
  });

  describe("PRD Color Specification Compliance", () => {
    it("should have 8 colors in CHART_COLORS palette as specified in PRD", () => {
      // PRD Section 2.2 specifies 8 colors for non-sports events
      // The palette provides enough variety for up to 8 markets with distinct colors
      expect(CHART_COLORS).toHaveLength(8);

      // Verify all colors are valid hex colors
      CHART_COLORS.forEach((color) => {
        expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      });
    });

    it("should handle single yes/no market with correct color", () => {
      const market = createMockMarket({ id: "1", color: "" });
      const colorsNonSports = assignMarketColors([market], false);
      const colorsSports = assignMarketColors([market], true);

      // Non-sports: first color from palette
      expect(colorsNonSports[0]).toBe(CHART_COLORS[0]);
      // Sports: team1 (green)
      expect(colorsSports[0]).toBe(SPORTS_OUTCOME_COLORS.team1);
    });
  });
});

describe("Integration: Selection + Color Assignment", () => {
  it("should correctly select and color top 5 sports markets", () => {
    const markets = [
      createMockMarket({ id: "low", percentage: 5 }),
      createMockMarket({ id: "team1", percentage: 60 }),
      createMockMarket({ id: "draw", percentage: 10 }),
      createMockMarket({ id: "team2", percentage: 30 }),
      createMockMarket({ id: "extra1", percentage: 2 }),
      createMockMarket({ id: "extra2", percentage: 1 }),
    ];

    const selected = selectMarketsForChart(markets);
    const colors = assignMarketColors(selected, true);

    // Should select top 5 by probability
    expect(selected).toHaveLength(5);
    expect(selected.map((m) => m.percentage)).toEqual([60, 30, 10, 5, 2]);

    // Colors should be assigned by position (not original order)
    expect(colors[0]).toBe(SPORTS_OUTCOME_COLORS.team1);  // 60%
    expect(colors[1]).toBe(SPORTS_OUTCOME_COLORS.team2);  // 30%
    expect(colors[2]).toBe(SPORTS_OUTCOME_COLORS.draw);   // 10%
    expect(colors[3]).toBe(CHART_COLORS[0]);              // 5%
    expect(colors[4]).toBe(CHART_COLORS[1]);              // 2%
  });

  it("should correctly select and color top 5 non-sports markets", () => {
    const markets = [
      createMockMarket({ id: "candidate1", percentage: 45, color: "#ff0000" }),
      createMockMarket({ id: "candidate2", percentage: 35, color: "#00ff00" }),
      createMockMarket({ id: "candidate3", percentage: 12, color: "" }),
      createMockMarket({ id: "candidate4", percentage: 5, color: "#0000ff" }),
      createMockMarket({ id: "candidate5", percentage: 2, color: "" }),
      createMockMarket({ id: "candidate6", percentage: 1, color: "" }),
    ];

    const selected = selectMarketsForChart(markets);
    const colors = assignMarketColors(selected, false);

    // Should select top 5 by probability
    expect(selected).toHaveLength(5);
    expect(selected.map((m) => m.percentage)).toEqual([45, 35, 12, 5, 2]);

    // Colors: use pre-assigned or fall back to palette
    expect(colors[0]).toBe("#ff0000");     // candidate1 pre-assigned
    expect(colors[1]).toBe("#00ff00");     // candidate2 pre-assigned
    expect(colors[2]).toBe(CHART_COLORS[2]); // candidate3 uses palette[2]
    expect(colors[3]).toBe("#0000ff");     // candidate4 pre-assigned
    expect(colors[4]).toBe(CHART_COLORS[4]); // candidate5 uses palette[4]
  });
});
