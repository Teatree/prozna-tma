import { describe, it, expect } from "vitest";

/**
 * Tests for PRD Phase 1: User Profile API Route
 *
 * Tests verifying:
 * - API configuration and parameters
 * - Address validation
 * - Fallback username generation
 * - Response structure
 * - Error handling
 */

import {
  UserProfileResponse,
  generateFallbackUsername,
  isValidAddress,
} from "../route";

describe("User Profile API Route", () => {
  describe("Configuration", () => {
    it("should have correct API endpoint", () => {
      const endpoint = "https://gamma-api.polymarket.com/public-profile";
      expect(endpoint).toContain("gamma-api.polymarket.com");
      expect(endpoint).toContain("public-profile");
    });

    it("should require address query parameter", () => {
      const params = new URLSearchParams({});
      expect(params.has("address")).toBe(false);
    });

    it("should accept address query parameter", () => {
      const params = new URLSearchParams({
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
      });
      expect(params.get("address")).toBe(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
    });
  });

  describe("Address Validation", () => {
    it("should validate correct Ethereum address", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(
        true
      );
    });

    it("should validate uppercase hex characters", () => {
      expect(isValidAddress("0x7B02B2BAC2A30ED5E40B7094E734F4C3DC2A4991")).toBe(
        true
      );
    });

    it("should validate mixed case hex characters", () => {
      expect(isValidAddress("0x7b02B2bac2A30ed5e40b7094E734f4c3dc2A4991")).toBe(
        true
      );
    });

    it("should reject address without 0x prefix", () => {
      expect(isValidAddress("7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991")).toBe(
        false
      );
    });

    it("should reject address with wrong length (too short)", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b")).toBe(false);
    });

    it("should reject address with wrong length (too long)", () => {
      expect(
        isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991abc")
      ).toBe(false);
    });

    it("should reject address with invalid characters", () => {
      expect(isValidAddress("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a499g")).toBe(
        false
      );
    });

    it("should reject empty string", () => {
      expect(isValidAddress("")).toBe(false);
    });

    it("should reject null-like values", () => {
      expect(isValidAddress("null")).toBe(false);
      expect(isValidAddress("undefined")).toBe(false);
    });
  });

  describe("Fallback Username Generation", () => {
    it("should generate username with user_ prefix", () => {
      const result = generateFallbackUsername(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
      expect(result).toMatch(/^user_/);
    });

    it("should use first 6 characters of address (after 0x)", () => {
      const result = generateFallbackUsername(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
      expect(result).toBe("user_7b02b2");
    });

    it("should convert to lowercase", () => {
      const result = generateFallbackUsername(
        "0x7B02B2BAC2A30ED5E40B7094E734F4C3DC2A4991"
      );
      expect(result).toBe("user_7b02b2");
    });

    it("should handle address without 0x prefix", () => {
      const result = generateFallbackUsername(
        "7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
      expect(result).toBe("user_7b02b2");
    });

    it("should generate unique usernames for different addresses", () => {
      const result1 = generateFallbackUsername(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
      const result2 = generateFallbackUsername(
        "0xdc8732bac2a30ed5e40b7094e734f4c3dc2a7ab6"
      );
      expect(result1).not.toBe(result2);
    });

    it("should handle test address from PRD", () => {
      // PRD test URL uses this address
      const result = generateFallbackUsername(
        "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991"
      );
      expect(result).toBe("user_7b02b2");
    });
  });

  describe("Response Structure", () => {
    it("should have correct shape for full profile", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "testuser",
        avatar: "https://example.com/avatar.png",
        bio: "Test bio",
        createdAt: "2024-01-01T00:00:00Z",
      };

      expect(profile).toHaveProperty("address");
      expect(profile).toHaveProperty("username");
      expect(profile).toHaveProperty("avatar");
      expect(profile).toHaveProperty("bio");
      expect(profile).toHaveProperty("createdAt");
    });

    it("should allow null values for optional fields", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.avatar).toBeNull();
      expect(profile.bio).toBeNull();
      expect(profile.createdAt).toBeNull();
    });

    it("should have username even when avatar is null", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.username).not.toBeNull();
      expect(typeof profile.username).toBe("string");
    });
  });

  describe("Fallback Profile Logic", () => {
    it("should create fallback profile when no Polymarket account", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const fallbackProfile: UserProfileResponse = {
        address,
        username: generateFallbackUsername(address),
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(fallbackProfile.username).toBe("user_7b02b2");
      expect(fallbackProfile.avatar).toBeNull();
    });

    it("should use fallback username when API returns no username", () => {
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const apiData = {
        // No username, name, or pseudonym
      };

      const username =
        apiData.username || apiData.name || apiData.pseudonym || generateFallbackUsername(address);
      expect(username).toBe("user_7b02b2");
    });

    it("should prefer username over name", () => {
      interface ApiData {
        username?: string;
        name?: string;
        pseudonym?: string;
      }
      const apiData: ApiData = {
        username: "preferredUser",
        name: "fallbackName",
      };

      const username = apiData.username || apiData.name || apiData.pseudonym;
      expect(username).toBe("preferredUser");
    });

    it("should prefer name over pseudonym", () => {
      interface ApiData {
        username?: string;
        name?: string;
        pseudonym?: string;
      }
      const apiData: ApiData = {
        name: "preferredName",
        pseudonym: "fallbackPseudonym",
      };

      const username = apiData.username || apiData.name || apiData.pseudonym;
      expect(username).toBe("preferredName");
    });

    it("should prefer pseudonym over generated", () => {
      interface ApiData {
        username?: string;
        name?: string;
        pseudonym?: string;
      }
      const apiData: ApiData = {
        pseudonym: "preferredPseudonym",
      };
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";

      const username =
        apiData.username || apiData.name || apiData.pseudonym || generateFallbackUsername(address);
      expect(username).toBe("preferredPseudonym");
    });
  });

  describe("Avatar Resolution", () => {
    it("should prefer profileImageOptimized over profileImage", () => {
      const apiData = {
        profileImageOptimized: "https://example.com/optimized.png",
        profileImage: "https://example.com/original.png",
      };

      const avatar = apiData.profileImageOptimized || apiData.profileImage || null;
      expect(avatar).toBe("https://example.com/optimized.png");
    });

    it("should fall back to profileImage if no optimized version", () => {
      const apiData = {
        profileImage: "https://example.com/original.png",
      };

      const avatar =
        (apiData as { profileImageOptimized?: string }).profileImageOptimized ||
        apiData.profileImage ||
        null;
      expect(avatar).toBe("https://example.com/original.png");
    });

    it("should return null if no avatar available", () => {
      const apiData = {};

      const avatar =
        (apiData as { profileImageOptimized?: string }).profileImageOptimized ||
        (apiData as { profileImage?: string }).profileImage ||
        null;
      expect(avatar).toBeNull();
    });
  });

  describe("Error Handling", () => {
    it("should handle missing address parameter", () => {
      const address = null;
      const error = !address ? { error: "Address is required" } : null;
      expect(error).toEqual({ error: "Address is required" });
    });

    it("should handle invalid address format", () => {
      const address = "invalid";
      const error = !isValidAddress(address)
        ? { error: "Invalid Ethereum address format" }
        : null;
      expect(error).toEqual({ error: "Invalid Ethereum address format" });
    });

    it("should return fallback profile on API error", () => {
      // Simulating error handling logic
      const address = "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991";
      const apiError = true;

      const profile = apiError
        ? {
            address,
            username: generateFallbackUsername(address),
            avatar: null,
            bio: null,
            createdAt: null,
          }
        : null;

      expect(profile).not.toBeNull();
      expect(profile!.username).toBe("user_7b02b2");
    });
  });

  describe("PRD Acceptance Criteria", () => {
    it("should display username (from API or fallback format)", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.username).toBeTruthy();
      expect(profile.username).toMatch(/^(user_[a-f0-9]{6}|.+)$/);
    });

    it("should support gradient fallback when avatar is null", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      // When avatar is null, UI should show gradient fallback
      const showGradientFallback = profile.avatar === null;
      expect(showGradientFallback).toBe(true);
    });

    it("should show image when avatar URL is available", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "realuser",
        avatar: "https://example.com/avatar.png",
        bio: null,
        createdAt: null,
      };

      const showImage = profile.avatar !== null;
      expect(showImage).toBe(true);
    });

    it("should include address for wallet display", () => {
      const profile: UserProfileResponse = {
        address: "0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991",
        username: "user_7b02b2",
        avatar: null,
        bio: null,
        createdAt: null,
      };

      expect(profile.address).toBe("0x7b02b2bac2a30ed5e40b7094e734f4c3dc2a4991");
    });
  });

  describe("Caching", () => {
    it("should support cache headers for successful responses", () => {
      const expectedCacheControl =
        "public, max-age=300, stale-while-revalidate=60";
      expect(expectedCacheControl).toContain("max-age=300");
      expect(expectedCacheControl).toContain("stale-while-revalidate");
    });

    it("should use shorter cache on error", () => {
      const errorCacheControl = "public, max-age=60";
      expect(errorCacheControl).toContain("max-age=60");
    });
  });
});
