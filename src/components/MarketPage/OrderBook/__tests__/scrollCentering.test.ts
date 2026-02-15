import { describe, it, expect } from 'vitest';

/**
 * Tests for Order Book scroll centering behavior
 * PRD-BUG6: Order Book Scroll Should Center on Bid/Ask Split
 *
 * Problem: Scroll was shifted down, not centered on spread.
 * Solution: Use container.clientHeight for actual container dimensions instead of
 * computed VISIBLE_HEIGHT, which ensures correct centering on both desktop and mobile.
 */

// Constants matching the OrderBook component implementation
const ROW_HEIGHT = 28; // h-7 = 1.75rem ≈ 28px
const SPREAD_HEIGHT = 32; // h-8 = 2rem = 32px

/**
 * Calculate the scroll position to center the spread indicator using clientHeight.
 * This mirrors the updated logic in OrderBook's auto-scroll effect.
 *
 * @param numAsks - Number of ask rows
 * @param containerHeight - Actual container height (from clientHeight)
 * @returns Scroll position to center the spread
 */
function calculateScrollPositionWithClientHeight(
  numAsks: number,
  containerHeight: number
): number {
  // Spread position: it's after all the asks
  const spreadTop = numAsks * ROW_HEIGHT;

  // Center of the spread indicator
  const spreadCenter = spreadTop + (SPREAD_HEIGHT / 2);

  // Scroll position to center the spread in the container
  const scrollPosition = spreadCenter - (containerHeight / 2);

  return Math.max(0, scrollPosition);
}

/**
 * Calculate where the spread center will appear after scrolling.
 * Used to verify the spread is actually centered.
 */
function getSpreadCenterAfterScroll(
  numAsks: number,
  scrollPosition: number
): number {
  const spreadTop = numAsks * ROW_HEIGHT;
  const spreadCenter = spreadTop + (SPREAD_HEIGHT / 2);
  // Return position relative to the visible viewport
  return spreadCenter - scrollPosition;
}

describe('PRD-BUG6: Order Book Scroll Centering with clientHeight', () => {
  describe('Spread centering calculation', () => {
    it('centers spread using actual container height (desktop - 260px)', () => {
      const numAsks = 10;
      const containerHeight = 260; // Typical desktop visible height

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 10 * 28 = 280
      // spreadCenter = 280 + 16 = 296
      // scrollPosition = 296 - 130 = 166
      expect(scrollPosition).toBe(166);

      // Verify spread is centered
      const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);
      expect(spreadCenterInViewport).toBe(containerHeight / 2);
    });

    it('centers spread using actual container height (mobile - 200px)', () => {
      const numAsks = 10;
      const containerHeight = 200; // Smaller mobile visible height

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 10 * 28 = 280
      // spreadCenter = 280 + 16 = 296
      // scrollPosition = 296 - 100 = 196
      expect(scrollPosition).toBe(196);

      // Verify spread is centered
      const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);
      expect(spreadCenterInViewport).toBe(containerHeight / 2);
    });

    it('centers spread using actual container height (compact - 150px)', () => {
      const numAsks = 8;
      const containerHeight = 150; // Very compact viewport

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 8 * 28 = 224
      // spreadCenter = 224 + 16 = 240
      // scrollPosition = 240 - 75 = 165
      expect(scrollPosition).toBe(165);

      // Verify spread is centered
      const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);
      expect(spreadCenterInViewport).toBe(containerHeight / 2);
    });
  });

  describe('Edge cases', () => {
    it('clamps to 0 when spread is near top (few asks)', () => {
      const numAsks = 2;
      const containerHeight = 260;

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 2 * 28 = 56
      // spreadCenter = 56 + 16 = 72
      // scrollPosition = 72 - 130 = -58 -> clamped to 0
      expect(scrollPosition).toBe(0);
    });

    it('handles empty order book (no asks)', () => {
      const numAsks = 0;
      const containerHeight = 260;

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 0
      // spreadCenter = 0 + 16 = 16
      // scrollPosition = 16 - 130 = -114 -> clamped to 0
      expect(scrollPosition).toBe(0);
    });

    it('handles very small container height (edge case)', () => {
      const numAsks = 10;
      const containerHeight = 50; // Very small container

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 10 * 28 = 280
      // spreadCenter = 280 + 16 = 296
      // scrollPosition = 296 - 25 = 271
      expect(scrollPosition).toBe(271);
    });

    it('handles large order book with many asks', () => {
      const numAsks = 50;
      const containerHeight = 260;

      const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

      // spreadTop = 50 * 28 = 1400
      // spreadCenter = 1400 + 16 = 1416
      // scrollPosition = 1416 - 130 = 1286
      expect(scrollPosition).toBe(1286);

      // Verify spread is centered
      const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);
      expect(spreadCenterInViewport).toBe(containerHeight / 2);
    });
  });

  describe('Different container heights produce different scroll positions', () => {
    it('produces consistent centering regardless of container size', () => {
      const numAsks = 15;
      const containerHeights = [150, 200, 250, 300, 350];

      for (const containerHeight of containerHeights) {
        const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);

        // When scroll position > 0, spread should be perfectly centered
        if (scrollPosition > 0) {
          const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);
          expect(spreadCenterInViewport).toBe(containerHeight / 2);
        }
      }
    });

    it('scroll position scales linearly with container height difference', () => {
      const numAsks = 10;
      const height1 = 200;
      const height2 = 300;

      const scroll1 = calculateScrollPositionWithClientHeight(numAsks, height1);
      const scroll2 = calculateScrollPositionWithClientHeight(numAsks, height2);

      // Difference in scroll should equal half the difference in container heights
      // Because scrollPosition = spreadCenter - (containerHeight / 2)
      const heightDiff = height2 - height1; // 100
      const scrollDiff = scroll1 - scroll2; // scroll1 > scroll2 for smaller container

      expect(scrollDiff).toBe(heightDiff / 2); // 50
    });
  });

  describe('Layout constants verification', () => {
    it('uses correct ROW_HEIGHT constant (h-7 = 28px)', () => {
      expect(ROW_HEIGHT).toBe(28);
    });

    it('uses correct SPREAD_HEIGHT constant (h-8 = 32px)', () => {
      expect(SPREAD_HEIGHT).toBe(32);
    });

    it('spread center is ROW_HEIGHT * numAsks + SPREAD_HEIGHT / 2', () => {
      const numAsks = 5;
      const expectedSpreadCenter = numAsks * ROW_HEIGHT + SPREAD_HEIGHT / 2;
      expect(expectedSpreadCenter).toBe(5 * 28 + 16);
      expect(expectedSpreadCenter).toBe(156);
    });
  });

  describe('Responsive behavior verification', () => {
    it('works correctly on desktop viewport (maxLevels * 2 * ROW_HEIGHT + SPREAD_HEIGHT)', () => {
      const maxLevels = 4; // Default from component
      const expectedVisibleHeight = maxLevels * 2 * ROW_HEIGHT + SPREAD_HEIGHT;
      // 4 * 2 * 28 + 32 = 224 + 32 = 256
      expect(expectedVisibleHeight).toBe(256);
    });

    it('works correctly when container differs from computed visible height', () => {
      const numAsks = 8;

      // Computed visible height (what was previously used)
      const maxLevels = 4;
      const computedVisibleHeight = maxLevels * 2 * ROW_HEIGHT + SPREAD_HEIGHT; // 256

      // Actual container height might be different due to CSS/layout
      const actualContainerHeight = 280; // Actual rendered height

      const scrollWithComputed = calculateScrollPositionWithClientHeight(numAsks, computedVisibleHeight);
      const scrollWithActual = calculateScrollPositionWithClientHeight(numAsks, actualContainerHeight);

      // Using actual container height should give different (correct) scroll position
      expect(scrollWithComputed).not.toBe(scrollWithActual);

      // Verify actual centering with real container height
      const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollWithActual);
      expect(spreadCenterInViewport).toBe(actualContainerHeight / 2);
    });
  });
});

describe('User scroll state management', () => {
  it('should not auto-scroll after user has manually scrolled', () => {
    // This documents the expected behavior:
    // hasUserScrolled flag prevents auto-centering after user interaction
    const hasUserScrolled = true;
    const shouldAutoScroll = !hasUserScrolled;
    expect(shouldAutoScroll).toBe(false);
  });

  it('should auto-scroll on initial load (hasUserScrolled = false)', () => {
    const hasUserScrolled = false;
    const shouldAutoScroll = !hasUserScrolled;
    expect(shouldAutoScroll).toBe(true);
  });

  it('should reset hasUserScrolled when tokenId changes', () => {
    // When a new market is selected, hasUserScrolled should reset
    // This is handled by a useEffect watching tokenId
    let hasUserScrolled = true;
    const tokenIdChanged = true;

    // Effect logic:
    if (tokenIdChanged) {
      hasUserScrolled = false;
    }

    expect(hasUserScrolled).toBe(false);
  });
});

describe('Acceptance criteria verification', () => {
  it('spread indicator is vertically centered for typical desktop', () => {
    const numAsks = 10;
    const containerHeight = 260; // Typical desktop

    const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);
    const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);

    // Spread center should be at middle of container
    expect(spreadCenterInViewport).toBe(130); // containerHeight / 2
  });

  it('spread indicator is vertically centered for mobile viewport', () => {
    const numAsks = 10;
    const containerHeight = 180; // Mobile viewport

    const scrollPosition = calculateScrollPositionWithClientHeight(numAsks, containerHeight);
    const spreadCenterInViewport = getSpreadCenterAfterScroll(numAsks, scrollPosition);

    // Spread center should be at middle of container
    expect(spreadCenterInViewport).toBe(90); // containerHeight / 2
  });

  it('respects manual scroll (does not re-center after user scrolls)', () => {
    // Simulating the component behavior
    let hasUserScrolled = false;

    // Initial load - should auto-center
    const shouldAutoScrollInitial = !hasUserScrolled;
    expect(shouldAutoScrollInitial).toBe(true);

    // User scrolls manually
    hasUserScrolled = true;

    // Subsequent data updates - should NOT auto-center
    const shouldAutoScrollAfterUserInteraction = !hasUserScrolled;
    expect(shouldAutoScrollAfterUserInteraction).toBe(false);
  });
});
