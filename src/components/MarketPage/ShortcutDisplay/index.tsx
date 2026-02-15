"use client";

/**
 * ShortcutDisplay - VS matchup display for Sports/Esports/Tennis events
 * Shows outcomes in a vertical row layout with logo boxes, names, and probabilities
 *
 * Used in Overview section for "Shortcut" eligible event types:
 * - Sports VS events
 * - Esports VS events
 * - Tennis VS events
 *
 * Reference: SHORTCUT_IMPLEMENTATION.md Section 2.3 Visual Style Guide
 *
 * Layout (Vertical List):
 * - Header: Start time or "LIVE" indicator
 * - Rows: 2-3 outcome rows (Win/Draw/Loss)
 * - Each row: [Logo Box] [Dot + Name] [Percentage]
 */

import { useState, useEffect } from "react";
import Image from "next/image";
import type { UIMarket } from "../types";

// Colors for outcome indicators (matches chart line colors)
const OUTCOME_COLORS = {
  team1: "#22c55e", // green - Yes/Home team
  team2: "#ef4444", // red - No/Away team (matches chart SPORTS_OUTCOME_COLORS)
  draw: "#6b7280", // gray for Draw
};

export interface ShortcutOutcome {
  name: string;
  probability: number; // 0-100
  image?: string;
  color: string;
}

/** Event/Game status for time display */
export type GameStatus = "upcoming" | "live" | "finished";

interface ShortcutDisplayProps {
  /** Outcomes to display (max 3 for VS with Draw support) */
  outcomes: ShortcutOutcome[];
  /** Optional market image as fallback */
  marketImage?: string;
  /** Compact mode for smaller displays */
  compact?: boolean;
  /** Optional hovered probabilities to override displayed values */
  hoveredProbabilities?: Map<string, number>;
  /** Whether currently hovering (to show hovered values) */
  isHovering?: boolean;
  /** Event slug - used to fetch game time from sports API */
  eventSlug?: string;
  /** Event description - used to parse game time */
  eventDescription?: string;
  /** Whether the market is closed */
  isClosed?: boolean;
  /** Game time (ISO string) - from sports API or parsed from description */
  gameTime?: string;
  /** Game status from sports API (upcoming/live/finished) */
  gameStatus?: GameStatus;
}

/**
 * Extract initials from a name for avatar fallback
 * E.g., "Novak Djokovic" -> "ND"
 */
function getInitials(name: string): string {
  if (!name) return "?";

  // Trim and check for empty/whitespace-only
  const trimmed = name.trim();
  if (!trimmed) return "?";

  // Split by spaces and get first letter of each word
  const words = trimmed.split(/\s+/);
  if (words.length === 1) {
    // Single word - use first 2 characters
    return trimmed.substring(0, 2).toUpperCase();
  }

  // Multiple words - use first letter of first and last word
  const first = words[0]?.[0] || "";
  const last = words[words.length - 1]?.[0] || "";
  return (first + last).toUpperCase();
}

/**
 * Generate a consistent background color from a string
 * Used for avatar fallback when no image is available
 */
function getAvatarColor(name: string): string {
  if (!name) return "#4a5568";

  // Simple hash function for consistent colors
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    const char = name.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }

  // Use predefined color palette for better aesthetics
  const colors = [
    "#ef4444", // red
    "#f97316", // orange
    "#f59e0b", // amber
    "#84cc16", // lime
    "#22c55e", // green
    "#14b8a6", // teal
    "#06b6d4", // cyan
    "#3b82f6", // blue
    "#6366f1", // indigo
    "#8b5cf6", // violet
    "#a855f7", // purple
    "#ec4899", // pink
  ];

  const index = Math.abs(hash) % colors.length;
  return colors[index];
}

/**
 * Outcome Avatar component with image or fallback initials
 * Used in the 2-way horizontal VS layout
 */
function OutcomeAvatar({
  name,
  image,
  size = "default",
}: {
  name: string;
  image?: string;
  color: string;
  size?: "default" | "compact";
}) {
  const [imageError, setImageError] = useState(false);
  const sizeClasses = size === "compact" ? "w-12 h-12" : "w-16 h-16";
  const sizePx = size === "compact" ? 48 : 64;
  const textSize = size === "compact" ? "text-lg" : "text-xl";

  // Show image if available and not errored
  if (image && !imageError) {
    return (
      <div
        className={`${sizeClasses} rounded-xl overflow-hidden shadow-md ring-2 ring-white/10 relative`}
        style={{ backgroundColor: getAvatarColor(name) }}
      >
        <Image
          src={image}
          alt={name}
          width={sizePx}
          height={sizePx}
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
          unoptimized // External images need unoptimized
        />
      </div>
    );
  }

  // Fallback: colored avatar with initials
  return (
    <div
      className={`${sizeClasses} rounded-xl shadow-md ring-2 ring-white/10 flex items-center justify-center`}
      style={{ backgroundColor: getAvatarColor(name) }}
    >
      <span className={`${textSize} font-bold text-white`}>
        {getInitials(name)}
      </span>
    </div>
  );
}

/**
 * Single outcome display (one side of VS) - used in 2-way horizontal layout
 * Icons centered, dots on left side of team name for both teams
 */
function OutcomeDisplay({
  outcome,
  compact = false,
}: {
  outcome: ShortcutOutcome;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      {/* Avatar - centered */}
      <OutcomeAvatar
        name={outcome.name}
        image={outcome.image}
        color={outcome.color}
        size={compact ? "compact" : "default"}
      />

      {/* Name with color indicator - dot always on left */}
      <div className="flex items-center justify-center gap-1.5">
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: outcome.color }}
        />
        <span
          className={`${compact ? "text-xs" : "text-sm"} text-muted-foreground font-medium truncate max-w-[100px] text-center`}
        >
          {outcome.name}
        </span>
      </div>

      {/* Probability - centered, with space above */}
      <span
        className={`${compact ? "text-2xl" : "text-3xl"} font-bold text-foreground tabular-nums text-center`}
      >
        {Math.round(outcome.probability)}%
      </span>
    </div>
  );
}

/**
 * Logo Box component - rounded square with team color and initials
 * Used in the 3-way vertical list layout (with Draw)
 */
function LogoBox({
  name,
  image,
  compact = false,
}: {
  name: string;
  image?: string;
  compact?: boolean;
}) {
  const [imageError, setImageError] = useState(false);
  const sizeClasses = compact ? "w-12 h-12" : "w-14 h-14";
  const sizePx = compact ? 48 : 56;
  const textSize = compact ? "text-base" : "text-lg";

  // Show image if available and not errored
  if (image && !imageError) {
    return (
      <div
        className={`${sizeClasses} rounded-lg overflow-hidden flex-shrink-0`}
        style={{ backgroundColor: getAvatarColor(name) }}
      >
        <Image
          src={image}
          alt={name}
          width={sizePx}
          height={sizePx}
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
          unoptimized // External images need unoptimized
        />
      </div>
    );
  }

  // Fallback: colored box with initials
  return (
    <div
      className={`${sizeClasses} rounded-lg flex items-center justify-center flex-shrink-0`}
      style={{ backgroundColor: getAvatarColor(name) }}
    >
      <span className={`${textSize} font-bold text-white`}>
        {getInitials(name)}
      </span>
    </div>
  );
}

/**
 * Outcome Row component - horizontal row for 3-way vertical list layout
 * [Logo Box] [Dot + Name] [Percentage]
 */
function OutcomeRow({
  outcome,
  compact = false,
}: {
  outcome: ShortcutOutcome;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      {/* Logo Box with initials */}
      <LogoBox name={outcome.name} image={outcome.image} compact={compact} />

      {/* Dot + Name section */}
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: outcome.color }}
        />
        <span
          className={`${compact ? "text-sm" : "text-base"} text-muted-foreground font-medium truncate`}
        >
          {outcome.name}
        </span>
      </div>

      {/* Percentage - right aligned */}
      <span
        className={`${compact ? "text-xl" : "text-2xl"} font-bold text-foreground tabular-nums flex-shrink-0`}
      >
        {Math.round(outcome.probability)}%
      </span>
    </div>
  );
}

/**
 * Format time remaining until game start
 * Returns strings like "Today at 15:00", "Tomorrow at 15:00", "Feb 23 at 15:00"
 */
function formatGameStartDisplay(gameTime: Date): string {
  const now = new Date();
  const today = new Date(now);
  const tomorrow = new Date(now);

  // Reset hours to compare dates only
  today.setHours(0, 0, 0, 0);
  tomorrow.setDate(today.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  const gameDate = new Date(gameTime);
  const gameDateOnly = new Date(gameDate);
  gameDateOnly.setHours(0, 0, 0, 0);

  const timeString = gameDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  // Check if today
  if (gameDateOnly.getTime() === today.getTime()) {
    return `Today at ${timeString}`;
  }

  // Check if tomorrow
  if (gameDateOnly.getTime() === tomorrow.getTime()) {
    return `Tomorrow at ${timeString}`;
  }

  // Otherwise date
  const dateString = gameDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateString} at ${timeString}`;
}

/**
 * Time Header component - displays event time, countdown, LIVE, or Finished status
 * Used at the top of both 2-way and 3-way layouts
 *
 * Status determination priority:
 * 1. Market Closed -> Finished
 * 2. Time Future -> Upcoming (Override)
 * 3. API Live -> Live
 * 4. Time Past < 4h -> Live (Override API finished)
 * 5. API Finished -> Finished
 * 6. Time Past -> Auto-Live (Fallback)
 */
function TimeHeader({
  gameTime,
  gameStatus,
  isClosed,
}: {
  gameTime?: string;
  gameStatus?: GameStatus;
  isClosed?: boolean;
}) {
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch by only rendering time-dependent content on client
  useEffect(() => {
    setMounted(true);
  }, []);

  // 1. Hydration Barrier
  if (!mounted) {
    return (
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
        <div className="bg-muted border border-border rounded-full px-4 py-1 h-[26px] w-[100px] animate-pulse"></div>
      </div>
    );
  }

  // 2. Client-side Status Logic — trust the locally-computed gameStatus prop
  //    Status is determined in Dashboard from market data (no external API dependency)
  let displayStatus: "upcoming" | "live" | "finished" = "upcoming";

  if (isClosed) {
    displayStatus = "finished";
  } else if (gameStatus) {
    displayStatus = gameStatus;
  } else if (gameTime) {
    // Fallback: determine from gameTime if no status provided
    const gameDate = new Date(gameTime);
    if (!isNaN(gameDate.getTime())) {
      const now = new Date();
      displayStatus = now < gameDate ? "upcoming" : "live";
    }
  }

  // Render determined status
  if (displayStatus === "live") {
    return (
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
        <div className="bg-red-500/20 border border-red-500/40 rounded-full px-4 py-1 flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
          </span>
          <span className="text-xs font-semibold text-red-400 uppercase tracking-wide">
            Live
          </span>
        </div>
      </div>
    );
  }

  if (displayStatus === "finished") {
    return (
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
        <div className="bg-muted border border-border rounded-full px-4 py-1">
          <span className="text-xs text-muted-foreground">Finished</span>
        </div>
      </div>
    );
  }

  // Upcoming: Show countdown/start time
  if (gameTime) {
    const gameDate = new Date(gameTime);
    const timeDisplay = formatGameStartDisplay(gameDate);
    return (
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
        <div className="bg-muted border border-border rounded-full px-4 py-1">
          <span className="text-xs text-muted-foreground">{timeDisplay}</span>
        </div>
      </div>
    );
  }

  // Fallback
  return (
    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
      <div className="bg-muted border border-border rounded-full px-4 py-1 text-xs text-muted-foreground">
        <span className="opacity-50">—</span>
      </div>
    </div>
  );
}

/**
 * Main ShortcutDisplay component
 * - 2-way markets: Horizontal VS layout (Team1 vs Team2)
 * - 3-way markets (with Draw): Vertical list layout with rows
 */
export default function ShortcutDisplay({
  outcomes,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  marketImage: _marketImage,
  compact = false,
  hoveredProbabilities,
  isHovering = false,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  eventSlug: _eventSlug,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  eventDescription: _eventDescription,
  isClosed,
  gameTime,
  gameStatus,
}: ShortcutDisplayProps) {
  // Ensure we have at least 2 outcomes for display
  if (outcomes.length < 2) {
    return null;
  }

  // Determine finished state for styling — trust the locally-computed gameStatus prop
  const isFinished = isClosed || gameStatus === "finished";

  // Apply hovered probabilities if hovering
  const displayedOutcomes = outcomes.map((outcome, index) => {
    if (isHovering && hoveredProbabilities) {
      // For 3-way separate markets (soccer), all keys end with "-yes"
      // For single market with 3 outcomes, keys are "-yes", "-no", "-draw"
      const isThreeWaySeparate = outcomes.length >= 3;

      if (isThreeWaySeparate) {
        // Collect all values ending with "-yes" and match by index
        const yesValues: number[] = [];
        hoveredProbabilities.forEach((value, key) => {
          if (key.endsWith("-yes")) {
            yesValues.push(value);
          }
        });
        // Match by index if we have enough values
        if (yesValues.length > index) {
          return { ...outcome, probability: yesValues[index] };
        }
      } else {
        // Single market case: use -yes/-no suffixes
        const marketIdSuffix = index === 0 ? "-yes" : "-no";
        let hoveredValue: number | undefined;
        hoveredProbabilities.forEach((value, key) => {
          if (key.endsWith(marketIdSuffix)) {
            hoveredValue = value;
          }
        });
        if (hoveredValue !== undefined) {
          return { ...outcome, probability: hoveredValue };
        }
      }
    }
    return outcome;
  });

  // Check if this is a 3-way market (with Draw)
  const isThreeWay = outcomes.length >= 3;

  // Container classes with faded styling for finished events
  const containerClasses = `bg-card rounded-xl border border-border relative ${isFinished ? "opacity-60" : ""
    }`;

  // For 3-way markets, use vertical list layout
  if (isThreeWay) {
    // Reorder outcomes: Team2 (No/Away), Draw, Team1 (Yes/Home)
    const team1 = displayedOutcomes[0]; // Yes/Home
    const team2 = displayedOutcomes[1]; // No/Away
    const draw = displayedOutcomes[2];  // Draw
    const orderedOutcomes = [team2, draw, team1];

    return (
      <div className={containerClasses}>
        {/* Time Header */}
        <TimeHeader
          gameTime={gameTime}
          gameStatus={gameStatus}
          isClosed={isClosed}
        />

        {/* Outcome Rows - vertical list */}
        <div className={`flex flex-col ${compact ? "gap-3 p-3 pt-5" : "gap-4 p-4 pt-6"}`}>
          {orderedOutcomes.map((outcome, index) => (
            <OutcomeRow key={index} outcome={outcome} compact={compact} />
          ))}
        </div>
      </div>
    );
  }

  // For 2-way markets, use horizontal VS layout
  const leftOutcome = displayedOutcomes[0];
  const rightOutcome = displayedOutcomes[1];

  return (
    <div className={`${containerClasses} p-4 sm:p-6`}>
      {/* Time Header */}
      <TimeHeader
        gameTime={gameTime}
        gameStatus={gameStatus}
        isClosed={isClosed}
      />

      {/* Main VS layout - 3 column grid */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-2">
        {/* Left Side (Team 1) */}
        <div className="flex justify-center">
          <OutcomeDisplay outcome={leftOutcome} compact={compact} />
        </div>

        {/* VS Indicator - centered column */}
        <div className="flex flex-col items-center justify-center px-4">
          <span
            className={`${compact ? "text-lg" : "text-xl"} font-bold italic text-muted-foreground/50 uppercase tracking-wide`}
          >
            vs
          </span>
        </div>

        {/* Right Side (Team 2) */}
        <div className="flex justify-center">
          <OutcomeDisplay outcome={rightOutcome} compact={compact} />
        </div>
      </div>
    </div>
  );
}

/**
 * Round probabilities ensuring they sum to 100%
 * Uses largest remainder method for fair distribution
 */
function roundProbabilities(probs: number[]): number[] {
  // Floor all values
  const floored = probs.map((p) => Math.floor(p));
  const remainders = probs.map((p, i) => ({
    index: i,
    remainder: p - floored[i],
  }));

  // Calculate how many we need to round up
  const flooredSum = floored.reduce((a, b) => a + b, 0);
  const toDistribute = 100 - flooredSum;

  // Sort by remainder descending and distribute to those with largest remainders
  remainders.sort((a, b) => b.remainder - a.remainder);

  const result = [...floored];
  for (let i = 0; i < toDistribute && i < remainders.length; i++) {
    result[remainders[i].index]++;
  }

  return result;
}

/**
 * Helper function to convert a UIMarket to ShortcutOutcome array
 * Used by parent components to prepare data for ShortcutDisplay
 */
export function marketToShortcutOutcomes(market: UIMarket): ShortcutOutcome[] {
  const outcomes: ShortcutOutcome[] = [];

  // Use outcome names directly from the market data
  outcomes.push({
    name: market.yesOutcome || "Yes",
    probability: market.yesPrice,
    image: market.yesOutcomeImage,
    color: OUTCOME_COLORS.team1,
  });

  outcomes.push({
    name: market.noOutcome || "No",
    probability: market.noPrice,
    image: market.noOutcomeImage,
    color: OUTCOME_COLORS.team2,
  });

  // Check for 3-way markets with Draw (e.g., football)
  if (market.allOutcomes && market.allOutcomes.length === 3) {
    const drawOutcome = market.allOutcomes.find(
      (o) => o.name.toLowerCase() === "draw" || o.name.toLowerCase() === "tie"
    );
    if (drawOutcome) {
      outcomes.push({
        name: drawOutcome.name,
        probability: drawOutcome.price,
        image: drawOutcome.image,
        color: OUTCOME_COLORS.draw,
      });
    }
  }

  // Round probabilities to ensure they sum to 100%
  const rawProbs = outcomes.map((o) => o.probability);
  const roundedProbs = roundProbabilities(rawProbs);
  outcomes.forEach((o, i) => {
    o.probability = roundedProbs[i];
  });

  return outcomes;
}

/**
 * Helper function to check if the event type is eligible for Shortcut display
 * Based on EVENT_TYPES.md: Sports VS, Esports VS, Tennis VS
 */
export function isShortcutEligible(
  markets: UIMarket[],
  isSportsEvent: boolean
): boolean {
  if (!isSportsEvent) return false;
  if (markets.length === 0) return false;

  // Check for "vs" pattern in any market name (indicates VS event)
  const hasVsMarket = markets.some((m) => /\s+vs\.?\s+/i.test(m.name));

  // Check for "Match Winner" pattern (esports)
  const hasMatchWinner = markets.some((m) =>
    /\bMatch\s+Winner\b/i.test(m.name)
  );

  return hasVsMarket || hasMatchWinner;
}

/**
 * Get the Moneyline market for a sports event (the main VS market)
 */
export function getMoneylineMarket(markets: UIMarket[]): UIMarket | null {
  // First check for "vs" pattern (most common)
  const vsMarket = markets.find((m) => /\s+vs\.?\s+/i.test(m.name));
  if (vsMarket) return vsMarket;

  // Check for "Match Winner" pattern (esports)
  const matchWinnerMarket = markets.find((m) =>
    /\bMatch\s+Winner\b/i.test(m.name)
  );
  if (matchWinnerMarket) return matchWinnerMarket;

  return null;
}

/**
 * Detect if markets form a 3-way separate moneyline (soccer style)
 * Returns the 3 markets: [team1Market, team2Market, drawMarket] or null
 *
 * Soccer/Football events have 3 separate binary markets:
 * - Team1 Win (groupItemTitle = "Team1")
 * - Team2 Win (groupItemTitle = "Team2")
 * - Draw (name or question contains "draw")
 */
export function get3WayMoneylineMarkets(markets: UIMarket[]): {
  team1: UIMarket;
  team2: UIMarket;
  draw: UIMarket;
} | null {
  // Find Draw market first (most distinct)
  const drawMarket = markets.find((m) =>
    /\bdraw\b/i.test(m.name) || /\bdraw\b/i.test(m.description || "")
  );

  if (!drawMarket) return null;

  // Extract team names from a "vs" market or the draw market's name
  let team1Name: string | null = null;
  let team2Name: string | null = null;

  // Check if any market has "vs" pattern to extract team names
  for (const market of markets) {
    // Try pattern "Draw (Team1 vs Team2)" first - common for soccer
    const drawVsMatch = market.name.match(/\(\s*(.+?)\s+vs\.?\s+(.+?)\s*\)/i);
    if (drawVsMatch) {
      team1Name = drawVsMatch[1].trim();
      team2Name = drawVsMatch[2].trim();
      break;
    }
    // Try standard "Team1 vs Team2" pattern
    const vsMatch = market.name.match(/^(.+?)\s+vs\.?\s+(.+?)$/i);
    if (vsMatch) {
      team1Name = vsMatch[1].trim();
      team2Name = vsMatch[2].trim();
      break;
    }
  }

  // If no "vs" pattern, can't identify teams
  if (!team1Name || !team2Name) return null;

  // Find team markets by matching name
  const team1Market = markets.find((m) =>
    m !== drawMarket &&
    (m.name.toLowerCase().includes(team1Name!.toLowerCase()) ||
     m.name.toLowerCase() === team1Name!.toLowerCase())
  );

  const team2Market = markets.find((m) =>
    m !== drawMarket &&
    m !== team1Market &&
    (m.name.toLowerCase().includes(team2Name!.toLowerCase()) ||
     m.name.toLowerCase() === team2Name!.toLowerCase())
  );

  if (!team1Market || !team2Market) return null;

  return { team1: team1Market, team2: team2Market, draw: drawMarket };
}

/**
 * Check if markets form a 3-way separate moneyline (soccer style)
 */
export function is3WayMoneylineWithSeparateMarkets(markets: UIMarket[]): boolean {
  return get3WayMoneylineMarkets(markets) !== null;
}

/**
 * Convert 3 separate moneyline markets to ShortcutOutcome array
 * Used for soccer/football events with Team1/Draw/Team2 as separate binary markets
 */
export function separateMarketsToShortcutOutcomes(
  markets3Way: { team1: UIMarket; team2: UIMarket; draw: UIMarket }
): ShortcutOutcome[] {
  const outcomes: ShortcutOutcome[] = [];

  // Team1 (Yes probability of team1 market)
  outcomes.push({
    name: markets3Way.team1.name,
    probability: markets3Way.team1.yesPrice, // Yes price = team1 win probability
    image: markets3Way.team1.image,
    color: OUTCOME_COLORS.team1,
  });

  // Team2 (Yes probability of team2 market)
  outcomes.push({
    name: markets3Way.team2.name,
    probability: markets3Way.team2.yesPrice, // Yes price = team2 win probability
    image: markets3Way.team2.image,
    color: OUTCOME_COLORS.team2,
  });

  // Draw (Yes probability of draw market)
  outcomes.push({
    name: "Draw",
    probability: markets3Way.draw.yesPrice, // Yes price = draw probability
    image: markets3Way.draw.image,
    color: OUTCOME_COLORS.draw,
  });

  // Note: Don't round probabilities for separate markets - they should match the chart exactly
  // The chart fetches real-time values, so the shortcut should show the same raw values

  return outcomes;
}
