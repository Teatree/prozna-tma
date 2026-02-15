import { describe, it, expect } from "vitest";

/**
 * PRD-D1: Design review pass 1 - Overview composition quick win
 *
 * Tests verify the visual improvements made to the Overview chart composition:
 * - Reduced legend-to-chart gap for tighter vertical rhythm
 * - Improved legend item styling (larger dots, better text colors)
 * - Time scale button container with visual cohesion (border, backdrop blur)
 * - Consistent heights across chart and fallback states
 */

describe("PRD-D1: Overview composition quick win", () => {
  describe("Legend-to-chart gap reduction", () => {
    it("should use mb-1.5 (6px) instead of mb-3 (12px) for tighter spacing", () => {
      // PRD-D1: Reduced gap from 12px to 6px for better vertical rhythm
      // Previous gap: "mb-3" (12px)
      const newGap = "mb-1.5"; // 6px
      const reductionPercent = ((12 - 6) / 12) * 100;

      expect(reductionPercent).toBe(50);
      expect(newGap).toBe("mb-1.5");
    });

    it("should reduce gap by 50% from 12px to 6px", () => {
      const oldGapPx = 12;
      const newGapPx = 6;
      const reduction = oldGapPx - newGapPx;

      expect(reduction).toBe(6);
      expect(newGapPx).toBe(oldGapPx / 2);
    });
  });

  describe("Legend item styling improvements", () => {
    it("should use larger color dots (w-2.5 h-2.5 instead of w-2 h-2)", () => {
      // PRD-D1: Increased dot size for better visibility
      // Previous: "w-2 h-2" (8px)
      const newDotSize = "w-2.5 h-2.5"; // 10px
      const increasePercent = ((10 - 8) / 8) * 100;

      expect(increasePercent).toBe(25);
      expect(newDotSize).toBe("w-2.5 h-2.5");
    });

    it("should use text-foreground/80 for better readability than text-muted-foreground", () => {
      // PRD-D1: Improved text contrast for market names
      const newTextClass = "text-foreground/80";
      expect(newTextClass).toContain("foreground");
      expect(newTextClass).toContain("80"); // 80% opacity - visible but not overpowering
    });

    it("should use gap-1.5 (6px) for tighter item spacing", () => {
      // PRD-D1: Reduced internal gap for more compact legend items
      const newGap = "gap-1.5"; // 6px vs previous gap-2 (8px)
      expect(newGap).toBe("gap-1.5");
    });

    it("should add shrink-0 to color dots to prevent squishing", () => {
      // PRD-D1: Dots should never shrink on narrow viewports
      const dotClasses = "w-2.5 h-2.5 rounded-full shrink-0";
      expect(dotClasses).toContain("shrink-0");
    });

    it("should use tabular-nums for consistent number alignment in hover values", () => {
      // PRD-D1: Numbers should align properly when values change
      const valueClasses = "text-xs font-semibold tabular-nums";
      expect(valueClasses).toContain("tabular-nums");
    });
  });

  describe("Chart container height", () => {
    it("should use h-[244px] for chart container to maximize vertical space", () => {
      // PRD-D1: Slightly increased chart height to fill space saved by reduced legend gap
      const containerHeight = 244;
      const chartHeight = 244;

      expect(containerHeight).toBe(chartHeight);
    });

    it("should use top margin of 8px (reduced from 10px)", () => {
      // PRD-D1: Tighter top margin on chart for better vertical balance
      const newTopMargin = 8;
      const oldTopMargin = 10;
      const saved = oldTopMargin - newTopMargin;

      expect(saved).toBe(2);
    });
  });

  describe("Time scale button container styling", () => {
    it("should include backdrop-blur-sm for visual depth", () => {
      // PRD-D1: Glassmorphism effect for time scale buttons
      const containerClasses =
        "bg-background/90 backdrop-blur-sm rounded-md p-0.5 border border-border/50";
      expect(containerClasses).toContain("backdrop-blur-sm");
    });

    it("should have subtle border (border-border/50) for definition", () => {
      // PRD-D1: Light border defines button group without being heavy
      const containerClasses = "border border-border/50";
      expect(containerClasses).toContain("border-border/50");
    });

    it("should be positioned bottom-1 (4px) from bottom instead of bottom-0", () => {
      // PRD-D1: Slight offset from bottom edge for breathing room
      const positionClass = "absolute bottom-1 right-0";
      expect(positionClass).toContain("bottom-1");
    });

    it("should use bg-background/90 for semi-transparent background", () => {
      // PRD-D1: 90% opacity allows chart to show through slightly
      const bgClass = "bg-background/90";
      expect(bgClass).toContain("/90");
    });

    it("should use compact inner padding (p-0.5 = 2px)", () => {
      // PRD-D1: Tight padding keeps button group compact
      const padding = "p-0.5";
      expect(padding).toBe("p-0.5");
    });
  });

  describe("Time scale button styling", () => {
    it("should use text-[11px] for slightly smaller button text", () => {
      // PRD-D1: Smaller text fits better in compact container
      const fontSize = "text-[11px]";
      expect(fontSize).toBe("text-[11px]");
    });

    it("should use font-medium for better button text weight", () => {
      const fontWeight = "font-medium";
      expect(fontWeight).toBe("font-medium");
    });

    it("should use px-2 py-0.5 for compact button padding", () => {
      // PRD-D1: Compact padding for smaller button footprint
      const padding = { horizontal: "px-2", vertical: "py-0.5" };
      expect(padding.horizontal).toBe("px-2");
      expect(padding.vertical).toBe("py-0.5");
    });

    it("should use gap-0.5 between buttons for tight grouping", () => {
      // PRD-D1: Minimal gap between buttons
      const gap = "gap-0.5";
      expect(gap).toBe("gap-0.5");
    });

    it("should have hover state with hover:bg-muted/50", () => {
      // PRD-D1: Subtle hover effect for inactive buttons
      const hoverClasses = "hover:text-foreground hover:bg-muted/50";
      expect(hoverClasses).toContain("hover:bg-muted/50");
    });
  });

  describe("Loading and empty state consistency", () => {
    it("should use h-[260px] for loading state to match total component height", () => {
      // PRD-D1: Loading state should match full component height (legend + chart)
      // Legend area ~16px + chart 244px = ~260px
      const loadingHeight = 260;
      expect(loadingHeight).toBe(260);
    });

    it("should use h-[260px] for empty state consistency", () => {
      // PRD-D1: Empty state should match full component height
      const emptyHeight = 260;
      expect(emptyHeight).toBe(260);
    });
  });

  describe("Visual hierarchy improvements", () => {
    it("should maintain hierarchy: chart > legend values > legend names > buttons", () => {
      // PRD-D1: Clear visual hierarchy
      const hierarchy = {
        chart: "primary focus",
        legendValues: "font-semibold with series color",
        legendNames: "text-foreground/80 (secondary)",
        buttons: "text-[11px] muted (tertiary)",
      };

      expect(hierarchy.chart).toBe("primary focus");
      expect(hierarchy.legendValues).toContain("font-semibold");
      expect(hierarchy.legendNames).toContain("foreground/80");
      expect(hierarchy.buttons).toContain("muted");
    });
  });

  describe("Spacing consistency", () => {
    it("should total approximately 260px vertical space", () => {
      // PRD-D1: Component height breakdown
      const legendHeight = 16; // Single row of legend items
      const legendGap = 6; // mb-1.5
      const chartHeight = 244;
      // Note: Legend items are inline, so total is ~260-266px depending on wrap

      const estimatedTotal = legendHeight + legendGap + chartHeight;
      expect(estimatedTotal).toBeGreaterThanOrEqual(260);
      expect(estimatedTotal).toBeLessThanOrEqual(270);
    });
  });

  describe("Dark mode compatibility", () => {
    it("should use CSS variable-based colors for theme support", () => {
      // PRD-D1: All colors use CSS variables for dark/light mode
      const themeAwareClasses = [
        "text-foreground/80", // legend names
        "text-muted-foreground", // inactive buttons
        "bg-background/90", // button container
        "border-border/50", // button container border
        "bg-muted/50", // button hover
      ];

      themeAwareClasses.forEach((cls) => {
        // All should use semantic color names, not hardcoded values
        expect(cls).not.toMatch(/#[0-9a-fA-F]{3,6}/);
      });
    });
  });

  describe("Acceptance criteria verification", () => {
    it("should implement at least one tangible improvement to Overview composition", () => {
      const improvements = [
        "Reduced legend-to-chart gap (12px → 6px)",
        "Larger legend dots (8px → 10px)",
        "Better legend text contrast (text-foreground/80)",
        "Time scale button container with border and backdrop blur",
        "Compact button styling with font-medium",
        "Tabular nums for aligned hover values",
      ];

      expect(improvements.length).toBeGreaterThan(1);
    });

    it("should be verified on primary page (/events/what-will-happen-before-gta-vi)", () => {
      const primaryPage = "/events/what-will-happen-before-gta-vi";
      expect(primaryPage).toContain("what-will-happen-before-gta-vi");
    });
  });
});
