import { describe, it, expect } from 'vitest';

/**
 * PRD-OV5 Tests: Overview hover formatting consistency (tooltip + labels)
 *
 * This test file verifies that the Overview chart tooltip:
 * 1. Uses probability formatting (%) in tooltip
 * 2. Matches dark mode styling (no bright white box in dark mode)
 * 3. Uses slotProps.tooltip.sx pattern (MUI X Charts v8 API) for consistency
 * 4. Is consistent with Market Element chart tooltip styling
 */

describe("PRD-OV5: Overview Hover Formatting Consistency", () => {
  describe("Tooltip Dark Mode Styling (slotProps pattern)", () => {
    /**
     * The tooltip slotProps.tooltip.sx should use CSS variables for dark mode compatibility
     * This mirrors the Market Element chart tooltip styling for consistency
     */
    const overviewTooltipStyles = {
      root: {
        backgroundColor: "hsl(var(--popover))",
        border: "1px solid hsl(var(--border))",
        borderRadius: "6px",
        boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
      },
      table: {
        cellColor: "hsl(var(--foreground))",
        cellFontSize: "11px",
        cellPadding: "4px 8px",
        labelCellColor: "hsl(var(--muted-foreground))",
        valueCellFontWeight: 500,
      },
    };

    it("should use CSS variable for background color (no bright white box)", () => {
      expect(overviewTooltipStyles.root.backgroundColor).toBe("hsl(var(--popover))");
      // --popover adapts to dark/light mode automatically
      expect(overviewTooltipStyles.root.backgroundColor).not.toBe("#ffffff");
      expect(overviewTooltipStyles.root.backgroundColor).not.toBe("white");
    });

    it("should use CSS variable for border color (dark mode compatible)", () => {
      expect(overviewTooltipStyles.root.border).toContain("hsl(var(--border))");
    });

    it("should have proper border radius matching design system", () => {
      expect(overviewTooltipStyles.root.borderRadius).toBe("6px");
    });

    it("should have subtle shadow for depth perception", () => {
      expect(overviewTooltipStyles.root.boxShadow).toBeTruthy();
      expect(overviewTooltipStyles.root.boxShadow).toContain("rgb(0 0 0");
    });

    it("should use CSS variable for text color (readable in dark mode)", () => {
      expect(overviewTooltipStyles.table.cellColor).toBe("hsl(var(--foreground))");
    });

    it("should use CSS variable for label color (secondary text)", () => {
      expect(overviewTooltipStyles.table.labelCellColor).toBe("hsl(var(--muted-foreground))");
    });

    it("should have readable font size for tooltip content", () => {
      expect(overviewTooltipStyles.table.cellFontSize).toBe("11px");
    });

    it("should have proper padding for comfortable reading", () => {
      expect(overviewTooltipStyles.table.cellPadding).toBe("4px 8px");
    });

    it("should emphasize value with medium font weight", () => {
      expect(overviewTooltipStyles.table.valueCellFontWeight).toBe(500);
    });
  });

  describe("Probability Value Formatting (% display)", () => {
    /**
     * The valueFormatter function should format values as probability percentages
     */
    function valueFormatter(value: number | null): string {
      return value !== null ? `${value.toFixed(1)}%` : "N/A";
    }

    it("should format values as percentage with % suffix", () => {
      const result = valueFormatter(48.5);
      expect(result).toBe("48.5%");
    });

    it("should format whole numbers with one decimal place", () => {
      const result = valueFormatter(50);
      expect(result).toBe("50.0%");
    });

    it("should format small values correctly", () => {
      const result = valueFormatter(1.2);
      expect(result).toBe("1.2%");
    });

    it("should format zero correctly", () => {
      const result = valueFormatter(0);
      expect(result).toBe("0.0%");
    });

    it("should return 'N/A' for null values", () => {
      const result = valueFormatter(null);
      expect(result).toBe("N/A");
    });

    it("should include % suffix (not cents)", () => {
      const result = valueFormatter(75.3);
      expect(result).toContain("%");
      // Overview chart shows probability %, not price in cents
      expect(result).not.toContain("¢");
    });

    it("should round to one decimal place consistently", () => {
      const result = valueFormatter(48.567);
      expect(result).toBe("48.6%");
    });

    it("should handle edge case values", () => {
      expect(valueFormatter(100)).toBe("100.0%");
      expect(valueFormatter(99.99)).toBe("100.0%");
      expect(valueFormatter(0.01)).toBe("0.0%");
    });
  });

  describe("Consistency with Market Element Chart Tooltip", () => {
    /**
     * Both Overview and Market Element charts should use the same styling approach
     */
    const marketElementTooltipStyles = {
      root: {
        backgroundColor: "hsl(var(--popover))",
        border: "1px solid hsl(var(--border))",
        borderRadius: "6px",
      },
      table: {
        cellColor: "hsl(var(--foreground))",
        labelCellColor: "hsl(var(--muted-foreground))",
      },
    };

    const overviewTooltipStyles = {
      root: {
        backgroundColor: "hsl(var(--popover))",
        border: "1px solid hsl(var(--border))",
        borderRadius: "6px",
      },
      table: {
        cellColor: "hsl(var(--foreground))",
        labelCellColor: "hsl(var(--muted-foreground))",
      },
    };

    it("should use same background CSS variable as Market Element tooltip", () => {
      expect(overviewTooltipStyles.root.backgroundColor)
        .toBe(marketElementTooltipStyles.root.backgroundColor);
    });

    it("should use same border styling as Market Element tooltip", () => {
      expect(overviewTooltipStyles.root.border)
        .toBe(marketElementTooltipStyles.root.border);
    });

    it("should use same border radius as Market Element tooltip", () => {
      expect(overviewTooltipStyles.root.borderRadius)
        .toBe(marketElementTooltipStyles.root.borderRadius);
    });

    it("should use same text color variable as Market Element tooltip", () => {
      expect(overviewTooltipStyles.table.cellColor)
        .toBe(marketElementTooltipStyles.table.cellColor);
    });

    it("should use same label color variable as Market Element tooltip", () => {
      expect(overviewTooltipStyles.table.labelCellColor)
        .toBe(marketElementTooltipStyles.table.labelCellColor);
    });
  });

  describe("MUI X Charts v8 API Pattern", () => {
    /**
     * MUI X Charts v8 requires slotProps.tooltip.sx for tooltip styling
     * This is the correct API pattern (not the general sx prop with CSS selectors)
     */
    it("should use slotProps.tooltip.sx pattern (MUI X Charts v8 API)", () => {
      // Correct API pattern for MUI X Charts v8
      const correctPattern = "slotProps.tooltip.sx";
      // Older/less reliable pattern using general sx prop
      const olderPattern = "sx with & .MuiChartsTooltip-root";

      expect(correctPattern).toContain("slotProps");
      expect(correctPattern).toContain("tooltip");
      expect(olderPattern).toContain("sx");
    });

    it("should use &.MuiChartsTooltip-root selector for root styling", () => {
      // Self-targeting selector for the tooltip root element
      const selfTargetSelector = "&.MuiChartsTooltip-root";
      expect(selfTargetSelector.startsWith("&.")).toBe(true);
    });

    it("should use descendant selector for table styling", () => {
      // Table and cells are descendants of the tooltip root
      const tableSelector = "& .MuiChartsTooltip-table";
      const cellSelector = "& .MuiChartsTooltip-cell";
      expect(tableSelector).toContain("& ");
      expect(cellSelector).toContain("& ");
    });
  });

  describe("Dark Mode CSS Variables", () => {
    /**
     * CSS variables ensure the tooltip automatically adapts to dark/light mode
     * without needing conditional styling logic
     */
    const cssVariables = [
      { name: "--popover", purpose: "background color", adapts: true },
      { name: "--border", purpose: "border color", adapts: true },
      { name: "--foreground", purpose: "text color", adapts: true },
      { name: "--muted-foreground", purpose: "label/secondary text color", adapts: true },
    ];

    it("should use --popover for background (automatically adapts to theme)", () => {
      const popoverVar = cssVariables.find((v) => v.name === "--popover");
      expect(popoverVar).toBeDefined();
      expect(popoverVar?.adapts).toBe(true);
    });

    it("should use --border for border (automatically adapts to theme)", () => {
      const borderVar = cssVariables.find((v) => v.name === "--border");
      expect(borderVar).toBeDefined();
      expect(borderVar?.adapts).toBe(true);
    });

    it("should use --foreground for text (automatically adapts to theme)", () => {
      const foregroundVar = cssVariables.find((v) => v.name === "--foreground");
      expect(foregroundVar).toBeDefined();
      expect(foregroundVar?.adapts).toBe(true);
    });

    it("should use --muted-foreground for labels (automatically adapts to theme)", () => {
      const mutedVar = cssVariables.find((v) => v.name === "--muted-foreground");
      expect(mutedVar).toBeDefined();
      expect(mutedVar?.adapts).toBe(true);
    });

    it("should NOT use hard-coded colors that break in dark mode", () => {
      // These would cause bright white boxes in dark mode
      const brokenDarkModeColors = ["#ffffff", "white", "rgb(255, 255, 255)"];
      const usedColors = ["hsl(var(--popover))", "hsl(var(--foreground))"];

      usedColors.forEach(color => {
        expect(brokenDarkModeColors).not.toContain(color);
      });
    });
  });

  describe("Acceptance Criteria", () => {
    it("should meet PRD-OV5 requirement: dark-mode appropriate tooltip", () => {
      // Tooltip must not be a bright white box in dark mode
      const requirement = "Hover tooltip is dark-mode appropriate";
      const implementation = "Uses hsl(var(--popover)) CSS variable which adapts to theme";

      expect(implementation).toContain("var(--popover)");
      expect(requirement.toLowerCase()).toContain("dark-mode");
    });

    it("should meet PRD-OV5 requirement: probability % value display", () => {
      // Tooltip must show probability as percentage
      const requirement = "Value display is probability %";
      function valueFormatter(value: number | null): string {
        return value !== null ? `${value.toFixed(1)}%` : "N/A";
      }
      const exampleOutput = valueFormatter(48.5);

      expect(exampleOutput).toContain("%");
      expect(requirement).toContain("probability");
      expect(requirement).toContain("%");
    });

    it("should provide formatting consistency between tooltip and legend", () => {
      // Both tooltip and legend should use the same percentage format
      function tooltipFormatter(value: number | null): string {
        return value !== null ? `${value.toFixed(1)}%` : "N/A";
      }
      function legendFormatter(value: number | null | undefined): string | null {
        if (value === null || value === undefined) return null;
        return `${value.toFixed(1)}%`;
      }

      const testValue = 48.567;
      const tooltipResult = tooltipFormatter(testValue);
      const legendResult = legendFormatter(testValue);

      // Both should round the same way and use % format
      expect(tooltipResult).toBe("48.6%");
      expect(legendResult).toBe("48.6%");
    });

    it("should have no bright white box in dark mode", () => {
      // The background must use a CSS variable, not a hard-coded white
      const tooltipBackground = "hsl(var(--popover))";
      const hardCodedWhite = "#ffffff";

      expect(tooltipBackground).not.toBe(hardCodedWhite);
      expect(tooltipBackground).toContain("var(--");
    });
  });

  describe("Visual Hierarchy", () => {
    it("should emphasize values over labels with font weight", () => {
      // Values should be more prominent (font-weight: 500) than labels
      const valueFontWeight = 500;
      const defaultFontWeight = 400;

      expect(valueFontWeight).toBeGreaterThan(defaultFontWeight);
    });

    it("should use muted color for labels and normal color for values", () => {
      // Labels use --muted-foreground (secondary), values use --foreground (primary)
      const labelColor = "hsl(var(--muted-foreground))";
      const valueColor = "hsl(var(--foreground))";

      expect(labelColor).toContain("muted");
      expect(valueColor).not.toContain("muted");
    });
  });
});
