/**
 * Utility functions for the new MarketPage
 * Transforms API data to UI types
 */

import type { EventMarket } from "@/hooks/useEvent";
import type { PolymarketPosition } from "@/hooks/useUserPositions";
import type { PolymarketOrder } from "@/hooks/useActiveOrders";
import { formatVolume } from "@/utils/formatting";
import type {
  UIMarket,
  SuperDrawer,
  SuperDrawerName,
  EsportsDrawerName,
  TennisDrawerName,
  Position,
  OpenOrder,
  CHART_COLORS,
} from "./types";
import { SUPER_DRAWER_ORDER, ESPORTS_DRAWER_ORDER, TENNIS_DRAWER_ORDER } from "./types";

/**
 * Parse market prices from API format
 * Returns [yesPrice, noPrice] as decimals (0-1)
 */
export function parseMarketPrices(market: EventMarket): [number, number] {
  try {
    if (market.outcomePrices) {
      const prices = JSON.parse(market.outcomePrices);
      const yesPrice = parseFloat(prices[0]) || 0.5;
      const noPrice = parseFloat(prices[1]) || 0.5;
      return [yesPrice, noPrice];
    }
  } catch {
    // Fallback to default
  }
  return [0.5, 0.5];
}

/**
 * Parse token IDs from market data
 * Returns [yesTokenId, noTokenId]
 */
export function parseTokenIds(market: EventMarket): [string, string] {
  try {
    if (market.clobTokenIds) {
      const ids = JSON.parse(market.clobTokenIds);
      return [ids[0] || "", ids[1] || ""];
    }
  } catch {
    // Fallback
  }
  return ["", ""];
}

/**
 * Get color for a market based on index
 */
export function getMarketColor(index: number): string {
  const colors = [
    "#f59e0b", // amber
    "#3b82f6", // blue
    "#ffffff", // white
    "#22c55e", // green
    "#ef4444", // red
    "#8b5cf6", // purple
    "#ec4899", // pink
    "#06b6d4", // cyan
  ];
  return colors[index % colors.length];
}

/**
 * Parse outcome names from market
 */
function parseOutcomes(market: EventMarket): [string, string] {
  try {
    if (market.outcomes) {
      const outcomes = JSON.parse(market.outcomes);
      return [outcomes[0] || "Yes", outcomes[1] || "No"];
    }
  } catch {
    // Fallback
  }
  return ["Yes", "No"];
}

/**
 * Check if a name is a placeholder (like "Person P", "Person AB", "Candidate B")
 * Polymarket sometimes returns anonymized names for political markets
 */
function isPlaceholderName(name: string): boolean {
  if (!name) return true;
  // Match patterns like "Person X", "Person AB", "Candidate A", "Candidate BC"
  return /^(Person|Candidate)\s+[A-Z]{1,2}$/i.test(name.trim());
}

/**
 * Extract a real name from a question string
 * E.g., "Will Pete Buttigieg be the Democratic nominee?" -> "Pete Buttigieg"
 * E.g., "Democratic Presidential Nominee 2028: Gavin Newsom" -> "Gavin Newsom"
 */
function extractNameFromQuestion(question: string): string | null {
  if (!question) return null;

  // Pattern 1: "Will [Name] be/win/become..."
  const willMatch = question.match(/^Will\s+(.+?)\s+(?:be|win|become|get|receive|have)/i);
  if (willMatch && willMatch[1] && !isPlaceholderName(willMatch[1])) {
    return willMatch[1].trim();
  }

  // Pattern 2: "[Event]: [Name]" (colon-separated)
  const colonMatch = question.match(/:\s*([^?]+?)(?:\?|$)/);
  if (colonMatch && colonMatch[1] && !isPlaceholderName(colonMatch[1])) {
    const extracted = colonMatch[1].trim();
    // Avoid returning very long strings (likely full sentences)
    if (extracted.length <= 50) {
      return extracted;
    }
  }

  // Pattern 3: "[Name] to win/be..."
  const toMatch = question.match(/^(.+?)\s+to\s+(?:win|be|become|get)/i);
  if (toMatch && toMatch[1] && !isPlaceholderName(toMatch[1])) {
    return toMatch[1].trim();
  }

  return null;
}

/**
 * Get the best display name for a market
 * Prefers groupItemTitle, but falls back to extracting from question or outcomes if it's a placeholder
 *
 * IMPORTANT: Preserves "vs" pattern in market names for sports events.
 * The "vs" pattern is used by groupMarketsIntoDrawers() and eligibleMarkets detection
 * to identify Moneyline markets. Breaking this pattern would prevent superdrawer
 * grouping and correct Overview chart display.
 */
function getMarketDisplayName(market: EventMarket): string {
  const groupTitle = market.groupItemTitle?.trim();
  const question = market.question?.trim();

  // Check if the original name contains "vs" - this is critical for sports events
  // The "vs" pattern must be preserved for superdrawer grouping and Overview chart
  const hasVsPattern = (name: string | undefined) =>
    name && /\s+vs\.?\s+/i.test(name);

  // If groupItemTitle contains "vs", always preserve it
  if (groupTitle && hasVsPattern(groupTitle)) {
    return groupTitle;
  }

  // If question contains "vs" and groupTitle doesn't exist or is a placeholder
  if (question && hasVsPattern(question) && (!groupTitle || isPlaceholderName(groupTitle))) {
    // Extract just the "Team1 vs Team2" part from the question
    const vsMatch = question.match(/(.+?\s+vs\.?\s+.+?)(?:\s*\?|$)/i);
    if (vsMatch) {
      return vsMatch[1].trim();
    }
    return question.replace(/\?$/, '').trim();
  }

  // If groupItemTitle exists and is not a placeholder, use it
  if (groupTitle && !isPlaceholderName(groupTitle)) {
    return groupTitle;
  }

  // Check if the first outcome is a meaningful name (not "Yes" and not a placeholder)
  // Some markets have the candidate name as the outcome itself
  // BUT only do this for non-"vs" markets (political candidate markets, etc.)
  try {
    if (market.outcomes) {
      const outcomes = JSON.parse(market.outcomes) as string[];
      const firstOutcome = outcomes[0]?.trim();
      if (firstOutcome &&
          firstOutcome.toLowerCase() !== "yes" &&
          firstOutcome.toLowerCase() !== "no" &&
          !isPlaceholderName(firstOutcome)) {
        return firstOutcome;
      }
    }
  } catch {
    // Ignore parsing errors
  }

  // If groupItemTitle is a placeholder, try to extract from question
  if (question) {
    const extractedName = extractNameFromQuestion(question);
    if (extractedName) {
      return extractedName;
    }
    // If extraction failed but question is short enough, use the question (without "?" suffix)
    const cleanQuestion = question.replace(/\?$/, '').trim();
    if (cleanQuestion.length <= 60) {
      return cleanQuestion;
    }
  }

  // Fall back to groupItemTitle even if it's a placeholder, or question, or default
  return groupTitle || question || "Unknown Market";
}

/**
 * Parse all outcomes from market (for 3+ outcome markets like football with Draw)
 * Returns array of all outcomes with their prices, token IDs, and optional images
 */
function parseAllOutcomes(market: EventMarket): Array<{
  name: string;
  price: number;
  tokenId: string;
  image?: string;
}> | undefined {
  try {
    if (!market.outcomes) return undefined;

    const outcomes = JSON.parse(market.outcomes) as string[];
    const prices = market.outcomePrices ? JSON.parse(market.outcomePrices) as string[] : [];
    const tokenIds = market.clobTokenIds ? JSON.parse(market.clobTokenIds) as string[] : [];

    // Check for outcome images if available in the API response (future support)
    // Polymarket API does not currently provide outcome-specific images,
    // but this is prepared for when/if they add this feature
    const marketData = market as { outcomeImages?: string };
    let outcomeImages: string[] = [];
    if (marketData.outcomeImages) {
      try {
        outcomeImages = JSON.parse(marketData.outcomeImages) as string[];
      } catch {
        // Ignore parsing errors
      }
    }

    // Only return if we have more than 2 outcomes or non-Yes/No outcomes
    const isYesNo = outcomes.length === 2 &&
      outcomes.map(o => o.toLowerCase()).includes("yes") &&
      outcomes.map(o => o.toLowerCase()).includes("no");

    if (outcomes.length <= 2 && isYesNo) return undefined;

    return outcomes.map((name, i) => ({
      name,
      price: Math.round((parseFloat(prices[i]) || 0) * 100),
      tokenId: tokenIds[i] || "",
      image: outcomeImages[i] || undefined,
    }));
  } catch {
    return undefined;
  }
}

/**
 * Parse outcome-specific images from market data
 * Returns [yesOutcomeImage, noOutcomeImage] or [undefined, undefined] if not available
 *
 * Note: Polymarket API does not currently provide outcome-specific images.
 * This function is prepared for future API support or external mapping services.
 * Currently, the market.image or event.icon is used as a fallback.
 */
function parseOutcomeImages(market: EventMarket): [string | undefined, string | undefined] {
  // Check for outcome images if available in the API response (future support)
  const marketData = market as { outcomeImages?: string; yesOutcomeImage?: string; noOutcomeImage?: string };

  // Direct outcome image fields (if API provides them)
  if (marketData.yesOutcomeImage || marketData.noOutcomeImage) {
    return [marketData.yesOutcomeImage, marketData.noOutcomeImage];
  }

  // JSON array of outcome images (alternative format)
  if (marketData.outcomeImages) {
    try {
      const images = JSON.parse(marketData.outcomeImages) as string[];
      return [images[0] || undefined, images[1] || undefined];
    } catch {
      // Ignore parsing errors
    }
  }

  return [undefined, undefined];
}

/**
 * Convert EventMarket to UIMarket
 */
export function toUIMarket(
  market: EventMarket,
  index: number,
  positions?: PolymarketPosition[],
  orders?: PolymarketOrder[],
  eventIcon?: string
): UIMarket {
  const [yesPrice, noPrice] = parseMarketPrices(market);
  const [yesTokenId, noTokenId] = parseTokenIds(market);
  const [yesOutcome, noOutcome] = parseOutcomes(market);
  const [yesOutcomeImage, noOutcomeImage] = parseOutcomeImages(market);

  // Find user positions for this market (can have both Yes and No)
  let position: UIMarket["position"] | undefined;
  const positionsArray: NonNullable<UIMarket["positions"]> = [];
  if (positions) {
    const yesPos = positions.find((p) => p.asset === yesTokenId);
    const noPos = positions.find((p) => p.asset === noTokenId);
    if (yesPos && yesPos.size > 0) {
      const yesPosition = {
        outcome: "Yes" as const,
        shares: yesPos.size,
        avgPrice: yesPos.avgPrice * 100, // Convert to cents
      };
      positionsArray.push(yesPosition);
      position = yesPosition; // Keep first position for backwards compatibility
    }
    if (noPos && noPos.size > 0) {
      const noPosition = {
        outcome: "No" as const,
        shares: noPos.size,
        avgPrice: noPos.avgPrice * 100,
      };
      positionsArray.push(noPosition);
      if (!position) position = noPosition; // Set if no Yes position
    }
  }

  // Count open orders for this market
  let openOrders = 0;
  if (orders) {
    openOrders = orders.filter(
      (o) => o.asset_id === yesTokenId || o.asset_id === noTokenId
    ).length;
  }

  // Parse price change (fields may not be typed)
  const marketData = market as { priceChange1h?: string; priceChange24h?: string; icon?: string };
  const change = marketData.priceChange1h
    ? parseFloat(marketData.priceChange1h)
    : marketData.priceChange24h
    ? parseFloat(marketData.priceChange24h)
    : 0;

  // Get market image (market icon, event icon, or undefined)
  const image = marketData.icon || eventIcon;

  // Parse all outcomes for multi-outcome markets (e.g., football with Draw)
  const allOutcomes = parseAllOutcomes(market);

  return {
    id: market.id,
    slug: market.slug,
    name: getMarketDisplayName(market),
    volume: formatVolume(parseFloat(String(market.volume || 0))),
    volume24h: formatVolume(parseFloat(String(market.volume24hr || 0))),
    percentage: Math.round(yesPrice * 100),
    change: change,
    yesPrice: Math.round(yesPrice * 100),
    noPrice: Math.round(noPrice * 100),
    color: getMarketColor(index),
    yesTokenId,
    noTokenId,
    yesOutcome,
    noOutcome,
    image,
    yesOutcomeImage,
    noOutcomeImage,
    position,
    positions: positionsArray.length > 0 ? positionsArray : undefined,
    openOrders: openOrders > 0 ? openOrders : undefined,
    description: market.description,
    closed: market.closed,
    liquidity: parseFloat(String(market.liquidity || 0)),
    conditionId: market.conditionId,
    allOutcomes,
  };
}

/**
 * Categorize a market into a super drawer group based on naming patterns
 */
export function categorizeMarket(market: UIMarket): SuperDrawerName | null {
  const name = market.name;

  // Check patterns in order of specificity
  // 1st Half patterns (must check before regular patterns)
  if (/1H\s+Moneyline/i.test(name)) return "1st Half Moneyline";
  if (/1H\s+Spread/i.test(name)) return "1st Half Spreads";
  if (/1H\s+O\/U/i.test(name)) return "1st Half Totals";

  // Player prop markets
  if (/Rushing\s+Yards/i.test(name)) return "Rushing";
  if (/Receiving\s+Yards/i.test(name)) return "Receiving";
  if (/Touchdown/i.test(name)) return "Touchdowns";

  // Spreads - multiple patterns:
  // - "Spread -3.5" or "Spread +3.5" (NFL style)
  // - "Team Name -1.5" or "Team Name +1.5" (soccer style, team name followed by spread)
  if (/Spread\s+[+-]?\d/i.test(name) && !/1H/i.test(name)) return "Spreads";
  // Soccer spread: ends with +/- number like "Everton -1.5" (but not "O/U" or "Over/Under")
  if (/\s[+-]\d+\.?\d*\s*$/i.test(name) && !/O\/U|Over|Under/i.test(name) && !/1H/i.test(name)) return "Spreads";

  // Team Totals - "Team O/U 25.5" pattern
  if (/^[A-Z][a-zA-Z]+\s+O\/U\s+\d/i.test(name) && !/1H/i.test(name))
    return "Team Totals";

  // General Totals - multiple patterns:
  // - "O/U 47.5" (NFL style)
  // - "Over 1.5" / "Under 1.5" (soccer style)
  // - "Over/Under 1.5" (alternative)
  if (/^O\/U\s+\d/i.test(name) && !/1H/i.test(name)) return "Totals";
  if (/^(Over|Under)\s+\d/i.test(name) && !/1H/i.test(name)) return "Totals";
  if (/Over\s*\/\s*Under\s+\d/i.test(name) && !/1H/i.test(name)) return "Totals";

  // Moneyline - "Team1 vs Team2" pattern
  if (/\s+vs\.?\s+/i.test(name)) return "Moneyline";

  return null;
}

/**
 * Detect if an event is an esports VS event based on market patterns
 *
 * Heuristics (from PRD Section 5.6):
 * - Contains multiple markets with "vs" in name (case-insensitive), AND
 * - Contains "Game 1/2/3..." or "Map 1/2/3..." markets
 *
 * ADR: Esports VS detection uses pattern matching on market names.
 * Traditional sports use tag detection; esports VS uses naming patterns.
 */
export function isEsportsVsEvent(markets: UIMarket[]): boolean {
  if (markets.length < 2) return false;

  // Check for "vs" pattern (case-insensitive)
  const hasVsMarket = markets.some((m) => /\s+vs\.?\s+/i.test(m.name));
  if (!hasVsMarket) return false;

  // Check for Game N or Map N patterns (esports-specific)
  const hasGameOrMapMarket = markets.some((m) =>
    /\b(game|map)\s+\d/i.test(m.name)
  );

  return hasGameOrMapMarket;
}

/**
 * Categorize a market for esports VS events
 *
 * Categories:
 * - Moneyline: "Team vs Team" OR "Match Winner" (exactly 1 per event)
 *   - NOT "Game Winner" or "Map N Winner" (those are Map/Game related)
 * - Spreads: markets with +1.5, -1.5 etc in name (even if they have "vs")
 * - Over/Under: markets with "O/U" in name OR outcomes "Over"/"Under"
 * - Game N Winner: contains "Game N"
 * - Map N Winner: contains "Map N"
 * - Other: everything else
 */
export function categorizeEsportsMarket(market: UIMarket): EsportsDrawerName {
  const name = market.name;

  // 1. Check for Spreads FIRST (before "vs" check)
  // Spreads have +1.5, -1.5, +2.5, -2.5, etc. in the name
  if (/[+-]\d+\.?\d*/.test(name)) {
    // Make sure it's not an O/U market (those sometimes have numbers too)
    if (!/O\/U|Over|Under/i.test(name)) {
      return "Spreads";
    }
  }

  // 2. Check for Over/Under
  // - Name contains "O/U"
  // - OR outcomes are "Over" and "Under"
  if (/O\/U/i.test(name)) {
    return "Over/Under";
  }
  // Check outcomes for "Over" and "Under"
  const yesLower = market.yesOutcome?.toLowerCase() || "";
  const noLower = market.noOutcome?.toLowerCase() || "";
  if ((yesLower === "over" && noLower === "under") ||
      (yesLower === "under" && noLower === "over")) {
    return "Over/Under";
  }

  // 3. Check for Game N patterns (Game 1, Game 2, etc.)
  // Also catches "Game Winner" which should NOT be Moneyline
  const gameMatch = name.match(/\bGame\s+(\d+)/i);
  if (gameMatch) {
    const gameNum = parseInt(gameMatch[1], 10);
    if (gameNum >= 1 && gameNum <= 7) {
      return `Game ${gameNum} Winner` as EsportsDrawerName;
    }
    return "Other";
  }
  // "Game Winner" without a number goes to Other (not Moneyline)
  if (/\bGame\s+Winner\b/i.test(name)) {
    return "Other";
  }

  // 4. Check for Map N patterns (Map 1, Map 2, etc.)
  const mapMatch = name.match(/\bMap\s+(\d+)/i);
  if (mapMatch) {
    const mapNum = parseInt(mapMatch[1], 10);
    if (mapNum >= 1 && mapNum <= 5) {
      return `Map ${mapNum} Winner` as EsportsDrawerName;
    }
    return "Other";
  }
  // "Map Winner" without a number goes to Other (not Moneyline)
  if (/\bMap\s+Winner\b/i.test(name)) {
    return "Other";
  }

  // 5. Moneyline: "Team vs Team" OR "Match Winner"
  // Must be the main match market, not game/map specific
  if (/\s+vs\.?\s+/i.test(name)) {
    return "Moneyline";
  }
  if (/\bMatch\s+Winner\b/i.test(name)) {
    return "Moneyline";
  }

  // Everything else goes to Other
  return "Other";
}

/**
 * Group markets into super drawers for esports VS events
 */
export function groupEsportsMarketsIntoDrawers(
  markets: UIMarket[]
): SuperDrawer[] {
  const groups: Record<EsportsDrawerName, UIMarket[]> = {
    Moneyline: [],
    Spreads: [],
    "Over/Under": [],
    "Game 1 Winner": [],
    "Game 2 Winner": [],
    "Game 3 Winner": [],
    "Game 4 Winner": [],
    "Game 5 Winner": [],
    "Game 6 Winner": [],
    "Game 7 Winner": [],
    "Map 1 Winner": [],
    "Map 2 Winner": [],
    "Map 3 Winner": [],
    "Map 4 Winner": [],
    "Map 5 Winner": [],
    Other: [],
  };

  markets.forEach((market) => {
    const category = categorizeEsportsMarket(market);
    groups[category].push(market);
  });

  // Convert to array of SuperDrawers, filtering out empty ones
  return ESPORTS_DRAWER_ORDER.filter((name) => groups[name].length > 0).map(
    (name, index) => ({
      id: `esd-${index}`,
      name,
      markets: groups[name],
    })
  );
}

/**
 * Detect if an event is a Tennis VS event based on market patterns
 *
 * Heuristics:
 * - Contains a market with "vs" in name (the main Moneyline), AND
 * - Contains "Set" related markets (Set Handicap, Total Sets, Set 1, etc.)
 */
export function isTennisVsEvent(markets: UIMarket[]): boolean {
  if (markets.length < 2) return false;

  // Check for "vs" pattern (case-insensitive)
  const hasVsMarket = markets.some((m) => /\s+vs\.?\s+/i.test(m.name));
  if (!hasVsMarket) return false;

  // Check for Tennis-specific patterns (Set-related)
  const hasTennisMarket = markets.some((m) =>
    /\bSet\s+(Handicap|\d|Winner)|Total\s+Sets|Total\s+Games/i.test(m.name)
  );

  return hasTennisMarket;
}

/**
 * Categorize a market for Tennis VS events
 *
 * Categories:
 * - Moneyline: "Player vs Player" (1 market, main match winner)
 *   - Must NOT contain: Set Handicap, Total Sets, Total Games, Set 1, O/U
 * - Set Handicap: Markets with "Set Handicap"
 * - Total Sets: Markets with "Total Sets: O/U X.X"
 * - Total Games: Markets with "Total Games: O/U X.X" but NOT "Set 1"
 * - 1st Set Winner: Markets with "Set 1 Winner"
 * - 1st Set Total Games: Markets with "Set 1 O/U X.X" or "Set 1" + "O/U"
 * - Other: everything else
 */
export function categorizeTennisMarket(market: UIMarket): TennisDrawerName {
  const name = market.name;

  // 1. Set Handicap
  if (/\bSet\s+Handicap\b/i.test(name)) {
    return "Set Handicap";
  }

  // 2. Total Sets - "Total Sets: O/U 3.5" or "Total Sets O/U 3.5"
  if (/\bTotal\s+Sets[:\s]+O\/U\s+\d/i.test(name) || /\bTotal\s+Sets\b/i.test(name)) {
    return "Total Sets";
  }

  // 3. 1st Set Total Games - "Set 1 O/U 8.5" or similar
  if (/\bSet\s+1\b/i.test(name) && /O\/U\s+\d/i.test(name)) {
    return "1st Set Total Games";
  }

  // 4. 1st Set Winner - "Set 1 Winner"
  if (/\bSet\s+1\s+Winner\b/i.test(name)) {
    return "1st Set Winner";
  }

  // 5. Total Games - "Total Games: O/U 3.5" but NOT "Set 1"
  if (/\bTotal\s+Games[:\s]+O\/U\s+\d/i.test(name) || /\bTotal\s+Games\b/i.test(name)) {
    if (!/\bSet\s+1\b/i.test(name)) {
      return "Total Games";
    }
  }

  // 6. Moneyline - "Player vs Player"
  // Must NOT contain tennis-specific keywords
  if (/\s+vs\.?\s+/i.test(name)) {
    const hasTennisKeyword = /Set\s+Handicap|Total\s+Sets|Total\s+Games|Set\s+\d|O\/U/i.test(name);
    if (!hasTennisKeyword) {
      return "Moneyline";
    }
  }

  // Everything else goes to Other
  return "Other";
}

/**
 * Group markets into super drawers for Tennis VS events
 */
export function groupTennisMarketsIntoDrawers(
  markets: UIMarket[]
): SuperDrawer[] {
  const groups: Record<TennisDrawerName, UIMarket[]> = {
    Moneyline: [],
    "Set Handicap": [],
    "Total Sets": [],
    "Total Games": [],
    "1st Set Winner": [],
    "1st Set Total Games": [],
    Other: [],
  };

  markets.forEach((market) => {
    const category = categorizeTennisMarket(market);
    groups[category].push(market);
  });

  // Convert to array of SuperDrawers, filtering out empty ones
  return TENNIS_DRAWER_ORDER.filter((name) => groups[name].length > 0).map(
    (name, index) => ({
      id: `td-${index}`,
      name,
      markets: groups[name],
    })
  );
}

/**
 * Extract team names from a "vs" market name
 * E.g., "Draw (Everton FC vs. Leeds United FC)" → ["Everton FC", "Leeds United FC"]
 */
function extractTeamNames(markets: UIMarket[]): Set<string> {
  const teamNames = new Set<string>();

  for (const market of markets) {
    // Look for "vs" pattern: "Team1 vs Team2" or "... (Team1 vs Team2)"
    const vsMatch = market.name.match(/([^(]+?)\s+vs\.?\s+([^)]+)/i);
    if (vsMatch) {
      // Clean up team names (remove extra whitespace, parentheses remnants)
      const team1 = vsMatch[1].replace(/^\(/, '').trim();
      const team2 = vsMatch[2].replace(/\)$/, '').trim();
      if (team1) teamNames.add(team1);
      if (team2) teamNames.add(team2);
    }
  }

  return teamNames;
}

/**
 * Group markets into super drawers for sports events
 */
export function groupMarketsIntoDrawers(
  markets: UIMarket[],
  isSportsEvent: boolean
): SuperDrawer[] | null {
  if (!isSportsEvent) return null;

  // Check if this is a Tennis VS event first
  if (isTennisVsEvent(markets)) {
    return groupTennisMarketsIntoDrawers(markets);
  }

  // Check if this is an esports VS event (PRD-EV2)
  if (isEsportsVsEvent(markets)) {
    return groupEsportsMarketsIntoDrawers(markets);
  }

  // Check if this is a "game" event (has Moneyline with "vs")
  const hasMoneyline = markets.some((m) => /\s+vs\.?\s+/i.test(m.name));
  if (!hasMoneyline) return null;

  // Extract team names from "vs" markets to help categorize team-only markets
  const teamNames = extractTeamNames(markets);

  const groups: Record<SuperDrawerName, UIMarket[]> = {
    Moneyline: [],
    Spreads: [],
    Totals: [],
    "1st Half Moneyline": [],
    "1st Half Spreads": [],
    "1st Half Totals": [],
    "Team Totals": [],
    Touchdowns: [],
    Rushing: [],
    Receiving: [],
    Other: [],  // Markets that don't fit any category
  };

  markets.forEach((market) => {
    const category = categorizeMarket(market);
    if (category && groups[category]) {
      groups[category].push(market);
    } else {
      // Check if market name matches a team name (soccer/football moneyline)
      // E.g., "Leeds United FC" matches team extracted from "Everton FC vs. Leeds United FC"
      const isTeamMarket = teamNames.has(market.name.trim());
      if (isTeamMarket) {
        groups.Moneyline.push(market);
      } else {
        // Markets that don't match any pattern go to "Other"
        groups.Other.push(market);
      }
    }
  });

  // Convert to array of SuperDrawers, filtering out empty ones
  return SUPER_DRAWER_ORDER.filter((name) => groups[name].length > 0).map(
    (name, index) => ({
      id: `sd-${index}`,
      name,
      markets: groups[name],
    })
  );
}

/**
 * Convert PolymarketPosition to UI Position
 */
export function toUIPosition(
  pos: PolymarketPosition,
  marketName: string,
  marketId: string,
  outcome: "Yes" | "No"
): Position {
  const invested = pos.size * pos.avgPrice;
  const value = pos.size * pos.curPrice;
  const change = value - invested;
  const pnlPercent = invested > 0 ? (change / invested) * 100 : 0;

  return {
    id: pos.asset,
    market: marketName,
    marketId,
    outcome,
    shares: pos.size,
    avgPrice: pos.avgPrice * 100, // Convert to cents
    invested,
    value,
    change,
    pnlPercent,
  };
}

/**
 * Convert PolymarketOrder to UI OpenOrder
 */
export function toUIOpenOrder(
  order: PolymarketOrder,
  marketName: string,
  outcome: "Yes" | "No"
): OpenOrder {
  const originalSize = parseFloat(order.original_size);
  const sizeMatched = parseFloat(order.size_matched);
  const price = parseFloat(order.price);

  return {
    id: order.id,
    order: outcome,
    type: order.side === "BUY" ? "Buy" : "Sell",
    value: (originalSize - sizeMatched) * price,
    shares: `${sizeMatched.toFixed(2)}/${originalSize.toFixed(2)}`,
    filledShares: sizeMatched,
    totalShares: originalSize,
    limitPrice: price * 100, // Convert to cents
    marketName,
    tokenId: order.asset_id,
  };
}

/**
 * Month name to number mapping for chronological sorting
 */
const MONTH_ORDER: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

/**
 * Extract a sortable value from a market name for natural sorting
 * Handles: months, years, O/U numbers, pure numbers, etc.
 */
function extractSortKey(name: string): { prefix: string; numericValue: number | null; suffix: string } {
  const lowerName = name.toLowerCase();

  // Check for month names and extract for chronological sorting
  for (const [monthName, monthNum] of Object.entries(MONTH_ORDER)) {
    const monthRegex = new RegExp(`\\b${monthName}\\b`, 'i');
    if (monthRegex.test(lowerName)) {
      // Extract year if present (e.g., "January 2025")
      const yearMatch = name.match(/\b(20\d{2})\b/);
      const year = yearMatch ? parseInt(yearMatch[1]) : 2000;
      return {
        prefix: name.replace(monthRegex, '').replace(/\b20\d{2}\b/, '').trim(),
        numericValue: year * 100 + monthNum, // Year*100 + month for proper ordering
        suffix: '',
      };
    }
  }

  // Check for O/U (Over/Under) patterns like "O/U 47.5" or "Team O/U 9.5"
  const ouMatch = name.match(/O\/U\s*([\d.]+)/i);
  if (ouMatch) {
    const prefix = name.substring(0, name.indexOf(ouMatch[0])).trim();
    return {
      prefix,
      numericValue: parseFloat(ouMatch[1]),
      suffix: name.substring(name.indexOf(ouMatch[0]) + ouMatch[0].length).trim(),
    };
  }

  // Check for spread patterns like "+4.5" or "-3.5"
  const spreadMatch = name.match(/([+-]?\d+\.?\d*)\s*$/);
  if (spreadMatch) {
    const prefix = name.substring(0, name.lastIndexOf(spreadMatch[0])).trim();
    return {
      prefix,
      numericValue: parseFloat(spreadMatch[1]),
      suffix: '',
    };
  }

  // Check for any number in the name for natural sorting
  const numberMatch = name.match(/(\d+\.?\d*)/);
  if (numberMatch) {
    const idx = name.indexOf(numberMatch[0]);
    return {
      prefix: name.substring(0, idx),
      numericValue: parseFloat(numberMatch[1]),
      suffix: name.substring(idx + numberMatch[0].length),
    };
  }

  return { prefix: name, numericValue: null, suffix: '' };
}

/**
 * Natural sort comparison for market names
 * Handles numbers, months, O/U values, spreads, etc.
 */
function naturalCompare(a: string, b: string): number {
  const keyA = extractSortKey(a);
  const keyB = extractSortKey(b);

  // First compare prefixes (text before the number)
  const prefixCompare = keyA.prefix.localeCompare(keyB.prefix, undefined, { sensitivity: 'base' });
  if (prefixCompare !== 0) return prefixCompare;

  // Then compare numeric values
  if (keyA.numericValue !== null && keyB.numericValue !== null) {
    const numCompare = keyA.numericValue - keyB.numericValue;
    if (numCompare !== 0) return numCompare;
  } else if (keyA.numericValue !== null) {
    return -1; // Numbers before non-numbers
  } else if (keyB.numericValue !== null) {
    return 1;
  }

  // Finally compare suffixes
  return keyA.suffix.localeCompare(keyB.suffix, undefined, { sensitivity: 'base' });
}

/**
 * Sort markets by the given option
 * @param direction - "desc" for high-to-low (default), "asc" for low-to-high
 */
export function sortMarkets(
  markets: UIMarket[],
  sortBy: "volume" | "24h" | "probability" | "az",
  direction: "asc" | "desc" = "desc"
): UIMarket[] {
  const multiplier = direction === "asc" ? -1 : 1;

  return [...markets].sort((a, b) => {
    switch (sortBy) {
      case "volume": {
        const volA = parseFloat(a.volume.replace(/[$MK]/g, "")) || 0;
        const volB = parseFloat(b.volume.replace(/[$MK]/g, "")) || 0;
        const multA = a.volume.includes("M")
          ? 1000000
          : a.volume.includes("K")
          ? 1000
          : 1;
        const multB = b.volume.includes("M")
          ? 1000000
          : b.volume.includes("K")
          ? 1000
          : 1;
        return (volB * multB - volA * multA) * multiplier;
      }
      case "24h": {
        const vol24A = parseFloat(a.volume24h.replace(/[$MK]/g, "")) || 0;
        const vol24B = parseFloat(b.volume24h.replace(/[$MK]/g, "")) || 0;
        const mult24A = a.volume24h.includes("M")
          ? 1000000
          : a.volume24h.includes("K")
          ? 1000
          : 1;
        const mult24B = b.volume24h.includes("M")
          ? 1000000
          : b.volume24h.includes("K")
          ? 1000
          : 1;
        return (vol24B * mult24B - vol24A * mult24A) * multiplier;
      }
      case "probability":
        return (b.percentage - a.percentage) * multiplier;
      case "az":
        // Use natural sort for smart alphabetical ordering
        return naturalCompare(a.name, b.name) * multiplier;
      default:
        return 0;
    }
  });
}
