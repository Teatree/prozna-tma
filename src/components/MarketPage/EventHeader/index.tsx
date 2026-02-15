"use client";

/**
 * EventHeader - Full-width header displaying event information
 * 
 * Shows event title, key stats (volume, liquidity), and end date
 * Spans the full width of the viewport similar to Stand.trade
 */

import { formatVolume, formatDateTime } from "@/utils/formatting";

interface EventHeaderProps {
  title: string;
  image?: string;
  icon?: string;
  volume?: number;
  volume24h?: number;
  liquidity?: number;
  startDate?: string;
  endDate?: string;
  closed?: boolean;
  countdown?: string;
}

export default function EventHeader({
  title,
  image,
  icon,
  volume = 0,
  volume24h = 0,
  liquidity = 0,
  startDate,
  endDate,
  closed,
  countdown,
}: EventHeaderProps) {
  const displayImage = image || icon;

  return (
    <div className="w-full bg-card border-b border-border">
      <div className="flex items-start gap-3 px-4 py-2.5">
        {/* Event Icon/Image */}
        {displayImage && (
          <img
            src={displayImage}
            alt=""
            className="w-12 h-12 rounded-lg object-cover flex-shrink-0 mt-0.5"
          />
        )}

        {/* Title and Stats Column */}
        <div className="flex flex-col gap-0.5 min-w-0 flex-shrink">
          {/* Event Title */}
          <h1 className="text-base font-semibold text-foreground truncate max-w-[750px]">
            {title}
          </h1>

          {/* Stats - Underneath title */}
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>Vol</span>
            <span className="text-foreground font-medium">{formatVolume(volume)}</span>
            <span className="mx-1.5">·</span>
            <span>24h</span>
            <span className="text-green-400 font-medium">{formatVolume(volume24h)}</span>
            <span className="mx-1.5">·</span>
            <span>Liq</span>
            <span className="text-foreground font-medium">{formatVolume(liquidity)}</span>
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Dates - Right aligned */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
          {startDate && (
            <>
              <span>Start</span>
              <span className="text-foreground font-medium">{formatDateTime(startDate)}</span>
            </>
          )}
          {startDate && endDate && <span className="mx-1.5">·</span>}
          {endDate && (
            <>
              <span>End</span>
              <span className="text-foreground font-medium">{formatDateTime(endDate)}</span>
            </>
          )}
          {countdown && (
            <span className="text-orange-400 ml-1">({countdown})</span>
          )}
          {closed && (
            <span className="ml-2 px-1.5 py-0.5 text-[10px] font-medium rounded bg-red-500/20 text-red-400 border border-red-500/30">
              Closed
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
