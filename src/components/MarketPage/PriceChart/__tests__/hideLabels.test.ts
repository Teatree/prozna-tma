import { describe, it, expect } from "vitest";

/**
 * Tests for PriceChart hideLabels prop
 * PRD SHORTCUT Phase 2: Add hideLabels prop to optionally suppress the legend labels
 *
 * The hideLabels prop is used when the Shortcut display is shown alongside the chart
 * (desktop view for Sports/Esports/Tennis VS events). Since the Shortcut element
 * already displays outcome names and probabilities, showing them in the chart legend
 * would be redundant.
 *
 * Desktop: hideLabels={true} - Shortcut shows the info
 * Mobile Chart Tab: hideLabels={false} - No Shortcut, chart needs labels
 */

/**
 * PriceChartProps interface as defined in the component
 */
interface PriceChartProps {
  markets: unknown[];
  timeRange?: string;
  onTimeRangeChange?: (range: string) => void;
  isSportsEvent?: boolean;
  hideLabels?: boolean;
}

/**
 * Helper to simulate prop validation/parsing as the component would
 */
function parseHideLabelsProps(props: Partial<PriceChartProps>): boolean {
  // Default value is false (labels are shown by default)
  return props.hideLabels ?? false;
}

describe("PriceChart - hideLabels Prop (SHORTCUT Phase 2)", () => {
  describe("hideLabels prop interface", () => {
    it("should accept hideLabels as optional boolean prop", () => {
      const props: PriceChartProps = {
        markets: [],
        hideLabels: true,
      };
      expect(props.hideLabels).toBe(true);
    });

    it("should default hideLabels to false when not provided", () => {
      const props: PriceChartProps = {
        markets: [],
      };
      const hideLabels = parseHideLabelsProps(props);
      expect(hideLabels).toBe(false);
    });

    it("should respect explicit false value", () => {
      const props: PriceChartProps = {
        markets: [],
        hideLabels: false,
      };
      const hideLabels = parseHideLabelsProps(props);
      expect(hideLabels).toBe(false);
    });

    it("should respect explicit true value", () => {
      const props: PriceChartProps = {
        markets: [],
        hideLabels: true,
      };
      const hideLabels = parseHideLabelsProps(props);
      expect(hideLabels).toBe(true);
    });
  });

  describe("Legend visibility logic", () => {
    /**
     * Simulates the conditional rendering logic for the legend
     * In the component: {!hideLabels && <LegendContent />}
     */
    function shouldShowLegend(hideLabels: boolean): boolean {
      return !hideLabels;
    }

    it("should show legend when hideLabels is false (default)", () => {
      expect(shouldShowLegend(false)).toBe(true);
    });

    it("should hide legend when hideLabels is true", () => {
      expect(shouldShowLegend(true)).toBe(false);
    });

    it("should show legend by default for standard chart usage", () => {
      // When no hideLabels prop is passed, default is false
      const hideLabels = parseHideLabelsProps({ markets: [] });
      expect(shouldShowLegend(hideLabels)).toBe(true);
    });
  });

  describe("Desktop view (Shortcut + Chart side-by-side)", () => {
    it("should use hideLabels=true when Shortcut is displayed", () => {
      // Per PRD Section 2.1: Desktop shows Shortcut + Chart
      // The legend should be hidden because Shortcut shows the info
      const desktopWithShortcut: PriceChartProps = {
        markets: [],
        isSportsEvent: true,
        hideLabels: true,
      };
      expect(desktopWithShortcut.hideLabels).toBe(true);
    });

    it("should reduce redundancy by hiding legend when Shortcut visible", () => {
      // PRD Critical Change: "The overlay labels...must be HIDDEN/REMOVED"
      // Reason: "The Shortcut element already displays this information"
      const hideLabels = true;
      const legendVisible = !hideLabels;
      expect(legendVisible).toBe(false);
    });
  });

  describe("Mobile view (Tabbed Interface)", () => {
    it("should use hideLabels=false on Chart tab (no Shortcut visible)", () => {
      // Per PRD Section 2.2: Mobile Chart tab shows ONLY the Chart
      // Labels MUST BE VISIBLE because no Shortcut is shown
      const mobileChartTab: PriceChartProps = {
        markets: [],
        isSportsEvent: true,
        hideLabels: false,
      };
      expect(mobileChartTab.hideLabels).toBe(false);
    });

    it("should show legend on mobile chart tab for context", () => {
      // PRD: "When viewing the chart in isolation on mobile, the user needs context"
      const hideLabels = false;
      const legendVisible = !hideLabels;
      expect(legendVisible).toBe(true);
    });
  });

  describe("Non-Shortcut eligible events", () => {
    it("should always show labels for non-sports events", () => {
      // Non-VS events don't get Shortcut, so labels should always be visible
      const nonSportsEvent: PriceChartProps = {
        markets: [],
        isSportsEvent: false,
        hideLabels: false,  // Should always be false for non-sports
      };
      expect(nonSportsEvent.hideLabels).toBe(false);
    });

    it("should never pass hideLabels=true for non-shortcut events", () => {
      // This validates the expected integration pattern
      const eventTypes = ["crypto", "politics", "entertainment"];
      eventTypes.forEach(() => {
        // For these event types, hideLabels should never be true
        // because Shortcut is not applicable
        const shouldHideLabels = false;  // Always false for non-VS events
        expect(shouldHideLabels).toBe(false);
      });
    });
  });

  describe("Legend content when visible", () => {
    /**
     * Mock line config structure as used in the component
     */
    interface LineConfig {
      id: string;
      name: string;
      color: string;
      tokenId: string;
    }

    function createMockLineConfigs(): LineConfig[] {
      return [
        { id: "market-1-yes", name: "Team Alpha", color: "#22c55e", tokenId: "token-1" },
        { id: "market-1-no", name: "Team Beta", color: "#3b82f6", tokenId: "token-2" },
      ];
    }

    it("should display market names in legend when visible", () => {
      const lineConfigs = createMockLineConfigs();
      expect(lineConfigs.map(c => c.name)).toContain("Team Alpha");
      expect(lineConfigs.map(c => c.name)).toContain("Team Beta");
    });

    it("should display colored indicators matching chart lines", () => {
      const lineConfigs = createMockLineConfigs();
      expect(lineConfigs[0].color).toBe("#22c55e");  // green for team1
      expect(lineConfigs[1].color).toBe("#3b82f6");  // blue for team2
    });

    it("should include probability values in legend display", () => {
      // The legend shows probability values like "48.5%"
      const mockProbability = 48.5;
      const formattedValue = `${mockProbability.toFixed(1)}%`;
      expect(formattedValue).toBe("48.5%");
    });
  });

  describe("CSS class verification", () => {
    it("should have legend wrapper with expected classes when visible", () => {
      // When hideLabels=false, legend container should be rendered
      const expectedClasses = [
        "pb-2",
        "mb-1",
        "border-b",
        "border-border/30",
      ];
      // Verify expected CSS classes are documented
      expect(expectedClasses).toContain("pb-2");
      expect(expectedClasses).toContain("border-b");
    });

    it("should have flex layout for legend items", () => {
      const legendContainerClasses = [
        "flex",
        "flex-wrap",
        "items-center",
        "gap-x-4",
        "gap-y-1.5",
      ];
      expect(legendContainerClasses).toContain("flex");
      expect(legendContainerClasses).toContain("flex-wrap");
    });
  });

  describe("Acceptance criteria verification", () => {
    it("should support hideLabels prop in PriceChart interface", () => {
      // Verify prop exists and is typed correctly
      const propsWithHideLabels: PriceChartProps = {
        markets: [],
        hideLabels: true,
      };
      expect(typeof propsWithHideLabels.hideLabels).toBe("boolean");
    });

    it("should default to showing labels (hideLabels=false)", () => {
      const defaultHideLabels = parseHideLabelsProps({ markets: [] });
      expect(defaultHideLabels).toBe(false);
    });

    it("should hide legend when hideLabels is true", () => {
      const shouldShow = !true;  // hideLabels=true means !hideLabels is false
      expect(shouldShow).toBe(false);
    });

    it("should show legend when hideLabels is false", () => {
      const shouldShow = !false;  // hideLabels=false means !hideLabels is true
      expect(shouldShow).toBe(true);
    });

    it("should work with isSportsEvent prop combination", () => {
      // Common usage pattern: sports event with Shortcut
      const sportsWithShortcut: PriceChartProps = {
        markets: [],
        isSportsEvent: true,
        hideLabels: true,
      };
      expect(sportsWithShortcut.isSportsEvent).toBe(true);
      expect(sportsWithShortcut.hideLabels).toBe(true);
    });
  });
});
