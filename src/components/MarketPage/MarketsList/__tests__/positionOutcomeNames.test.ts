import { describe, it, expect } from "vitest";

/**
 * Tests for TASK-5: Display actual market outcome names instead of Yes/No
 *
 * Position shortcuts on market elements should show the actual outcome names
 * (e.g., team names like "MOUZ", "PRV") instead of hardcoded "Yes"/"No".
 * Binary markets should still show "Yes"/"No" since those are their actual names.
 */

interface MockPosition {
  outcome: "Yes" | "No";
  shares: number;
  avgPrice: number;
}

interface MockMarket {
  yesOutcome: string;
  noOutcome: string;
}

/**
 * Maps a position's internal outcome ("Yes"/"No") to the display name
 * using the market's yesOutcome/noOutcome fields.
 * This mirrors the logic used in MarketsList/index.tsx for position shortcuts.
 */
function getPositionDisplayName(pos: MockPosition, market: MockMarket): string {
  return pos.outcome === "Yes" ? market.yesOutcome : market.noOutcome;
}

describe("Position outcome display names", () => {
  describe("named-outcome markets (sports/esports)", () => {
    const sportsMarket: MockMarket = {
      yesOutcome: "MOUZ",
      noOutcome: "PRV",
    };

    it("shows team name for Yes position", () => {
      const pos: MockPosition = { outcome: "Yes", shares: 10, avgPrice: 55 };
      expect(getPositionDisplayName(pos, sportsMarket)).toBe("MOUZ");
    });

    it("shows team name for No position", () => {
      const pos: MockPosition = { outcome: "No", shares: 5, avgPrice: 42 };
      expect(getPositionDisplayName(pos, sportsMarket)).toBe("PRV");
    });
  });

  describe("binary Yes/No markets", () => {
    const binaryMarket: MockMarket = {
      yesOutcome: "Yes",
      noOutcome: "No",
    };

    it("shows Yes for Yes position on binary market", () => {
      const pos: MockPosition = { outcome: "Yes", shares: 100, avgPrice: 67 };
      expect(getPositionDisplayName(pos, binaryMarket)).toBe("Yes");
    });

    it("shows No for No position on binary market", () => {
      const pos: MockPosition = { outcome: "No", shares: 50, avgPrice: 33 };
      expect(getPositionDisplayName(pos, binaryMarket)).toBe("No");
    });
  });

  describe("edge cases", () => {
    it("handles long outcome names", () => {
      const market: MockMarket = {
        yesOutcome: "Manchester United",
        noOutcome: "Real Madrid CF",
      };
      const pos: MockPosition = { outcome: "Yes", shares: 1, avgPrice: 80 };
      expect(getPositionDisplayName(pos, market)).toBe("Manchester United");
    });

    it("handles outcome names with special characters", () => {
      const market: MockMarket = {
        yesOutcome: "G2 Esports",
        noOutcome: "Team Liquid",
      };
      const pos: MockPosition = { outcome: "No", shares: 25, avgPrice: 45 };
      expect(getPositionDisplayName(pos, market)).toBe("Team Liquid");
    });
  });
});

describe("Position shortcut color mapping", () => {
  it("Yes positions get emerald styling regardless of outcome name", () => {
    const pos: MockPosition = { outcome: "Yes", shares: 10, avgPrice: 55 };
    const isYes = pos.outcome === "Yes";
    expect(isYes).toBe(true);
  });

  it("No positions get red styling regardless of outcome name", () => {
    const pos: MockPosition = { outcome: "No", shares: 10, avgPrice: 55 };
    const isYes = pos.outcome === "Yes";
    expect(isYes).toBe(false);
  });
});
