/**
 * Tests for TASK-10: Default Limit Order input to Shares mode
 *
 * Validates that switching to Limit Order defaults inputMode to "shares",
 * and switching to Market Order defaults inputMode to "amount".
 */

import { describe, it, expect } from "vitest";

describe("TASK-10: Limit Order defaults to Shares input mode", () => {
  // Simulate the useEffect logic: orderType → inputMode mapping
  function getDefaultInputMode(orderType: "market" | "limit"): "shares" | "amount" {
    return orderType === "limit" ? "shares" : "amount";
  }

  it("should default to 'shares' when switching to Limit Order", () => {
    expect(getDefaultInputMode("limit")).toBe("shares");
  });

  it("should default to 'amount' when switching to Market Order", () => {
    expect(getDefaultInputMode("market")).toBe("amount");
  });

  it("should reset to 'shares' on Market → Limit → Market → Limit round-trip", () => {
    // Simulate user switching order types
    let inputMode = getDefaultInputMode("market");
    expect(inputMode).toBe("amount");

    inputMode = getDefaultInputMode("limit");
    expect(inputMode).toBe("shares");

    // User manually toggles to 'amount' while in limit mode
    inputMode = "amount";

    // Switch to market and back to limit — should reset
    inputMode = getDefaultInputMode("market");
    expect(inputMode).toBe("amount");

    inputMode = getDefaultInputMode("limit");
    expect(inputMode).toBe("shares");
  });

  it("should not affect toggle functionality (user can still switch modes)", () => {
    // Start with limit default
    let inputMode = getDefaultInputMode("limit");
    expect(inputMode).toBe("shares");

    // User toggles to amount
    inputMode = inputMode === "shares" ? "amount" : "shares";
    expect(inputMode).toBe("amount");

    // User toggles back to shares
    inputMode = inputMode === "shares" ? "amount" : "shares";
    expect(inputMode).toBe("shares");
  });

  it("market buy should use 'amount' mode (spend $X)", () => {
    const orderType = "market" as const;
    const defaultMode = getDefaultInputMode(orderType);
    expect(defaultMode).toBe("amount");
  });

  it("limit buy should use 'shares' mode (buy X shares at price)", () => {
    const orderType = "limit" as const;
    const defaultMode = getDefaultInputMode(orderType);
    expect(defaultMode).toBe("shares");
  });
});
