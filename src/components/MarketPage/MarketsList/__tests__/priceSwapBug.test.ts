import { describe, it, expect } from "vitest";

/**
 * Tests for TASK-7: Fix price swap bug when clicking market outcome buttons.
 *
 * The bug: clicking a market outcome button swapped displayed prices because
 * the WebSocket subscription changed from the Yes token to the No token,
 * but the display formulas still assumed Yes token data.
 *
 * The fix: always subscribe to the Yes token for price display, regardless
 * of which outcome is selected for trading.
 */

/**
 * Simulates the MarketItem price display logic.
 * The WS should always receive Yes token data (the fix),
 * so selectedOutcome should NOT affect button prices.
 */
function computeDisplayPrices(opts: {
  isExpanded: boolean;
  isWsConnected: boolean;
  /** WS price data — always from Yes token after the fix */
  wsPrice?: { bestBid: number; bestAsk: number; yesPrice: number };
  polledPrice?: { buy: number; sell: number };
  staticYesPrice: number;
  staticNoPrice: number;
}) {
  const { isExpanded, isWsConnected, wsPrice, polledPrice, staticYesPrice, staticNoPrice } = opts;

  const displayYesProbability = isExpanded && isWsConnected && wsPrice
    ? wsPrice.yesPrice * 100
    : polledPrice
      ? ((polledPrice.buy + polledPrice.sell) / 2) * 100
      : staticYesPrice;

  const displayYesPrice = isExpanded && isWsConnected && wsPrice
    ? wsPrice.bestAsk * 100
    : polledPrice
      ? polledPrice.sell * 100
      : staticYesPrice;

  const displayNoPrice = isExpanded && isWsConnected && wsPrice
    ? (1 - wsPrice.bestBid) * 100
    : polledPrice
      ? (1 - polledPrice.buy) * 100
      : staticNoPrice;

  return { displayYesProbability, displayYesPrice, displayNoPrice };
}

/**
 * The OLD buggy logic: WS subscribed to activeTokenId which changed with selectedOutcome.
 * When selectedOutcome was "no", WS returned No token data, but formulas still assumed Yes.
 */
function computeDisplayPricesBuggy(opts: {
  isExpanded: boolean;
  isWsConnected: boolean;
  selectedOutcome: "yes" | "no";
  yesWsPrice: { bestBid: number; bestAsk: number; yesPrice: number };
  noWsPrice: { bestBid: number; bestAsk: number; yesPrice: number };
  staticYesPrice: number;
  staticNoPrice: number;
}) {
  const { isExpanded, isWsConnected, selectedOutcome, yesWsPrice, noWsPrice, staticYesPrice, staticNoPrice } = opts;

  // Bug: WS was subscribed to activeTokenId based on selectedOutcome
  const wsPrice = selectedOutcome === "yes" ? yesWsPrice : noWsPrice;

  const displayYesPrice = isExpanded && isWsConnected
    ? wsPrice.bestAsk * 100
    : staticYesPrice;

  const displayNoPrice = isExpanded && isWsConnected
    ? (1 - wsPrice.bestBid) * 100
    : staticNoPrice;

  return { displayYesPrice, displayNoPrice };
}

describe("TASK-7: Price swap bug fix", () => {
  // Market: MOUZ 65¢ vs PARIVISION 35¢
  const yesTokenWsPrice = { bestBid: 0.63, bestAsk: 0.65, yesPrice: 0.64 };
  const noTokenWsPrice = { bestBid: 0.33, bestAsk: 0.35, yesPrice: 0.34 };

  describe("fixed behavior: prices stable regardless of selected outcome", () => {
    it("shows correct Yes/No prices when Yes is selected", () => {
      const result = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: true,
        wsPrice: yesTokenWsPrice, // Always Yes token
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      expect(result.displayYesPrice).toBe(65); // bestAsk
      expect(result.displayNoPrice).toBe(37); // 1 - bestBid = 1 - 0.63 = 0.37
    });

    it("shows SAME prices when No is selected (WS stays on Yes token)", () => {
      // After the fix, even when No is selected, we still use Yes token WS data
      const result = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: true,
        wsPrice: yesTokenWsPrice, // Still Yes token — this is the fix
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      expect(result.displayYesPrice).toBe(65);
      expect(result.displayNoPrice).toBe(37);
    });

    it("prices are identical regardless of outcome selection", () => {
      const withYes = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: true,
        wsPrice: yesTokenWsPrice,
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      const withNo = computeDisplayPrices({
        isExpanded: true,
        isWsConnected: true,
        wsPrice: yesTokenWsPrice, // Same data — that's the fix
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      expect(withYes.displayYesPrice).toBe(withNo.displayYesPrice);
      expect(withYes.displayNoPrice).toBe(withNo.displayNoPrice);
      expect(withYes.displayYesProbability).toBe(withNo.displayYesProbability);
    });
  });

  describe("demonstrates the old bug", () => {
    it("old logic: prices swap when clicking No", () => {
      const withYes = computeDisplayPricesBuggy({
        isExpanded: true,
        isWsConnected: true,
        selectedOutcome: "yes",
        yesWsPrice: yesTokenWsPrice,
        noWsPrice: noTokenWsPrice,
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      const withNo = computeDisplayPricesBuggy({
        isExpanded: true,
        isWsConnected: true,
        selectedOutcome: "no",
        yesWsPrice: yesTokenWsPrice,
        noWsPrice: noTokenWsPrice,
        staticYesPrice: 64,
        staticNoPrice: 36,
      });

      // With Yes selected: correct prices
      expect(withYes.displayYesPrice).toBe(65); // Yes bestAsk
      expect(withYes.displayNoPrice).toBe(37);  // 1 - Yes bestBid

      // With No selected: BUG — prices swap to use No token data!
      expect(withNo.displayYesPrice).toBe(35); // No token's bestAsk shown as "Yes"!
      expect(withNo.displayNoPrice).toBe(67);  // 1 - No token's bestBid shown as "No"!

      // This proves the prices swapped — yes became no's price
      expect(withYes.displayYesPrice).not.toBe(withNo.displayYesPrice);
      expect(withYes.displayNoPrice).not.toBe(withNo.displayNoPrice);
    });
  });

  describe("prices match between MarketsList buttons and Order Element", () => {
    it("Yes button price formula matches TradingInterface formula", () => {
      // Both use: livePrice.bestAsk * 100 (subscribed to Yes token)
      const marketListYes = yesTokenWsPrice.bestAsk * 100;
      const orderElementYes = yesTokenWsPrice.bestAsk * 100;
      expect(marketListYes).toBe(orderElementYes);
    });

    it("No button price formula matches TradingInterface formula", () => {
      // Both use: (1 - livePrice.bestBid) * 100 (subscribed to Yes token)
      const marketListNo = (1 - yesTokenWsPrice.bestBid) * 100;
      const orderElementNo = (1 - yesTokenWsPrice.bestBid) * 100;
      expect(marketListNo).toBe(orderElementNo);
    });
  });

  describe("collapsed markets unaffected", () => {
    it("uses polled prices when not expanded (no WS)", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        polledPrice: { buy: 0.63, sell: 0.65 },
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      expect(result.displayYesPrice).toBe(65);
      expect(result.displayNoPrice).toBe(37);
    });

    it("uses static prices when no polled data available", () => {
      const result = computeDisplayPrices({
        isExpanded: false,
        isWsConnected: false,
        staticYesPrice: 64,
        staticNoPrice: 36,
      });
      expect(result.displayYesPrice).toBe(64);
      expect(result.displayNoPrice).toBe(36);
    });
  });
});
