import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests for batch-prices API route.
 * Validates request validation, CLOB API proxying, and response normalization.
 */

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Import the route handler after mocking
import { POST } from "../route";
import { NextRequest } from "next/server";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/polymarket/batch-prices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("batch-prices API route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("validation", () => {
    it("rejects missing tokenIds", async () => {
      const res = await POST(makeRequest({}));
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("non-empty array");
    });

    it("rejects empty tokenIds array", async () => {
      const res = await POST(makeRequest({ tokenIds: [] }));
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("non-empty array");
    });

    it("rejects non-array tokenIds", async () => {
      const res = await POST(makeRequest({ tokenIds: "not-an-array" }));
      expect(res.status).toBe(400);
    });

    it("rejects more than 500 tokens", async () => {
      const tokenIds = Array.from({ length: 501 }, (_, i) => `token-${i}`);
      const res = await POST(makeRequest({ tokenIds }));
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("500");
    });
  });

  describe("CLOB API proxying", () => {
    it("sends correct request to CLOB /prices endpoint", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "token-a": { BUY: "0.51", SELL: "0.53" },
          "token-b": { BUY: "0.72", SELL: "0.74" },
        }),
      });

      await POST(makeRequest({ tokenIds: ["token-a", "token-b"] }));

      expect(mockFetch).toHaveBeenCalledOnce();
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toBe("https://clob.polymarket.com/prices");
      expect(options.method).toBe("POST");

      const body = JSON.parse(options.body);
      // Should have 4 entries: 2 tokens × (BUY + SELL)
      expect(body).toHaveLength(4);
      expect(body).toContainEqual({ token_id: "token-a", side: "BUY" });
      expect(body).toContainEqual({ token_id: "token-a", side: "SELL" });
      expect(body).toContainEqual({ token_id: "token-b", side: "BUY" });
      expect(body).toContainEqual({ token_id: "token-b", side: "SELL" });
    });

    it("returns normalized prices from CLOB response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "token-a": { BUY: "0.51", SELL: "0.53" },
        }),
      });

      const res = await POST(makeRequest({ tokenIds: ["token-a"] }));
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data["token-a"]).toEqual({ buy: "0.51", sell: "0.53" });
    });

    it("skips tokens not in CLOB response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "token-a": { BUY: "0.51", SELL: "0.53" },
          // token-b missing from response
        }),
      });

      const res = await POST(makeRequest({ tokenIds: ["token-a", "token-b"] }));
      const data = await res.json();
      expect(data["token-a"]).toBeDefined();
      expect(data["token-b"]).toBeUndefined();
    });

    it("handles CLOB API error with 502", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => "Internal Server Error",
      });

      const res = await POST(makeRequest({ tokenIds: ["token-a"] }));
      expect(res.status).toBe(502);
    });

    it("handles fetch exception with 500", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const res = await POST(makeRequest({ tokenIds: ["token-a"] }));
      expect(res.status).toBe(500);
    });
  });

  describe("response normalization", () => {
    it("defaults missing BUY/SELL to '0'", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "token-a": { BUY: "0.51" }, // Missing SELL
        }),
      });

      const res = await POST(makeRequest({ tokenIds: ["token-a"] }));
      const data = await res.json();
      expect(data["token-a"].buy).toBe("0.51");
      expect(data["token-a"].sell).toBe("0");
    });
  });
});
