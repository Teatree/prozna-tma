"use client"

import Link from "next/link"
import { ChevronLeft, Moon, Sun, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useWallet } from "@/providers/WalletContext"
import { useTrading } from "@/providers/TradingProvider"
import usePolygonBalances from "@/hooks/usePolygonBalances"
import useUserPositions from "@/hooks/useUserPositions"
import SearchBar from "./SearchBar"
import { useMemo } from "react"

interface TopNavBarProps {
  isDarkMode: boolean
  onToggleDarkMode: () => void
}

export default function TopNavBar({ isDarkMode, onToggleDarkMode }: TopNavBarProps) {
  const { authenticated, isConnecting } = useWallet()
  const { safeAddress } = useTrading()
  const { usdcBalance, isLoading: isBalanceLoading } = usePolygonBalances(
    safeAddress as `0x${string}` | undefined
  )
  const { data: positions, isLoading: isPositionsLoading } = useUserPositions(
    safeAddress as string | undefined
  )

  const portfolioValue = useMemo(() => {
    if (!positions) return 0
    return positions.reduce((sum, p) => sum + p.size * p.curPrice, 0)
  }, [positions])

  const profileHref = safeAddress ? `/profile/${safeAddress}` : "/profile"

  return (
    <header className="border-b border-border bg-background shrink-0 sticky top-0 z-50">
      <div className="flex items-center justify-between px-3 py-1.5 gap-2">
        <Link
          href="/"
          className="flex items-center gap-1 text-xs lg:text-xs text-[10px] text-foreground hover:text-muted-foreground transition-colors shrink-0"
        >
          <ChevronLeft className="h-3.5 w-3.5 lg:h-3.5 lg:w-3.5 h-3 w-3" />
          <span className="font-medium">Markets</span>
        </Link>

        <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
          {/* Search - desktop/tablet inline */}
          <div className="hidden sm:block w-44 lg:w-52">
            <SearchBar />
          </div>
          <div className="hidden sm:block h-3 lg:h-3.5 w-px bg-border/60" />
          <Link
            href={profileHref}
            className="flex items-center gap-1 lg:gap-1.5 text-[9px] lg:text-xs hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="text-muted-foreground uppercase tracking-wide text-[8px] lg:text-[10px]">Portfolio</span>
            <span className="font-semibold text-foreground">
              {isConnecting || isPositionsLoading || (authenticated && !safeAddress) ? (
                <span className="animate-pulse">...</span>
              ) : !authenticated ? (
                "$0"
              ) : (
                `$${portfolioValue.toFixed(0)}`
              )}
            </span>
          </Link>
          <div className="h-3 lg:h-3.5 w-px bg-border/60" />
          <Link
            href={profileHref}
            className="flex items-center gap-1 lg:gap-1.5 text-[9px] lg:text-xs hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="text-muted-foreground uppercase tracking-wide text-[8px] lg:text-[10px]">Cash</span>
            <span className="font-semibold text-foreground">
              {isConnecting || isBalanceLoading || (authenticated && !safeAddress) ? (
                <span className="animate-pulse">...</span>
              ) : !authenticated ? (
                "$0"
              ) : (
                `$${usdcBalance.toFixed(0)}`
              )}
            </span>
          </Link>
          <Button
            size="sm"
            className="h-5 lg:h-6 px-2 lg:px-2.5 text-[10px] lg:text-xs bg-blue-600 hover:bg-blue-500 text-white font-medium rounded"
          >
            Deposit
          </Button>
          <button
            onClick={onToggleDarkMode}
            className="flex h-6 w-6 lg:h-7 lg:w-7 items-center justify-center rounded-md bg-muted hover:bg-muted/80 transition-colors"
          >
            {isDarkMode ? (
              <Sun className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
            ) : (
              <Moon className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
            )}
          </button>
          <div className="h-6 w-6 lg:h-7 lg:w-7 rounded-full bg-muted flex items-center justify-center">
            <User className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* Search - mobile full-width row */}
      <div className="sm:hidden px-3 pb-1.5">
        <SearchBar />
      </div>
    </header>
  )
}
