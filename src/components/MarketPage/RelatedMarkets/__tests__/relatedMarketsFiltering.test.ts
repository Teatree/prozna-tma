/**
 * Tests for RelatedMarkets filtering logic
 * PRD-BUG7: Filter Related Markets (Zero Volume + Ended)
 *
 * Requirements:
 * - Remove markets with 0 volume from Related Markets
 * - Remove ended/closed markets from Related Markets
 * - Sort by volume (highest first)
 * - Limit to 5 markets
 */

import { describe, it, expect } from "vitest";

// Types matching the component's data structures
interface MockMarket {
  id: string;
  volume?: string | number;
  closed?: boolean;
  outcomePrices?: string;
}

interface MockEvent {
  id: string;
  slug?: string;
  title?: string;
  volume?: string | number;
  closed?: boolean;
  endDate?: string;
  icon?: string;
  markets?: MockMarket[];
}

// Helper function that mirrors the filtering logic in RelatedMarkets
function filterRelatedEvents(
  events: MockEvent[],
  currentEventSlug: string
): MockEvent[] {
  return events
    .filter((event) => {
      // Exclude current event
      if (event.slug === currentEventSlug) return false;

      // Get the main market for the event (highest volume)
      const mainMarket = event.markets?.sort(
        (a, b) =>
          parseFloat(String(b.volume || 0)) - parseFloat(String(a.volume || 0))
      )[0];

      // Exclude events without markets
      if (!mainMarket) return false;

      // Exclude closed events or markets
      if (event.closed || mainMarket.closed) return false;

      // Exclude ended events (endDate in the past)
      if (event.endDate) {
        const endDate = new Date(event.endDate);
        if (endDate < new Date()) return false;
      }

      // Exclude events with zero volume
      const volume = parseFloat(
        String(event.volume || mainMarket.volume || 0)
      );
      if (volume <= 0) return false;

      return true;
    })
    .sort(
      (a, b) =>
        parseFloat(String(b.volume || 0)) - parseFloat(String(a.volume || 0))
    )
    .slice(0, 5);
}

describe("RelatedMarkets Filtering Logic", () => {
  describe("Volume Filtering", () => {
    it("should exclude events with zero volume (both event and market)", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 0,
          markets: [{ id: "m1", volume: 0 }],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 5000,
          markets: [{ id: "m2", volume: 5000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should include events where event.volume is 0 but market has volume (fallback)", () => {
      // Per PRD: volume = event.volume || mainMarket.volume
      // If event volume is 0 (falsy), it falls back to market volume
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 0,
          markets: [{ id: "m1", volume: 1000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
    });

    it("should exclude events with $0 market volume when event volume is undefined", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          markets: [{ id: "m1", volume: 0 }],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 5000,
          markets: [{ id: "m2", volume: 5000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should include events with positive volume", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 1000,
          markets: [{ id: "m1", volume: 1000 }],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 500,
          markets: [{ id: "m2", volume: 500 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(2);
    });

    it("should fall back to market volume when event volume is missing", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          markets: [{ id: "m1", volume: 5000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
    });
  });

  describe("Closed/Ended Filtering", () => {
    it("should exclude closed events", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          closed: true,
          volume: 5000,
          markets: [{ id: "m1", volume: 5000 }],
        },
        {
          id: "2",
          slug: "event-2",
          closed: false,
          volume: 3000,
          markets: [{ id: "m2", volume: 3000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should exclude events with closed main market", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 5000,
          markets: [{ id: "m1", volume: 5000, closed: true }],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 3000,
          markets: [{ id: "m2", volume: 3000, closed: false }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should exclude events with endDate in the past", () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);

      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          endDate: pastDate.toISOString(),
          volume: 5000,
          markets: [{ id: "m1", volume: 5000 }],
        },
        {
          id: "2",
          slug: "event-2",
          endDate: futureDate.toISOString(),
          volume: 3000,
          markets: [{ id: "m2", volume: 3000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should include events without endDate", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 5000,
          markets: [{ id: "m1", volume: 5000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
    });
  });

  describe("Sorting", () => {
    it("should sort by volume (highest first)", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 1000,
          markets: [{ id: "m1", volume: 1000 }],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 5000,
          markets: [{ id: "m2", volume: 5000 }],
        },
        {
          id: "3",
          slug: "event-3",
          volume: 3000,
          markets: [{ id: "m3", volume: 3000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(3);
      expect(result[0].id).toBe("2"); // 5000
      expect(result[1].id).toBe("3"); // 3000
      expect(result[2].id).toBe("1"); // 1000
    });
  });

  describe("Limit", () => {
    it("should limit to 5 markets", () => {
      const events: MockEvent[] = Array.from({ length: 10 }, (_, i) => ({
        id: String(i + 1),
        slug: `event-${i + 1}`,
        volume: (10 - i) * 1000, // Descending volume
        markets: [{ id: `m${i + 1}`, volume: (10 - i) * 1000 }],
      }));

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(5);
      expect(result[0].volume).toBe(10000);
      expect(result[4].volume).toBe(6000);
    });
  });

  describe("Current Event Exclusion", () => {
    it("should exclude the current event by slug", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "current-event",
          volume: 10000,
          markets: [{ id: "m1", volume: 10000 }],
        },
        {
          id: "2",
          slug: "other-event",
          volume: 5000,
          markets: [{ id: "m2", volume: 5000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].slug).toBe("other-event");
    });
  });

  describe("Events Without Markets", () => {
    it("should exclude events without markets", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 5000,
          markets: [],
        },
        {
          id: "2",
          slug: "event-2",
          volume: 3000,
          markets: [{ id: "m2", volume: 3000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });

    it("should exclude events with undefined markets", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 5000,
        },
        {
          id: "2",
          slug: "event-2",
          volume: 3000,
          markets: [{ id: "m2", volume: 3000 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
      expect(result[0].id).toBe("2");
    });
  });

  describe("Comprehensive Filtering", () => {
    it("should apply all filters together correctly", () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      const events: MockEvent[] = [
        // Should be excluded: current event
        {
          id: "1",
          slug: "current-event",
          volume: 100000,
          markets: [{ id: "m1", volume: 100000 }],
        },
        // Should be excluded: zero volume
        {
          id: "2",
          slug: "zero-volume",
          volume: 0,
          markets: [{ id: "m2", volume: 0 }],
        },
        // Should be excluded: closed event
        {
          id: "3",
          slug: "closed-event",
          volume: 50000,
          closed: true,
          markets: [{ id: "m3", volume: 50000 }],
        },
        // Should be excluded: ended event
        {
          id: "4",
          slug: "ended-event",
          volume: 40000,
          endDate: pastDate.toISOString(),
          markets: [{ id: "m4", volume: 40000 }],
        },
        // Should be excluded: closed market
        {
          id: "5",
          slug: "closed-market",
          volume: 30000,
          markets: [{ id: "m5", volume: 30000, closed: true }],
        },
        // Should be excluded: no markets
        {
          id: "6",
          slug: "no-markets",
          volume: 25000,
          markets: [],
        },
        // Should be INCLUDED: valid event 1 (highest volume)
        {
          id: "7",
          slug: "valid-event-1",
          volume: 20000,
          endDate: futureDate.toISOString(),
          markets: [{ id: "m7", volume: 20000 }],
        },
        // Should be INCLUDED: valid event 2
        {
          id: "8",
          slug: "valid-event-2",
          volume: 15000,
          markets: [{ id: "m8", volume: 15000 }],
        },
        // Should be INCLUDED: valid event 3
        {
          id: "9",
          slug: "valid-event-3",
          volume: 10000,
          closed: false,
          markets: [{ id: "m9", volume: 10000, closed: false }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");

      // Only valid events should be included
      expect(result.length).toBe(3);
      expect(result.map((e) => e.id)).toEqual(["7", "8", "9"]);

      // Should be sorted by volume (highest first)
      expect(result[0].volume).toBe(20000);
      expect(result[1].volume).toBe(15000);
      expect(result[2].volume).toBe(10000);
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty events array", () => {
      const result = filterRelatedEvents([], "current-event");
      expect(result.length).toBe(0);
    });

    it("should handle all events being filtered out", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 0,
          markets: [{ id: "m1", volume: 0 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(0);
    });

    it("should handle string volume values", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: "5000",
          markets: [{ id: "m1", volume: "5000" }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
    });

    it("should handle very small volume values (edge of zero)", () => {
      const events: MockEvent[] = [
        {
          id: "1",
          slug: "event-1",
          volume: 0.001,
          markets: [{ id: "m1", volume: 0.001 }],
        },
      ];

      const result = filterRelatedEvents(events, "current-event");
      expect(result.length).toBe(1);
    });
  });
});

describe("Acceptance Criteria Verification", () => {
  it("AC: ALL shown markets have volume > $0", () => {
    const events: MockEvent[] = [
      { id: "1", slug: "e1", volume: 0, markets: [{ id: "m1", volume: 0 }] },
      { id: "2", slug: "e2", volume: 1000, markets: [{ id: "m2", volume: 1000 }] },
      { id: "3", slug: "e3", volume: 500, markets: [{ id: "m3", volume: 500 }] },
    ];

    const result = filterRelatedEvents(events, "current");
    result.forEach((event) => {
      const volume = parseFloat(String(event.volume || 0));
      expect(volume).toBeGreaterThan(0);
    });
  });

  it("AC: No ended/closed markets shown", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);

    const events: MockEvent[] = [
      { id: "1", slug: "e1", closed: true, volume: 5000, markets: [{ id: "m1", volume: 5000 }] },
      { id: "2", slug: "e2", endDate: pastDate.toISOString(), volume: 4000, markets: [{ id: "m2", volume: 4000 }] },
      { id: "3", slug: "e3", volume: 3000, markets: [{ id: "m3", volume: 3000, closed: true }] },
      { id: "4", slug: "e4", volume: 2000, markets: [{ id: "m4", volume: 2000 }] },
    ];

    const result = filterRelatedEvents(events, "current");
    expect(result.length).toBe(1);
    expect(result[0].id).toBe("4");
    expect(result[0].closed).toBeFalsy();
  });

  it("AC: Sorted by volume (highest first)", () => {
    const events: MockEvent[] = [
      { id: "1", slug: "e1", volume: 1000, markets: [{ id: "m1", volume: 1000 }] },
      { id: "2", slug: "e2", volume: 3000, markets: [{ id: "m2", volume: 3000 }] },
      { id: "3", slug: "e3", volume: 2000, markets: [{ id: "m3", volume: 2000 }] },
    ];

    const result = filterRelatedEvents(events, "current");
    expect(result[0].volume).toBe(3000);
    expect(result[1].volume).toBe(2000);
    expect(result[2].volume).toBe(1000);
  });
});
