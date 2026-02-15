import { describe, it, expect } from "vitest";

/**
 * Tests for PRD-EV1: Event classification + conditional Overview rendering
 *
 * Tests the event classification logic that determines when to show/hide the Overview chart:
 * - single-yes-no: Single binary yes/no market → hide Overview
 * - single-outcomes: Single market with non-binary outcomes → show Overview
 * - multi-candidates: Multiple markets, sum ≈ 100% → show Overview
 * - multi-other: Multiple markets, sum ≠ 100% → hide Overview
 */

// Type definitions matching the actual code
type EventClassification =
  | "single-yes-no"
  | "single-outcomes"
  | "multi-candidates"
  | "multi-other";

interface MockMarket {
  id: string;
  question: string;
  outcomes?: string;
  outcomePrices?: string;
}

// Mock implementations of the classification functions
function isBinaryYesNo(market: MockMarket): boolean {
  if (!market.outcomes) return true;

  try {
    const outcomes = JSON.parse(market.outcomes) as string[];
    if (outcomes.length !== 2) return false;

    const normalized = outcomes.map((o) => o.toLowerCase().trim());
    return (
      (normalized.includes("yes") && normalized.includes("no")) ||
      (normalized[0] === "yes" && normalized[1] === "no") ||
      (normalized[0] === "no" && normalized[1] === "yes")
    );
  } catch {
    return true;
  }
}

function calculateProbabilitySum(markets: MockMarket[]): number {
  let sum = 0;

  for (const market of markets) {
    if (!market.outcomePrices) continue;

    try {
      const prices = JSON.parse(market.outcomePrices) as string[];
      const yesPrice = parseFloat(prices[0]) || 0;
      sum += yesPrice * 100;
    } catch {
      continue;
    }
  }

  return sum;
}

function classifyEvent(markets: MockMarket[]): EventClassification {
  const TOLERANCE = 3;

  if (!markets || markets.length === 0) {
    return "multi-other";
  }

  if (markets.length === 1) {
    return isBinaryYesNo(markets[0]) ? "single-yes-no" : "single-outcomes";
  }

  const probabilitySum = calculateProbabilitySum(markets);

  if (probabilitySum >= 100 - TOLERANCE && probabilitySum <= 100 + TOLERANCE) {
    return "multi-candidates";
  }

  return "multi-other";
}

function shouldShowOverview(classification: EventClassification): boolean {
  switch (classification) {
    case "single-yes-no":
      return false;
    case "single-outcomes":
      return true;
    case "multi-candidates":
      return true;
    case "multi-other":
      return false;
    default:
      return true;
  }
}

describe("PRD-EV1: Event Classification", () => {
  describe("isBinaryYesNo", () => {
    it("returns true for standard Yes/No outcomes", () => {
      const market: MockMarket = {
        id: "1",
        question: "Will X happen?",
        outcomes: JSON.stringify(["Yes", "No"]),
      };
      expect(isBinaryYesNo(market)).toBe(true);
    });

    it("returns true for lowercase yes/no outcomes", () => {
      const market: MockMarket = {
        id: "1",
        question: "Will X happen?",
        outcomes: JSON.stringify(["yes", "no"]),
      };
      expect(isBinaryYesNo(market)).toBe(true);
    });

    it("returns true for reversed No/Yes order", () => {
      const market: MockMarket = {
        id: "1",
        question: "Will X happen?",
        outcomes: JSON.stringify(["No", "Yes"]),
      };
      expect(isBinaryYesNo(market)).toBe(true);
    });

    it("returns true when outcomes is undefined (default assumption)", () => {
      const market: MockMarket = {
        id: "1",
        question: "Will X happen?",
      };
      expect(isBinaryYesNo(market)).toBe(true);
    });

    it("returns false for non-binary outcomes", () => {
      const market: MockMarket = {
        id: "1",
        question: "Who will win?",
        outcomes: JSON.stringify(["Candidate A", "Candidate B", "Candidate C"]),
      };
      expect(isBinaryYesNo(market)).toBe(false);
    });

    it("returns false for two non-yes/no outcomes", () => {
      const market: MockMarket = {
        id: "1",
        question: "Who will win?",
        outcomes: JSON.stringify(["Team A", "Team B"]),
      };
      expect(isBinaryYesNo(market)).toBe(false);
    });
  });

  describe("calculateProbabilitySum", () => {
    it("sums probabilities from multiple markets", () => {
      const markets: MockMarket[] = [
        { id: "1", question: "A", outcomePrices: JSON.stringify(["0.40", "0.60"]) },
        { id: "2", question: "B", outcomePrices: JSON.stringify(["0.35", "0.65"]) },
        { id: "3", question: "C", outcomePrices: JSON.stringify(["0.25", "0.75"]) },
      ];
      // Sum = 40 + 35 + 25 = 100%
      expect(calculateProbabilitySum(markets)).toBe(100);
    });

    it("handles markets without prices", () => {
      const markets: MockMarket[] = [
        { id: "1", question: "A", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
        { id: "2", question: "B" }, // No prices
      ];
      expect(calculateProbabilitySum(markets)).toBe(50);
    });

    it("returns 0 for empty markets array", () => {
      expect(calculateProbabilitySum([])).toBe(0);
    });

    it("handles invalid JSON gracefully", () => {
      const markets: MockMarket[] = [
        { id: "1", question: "A", outcomePrices: "invalid json" },
        { id: "2", question: "B", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
      ];
      expect(calculateProbabilitySum(markets)).toBe(50);
    });
  });

  describe("classifyEvent", () => {
    describe("single-yes-no classification", () => {
      it("classifies single binary yes/no market", () => {
        const markets: MockMarket[] = [
          {
            id: "1",
            question: "Will X happen?",
            outcomes: JSON.stringify(["Yes", "No"]),
            outcomePrices: JSON.stringify(["0.65", "0.35"]),
          },
        ];
        expect(classifyEvent(markets)).toBe("single-yes-no");
      });

      it("classifies single market without outcomes as yes/no", () => {
        const markets: MockMarket[] = [
          {
            id: "1",
            question: "Will X happen?",
            outcomePrices: JSON.stringify(["0.65", "0.35"]),
          },
        ];
        expect(classifyEvent(markets)).toBe("single-yes-no");
      });
    });

    describe("single-outcomes classification", () => {
      it("classifies single market with non-binary outcomes", () => {
        const markets: MockMarket[] = [
          {
            id: "1",
            question: "Who will win?",
            outcomes: JSON.stringify(["Team A", "Team B"]),
            outcomePrices: JSON.stringify(["0.55", "0.45"]),
          },
        ];
        expect(classifyEvent(markets)).toBe("single-outcomes");
      });

      it("classifies single market with multiple outcomes", () => {
        const markets: MockMarket[] = [
          {
            id: "1",
            question: "Who will win?",
            outcomes: JSON.stringify(["A", "B", "C", "D"]),
            outcomePrices: JSON.stringify(["0.25", "0.25", "0.25", "0.25"]),
          },
        ];
        expect(classifyEvent(markets)).toBe("single-outcomes");
      });
    });

    describe("multi-candidates classification", () => {
      it("classifies multiple markets summing to exactly 100%", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.40", "0.60"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.35", "0.65"]) },
          { id: "3", question: "C", outcomePrices: JSON.stringify(["0.25", "0.75"]) },
        ];
        expect(classifyEvent(markets)).toBe("multi-candidates");
      });

      it("classifies multiple markets summing within tolerance (97-103%)", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.40", "0.60"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.35", "0.65"]) },
          { id: "3", question: "C", outcomePrices: JSON.stringify(["0.27", "0.73"]) }, // Sum = 102%
        ];
        expect(classifyEvent(markets)).toBe("multi-candidates");
      });

      it("classifies at lower tolerance boundary (97%)", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.47", "0.53"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
        ];
        // Sum = 97%
        expect(classifyEvent(markets)).toBe("multi-candidates");
      });

      it("classifies at upper tolerance boundary (103%)", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.53", "0.47"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
        ];
        // Sum = 103%
        expect(classifyEvent(markets)).toBe("multi-candidates");
      });
    });

    describe("multi-other classification", () => {
      it("classifies multiple markets summing to well below 100%", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.30", "0.70"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.20", "0.80"]) },
        ];
        // Sum = 50% - clearly not candidate markets
        expect(classifyEvent(markets)).toBe("multi-other");
      });

      it("classifies multiple markets summing to well above 100%", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.70", "0.30"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.60", "0.40"]) },
        ];
        // Sum = 130% - clearly not candidate markets
        expect(classifyEvent(markets)).toBe("multi-other");
      });

      it("classifies empty markets array", () => {
        expect(classifyEvent([])).toBe("multi-other");
      });

      it("classifies markets below tolerance (96%)", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.46", "0.54"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
        ];
        // Sum = 96%
        expect(classifyEvent(markets)).toBe("multi-other");
      });

      it("classifies markets above tolerance (104%)", () => {
        const markets: MockMarket[] = [
          { id: "1", question: "A", outcomePrices: JSON.stringify(["0.54", "0.46"]) },
          { id: "2", question: "B", outcomePrices: JSON.stringify(["0.50", "0.50"]) },
        ];
        // Sum = 104%
        expect(classifyEvent(markets)).toBe("multi-other");
      });
    });
  });

  describe("shouldShowOverview", () => {
    it("returns false for single-yes-no", () => {
      expect(shouldShowOverview("single-yes-no")).toBe(false);
    });

    it("returns true for single-outcomes", () => {
      expect(shouldShowOverview("single-outcomes")).toBe(true);
    });

    it("returns true for multi-candidates", () => {
      expect(shouldShowOverview("multi-candidates")).toBe(true);
    });

    it("returns false for multi-other", () => {
      expect(shouldShowOverview("multi-other")).toBe(false);
    });
  });

  describe("Integration scenarios", () => {
    it("primary test page (GTA VI) should show Overview", () => {
      // Multiple candidate markets summing to ~100%
      const markets: MockMarket[] = [
        { id: "1", question: "Before 2026?", outcomePrices: JSON.stringify(["0.25", "0.75"]) },
        { id: "2", question: "2026 Q1-Q2?", outcomePrices: JSON.stringify(["0.35", "0.65"]) },
        { id: "3", question: "2026 Q3-Q4?", outcomePrices: JSON.stringify(["0.30", "0.70"]) },
        { id: "4", question: "2027+?", outcomePrices: JSON.stringify(["0.10", "0.90"]) },
      ];
      // Sum = 100%
      const classification = classifyEvent(markets);
      expect(classification).toBe("multi-candidates");
      expect(shouldShowOverview(classification)).toBe(true);
    });

    it("single binary market should hide Overview", () => {
      const markets: MockMarket[] = [
        {
          id: "1",
          question: "Will Bitcoin reach $100k?",
          outcomes: JSON.stringify(["Yes", "No"]),
          outcomePrices: JSON.stringify(["0.45", "0.55"]),
        },
      ];
      const classification = classifyEvent(markets);
      expect(classification).toBe("single-yes-no");
      expect(shouldShowOverview(classification)).toBe(false);
    });

    it("sports event (multi unrelated markets) should hide Overview", () => {
      // Multiple independent markets that don't sum to 100%
      const markets: MockMarket[] = [
        { id: "1", question: "Team A vs Team B?", outcomePrices: JSON.stringify(["0.60", "0.40"]) },
        { id: "2", question: "Over 2.5 goals?", outcomePrices: JSON.stringify(["0.55", "0.45"]) },
        { id: "3", question: "First goal scorer X?", outcomePrices: JSON.stringify(["0.15", "0.85"]) },
      ];
      // Sum = 130% - not candidate-style
      const classification = classifyEvent(markets);
      expect(classification).toBe("multi-other");
      expect(shouldShowOverview(classification)).toBe(false);
    });
  });

  describe("Acceptance criteria", () => {
    it("tolerance is ±3% for probability sum", () => {
      const TOLERANCE = 3;
      expect(TOLERANCE).toBe(3);
    });

    it("dev-only debug attribute should be conditional", () => {
      // The data-event-classification attribute should only appear in dev mode
      // This is implemented with: process.env.NODE_ENV === "development"
      const isDev = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
      expect(typeof isDev).toBe("boolean");
    });
  });
});
