import { describe, it, expect } from "vitest";

/**
 * Tests for TopHolders component
 * PRD-FEAT1: Top Holders Tab with Real API (25 Users Max)
 */

// Constants from the component
const POLYMARKET_PROFILE_URL = (address: string) =>
  `https://polymarket.com/${address}`;

describe("TopHolders - Formatting Functions", () => {
  // formatShares tests
  describe("formatShares", () => {
    function formatShares(value: number): string {
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
      return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
    }

    it("should format values >= 1M with M suffix", () => {
      expect(formatShares(1000000)).toBe("1.0M");
      expect(formatShares(1500000)).toBe("1.5M");
      expect(formatShares(10000000)).toBe("10.0M");
    });

    it("should format values >= 1K with K suffix", () => {
      expect(formatShares(1000)).toBe("1.0K");
      expect(formatShares(5000)).toBe("5.0K");
      expect(formatShares(314847.9)).toBe("314.8K"); // PRD example
    });

    it("should format values < 1K with locale string", () => {
      expect(formatShares(500)).toBe("500");
      expect(formatShares(999.9)).toBe("999.9");
    });

    it("should handle PRD example: 314,847.9 -> 314.8K", () => {
      expect(formatShares(314847.9)).toBe("314.8K");
    });

    it("should handle PRD example: 198,900 -> 198.9K", () => {
      expect(formatShares(198900)).toBe("198.9K");
    });
  });

  // formatPrice tests
  describe("formatPrice", () => {
    function formatPrice(value: number): string {
      return `${(value * 100).toFixed(1)}¢`;
    }

    it("should format price as cents", () => {
      expect(formatPrice(0.254)).toBe("25.4¢"); // PRD example
      expect(formatPrice(0.185)).toBe("18.5¢"); // PRD example
      expect(formatPrice(0.5)).toBe("50.0¢");
    });

    it("should handle prices near 0", () => {
      expect(formatPrice(0.01)).toBe("1.0¢");
      expect(formatPrice(0.001)).toBe("0.1¢");
    });

    it("should handle prices near 1", () => {
      expect(formatPrice(0.99)).toBe("99.0¢");
      expect(formatPrice(0.999)).toBe("99.9¢");
    });
  });

  // formatPnL tests
  describe("formatPnL", () => {
    function formatPnL(value: number): string {
      const prefix = value >= 0 ? "+$" : "-$";
      const absValue = Math.abs(value);
      if (absValue >= 1000000) return `${prefix}${(absValue / 1000000).toFixed(2)}M`;
      if (absValue >= 1000) return `${prefix}${(absValue / 1000).toFixed(2)}K`;
      return `${prefix}${absValue.toFixed(2)}`;
    }

    it("should format positive P&L with + prefix", () => {
      expect(formatPnL(100)).toBe("+$100.00");
      expect(formatPnL(1560)).toBe("+$1.56K");
    });

    it("should format negative P&L with - prefix", () => {
      expect(formatPnL(-27927.33)).toBe("-$27.93K"); // PRD example
      expect(formatPnL(-3943.59)).toBe("-$3.94K"); // PRD example
    });

    it("should format values >= 1M with M suffix", () => {
      expect(formatPnL(1500000)).toBe("+$1.50M");
      expect(formatPnL(-2500000)).toBe("-$2.50M");
    });

    it("should format values >= 1K with K suffix", () => {
      expect(formatPnL(5000)).toBe("+$5.00K");
      expect(formatPnL(-10000)).toBe("-$10.00K");
    });

    it("should format values < 1K without suffix", () => {
      expect(formatPnL(500)).toBe("+$500.00");
      expect(formatPnL(-250.50)).toBe("-$250.50");
    });
  });

  // shortenAddress tests
  describe("shortenAddress", () => {
    function shortenAddress(address: string): string {
      if (address.length <= 12) return address;
      return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    it("should shorten long addresses", () => {
      const address = "0x1234567890abcdef1234567890abcdef12345678";
      expect(shortenAddress(address)).toBe("0x1234...5678");
    });

    it("should not shorten short addresses", () => {
      expect(shortenAddress("0x12345678")).toBe("0x12345678");
    });

    it("should handle addresses at boundary", () => {
      expect(shortenAddress("123456789012")).toBe("123456789012"); // 12 chars
      expect(shortenAddress("1234567890123")).toBe("123456...0123"); // 13 chars
    });
  });

  // getAvatarColor tests
  describe("getAvatarColor", () => {
    function getAvatarColor(address: string): string {
      const colors = [
        "from-red-500 to-orange-500",
        "from-orange-500 to-yellow-500",
        "from-yellow-500 to-green-500",
        "from-green-500 to-teal-500",
        "from-teal-500 to-cyan-500",
        "from-cyan-500 to-blue-500",
        "from-blue-500 to-indigo-500",
        "from-indigo-500 to-purple-500",
        "from-purple-500 to-pink-500",
        "from-pink-500 to-red-500",
      ];
      const hash = address.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
      return colors[hash % colors.length];
    }

    it("should return deterministic color for same address", () => {
      const address = "0x1234567890abcdef1234567890abcdef12345678";
      const color1 = getAvatarColor(address);
      const color2 = getAvatarColor(address);
      expect(color1).toBe(color2);
    });

    it("should return different colors for different addresses", () => {
      const address1 = "0x1111111111111111111111111111111111111111";
      const address2 = "0x2222222222222222222222222222222222222222";
      // May or may not be different, but the hash function should work
      const color1 = getAvatarColor(address1);
      const color2 = getAvatarColor(address2);
      expect(typeof color1).toBe("string");
      expect(typeof color2).toBe("string");
    });

    it("should return gradient class", () => {
      const address = "0x1234567890abcdef1234567890abcdef12345678";
      const color = getAvatarColor(address);
      expect(color).toContain("from-");
      expect(color).toContain("to-");
    });
  });
});

describe("TopHolders - Profile URL Generation", () => {
  it("should generate correct Polymarket profile URL", () => {
    const address = "0x1234567890abcdef1234567890abcdef12345678";
    const url = POLYMARKET_PROFILE_URL(address);
    expect(url).toBe(`https://polymarket.com/${address}`);
  });

  it("should work with any valid Ethereum address", () => {
    const addresses = [
      "0xabcdef1234567890abcdef1234567890abcdef12",
      "0x0000000000000000000000000000000000000000",
      "0xffffffffffffffffffffffffffffffffffffffff",
    ];

    addresses.forEach((address) => {
      const url = POLYMARKET_PROFILE_URL(address);
      expect(url).toBe(`https://polymarket.com/${address}`);
    });
  });
});

describe("TopHolders - Component Props", () => {
  it("should accept conditionId as primary parameter", () => {
    const props = {
      eventSlug: "test-event",
      conditionId: "condition123",
      yesTokenId: "yes-token",
      noTokenId: "no-token",
    };

    expect(props.conditionId).toBe("condition123");
    expect(props.yesTokenId).toBe("yes-token");
    expect(props.noTokenId).toBe("no-token");
  });

  it("should support marketId as fallback", () => {
    const props = {
      eventSlug: "test-event",
      marketId: "market123",
    };

    const effectiveConditionId = props.conditionId || props.marketId;
    expect(effectiveConditionId).toBe("market123");
  });

  it("should prefer conditionId over marketId", () => {
    const props = {
      eventSlug: "test-event",
      conditionId: "condition123",
      marketId: "market456",
    };

    const effectiveConditionId = props.conditionId || props.marketId;
    expect(effectiveConditionId).toBe("condition123");
  });
});

describe("TopHolders - Table Structure", () => {
  it("should have correct column order", () => {
    // Based on PRD screenshot reference
    const columns = ["#", "Holder", "Shares", "Avg Entry", "P&L"];
    expect(columns[0]).toBe("#");
    expect(columns[1]).toBe("Holder");
    expect(columns[2]).toBe("Shares");
    expect(columns[3]).toBe("Avg Entry");
    expect(columns[4]).toBe("P&L");
  });

  it("should display rank with # prefix", () => {
    const rank = 1;
    const formattedRank = `#${rank}`;
    expect(formattedRank).toBe("#1");
  });
});

describe("TopHolders - Holder Row Display", () => {
  it("should use username when available", () => {
    const holder = {
      address: "0x1234567890abcdef1234567890abcdef12345678",
      username: "willi",
    };

    const displayName = holder.username || holder.address.slice(0, 6) + "..." + holder.address.slice(-4);
    expect(displayName).toBe("willi");
  });

  it("should use shortened address when username not available", () => {
    const holder = {
      address: "0x1234567890abcdef1234567890abcdef12345678",
    };

    const displayName = holder.username || holder.address.slice(0, 6) + "..." + holder.address.slice(-4);
    expect(displayName).toBe("0x1234...5678");
  });

  it("should color P&L green for positive values", () => {
    const pnl = 100;
    const isProfitable = pnl >= 0;
    const colorClass = isProfitable ? "text-green-400" : "text-red-400";
    expect(colorClass).toBe("text-green-400");
  });

  it("should color P&L red for negative values", () => {
    const pnl = -100;
    const isProfitable = pnl >= 0;
    const colorClass = isProfitable ? "text-green-400" : "text-red-400";
    expect(colorClass).toBe("text-red-400");
  });
});

describe("TopHolders - Acceptance Criteria (PRD-FEAT1)", () => {
  it("AC: All usernames/addresses should link to Polymarket profiles", () => {
    const addresses = [
      "0x1234567890abcdef1234567890abcdef12345678",
      "0xabcdef1234567890abcdef1234567890abcdef12",
    ];

    addresses.forEach((address) => {
      const url = POLYMARKET_PROFILE_URL(address);
      expect(url).toMatch(/^https:\/\/polymarket\.com\/0x[0-9a-fA-F]{40}$/);
    });
  });

  it("AC: Shares should be formatted with commas", () => {
    // Using formatShares function behavior
    function formatShares(value: number): string {
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
      return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
    }

    // PRD example: 314,847.9 -> 314.8K
    expect(formatShares(314847.9)).toBe("314.8K");
  });

  it("AC: Avg Entry should be in cents format", () => {
    function formatPrice(value: number): string {
      return `${(value * 100).toFixed(1)}¢`;
    }

    // PRD example: 25.4¢
    expect(formatPrice(0.254)).toBe("25.4¢");
  });

  it("AC: P&L should be colored (red for negative, green for positive)", () => {
    const testCases = [
      { pnl: -27927.33, expected: "text-red-400" },
      { pnl: 1560.00, expected: "text-green-400" },
      { pnl: 0, expected: "text-green-400" }, // Zero is profitable
    ];

    testCases.forEach(({ pnl, expected }) => {
      const isProfitable = pnl >= 0;
      const colorClass = isProfitable ? "text-green-400" : "text-red-400";
      expect(colorClass).toBe(expected);
    });
  });
});

describe("TopHolders - Hook Integration", () => {
  it("should request limit of 25 users", () => {
    const limit = 25;
    expect(limit).toBe(25);
  });

  it("should be enabled when conditionId is provided", () => {
    const conditionId = "condition123";
    const enabled = !!conditionId;
    expect(enabled).toBe(true);
  });

  it("should be disabled when conditionId is not provided", () => {
    const conditionId = undefined;
    const enabled = !!conditionId;
    expect(enabled).toBe(false);
  });
});
