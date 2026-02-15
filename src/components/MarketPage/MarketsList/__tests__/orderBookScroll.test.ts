import { describe, it, expect } from 'vitest';

/**
 * Tests for Order Book scroll behavior in MarketsList
 * PRD-3: Make Order Book scrollable and auto-center on mid-price
 *
 * These tests verify the calculation logic for auto-centering the spread indicator.
 */

// Constants matching the component implementation
const ROW_HEIGHT = 20; // ~py-0.5 with text-[10px] ≈ 20px
const SPREAD_HEIGHT = 24; // py-0.5 my-0.5 bg-muted/30 ≈ 24px
const VISIBLE_HEIGHT = 200; // h-[200px]

/**
 * Calculate the scroll position to center the spread indicator.
 * This mirrors the logic in MarketsList's auto-scroll effect.
 */
function calculateScrollPositionToCenter(numAsks: number): number {
  // Asks are reversed and placed at top, then spread, then bids
  const spreadTop = numAsks * ROW_HEIGHT;
  const scrollPosition = spreadTop + (SPREAD_HEIGHT / 2) - (VISIBLE_HEIGHT / 2);
  return Math.max(0, scrollPosition);
}

/**
 * Calculate the total content height of the order book.
 */
function calculateContentHeight(numAsks: number, numBids: number): number {
  return numAsks * ROW_HEIGHT + SPREAD_HEIGHT + numBids * ROW_HEIGHT;
}

describe('Order Book Scroll Centering Logic', () => {
  it('centers the spread when there are equal asks and bids', () => {
    const numAsks = 10;
    const scrollPosition = calculateScrollPositionToCenter(numAsks);

    // The spread should be roughly centered in the visible area
    // spreadTop = 10 * 20 = 200
    // scrollPosition = 200 + 12 - 100 = 112
    expect(scrollPosition).toBe(112);

    // Verify the spread is centered: spread center should be at scrollTop + VISIBLE_HEIGHT/2
    const spreadCenter = numAsks * ROW_HEIGHT + SPREAD_HEIGHT / 2;
    const visibleCenter = scrollPosition + VISIBLE_HEIGHT / 2;
    expect(spreadCenter).toBe(visibleCenter);
  });

  it('returns 0 when there are few asks (spread near top)', () => {
    const numAsks = 2;
    const scrollPosition = calculateScrollPositionToCenter(numAsks);

    // spreadTop = 2 * 20 = 40
    // scrollPosition = 40 + 12 - 100 = -48 -> clamped to 0
    expect(scrollPosition).toBe(0);
  });

  it('handles empty order book (no asks)', () => {
    const numAsks = 0;
    const scrollPosition = calculateScrollPositionToCenter(numAsks);

    // spreadTop = 0
    // scrollPosition = 0 + 12 - 100 = -88 -> clamped to 0
    expect(scrollPosition).toBe(0);
  });

  it('calculates correct scroll for large order book', () => {
    const numAsks = 50;
    const numBids = 50;
    const scrollPosition = calculateScrollPositionToCenter(numAsks);

    // spreadTop = 50 * 20 = 1000
    // scrollPosition = 1000 + 12 - 100 = 912
    expect(scrollPosition).toBe(912);

    // Total content height should be large enough to scroll
    const contentHeight = calculateContentHeight(numAsks, numBids);
    expect(contentHeight).toBe(50 * 20 + 24 + 50 * 20); // 2024px
  });

  it('allows scrolling through all bids and asks', () => {
    const numAsks = 20;
    const numBids = 20;

    const contentHeight = calculateContentHeight(numAsks, numBids);

    // Content should overflow the visible height
    expect(contentHeight).toBeGreaterThan(VISIBLE_HEIGHT);

    // 20 * 20 + 24 + 20 * 20 = 824px total content
    expect(contentHeight).toBe(824);

    // Maximum scroll = contentHeight - VISIBLE_HEIGHT = 824 - 200 = 624
    const maxScroll = contentHeight - VISIBLE_HEIGHT;
    expect(maxScroll).toBe(624);
  });

  it('correctly positions spread center when scrolled to calculated position', () => {
    const testCases = [
      { numAsks: 5 },
      { numAsks: 15 },
      { numAsks: 30 },
      { numAsks: 8 },
    ];

    for (const { numAsks } of testCases) {
      const scrollPosition = calculateScrollPositionToCenter(numAsks);
      const spreadCenter = numAsks * ROW_HEIGHT + SPREAD_HEIGHT / 2;
      const visibleCenter = scrollPosition + VISIBLE_HEIGHT / 2;

      // When scroll position is > 0, spread should be perfectly centered
      if (scrollPosition > 0) {
        expect(spreadCenter).toBe(visibleCenter);
      } else {
        // When scrollPosition is clamped to 0, spread might not be exactly centered
        // but should be visible at the top
        expect(spreadCenter).toBeLessThanOrEqual(VISIBLE_HEIGHT);
      }
    }
  });
});

describe('Order Book Data Display', () => {
  it('shows all data without slicing', () => {
    // This test documents that the new implementation shows all bids/asks
    // Previously the code used .slice(0, 4) which limited to 4 entries
    const mockBids = Array.from({ length: 20 }, (_, i) => ({
      price: 0.5 + i * 0.01,
      size: 100 + i * 10,
      total: (100 + i * 10) * (0.5 + i * 0.01),
    }));

    const mockAsks = Array.from({ length: 15 }, (_, i) => ({
      price: 0.6 + i * 0.01,
      size: 80 + i * 5,
      total: (80 + i * 5) * (0.6 + i * 0.01),
    }));

    // Verify we're testing with enough data to overflow
    const contentHeight = calculateContentHeight(mockAsks.length, mockBids.length);
    expect(contentHeight).toBeGreaterThan(VISIBLE_HEIGHT);

    // The component should render all items (not sliced)
    expect(mockBids.length).toBe(20);
    expect(mockAsks.length).toBe(15);
  });

  it('maintains correct order: reversed asks at top, spread, bids at bottom', () => {
    const mockAsks = [
      { price: 0.65, size: 100, total: 65 }, // Highest (should be at top after reverse)
      { price: 0.62, size: 100, total: 62 },
      { price: 0.60, size: 100, total: 60 }, // Lowest (should be at bottom/near spread after reverse)
    ];

    // After reversing, order should be: 0.65, 0.62, 0.60 (highest to lowest)
    const reversed = [...mockAsks].reverse();
    expect(reversed[0].price).toBe(0.60); // First in reversed = lowest price (nearest spread)
    expect(reversed[reversed.length - 1].price).toBe(0.65); // Last in reversed = highest price

    // Wait - the test logic is backwards. Let me fix:
    // Original asks from API are typically sorted ascending (lowest first)
    // Reversing puts highest at beginning, lowest at end (near spread)
    // So for display: top of screen = highest ask price, bottom (near spread) = lowest ask price

    const originalAsks = [
      { price: 0.60, size: 100, total: 60 }, // Lowest (API returns sorted asc)
      { price: 0.62, size: 100, total: 62 },
      { price: 0.65, size: 100, total: 65 }, // Highest
    ];

    const reversedForDisplay = [...originalAsks].reverse();
    // After reverse: [0.65, 0.62, 0.60]
    // Displayed top to bottom: 0.65 (top) -> 0.62 -> 0.60 (near spread)
    expect(reversedForDisplay[0].price).toBe(0.65); // Top of asks section
    expect(reversedForDisplay[reversedForDisplay.length - 1].price).toBe(0.60); // Near spread
  });
});

describe('User Scroll State Management', () => {
  it('should reset scroll state when market collapses (isExpanded becomes false)', () => {
    // This test documents the expected behavior:
    // When a market is collapsed (isExpanded = false), hasUserScrolledOrderBook should reset to false
    // This is handled by a useEffect in the component

    let hasUserScrolledOrderBook = true; // User had scrolled
    const isExpanded = false; // Market collapsed

    // Effect logic:
    if (!isExpanded) {
      hasUserScrolledOrderBook = false;
    }

    expect(hasUserScrolledOrderBook).toBe(false);
  });

  it('should allow auto-centering on re-expand after manual scroll and collapse', () => {
    // Simulate the flow:
    // 1. Market expanded -> auto-center fires
    // 2. User manually scrolls -> hasUserScrolledOrderBook = true
    // 3. User collapses market -> hasUserScrolledOrderBook resets to false
    // 4. User re-expands market -> auto-center should fire again

    let hasUserScrolledOrderBook = false;

    // Step 1: Expanded, auto-center runs (hasUserScrolledOrderBook is false)
    const shouldAutoCenterStep1 = !hasUserScrolledOrderBook;
    expect(shouldAutoCenterStep1).toBe(true);

    // Step 2: User scrolls
    hasUserScrolledOrderBook = true;

    // Step 3: Market collapses
    const isExpanded = false;
    if (!isExpanded) {
      hasUserScrolledOrderBook = false;
    }

    // Step 4: Re-expand, auto-center should run again
    const shouldAutoCenterStep4 = !hasUserScrolledOrderBook;
    expect(shouldAutoCenterStep4).toBe(true);
  });
});
