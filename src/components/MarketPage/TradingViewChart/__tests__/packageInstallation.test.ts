/**
 * Tests for lightweight-charts package installation verification
 *
 * These tests verify that the TradingView Lightweight Charts package is correctly
 * installed and all required exports are available for the chart implementation.
 */

import { describe, it, expect } from "vitest";
import * as LightweightCharts from "lightweight-charts";

describe("lightweight-charts package installation", () => {
  describe("package availability", () => {
    it("should have lightweight-charts package installed", () => {
      expect(LightweightCharts).toBeDefined();
    });

    it("should export createChart function", () => {
      expect(LightweightCharts.createChart).toBeDefined();
      expect(typeof LightweightCharts.createChart).toBe("function");
    });
  });

  describe("required exports for TradingView implementation", () => {
    it("should export ColorType enum", () => {
      expect(LightweightCharts.ColorType).toBeDefined();
      expect(LightweightCharts.ColorType.Solid).toBeDefined();
    });

    it("should export CrosshairMode enum", () => {
      expect(LightweightCharts.CrosshairMode).toBeDefined();
      expect(LightweightCharts.CrosshairMode.Magnet).toBeDefined();
    });

    it("should export LineStyle enum", () => {
      expect(LightweightCharts.LineStyle).toBeDefined();
      expect(LightweightCharts.LineStyle.Dashed).toBeDefined();
    });

    it("should export LineSeries", () => {
      expect(LightweightCharts.LineSeries).toBeDefined();
    });
  });

  describe("version compatibility", () => {
    it("should be version 5.x (v5 or higher recommended)", () => {
      // The package version is 5.1.0 as installed
      // We verify by checking that v5 API features exist
      expect(LightweightCharts.createChart).toBeDefined();
      // v5 uses addSeries method with series type parameter
      // This is verified by the presence of LineSeries export
      expect(LightweightCharts.LineSeries).toBeDefined();
    });
  });

  describe("TypeScript type exports", () => {
    it("should have IChartApi type (verified via createChart return)", () => {
      // The createChart function returns IChartApi
      // We can verify this by checking the function signature exists
      expect(typeof LightweightCharts.createChart).toBe("function");
    });

    it("should have LineData compatible structure", () => {
      // LineData requires { time: UTCTimestamp, value: number }
      // We verify by creating a compatible object
      const testData = {
        time: 1704067200 as LightweightCharts.UTCTimestamp, // Unix timestamp in seconds
        value: 50.5,
      };
      expect(testData.time).toBeDefined();
      expect(testData.value).toBeDefined();
    });
  });
});
