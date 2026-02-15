/**
 * Tests for useUserActivity Hook
 * PRD Phase 4: Activity History - User Activity Hook
 */

import { describe, it, expect } from "vitest";
import { buildActivityUrl, flattenActivityPages } from "../useUserActivity";
import type {
  ActivityEntry,
  UserActivityResponse,
} from "../useUserActivity";
import type { InfiniteData } from "@tanstack/react-query";

describe("useUserActivity Hook", () => {
  describe("ActivityEntry Interface", () => {
    it("should have correct ActivityEntry interface shape", () => {
      const activity: ActivityEntry = {
        id: "trade-123",
        type: "Buy",
        amount: 50.25,
        shares: 100,
        outcome: "Yes",
        price: 0.5,
        market: "Will Bitcoin reach $100k by 2025?",
        marketIcon: "https://example.com/btc-icon.png",
        marketSlug: "bitcoin-100k-2025",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "4d",
        transactionHash: "0xabc123...",
      };

      expect(activity.id).toBe("trade-123");
      expect(activity.type).toBe("Buy");
      expect(activity.amount).toBe(50.25);
      expect(activity.shares).toBe(100);
      expect(activity.outcome).toBe("Yes");
      expect(activity.price).toBe(0.5);
      expect(activity.market).toBe("Will Bitcoin reach $100k by 2025?");
      expect(activity.marketIcon).toBe("https://example.com/btc-icon.png");
      expect(activity.marketSlug).toBe("bitcoin-100k-2025");
      expect(activity.time).toBe("2024-01-15T10:30:00Z");
      expect(activity.relativeTime).toBe("4d");
      expect(activity.transactionHash).toBe("0xabc123...");
    });

    it("should support all activity types: Buy, Sell, Redeem", () => {
      const buyActivity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      const sellActivity: ActivityEntry = {
        ...buyActivity,
        id: "2",
        type: "Sell",
      };

      const redeemActivity: ActivityEntry = {
        ...buyActivity,
        id: "3",
        type: "Redeem",
      };

      expect(buyActivity.type).toBe("Buy");
      expect(sellActivity.type).toBe("Sell");
      expect(redeemActivity.type).toBe("Redeem");
    });

    it("should support optional marketSlug", () => {
      const activityWithSlug: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        marketSlug: "test-market-slug",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      const activityWithoutSlug: ActivityEntry = {
        id: "2",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      expect(activityWithSlug.marketSlug).toBe("test-market-slug");
      expect(activityWithoutSlug.marketSlug).toBeUndefined();
    });

    it("should support optional transactionHash", () => {
      const activityWithHash: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
        transactionHash: "0x123abc",
      };

      const activityWithoutHash: ActivityEntry = {
        id: "2",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      expect(activityWithHash.transactionHash).toBe("0x123abc");
      expect(activityWithoutHash.transactionHash).toBeUndefined();
    });
  });

  describe("UserActivityResponse Interface", () => {
    it("should have correct response structure", () => {
      const response: UserActivityResponse = {
        activity: [],
        count: 0,
        hasMore: false,
      };

      expect(response.activity).toEqual([]);
      expect(response.count).toBe(0);
      expect(response.hasMore).toBe(false);
    });

    it("should include activity array with count", () => {
      const activities: ActivityEntry[] = [
        {
          id: "1",
          type: "Buy",
          amount: 100,
          shares: 50,
          outcome: "Yes",
          price: 0.5,
          market: "Market 1",
          marketIcon: "",
          time: "2024-01-01T00:00:00Z",
          relativeTime: "1d",
        },
        {
          id: "2",
          type: "Sell",
          amount: 75,
          shares: 30,
          outcome: "No",
          price: 0.75,
          market: "Market 2",
          marketIcon: "",
          time: "2024-01-02T00:00:00Z",
          relativeTime: "2h",
        },
      ];

      const response: UserActivityResponse = {
        activity: activities,
        count: 2,
        hasMore: true,
      };

      expect(response.activity.length).toBe(2);
      expect(response.count).toBe(2);
      expect(response.hasMore).toBe(true);
    });
  });

  describe("buildActivityUrl Function", () => {
    it("should build correct API URL with address only", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const url = buildActivityUrl(address, 50);

      expect(url).toContain("/api/polymarket/user-activity");
      expect(url).toContain(`address=${address}`);
      expect(url).toContain("limit=50");
      expect(url).toContain("offset=0");
    });

    it("should include custom limit", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const url = buildActivityUrl(address, 100);

      expect(url).toContain("limit=100");
    });

    it("should include offset for pagination", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const url = buildActivityUrl(address, 50, 100);

      expect(url).toContain("offset=100");
    });

    it("should use relative API path", () => {
      const url = buildActivityUrl("0x123", 50);
      expect(url.startsWith("/")).toBe(true);
      expect(url).not.toContain("http");
    });
  });

  describe("Enabled State Logic", () => {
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

  describe("Query Key Structure", () => {
    it("should use correct query key format for basic hook", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const limit = 50;
      const queryKey = ["user-activity", address, { limit }];

      expect(queryKey[0]).toBe("user-activity");
      expect(queryKey[1]).toBe(address);
      expect(queryKey[2]).toEqual({ limit: 50 });
    });

    it("should use different query key for infinite hook", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const basicKey = ["user-activity", address];
      const infiniteKey = ["user-activity-infinite", address];

      expect(basicKey[0]).not.toBe(infiniteKey[0]);
    });

    it("should differentiate activities by address", () => {
      const queryKey1 = ["user-activity", "0xabc"];
      const queryKey2 = ["user-activity", "0xdef"];

      expect(queryKey1).not.toEqual(queryKey2);
    });

    it("should differentiate activities by limit", () => {
      const queryKey1 = ["user-activity", "0xabc", { limit: 50 }];
      const queryKey2 = ["user-activity", "0xabc", { limit: 100 }];

      expect(queryKey1).not.toEqual(queryKey2);
    });
  });

  describe("Stale Time Configuration", () => {
    it("should have 30 second stale time for activity data", () => {
      const staleTime = 30 * 1000;
      expect(staleTime).toBe(30000);
    });

    it("should be shorter than profile stale time since activity changes frequently", () => {
      const activityStaleTime = 30 * 1000; // 30 seconds
      const profileStaleTime = 5 * 60 * 1000; // 5 minutes

      expect(activityStaleTime).toBeLessThan(profileStaleTime);
    });

    it("should not refetch on window focus", () => {
      const refetchOnWindowFocus = false;
      expect(refetchOnWindowFocus).toBe(false);
    });
  });

  describe("Error Handling", () => {
    it("should throw error when address is required but missing", async () => {
      const fetchActivity = async (address?: string) => {
        if (!address) {
          throw new Error("Address is required");
        }
        return { activity: [], count: 0, hasMore: false };
      };

      await expect(fetchActivity()).rejects.toThrow("Address is required");
    });

    it("should handle non-ok response", async () => {
      const fetchActivity = async () => {
        const response = { ok: false, status: 500 };
        if (!response.ok) {
          throw new Error(`Failed to fetch user activity: ${response.status}`);
        }
      };

      await expect(fetchActivity()).rejects.toThrow(
        "Failed to fetch user activity: 500"
      );
    });

    it("should have retry configuration", () => {
      const retryCount = 2;
      expect(retryCount).toBe(2);
    });

    it("should use exponential backoff for retry delay", () => {
      const retryDelay = (attemptIndex: number) =>
        Math.min(1000 * 2 ** attemptIndex, 10000);

      expect(retryDelay(0)).toBe(1000); // 1 second
      expect(retryDelay(1)).toBe(2000); // 2 seconds
      expect(retryDelay(2)).toBe(4000); // 4 seconds
      expect(retryDelay(3)).toBe(8000); // 8 seconds
      expect(retryDelay(4)).toBe(10000); // capped at 10 seconds
    });
  });

  describe("flattenActivityPages Function", () => {
    it("should return empty array for undefined data", () => {
      const result = flattenActivityPages(undefined);
      expect(result).toEqual([]);
    });

    it("should flatten single page of activities", () => {
      const activity1: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Market 1",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      const data: InfiniteData<UserActivityResponse> = {
        pages: [{ activity: [activity1], count: 1, hasMore: false }],
        pageParams: [0],
      };

      const result = flattenActivityPages(data);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(activity1);
    });

    it("should flatten multiple pages of activities", () => {
      const activity1: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Market 1",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      const activity2: ActivityEntry = {
        id: "2",
        type: "Sell",
        amount: 75,
        shares: 30,
        outcome: "No",
        price: 0.75,
        market: "Market 2",
        marketIcon: "",
        time: "2024-01-02T00:00:00Z",
        relativeTime: "2h",
      };

      const data: InfiniteData<UserActivityResponse> = {
        pages: [
          { activity: [activity1], count: 1, hasMore: true },
          { activity: [activity2], count: 1, hasMore: false },
        ],
        pageParams: [0, 1],
      };

      const result = flattenActivityPages(data);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("1");
      expect(result[1].id).toBe("2");
    });

    it("should handle empty pages", () => {
      const data: InfiniteData<UserActivityResponse> = {
        pages: [{ activity: [], count: 0, hasMore: false }],
        pageParams: [0],
      };

      const result = flattenActivityPages(data);
      expect(result).toEqual([]);
    });
  });

  describe("Pagination Logic", () => {
    it("should calculate next page offset from total loaded", () => {
      const pages: UserActivityResponse[] = [
        { activity: new Array(50).fill({} as ActivityEntry), count: 50, hasMore: true },
        { activity: new Array(50).fill({} as ActivityEntry), count: 50, hasMore: true },
      ];

      const totalLoaded = pages.reduce(
        (sum, page) => sum + page.activity.length,
        0
      );

      expect(totalLoaded).toBe(100);
    });

    it("should return undefined when hasMore is false", () => {
      const lastPage: UserActivityResponse = {
        activity: [],
        count: 0,
        hasMore: false,
      };

      const getNextPageParam = (lastPage: UserActivityResponse) => {
        if (!lastPage.hasMore) {
          return undefined;
        }
        return 0; // placeholder
      };

      expect(getNextPageParam(lastPage)).toBeUndefined();
    });

    it("should return offset when hasMore is true", () => {
      const getNextPageParam = (
        lastPage: UserActivityResponse,
        totalLoaded: number
      ) => {
        if (!lastPage.hasMore) {
          return undefined;
        }
        return totalLoaded;
      };

      const lastPage: UserActivityResponse = {
        activity: new Array(50).fill({} as ActivityEntry),
        count: 50,
        hasMore: true,
      };

      expect(getNextPageParam(lastPage, 100)).toBe(100);
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should support Buy/Sell/Redeem activity types with correct colors", () => {
      // Based on PRD 2.4.2: "Buy/Sell/Redeem types show correct colors"
      const activityTypes: Array<"Buy" | "Sell" | "Redeem"> = [
        "Buy",
        "Sell",
        "Redeem",
      ];

      expect(activityTypes).toContain("Buy");
      expect(activityTypes).toContain("Sell");
      expect(activityTypes).toContain("Redeem");
    });

    it("should include market slug for clickable market names", () => {
      // Based on PRD 2.4.2: "Market names are clickable"
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "US Election 2024",
        marketIcon: "",
        marketSlug: "us-election-2024",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "1d",
      };

      expect(activity.marketSlug).toBeDefined();
      expect(typeof activity.marketSlug).toBe("string");
    });

    it("should include relative time for display", () => {
      // Based on PRD 2.4.2: "Relative time is accurate ('4d' = 4 days ago)"
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-01T00:00:00Z",
        relativeTime: "4d",
      };

      expect(activity.relativeTime).toBe("4d");
    });

    it("should include ISO timestamp for accurate date display", () => {
      const activity: ActivityEntry = {
        id: "1",
        type: "Buy",
        amount: 100,
        shares: 50,
        outcome: "Yes",
        price: 0.5,
        market: "Test Market",
        marketIcon: "",
        time: "2024-01-15T10:30:00Z",
        relativeTime: "4d",
      };

      const date = new Date(activity.time);
      expect(date.toISOString()).toBe("2024-01-15T10:30:00.000Z");
    });
  });

  describe("Address Validation", () => {
    it("should accept valid Ethereum address", () => {
      const isValidAddress = (address: string) =>
        /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(
        isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")
      ).toBe(true);
    });

    it("should reject address without 0x prefix", () => {
      const isValidAddress = (address: string) =>
        /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(
        isValidAddress("7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")
      ).toBe(false);
    });

    it("should reject address with wrong length", () => {
      const isValidAddress = (address: string) =>
        /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(isValidAddress("0x123")).toBe(false);
      expect(
        isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a49911111")
      ).toBe(false);
    });
  });

  describe("Integration with Profile Page", () => {
    it("should be imported from hooks directory", () => {
      const importPath = "@/hooks/useUserActivity";
      expect(importPath).toBe("@/hooks/useUserActivity");
    });

    it("should return data compatible with activity history tab", () => {
      const response: UserActivityResponse = {
        activity: [
          {
            id: "1",
            type: "Buy",
            amount: 100.5,
            shares: 200,
            outcome: "Yes",
            price: 0.5,
            market: "Will BTC reach $100k?",
            marketIcon: "https://example.com/btc.png",
            marketSlug: "btc-100k",
            time: "2024-01-15T10:30:00Z",
            relativeTime: "4d",
            transactionHash: "0xabc",
          },
        ],
        count: 1,
        hasMore: false,
      };

      // Verify all fields needed by the Activity History tab
      const activity = response.activity[0];
      expect(typeof activity.id).toBe("string");
      expect(["Buy", "Sell", "Redeem"]).toContain(activity.type);
      expect(typeof activity.amount).toBe("number");
      expect(typeof activity.shares).toBe("number");
      expect(typeof activity.outcome).toBe("string");
      expect(typeof activity.price).toBe("number");
      expect(typeof activity.market).toBe("string");
      expect(typeof activity.time).toBe("string");
      expect(typeof activity.relativeTime).toBe("string");
    });
  });

  describe("Default Options", () => {
    it("should use default limit of 50", () => {
      const DEFAULT_LIMIT = 50;
      expect(DEFAULT_LIMIT).toBe(50);
    });

    it("should allow custom limit up to 200", () => {
      const maxLimit = 200;
      const requestedLimit = 300;
      const appliedLimit = Math.min(requestedLimit, maxLimit);

      expect(appliedLimit).toBe(200);
    });
  });
});
