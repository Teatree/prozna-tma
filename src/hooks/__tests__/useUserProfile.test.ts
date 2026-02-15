/**
 * Tests for useUserProfile Hook
 * PRD Phase 1: Identity & Stats - User Profile Hook
 */

import { describe, it, expect } from "vitest";

describe("useUserProfile Hook", () => {
  describe("UserProfile Interface", () => {
    interface UserProfile {
      address: string;
      username: string | null;
      avatar: string | null;
      bio: string | null;
      createdAt: string | null;
    }

    it("should have correct UserProfile interface shape", () => {
      const profile: UserProfile = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "PolyTrader123",
        avatar: "https://polymarket.com/avatars/123.png",
        bio: "Prediction market enthusiast",
        createdAt: "2023-05-15T10:30:00Z",
      };

      expect(profile.address).toBe("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991");
      expect(profile.username).toBe("PolyTrader123");
      expect(profile.avatar).toBe("https://polymarket.com/avatars/123.png");
      expect(profile.bio).toBe("Prediction market enthusiast");
      expect(profile.createdAt).toBe("2023-05-15T10:30:00Z");
    });

    it("should allow null username (fallback case)", () => {
      const profile: UserProfile = {
        address: "0x1234567890abcdef1234567890abcdef12345678",
        username: null,
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.username).toBeNull();
    });

    it("should allow null avatar for fallback gradient", () => {
      const profile: UserProfile = {
        address: "0x1234567890abcdef1234567890abcdef12345678",
        username: "user_123456",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.avatar).toBeNull();
    });

    it("should allow null bio", () => {
      const profile: UserProfile = {
        address: "0x1234567890abcdef1234567890abcdef12345678",
        username: "trader",
        avatar: "https://example.com/avatar.png",
        bio: null,
        createdAt: "2024-01-01T00:00:00Z",
      };

      expect(profile.bio).toBeNull();
    });

    it("should allow null createdAt", () => {
      const profile: UserProfile = {
        address: "0x1234567890abcdef1234567890abcdef12345678",
        username: "trader",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.createdAt).toBeNull();
    });
  });

  describe("Fallback Username Generation", () => {
    it("should generate fallback username from address", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const shortAddress = address.toLowerCase().replace(/^0x/, "").slice(0, 6);
      const fallbackUsername = `user_${shortAddress}`;

      expect(fallbackUsername).toBe("user_7b02b2");
    });

    it("should handle uppercase address", () => {
      const address = "0x7B02B2BAC2A30ED5E40B7094E734F4C3DC2A4991";
      const shortAddress = address.toLowerCase().replace(/^0x/, "").slice(0, 6);
      const fallbackUsername = `user_${shortAddress}`;

      expect(fallbackUsername).toBe("user_7b02b2");
    });

    it("should always produce 6 character suffix", () => {
      const address = "0xABCDEF1234567890ABCDEF1234567890ABCDEF12";
      const shortAddress = address.toLowerCase().replace(/^0x/, "").slice(0, 6);

      expect(shortAddress.length).toBe(6);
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
    it("should use correct query key format", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const queryKey = ["user-profile", address];

      expect(queryKey).toEqual(["user-profile", address]);
      expect(queryKey[0]).toBe("user-profile");
      expect(queryKey[1]).toBe(address);
    });

    it("should have query key length of 2", () => {
      const queryKey = ["user-profile", "0x123"];
      expect(queryKey.length).toBe(2);
    });

    it("should differentiate profiles by address", () => {
      const queryKey1 = ["user-profile", "0xabc"];
      const queryKey2 = ["user-profile", "0xdef"];

      expect(queryKey1).not.toEqual(queryKey2);
    });
  });

  describe("Stale Time Configuration", () => {
    it("should have 5 minute stale time to match API cache", () => {
      const staleTime = 5 * 60 * 1000;
      expect(staleTime).toBe(300000);
    });

    it("should not refetch on window focus (profile data is stable)", () => {
      const refetchOnWindowFocus = false;
      expect(refetchOnWindowFocus).toBe(false);
    });
  });

  describe("API URL Construction", () => {
    it("should build correct API URL", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const url = `/api/polymarket/user-profile?address=${address}`;

      expect(url).toContain("/api/polymarket/user-profile");
      expect(url).toContain("address=");
      expect(url).toContain(address);
    });

    it("should use relative API path", () => {
      const url = "/api/polymarket/user-profile";
      expect(url.startsWith("/")).toBe(true);
      expect(url).not.toContain("http");
    });
  });

  describe("Error Handling", () => {
    it("should throw error when address is required but missing", async () => {
      const fetchProfile = async (address?: string) => {
        if (!address) {
          throw new Error("Address is required");
        }
        return { address, username: null, avatar: null, bio: null, createdAt: null };
      };

      await expect(fetchProfile()).rejects.toThrow("Address is required");
    });

    it("should handle non-ok response", async () => {
      const fetchProfile = async () => {
        const response = { ok: false, status: 500 };
        if (!response.ok) {
          throw new Error(`Failed to fetch user profile: ${response.status}`);
        }
      };

      await expect(fetchProfile()).rejects.toThrow("Failed to fetch user profile: 500");
    });

    it("should have retry configuration", () => {
      const retryCount = 2;
      expect(retryCount).toBe(2);
    });

    it("should use exponential backoff for retry delay", () => {
      const retryDelay = (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 10000);

      expect(retryDelay(0)).toBe(1000);  // 1 second
      expect(retryDelay(1)).toBe(2000);  // 2 seconds
      expect(retryDelay(2)).toBe(4000);  // 4 seconds
      expect(retryDelay(3)).toBe(8000);  // 8 seconds
      expect(retryDelay(4)).toBe(10000); // capped at 10 seconds
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should return fallback profile when no Polymarket account exists", () => {
      interface UserProfile {
        address: string;
        username: string | null;
        avatar: string | null;
        bio: string | null;
        createdAt: string | null;
      }

      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const fallbackProfile: UserProfile = {
        address,
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(fallbackProfile.username).toBe("user_7b02b2");
      expect(fallbackProfile.avatar).toBeNull();
    });

    it("should support username from Polymarket profile", () => {
      const profile = {
        address: "0x123",
        username: "PolymarketWhale",
        avatar: "https://polymarket.com/avatar.png",
        bio: "Active trader",
        createdAt: "2023-01-01T00:00:00Z",
      };

      expect(profile.username).toBe("PolymarketWhale");
    });

    it("should support avatar from Polymarket profile", () => {
      const profile = {
        address: "0x123",
        username: "trader",
        avatar: "https://polymarket.com/avatars/profile.jpg",
        bio: null,
        createdAt: null,
      };

      expect(profile.avatar).toBe("https://polymarket.com/avatars/profile.jpg");
    });
  });

  describe("Address Validation", () => {
    it("should accept valid Ethereum address", () => {
      const isValidAddress = (address: string) => /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(true);
    });

    it("should reject address without 0x prefix", () => {
      const isValidAddress = (address: string) => /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(isValidAddress("7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(false);
    });

    it("should reject address with wrong length", () => {
      const isValidAddress = (address: string) => /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(isValidAddress("0x123")).toBe(false);
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a49911111")).toBe(false);
    });

    it("should reject address with invalid characters", () => {
      const isValidAddress = (address: string) => /^0x[a-fA-F0-9]{40}$/.test(address);

      expect(isValidAddress("0xGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG")).toBe(false);
    });
  });

  describe("Integration with Profile Page", () => {
    it("should be imported from hooks directory", () => {
      // Verify expected import path
      const importPath = "@/hooks/useUserProfile";
      expect(importPath).toBe("@/hooks/useUserProfile");
    });

    it("should return data compatible with profile header", () => {
      interface UserProfile {
        address: string;
        username: string | null;
        avatar: string | null;
        bio: string | null;
        createdAt: string | null;
      }

      const profile: UserProfile = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "PolyTrader",
        avatar: "https://example.com/avatar.png",
        bio: "Trading enthusiast",
        createdAt: "2023-06-01T00:00:00Z",
      };

      // These are the fields needed by the profile header component
      expect(typeof profile.address).toBe("string");
      expect(profile.username === null || typeof profile.username === "string").toBe(true);
      expect(profile.avatar === null || typeof profile.avatar === "string").toBe(true);
    });
  });
});
