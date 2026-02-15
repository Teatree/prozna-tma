/**
 * Shared types for the new MarketPage components
 * Based on v0 design interfaces, mapped to Polymarket API data
 */

// Market type used by the UI (derived from EventMarket)
export interface UIMarket {
  id: string;
  slug?: string;
  name: string;
  volume: string;
  volume24h: string;
  percentage: number;
  change: number;
  yesPrice: number;  // In cents (0-100)
  noPrice: number;   // In cents (0-100)
  color: string;
  yesTokenId: string;
  noTokenId: string;
  // Outcome names (may not be Yes/No)
  yesOutcome: string;
  noOutcome: string;
  // Image/icon for the market
  image?: string;
  // User-specific data - can have both Yes and No positions
  position?: {
    outcome: "Yes" | "No";
    shares: number;
    avgPrice: number;
  };
  // Multiple positions (Yes and No)
  positions?: Array<{
    outcome: "Yes" | "No";
    shares: number;
    avgPrice: number;
  }>;
  openOrders?: number;
  // Raw data for API calls
  description?: string;
  closed?: boolean;
  liquidity?: number;
  // Condition ID for API calls (trade history, top holders, etc.)
  conditionId?: string;
  // Additional outcomes for 3+ outcome markets (e.g., Draw in football)
  allOutcomes?: Array<{
    name: string;
    price: number;  // In cents (0-100)
    tokenId: string;
    image?: string;  // Optional outcome-specific image URL
  }>;
  // Outcome-specific images for VS events (e.g., player/team avatars)
  yesOutcomeImage?: string;
  noOutcomeImage?: string;
}

export interface SuperDrawer {
  id: string;
  name: string;
  markets: UIMarket[];
}

export interface OrderBookLevel {
  price: number;   // Price in cents
  size: number;    // Number of shares
  total: number;   // Cumulative USD value
}

export interface UIOrderBook {
  bids: OrderBookLevel[];  // Buy orders (sorted high to low)
  asks: OrderBookLevel[];  // Sell orders (sorted low to high)
  spread: number;
  mid: number;
}

export interface Position {
  id: string;
  market: string;
  marketId: string;
  outcome: "Yes" | "No";
  shares: number;
  avgPrice: number;
  invested: number;
  value: number;
  change: number;
  pnlPercent: number;
}

export interface OpenOrder {
  id: string;
  order: "Yes" | "No";
  type: "Buy" | "Sell";
  value: number;
  shares: string;
  filledShares: number;
  totalShares: number;
  limitPrice: number;
  marketName: string;
  tokenId: string;
}

export interface TradeHistoryItem {
  id: string;
  type: "Buy" | "Sell";
  amount: number;
  shares: number;
  outcome: "Yes" | "No";
  price: number;
  market: string;
  time: string;
}

export interface TopHolder {
  id: string;
  rank: number;
  user: string;
  position: "Yes" | "No";
  shares: number;
  value: number;
}

export type SortOption = "volume" | "24h" | "probability" | "az";
export type TimeRange = "1h" | "6h" | "1d" | "1w" | "1m" | "max";

// Color palette for chart lines
export const CHART_COLORS = [
  "#f59e0b", // amber
  "#3b82f6", // blue
  "#ffffff", // white
  "#22c55e", // green
  "#ef4444", // red
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
];

// SuperDrawer names and order for sports events
export const SUPER_DRAWER_ORDER = [
  "Moneyline",
  "Spreads",
  "Totals",
  "1st Half Moneyline",
  "1st Half Spreads",
  "1st Half Totals",
  "Team Totals",
  "Touchdowns",
  "Rushing",
  "Receiving",
  "Other",  // Markets that don't fit any category
] as const;

export type SuperDrawerName = (typeof SUPER_DRAWER_ORDER)[number];

// Esports SuperDrawer names and order
// Used for esports VS events with Game/Map markets
export const ESPORTS_DRAWER_ORDER = [
  "Moneyline",
  "Spreads",
  "Over/Under",
  "Game 1 Winner",
  "Game 2 Winner",
  "Game 3 Winner",
  "Game 4 Winner",
  "Game 5 Winner",
  "Game 6 Winner",
  "Game 7 Winner",
  "Map 1 Winner",
  "Map 2 Winner",
  "Map 3 Winner",
  "Map 4 Winner",
  "Map 5 Winner",
  "Other",
] as const;

export type EsportsDrawerName = (typeof ESPORTS_DRAWER_ORDER)[number];

// Tennis SuperDrawer names and order
// Used for Tennis VS events
export const TENNIS_DRAWER_ORDER = [
  "Moneyline",
  "Set Handicap",
  "Total Sets",
  "Total Games",
  "1st Set Winner",
  "1st Set Total Games",
  "Other",
] as const;

export type TennisDrawerName = (typeof TENNIS_DRAWER_ORDER)[number];
