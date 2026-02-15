"use client";

import Link from "next/link";
import { cn } from "@/utils/classNames";
import useTopHolders, { type Holder } from "@/hooks/useTopHolders";

interface TopHoldersProps {
  eventSlug: string;
  marketId?: string;
  conditionId?: string;
  yesTokenId?: string;
  noTokenId?: string;
}

function formatShares(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

function formatPrice(value: number): string {
  return `${(value * 100).toFixed(1)}¢`;
}

function formatPnL(value: number): string {
  const prefix = value >= 0 ? "+$" : "-$";
  const absValue = Math.abs(value);
  if (absValue >= 1000000) return `${prefix}${(absValue / 1000000).toFixed(2)}M`;
  if (absValue >= 1000) return `${prefix}${(absValue / 1000).toFixed(2)}K`;
  return `${prefix}${absValue.toFixed(2)}`;
}

function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Generate a deterministic color based on address
function getAvatarColor(address: string): string {
  const colors = [
    "from-red-500 to-orange-500",
    "from-orange-500 to-yellow-500",
    "from-yellow-500 to-green-500",
    "from-green-500 to-teal-500",
    "from-teal-500 to-cyan-500",
    "from-cyan-500 to-blue-500",
    "from-blue-500 to-indigo-500",
    "from-indigo-500 to-purple-500",
    "from-purple-500 to-pink-500",
    "from-pink-500 to-red-500",
  ];
  const hash = address.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

export default function TopHolders({
  marketId,
  conditionId,
  yesTokenId,
  noTokenId,
}: TopHoldersProps) {
  // Use conditionId if provided, otherwise fall back to marketId
  const effectiveConditionId = conditionId || marketId;

  const { data, isLoading, error } = useTopHolders({
    conditionId: effectiveConditionId,
    yesTokenId,
    noTokenId,
    limit: 20, // Polymarket API max is 20
    enabled: !!effectiveConditionId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          <div className="w-4 h-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
          <span className="text-sm">Loading top holders...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-sm">Failed to load top holders</p>
      </div>
    );
  }

  if (data?.unavailable) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <p className="text-sm font-medium">Top holders not available</p>
        <p className="text-xs mt-1 opacity-60">
          View top holders on <a href="https://polymarket.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Polymarket.com</a>
        </p>
      </div>
    );
  }

  if (!effectiveConditionId) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-sm">Select a market to view top holders</p>
      </div>
    );
  }

  const yesHolders = data?.yes || [];
  const noHolders = data?.no || [];
  const yesCount = data?.yesCount || yesHolders.length;
  const noCount = data?.noCount || noHolders.length;

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Yes Holders Column */}
      <HoldersTable
        holders={yesHolders}
        totalCount={yesCount}
        outcome="Yes"
        outcomeBgColor="bg-green-500/20"
        outcomeTextColor="text-green-400"
        outcomeBorderColor="border-green-500/30"
      />

      {/* No Holders Column */}
      <HoldersTable
        holders={noHolders}
        totalCount={noCount}
        outcome="No"
        outcomeBgColor="bg-red-500/20"
        outcomeTextColor="text-red-400"
        outcomeBorderColor="border-red-500/30"
      />
    </div>
  );
}

interface HoldersTableProps {
  holders: Holder[];
  totalCount: number;
  outcome: string;
  outcomeBgColor: string;
  outcomeTextColor: string;
  outcomeBorderColor: string;
}

function HoldersTable({
  holders,
  totalCount,
  outcome,
  outcomeBgColor,
  outcomeTextColor,
  outcomeBorderColor,
}: HoldersTableProps) {
  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className={cn(
          "px-2 py-0.5 text-xs font-medium rounded border",
          outcomeBgColor,
          outcomeTextColor,
          outcomeBorderColor
        )}>
          {outcome}
        </span>
        <span className="text-xs text-muted-foreground">
          {totalCount} holders
        </span>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-[auto_1fr_80px_70px_90px] gap-2 px-2 py-1 text-[11px] text-muted-foreground uppercase tracking-wide border-b border-border">
        <span></span>
        <span>Holder</span>
        <span className="text-right">Shares</span>
        <span className="text-right">Avg Entry</span>
        <span className="text-right">P&L</span>
      </div>

      {/* Holders List */}
      {holders.length === 0 ? (
        <div className="text-center py-4 text-muted-foreground text-xs">
          No holders found
        </div>
      ) : (
        <div className="space-y-0.5">
          {holders.map((holder, index) => (
            <HolderRow key={holder.address || index} holder={holder} rank={index + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

interface HolderRowProps {
  holder: Holder;
  rank: number;
}

function HolderRow({ holder, rank }: HolderRowProps) {
  const displayName = holder.username || shortenAddress(holder.address);
  const avatarColor = getAvatarColor(holder.address);
  const isProfitable = holder.pnl >= 0;
  const profileUrl = `/profile/${holder.address}`;

  return (
    <div className="grid grid-cols-[auto_1fr_80px_70px_90px] gap-2 px-2 py-1.5 items-center hover:bg-muted/30 rounded text-[13px]">
      {/* Rank */}
      <span className="text-muted-foreground w-5 text-right text-[11px]">
        #{rank}
      </span>

      {/* Avatar & Name - Clickable link to user profile */}
      <Link
        href={profileUrl}
        className="flex items-center gap-2 min-w-0 hover:opacity-80 transition-opacity"
        title={`View ${holder.username || holder.address} profile`}
      >
        {holder.avatar ? (
          <img
            src={holder.avatar}
            alt=""
            className="w-5 h-5 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <div className={cn(
            "w-5 h-5 rounded-full bg-gradient-to-br flex-shrink-0 flex items-center justify-center text-[8px] font-bold text-white",
            avatarColor
          )}>
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="truncate text-foreground hover:text-primary max-w-[120px]">
          {displayName}
        </span>
      </Link>

      {/* Shares */}
      <span className="text-right text-foreground font-medium">
        {formatShares(holder.shares)}
      </span>

      {/* Avg Entry */}
      <span className="text-right text-muted-foreground">
        {holder.avgEntry > 0 ? formatPrice(holder.avgEntry) : "-"}
      </span>

      {/* P&L */}
      <span className={cn(
        "text-right font-medium",
        isProfitable ? "text-green-400" : "text-red-400"
      )}>
        {holder.pnl !== 0 ? formatPnL(holder.pnl) : "-"}
      </span>
    </div>
  );
}

