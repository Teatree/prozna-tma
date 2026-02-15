"use client";
/**
 * PortfolioStats - Displays user's portfolio value and cash balance
 *
 * Shows:
 * - Portfolio: Total value of all positions (calculated from user positions)
 * - Cash: Available USDC.e balance in Safe wallet
 *
 * Updates automatically via React Query polling
 * Clicking either stat navigates to the user's profile page
 */

import { useMemo } from "react";
import Link from "next/link";
import { useTrading } from "@/providers/TradingProvider";
import usePolygonBalances from "@/hooks/usePolygonBalances";
import useUserPositions from "@/hooks/useUserPositions";

/** Format number as currency with $ prefix */
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export default function PortfolioStats() {
  const { safeAddress, eoaAddress } = useTrading();

  // Fetch USDC balance from Safe wallet
  const { usdcBalance, isLoading: isBalanceLoading } = usePolygonBalances(safeAddress);

  // Fetch user positions to calculate portfolio value
  const { data: positions, isLoading: isPositionsLoading } = useUserPositions(safeAddress);

  // Calculate total portfolio value from positions
  const portfolioValue = useMemo(() => {
    if (!positions || positions.length === 0) return 0;
    return positions.reduce((total, position) => total + (position.currentValue || 0), 0);
  }, [positions]);

  // Don't show anything if user is not connected
  if (!eoaAddress) {
    return null;
  }

  const isLoading = isBalanceLoading || isPositionsLoading;

  return (
    <div className="flex items-center gap-4">
      {/* Portfolio Value - Link to profile */}
      <Link
        href="/profile"
        className="flex items-center gap-2 px-2 py-1 -mx-2 -my-1 rounded hover:bg-muted/50 transition-colors cursor-pointer"
      >
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
          Portfolio
        </span>
        <span className="text-sm font-semibold text-foreground">
          {isLoading ? (
            <span className="animate-pulse">—</span>
          ) : (
            formatCurrency(portfolioValue)
          )}
        </span>
      </Link>

      {/* Divider */}
      <div className="h-4 w-px bg-border" />

      {/* Cash Balance - Link to profile */}
      <Link
        href="/profile"
        className="flex items-center gap-2 px-2 py-1 -mx-2 -my-1 rounded hover:bg-muted/50 transition-colors cursor-pointer"
      >
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
          Cash
        </span>
        <span className="text-sm font-semibold text-foreground">
          {isLoading ? (
            <span className="animate-pulse">—</span>
          ) : (
            formatCurrency(usdcBalance)
          )}
        </span>
      </Link>
    </div>
  );
}
