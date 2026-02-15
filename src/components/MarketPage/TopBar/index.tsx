"use client";

/**
 * MarketTopBar - Main navigation bar for the Market Page
 * 
 * Layout:
 * [Markets Button] ---------- [Portfolio | Cash | Deposit | User Menu]
 * 
 * Left side: Navigation back to markets list
 * Right side: Account info, balances, and actions
 */

import Link from "next/link";
import PortfolioStats from "./PortfolioStats";
import DepositButton from "./DepositButton";
import UserMenu from "./UserMenu";

interface MarketTopBarProps {
  /** Callback when user ends their trading session */
  onEndSession?: () => void;
}

export default function MarketTopBar({ onEndSession }: MarketTopBarProps) {
  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Glassmorphism background */}
      <div className="bg-card/80 backdrop-blur-md border-b border-border">
        <div className="flex items-center justify-between h-14 px-4">
          {/* Left Section - Navigation (edge aligned) */}
          <nav className="flex items-center">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-medium text-foreground/80 hover:text-foreground transition-colors"
            >
              {/* Arrow icon */}
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Markets
            </Link>
          </nav>

          {/* Right Section - Account & Actions (edge aligned) */}
          <div className="flex items-center gap-3">
            {/* Portfolio & Cash Stats */}
            <PortfolioStats />

            {/* Deposit Button */}
            <DepositButton />

            {/* Divider */}
            <div className="h-6 w-px bg-border" />

            {/* User Menu */}
            <UserMenu onDisconnect={onEndSession} />
          </div>
        </div>
      </div>
    </header>
  );
}
