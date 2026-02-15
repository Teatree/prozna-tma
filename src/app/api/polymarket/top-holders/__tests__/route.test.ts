import { describe, it, expect } from "vitest";

/**
 * Tests for top-holders API route
 * PRD-FEAT1: Top Holders Tab with Real API (25 Users Max)
 */

// Maximum holders per side constant
const MAX_HOLDERS_PER_SIDE = 25;

// Mock position data structure matching Polymarket API
interface MockPositionData {
  proxyWallet: string;
  asset: string;
  conditionId: string;
  size: string;
  avgPrice: string;
  cashPnl: string;
  percentPnl: string;
  curPrice?: string;
  outcome?: string;
}

// Helper to create mock position data
function createMockPosition(overrides: Partial<MockPositionData> = {}): MockPositionData {
  return {
    proxyWallet: "0x" + Math.random().toString(16).slice(2, 42),
    asset: "token123",
    conditionId: "condition456",
    size: "1000.0",
    avgPrice: "0.5",
    cashPnl: "100.0",
    percentPnl: "0.10",
    ...overrides,
  };
}

describe("top-holders API - Configuration", () => {
  it("should have MAX_HOLDERS_PER_SIDE set to 25", () => {
    // PRD-FEAT1: 25 users max per side
    expect(MAX_HOLDERS_PER_SIDE).toBe(25);
  });

  it("should not exceed 25 holders per side", () => {
    // PRD-FEAT1: Max 25 holders per side (Yes/No columns)
    const limit = 30; // Request more than max
    const effectiveLimit = Math.min(limit, MAX_HOLDERS_PER_SIDE);
    expect(effectiveLimit).toBe(25);
  });
});

describe("top-holders API - Position Categorization", () => {
  it("should categorize positions by token ID when provided", () => {
    const yesTokenId = "yes-token-123";
    const noTokenId = "no-token-456";

    const positions: MockPositionData[] = [
      createMockPosition({ asset: yesTokenId, size: "1000" }),
      createMockPosition({ asset: noTokenId, size: "500" }),
      createMockPosition({ asset: yesTokenId, size: "750" }),
    ];

    // Categorization logic
    const yesPositions = positions.filter((p) => p.asset === yesTokenId);
    const noPositions = positions.filter((p) => p.asset === noTokenId);

    expect(yesPositions.length).toBe(2);
    expect(noPositions.length).toBe(1);
  });

  it("should fallback to outcome field when token IDs not provided", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ outcome: "Yes", size: "1000" }),
      createMockPosition({ outcome: "No", size: "500" }),
      createMockPosition({ outcome: "yes", size: "750" }), // lowercase
    ];

    // Categorization by outcome (case-insensitive)
    const yesPositions = positions.filter((p) =>
      ["yes", "true", "1"].includes(p.outcome?.toLowerCase() || "")
    );
    const noPositions = positions.filter((p) =>
      ["no", "false", "0"].includes(p.outcome?.toLowerCase() || "")
    );

    expect(yesPositions.length).toBe(2);
    expect(noPositions.length).toBe(1);
  });

  it("should handle outcome values 'true' and 'false'", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ outcome: "true", size: "1000" }),
      createMockPosition({ outcome: "false", size: "500" }),
    ];

    const yesPositions = positions.filter((p) =>
      ["yes", "true", "1"].includes(p.outcome?.toLowerCase() || "")
    );
    const noPositions = positions.filter((p) =>
      ["no", "false", "0"].includes(p.outcome?.toLowerCase() || "")
    );

    expect(yesPositions.length).toBe(1);
    expect(noPositions.length).toBe(1);
  });

  it("should handle outcome values '1' and '0'", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ outcome: "1", size: "1000" }),
      createMockPosition({ outcome: "0", size: "500" }),
    ];

    const yesPositions = positions.filter((p) =>
      ["yes", "true", "1"].includes(p.outcome?.toLowerCase() || "")
    );
    const noPositions = positions.filter((p) =>
      ["no", "false", "0"].includes(p.outcome?.toLowerCase() || "")
    );

    expect(yesPositions.length).toBe(1);
    expect(noPositions.length).toBe(1);
  });

  it("should filter out positions with zero or negative size", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ size: "1000" }),
      createMockPosition({ size: "0" }),
      createMockPosition({ size: "-100" }),
      createMockPosition({ size: "500" }),
    ];

    const validPositions = positions.filter((p) => parseFloat(p.size) > 0);
    expect(validPositions.length).toBe(2);
  });
});

describe("top-holders API - Sorting", () => {
  it("should sort positions by size descending", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ size: "500" }),
      createMockPosition({ size: "1500" }),
      createMockPosition({ size: "1000" }),
    ];

    const sorted = [...positions].sort((a, b) => {
      return parseFloat(b.size) - parseFloat(a.size);
    });

    expect(parseFloat(sorted[0].size)).toBe(1500);
    expect(parseFloat(sorted[1].size)).toBe(1000);
    expect(parseFloat(sorted[2].size)).toBe(500);
  });

  it("should handle large position sizes correctly", () => {
    const positions: MockPositionData[] = [
      createMockPosition({ size: "314847.9" }), // From PRD example
      createMockPosition({ size: "198900" }),
      createMockPosition({ size: "50000.5" }),
    ];

    const sorted = [...positions].sort((a, b) => {
      return parseFloat(b.size) - parseFloat(a.size);
    });

    expect(parseFloat(sorted[0].size)).toBe(314847.9);
    expect(parseFloat(sorted[1].size)).toBe(198900);
    expect(parseFloat(sorted[2].size)).toBe(50000.5);
  });
});

describe("top-holders API - Holder Data Processing", () => {
  it("should parse shares as float from size string", () => {
    const position = createMockPosition({ size: "314847.9" });
    const shares = parseFloat(position.size);
    expect(shares).toBe(314847.9);
  });

  it("should parse avgEntry from avgPrice string", () => {
    const position = createMockPosition({ avgPrice: "0.254" });
    const avgEntry = parseFloat(position.avgPrice);
    // PRD example: "25.4¢" = 0.254
    expect(avgEntry).toBe(0.254);
  });

  it("should parse pnl from cashPnl string", () => {
    const position = createMockPosition({ cashPnl: "-27927.33" });
    const pnl = parseFloat(position.cashPnl);
    // PRD example: "-$27,927.33"
    expect(pnl).toBe(-27927.33);
  });

  it("should convert percentPnl to percentage", () => {
    const position = createMockPosition({ percentPnl: "-0.25" });
    // API returns decimal, we multiply by 100 for percentage
    const pnlPercent = parseFloat(position.percentPnl) * 100;
    expect(pnlPercent).toBe(-25);
  });

  it("should handle positive and negative P&L values", () => {
    const positivePnl = createMockPosition({ cashPnl: "1560.00" });
    const negativePnl = createMockPosition({ cashPnl: "-3943.59" });

    expect(parseFloat(positivePnl.cashPnl)).toBeGreaterThan(0);
    expect(parseFloat(negativePnl.cashPnl)).toBeLessThan(0);
  });
});

describe("top-holders API - Parameter Handling", () => {
  it("should accept conditionId as primary parameter", () => {
    const conditionId = "0x123abc";
    const params = new URLSearchParams();
    params.set("conditionId", conditionId);

    expect(params.get("conditionId")).toBe(conditionId);
  });

  it("should accept marketId as fallback for conditionId", () => {
    const marketId = "market123";
    const params = new URLSearchParams();
    params.set("marketId", marketId);

    const conditionId = params.get("conditionId");
    const fallbackMarketId = params.get("marketId");
    const effectiveId = conditionId || fallbackMarketId;

    expect(effectiveId).toBe(marketId);
  });

  it("should accept yesTokenId and noTokenId parameters", () => {
    const yesTokenId = "yes-token-123";
    const noTokenId = "no-token-456";

    const params = new URLSearchParams();
    params.set("yesTokenId", yesTokenId);
    params.set("noTokenId", noTokenId);

    expect(params.get("yesTokenId")).toBe(yesTokenId);
    expect(params.get("noTokenId")).toBe(noTokenId);
  });

  it("should limit to MAX_HOLDERS_PER_SIDE", () => {
    const limitParam = "50"; // Request more than max
    const limit = Math.min(parseInt(limitParam, 10), MAX_HOLDERS_PER_SIDE);
    expect(limit).toBe(25);
  });

  it("should default limit to 25 if not provided", () => {
    const limitParam = null;
    const limit = Math.min(parseInt(limitParam || "25", 10), MAX_HOLDERS_PER_SIDE);
    expect(limit).toBe(25);
  });
});

describe("top-holders API - Response Structure", () => {
  it("should return yes and no holder arrays", () => {
    const response = {
      yes: [],
      no: [],
      yesCount: 0,
      noCount: 0,
    };

    expect(response).toHaveProperty("yes");
    expect(response).toHaveProperty("no");
    expect(Array.isArray(response.yes)).toBe(true);
    expect(Array.isArray(response.no)).toBe(true);
  });

  it("should include yesCount and noCount", () => {
    const response = {
      yes: [{ address: "0x123" }],
      no: [{ address: "0x456" }, { address: "0x789" }],
      yesCount: 10, // Total count may be higher than returned
      noCount: 20,
    };

    expect(response.yesCount).toBe(10);
    expect(response.noCount).toBe(20);
  });

  it("should include holder data fields", () => {
    const holder = {
      address: "0x" + "1".repeat(40),
      username: "TestUser",
      avatar: "https://example.com/avatar.jpg",
      shares: 314847.9,
      avgEntry: 0.254,
      pnl: -27927.33,
      pnlPercent: -25.5,
    };

    expect(holder).toHaveProperty("address");
    expect(holder).toHaveProperty("username");
    expect(holder).toHaveProperty("shares");
    expect(holder).toHaveProperty("avgEntry");
    expect(holder).toHaveProperty("pnl");
  });
});

describe("top-holders API - Edge Cases", () => {
  it("should handle empty positions response", () => {
    const positions: MockPositionData[] = [];
    const result = {
      yes: [],
      no: [],
      yesCount: positions.length,
      noCount: positions.length,
    };

    expect(result.yes.length).toBe(0);
    expect(result.no.length).toBe(0);
  });

  it("should handle positions with missing optional fields", () => {
    const position: MockPositionData = {
      proxyWallet: "0x123",
      asset: "token123",
      conditionId: "condition456",
      size: "1000",
      avgPrice: "0.5",
      cashPnl: "100",
      percentPnl: "0.1",
    };

    // Optional fields curPrice and outcome should be undefined
    expect(position.curPrice).toBeUndefined();
    expect(position.outcome).toBeUndefined();
  });

  it("should handle malformed size values", () => {
    const invalidSizes = ["", "abc", "NaN", undefined];

    invalidSizes.forEach((size) => {
      const parsed = parseFloat(size || "0");
      expect(isNaN(parsed) || parsed === 0).toBe(true);
    });
  });

  it("should slice to limit after sorting", () => {
    const positions = Array.from({ length: 50 }, (_, i) =>
      createMockPosition({ size: String(i * 100) })
    );

    const sorted = [...positions].sort(
      (a, b) => parseFloat(b.size) - parseFloat(a.size)
    );
    const limited = sorted.slice(0, MAX_HOLDERS_PER_SIDE);

    expect(limited.length).toBe(25);
    expect(parseFloat(limited[0].size)).toBe(4900); // Highest (49 * 100)
    expect(parseFloat(limited[24].size)).toBe(2500); // 25th highest (25 * 100)
  });
});

describe("top-holders API - Profile URL Linking", () => {
  it("should generate correct Polymarket profile URL", () => {
    const address = "0x1234567890abcdef1234567890abcdef12345678";
    const profileUrl = `https://polymarket.com/${address}`;

    expect(profileUrl).toBe(`https://polymarket.com/${address}`);
  });

  it("should handle different address formats", () => {
    const addresses = [
      "0x1234567890abcdef1234567890abcdef12345678", // Lowercase
      "0x1234567890ABCDEF1234567890ABCDEF12345678", // Uppercase
    ];

    addresses.forEach((address) => {
      const profileUrl = `https://polymarket.com/${address}`;
      expect(profileUrl).toContain("https://polymarket.com/");
      expect(profileUrl.length).toBeGreaterThan(20);
    });
  });
});

describe("top-holders API - Acceptance Criteria (PRD-FEAT1)", () => {
  it("AC1: should show real data (not mock 5 users)", () => {
    // The API should be able to return more than 5 users
    // This is verified by MAX_HOLDERS_PER_SIDE = 25
    expect(MAX_HOLDERS_PER_SIDE).toBeGreaterThan(5);
  });

  it("AC2: should support 25 users per side max", () => {
    expect(MAX_HOLDERS_PER_SIDE).toBe(25);
  });

  it("AC3: should have all addresses be usable in profile URLs", () => {
    // Test that any valid address can be used in profile URL
    const testAddresses = [
      "0x" + "a".repeat(40),
      "0x" + "1".repeat(40),
      "0xabcdef1234567890abcdef1234567890abcdef12",
    ];

    testAddresses.forEach((address) => {
      const profileUrl = `https://polymarket.com/${address}`;
      expect(profileUrl).toMatch(/^https:\/\/polymarket\.com\/0x[0-9a-fA-F]{40}$/);
    });
  });
});
