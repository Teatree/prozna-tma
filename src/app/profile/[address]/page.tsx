"use client"

import { useState, useEffect, useRef, use } from "react"
import Link from "next/link"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import TopNavBar from "@/components/TopNavBar"
import useAddressCopy from "@/hooks/useAddressCopy"
import useUserProfile from "@/hooks/useUserProfile"
import useUserStats from "@/hooks/useUserStats"
import useUserPositions from "@/hooks/useUserPositions"
import useUserPnlHistory, { PnlTimeRange, PnlDataPoint } from "@/hooks/useUserPnlHistory"
import type { PnlTimeseriesPoint, PnlTimeseriesByRange } from "@/hooks/usePnlHistory"
import useUserActivity from "@/hooks/useUserActivity"
import useAllTimeStats from "@/hooks/useAllTimeStats"
import usePortfolioValue from "@/hooks/usePortfolioValue"
import usePnlHistory from "@/hooks/usePnlHistory"
import useCashBalance from "@/hooks/useCashBalance"
import useCategoryPnl from "@/hooks/useCategoryPnl"
import { formatAddress, formatCompactCurrency } from "@/utils/formatting"
import { useTrading } from "@/providers/TradingProvider"
import OpenOrdersTab from "@/components/ProfilePage/OpenOrdersTab"
import {
  Copy,
  Search,
  ChevronDown,
  ArrowUpDown,
  BarChart3,
  Activity,
  ExternalLink,
  TrendingUp,
  DollarSign,
  Loader2,
  ClipboardList,
} from "lucide-react"



const timeScales: PnlTimeRange[] = ["1D", "1W", "1M", "ALL"]

const categoryEmojis: Record<string, string> = {
  SPORTS: "\u26BD",
  POLITICS: "\uD83C\uDFDB\uFE0F",
  CRYPTO: "\uD83E\uDE99",
  ECONOMICS: "\uD83D\uDCC8",
  TECH: "\uD83D\uDCBB",
  FINANCE: "\uD83D\uDCB0",
  CULTURE: "\uD83C\uDFAC",
  MENTIONS: "\uD83D\uDCE2",
  WEATHER: "\u26C5",
}

/**
 * Get timeseries data for a specific time range from per-range data
 * Converts ISO timestamps to Unix timestamps (seconds) for lightweight-charts
 */
function getTimeseriesForRange(
  data: PnlTimeseriesByRange | undefined,
  range: PnlTimeRange
): { time: number; value: number }[] {
  if (!data) return []
  const rangeData = data[range]
  if (!rangeData) return []

  // Convert ISO timestamps to Unix timestamps (seconds)
  // Deduplicate by timestamp (keep last value) — lightweight-charts requires unique asc times
  const mapped = rangeData.map(point => ({
    time: Math.floor(new Date(point.time).getTime() / 1000),
    value: point.value
  }))
  const byTime = new Map<number, { time: number; value: number }>()
  for (const point of mapped) {
    byTime.set(point.time, point)
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time)
}

/**
 * Format a number as currency, dropping .00 decimals.
 * Negative sign always comes before the $.
 */
function fmtUsd(n: number): string {
  const abs = Math.abs(n)
  const str = abs % 1 === 0
    ? abs.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    : abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${n < 0 ? "-" : ""}$${str}`
}

/** Format a number, dropping .00 decimals */
function fmtNum(n: number): string {
  return n % 1 === 0
    ? n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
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
  ]
  const hash = address.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return colors[hash % colors.length]
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ address: string }>
}) {
  const { address } = use(params)
  const { copied, copyAddress } = useAddressCopy(address || null)

  // Fetch real user profile data
  const { data: userProfile, isLoading: isProfileLoading } = useUserProfile(address)

  // Fetch real user stats from positions
  const { data: userStats, isLoading: isStatsLoading, positionsCount } = useUserStats(address)

  // Fetch real user positions for the positions table
  const { data: positions = [], isLoading: isPositionsLoading, error: positionsError } = useUserPositions(address)

  // Note: useUserPnlHistory is deprecated for chart data, now using pnlTimeseries from usePnlHistory
  // Keeping this hook for now as it may be used elsewhere, but chart now uses pnlHistoryData.pnlTimeseries

  // Fetch real user activity for the activity history tab
  const { data: activityData, isLoading: isActivityLoading, error: activityError } = useUserActivity(address)

  // Fetch all-time stats from trade history (total volume, predictions count)
  const { data: allTimeStats } = useAllTimeStats(address)

  // Fetch portfolio value from Polymarket /value endpoint (accurate total value)
  const { value: portfolioValue, isLoading: isPortfolioLoading } = usePortfolioValue(address)

  // Fetch all-time P&L from subgraph (accurate total realized + unrealized PnL)
  const { data: pnlHistoryData, isLoading: isPnlHistoryLoading } = usePnlHistory(address)

  // Fetch USDC cash balance (uninvested funds)
  const { balance: cashBalance, isLoading: isCashLoading } = useCashBalance(address)

  // Fetch per-category PNL breakdown
  const { data: categoryPnl, isLoading: isCategoryLoading } = useCategoryPnl(address)

  // Owner detection: show Open Orders tab only when viewing own profile
  const { safeAddress } = useTrading()
  const isOwner = !!(safeAddress && address?.toLowerCase() === safeAddress.toLowerCase())

  // Get unrealized PNL from pnlHistoryData (from subgraph + current positions)
  const unrealizedPnl = pnlHistoryData?.unrealizedPnl || 0

  // Period-based P&L from pnlHistoryData
  const pnl1d = pnlHistoryData?.pnl1d || 0
  const pnl7d = pnlHistoryData?.pnl7d || 0
  const pnl30d = pnlHistoryData?.pnl30d || 0
  const pnl1dPercent = pnlHistoryData?.pnl1dPercent || 0
  const pnl7dPercent = pnlHistoryData?.pnl7dPercent || 0
  const pnl30dPercent = pnlHistoryData?.pnl30dPercent || 0

  // All-time total P&L (realized + unrealized) from subgraph
  const allTimeTotalPnl = pnlHistoryData?.totalPnl || 0

  // All-time predictions count from subgraph
  const allTimePredictions = pnlHistoryData?.predictionsCount || 0

  // Get pnlTimeseries from pnlHistoryData for charting (per-range timeseries)
  const pnlTimeseries = pnlHistoryData?.pnlTimeseries || { "1D": [], "1W": [], "1M": [], ALL: [] }

  // Get chart data for the selected time range (returns Unix timestamps)
  const getChartData = (range: PnlTimeRange) => {
    return getTimeseriesForRange(pnlTimeseries, range)
  }

  // Debug logging - check browser console if data isn't showing
  if (typeof window !== "undefined") {
    console.log("[Profile Debug]", {
      address,
      portfolioValue,
      unrealizedPnl,
      allTimeTotalPnl,
      allTimePredictions,
      realizedPnl: pnlHistoryData?.realizedPnl,
      positionsCount: positions?.length,
      positionsError: positionsError?.message,
      pnlTimeseriesCount: pnlTimeseries?.ALL?.length || 0,
      activityCount: pnlHistoryData?.activityCount,
      timeseriesDays: pnlHistoryData?.timeseriesDays,
      pnl1d,
      pnl7d,
      pnl30d,
      userStats,
      allTimeStats,
    })
  }

  const [activeTimeScale, setActiveTimeScale] = useState<PnlTimeRange>("ALL")
  const [isDarkMode, setIsDarkMode] = useState(true)
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof import('lightweight-charts').createChart> | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  // Handle dark mode toggle
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }
  }, [isDarkMode])

  // Initialize TradingView Lightweight Charts
  useEffect(() => {
    if (!chartContainerRef.current) return

    const initChart = async () => {
      try {
        const LightweightChartsModule = await import('lightweight-charts')
        const { createChart, ColorType, CrosshairMode, BaselineSeries } = LightweightChartsModule

        if (chartRef.current) {
          chartRef.current.remove()
        }

        const chart = createChart(chartContainerRef.current!, {
          layout: {
            background: { type: ColorType.Solid, color: 'transparent' },
            textColor: isDarkMode ? '#9ca3af' : '#6b7280',
          },
          grid: {
            vertLines: { color: isDarkMode ? '#1f2937' : '#e5e7eb' },
            horzLines: { color: isDarkMode ? '#1f2937' : '#e5e7eb' },
          },
          crosshair: {
            mode: CrosshairMode.Magnet,
          },
          rightPriceScale: {
            borderColor: isDarkMode ? '#374151' : '#d1d5db',
          },
          localization: {
            priceFormatter: (price: number) => fmtUsd(Math.round(price)),
          },
          timeScale: {
            borderColor: isDarkMode ? '#374151' : '#d1d5db',
            timeVisible: true,
          },
          handleScroll: {
            vertTouchDrag: false,
          },
        })

        // Get data for selected time scale from per-range timeseries
        const filteredData = getChartData(activeTimeScale)
        console.log("[Chart Debug] Data for", activeTimeScale, ":", filteredData.length, "points")

        // Use baseline series to show green above 0 and red below 0
        const baselineSeries = chart.addSeries(BaselineSeries, {
          baseValue: { type: 'price', price: 0 },
          topLineColor: '#22c55e', // green-500
          topFillColor1: 'rgba(34, 197, 94, 0.2)',
          topFillColor2: 'rgba(34, 197, 94, 0.05)',
          bottomLineColor: '#ef4444', // red-500
          bottomFillColor1: 'rgba(239, 68, 68, 0.05)',
          bottomFillColor2: 'rgba(239, 68, 68, 0.2)',
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
        })

        // Cast to the expected format - lightweight-charts accepts Unix timestamps
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        baselineSeries.setData(filteredData as any)
        chart.timeScale().fitContent()

        chartRef.current = chart

        chart.subscribeCrosshairMove((param) => {
          const tooltip = tooltipRef.current
          if (!tooltip) return

          if (!param.point || !param.time || param.point.x < 0 || param.point.y < 0) {
            tooltip.style.display = 'none'
            return
          }

          const data = param.seriesData.get(baselineSeries)
          if (data && 'value' in data) {
            const value = data.value as number
            const time = param.time as number
            const containerWidth = chartContainerRef.current?.clientWidth || 400
            const left = Math.min(param.point.x + 10, containerWidth - 160)
            const top = param.point.y - 45

            const date = new Date(time * 1000)
            const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
            const timeStr = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
            const color = value >= 0 ? '#4ade80' : '#f87171'
            const formatted = `${value > 0 ? '+' : ''}${fmtUsd(value)}`

            tooltip.style.display = 'block'
            tooltip.style.left = `${left}px`
            tooltip.style.top = `${top}px`
            tooltip.innerHTML = `<p style="font-size:10px;color:#9ca3af;margin-bottom:2px">${dateStr} ${timeStr}</p><p style="font-size:14px;font-weight:600;color:${color}">${formatted}</p>`
          } else {
            tooltip.style.display = 'none'
          }
        })

        const handleResize = () => {
          if (chartContainerRef.current && chartRef.current) {
            chartRef.current.applyOptions({
              width: chartContainerRef.current.clientWidth,
              height: chartContainerRef.current.clientHeight,
            })
          }
        }

        window.addEventListener('resize', handleResize)
        handleResize()

        return () => {
          window.removeEventListener('resize', handleResize)
          if (chartRef.current) {
            chartRef.current.remove()
            chartRef.current = null
          }
        }
      } catch (error) {
        console.error("[Chart Error] Failed to initialize chart:", error)
      }
    }

    initChart()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDarkMode, activeTimeScale, pnlTimeseries])

  const [activeTab, setActiveTab] = useState<"positions" | "activity" | "additional" | "openOrders">("positions")
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState("Shares")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  const [showSortDropdown, setShowSortDropdown] = useState(false)
  const sortDropdownRef = useRef<HTMLDivElement>(null)

  // Activity type filters
  const activityTypes = ["Buy", "Sell", "Redeem", "Merge", "Yield"] as const
  const [activeActivityTypes, setActiveActivityTypes] = useState<Set<string>>(new Set(["Buy", "Sell", "Redeem", "Merge", "Yield"]))
  const [showActivityFilterDropdown, setShowActivityFilterDropdown] = useState(false)
  const activityFilterDropdownRef = useRef<HTMLDivElement>(null)

  const toggleActivityType = (type: string) => {
    setActiveActivityTypes(prev => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  // Sort options as inline toggle buttons
  const sortOptions = ["Shares", "$ PNL", "% PNL", "A-Z", "Current Value", "Avg Price", "Current Price"] as const

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setShowSortDropdown(false)
      }
      if (activityFilterDropdownRef.current && !activityFilterDropdownRef.current.contains(event.target as Node)) {
        setShowActivityFilterDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])


  // Use username from API, fallback to derived format if no Polymarket profile exists
  const nickname = userProfile?.username || (address
    ? `user_${address.slice(2, 8).toLowerCase()}`
    : "unknown")

  const avatarColor = address ? getAvatarColor(address) : "from-gray-500 to-gray-600"
  // Use all-time total P&L from subgraph (includes realized from all historical positions + unrealized from current positions)
  // This matches what Polymarket shows on their profile page
  // Use all-time total P&L from pnl-history API
  const chartPnl = allTimeTotalPnl || 0

  // Filter positions based on search
  const filteredPositions = positions.filter(position =>
    position.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Sort positions based on sortBy and sortDirection, with resolved always at bottom
  const isResolved = (p: typeof filteredPositions[0]) => p.curPrice === 0 || p.curPrice === 1

  const sortFn = (a: typeof filteredPositions[0], b: typeof filteredPositions[0]) => {
    if (sortBy === "A-Z") {
      const cmp = a.title.localeCompare(b.title)
      return sortDirection === "desc" ? -cmp : cmp
    }

    let aValue: number = 0
    let bValue: number = 0

    switch (sortBy) {
      case "Shares":
        aValue = a.size
        bValue = b.size
        break
      case "Current Value":
        aValue = a.currentValue
        bValue = b.currentValue
        break
      case "% PNL":
        aValue = a.percentPnl
        bValue = b.percentPnl
        break
      case "$ PNL":
        aValue = a.cashPnl
        bValue = b.cashPnl
        break
      case "Avg Price":
        aValue = a.avgPrice
        bValue = b.avgPrice
        break
      case "Current Price":
        aValue = a.curPrice
        bValue = b.curPrice
        break
      default:
        aValue = a.currentValue
        bValue = b.currentValue
    }

    return sortDirection === "desc" ? bValue - aValue : aValue - bValue
  }

  const activePositions = filteredPositions.filter((p) => !isResolved(p)).sort(sortFn)
  const resolvedPositions = filteredPositions.filter(isResolved).sort(sortFn)
  const sortedPositions = [...activePositions, ...resolvedPositions]

  if (!address) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Invalid wallet address.</p>
          <Link href="/">
            <Button>Go to Home</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <TopNavBar isDarkMode={isDarkMode} onToggleDarkMode={() => setIsDarkMode(!isDarkMode)} />

      <div className="container mx-auto p-3">
        {/* Profile Header Section - 35% user info, 65% chart */}
        <div className="grid grid-cols-1 lg:grid-cols-[7fr_13fr] gap-4 mb-4">
          {/* Left: Profile Overview */}
          <Card className="rounded border-border">
            <CardContent className="p-4">
              {/* User Info Row - Avatar, Name, Wallet */}
              <div className="flex items-center gap-4 mb-6 pb-4 border-b border-border">
                {/* Avatar */}
                <Avatar className="h-14 w-14 border-2 border-white/20">
                  {userProfile?.avatar && (
                    <AvatarImage src={userProfile.avatar} alt={nickname} />
                  )}
                  <AvatarFallback className={`bg-gradient-to-br ${avatarColor} text-white text-lg font-bold`}>
                    {nickname.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                {/* Name and Wallet */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold text-foreground">{nickname}</h1>
                    {isProfileLoading && (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                    {(() => {
                      if (!categoryPnl || categoryPnl.length === 0) return null
                      const top = categoryPnl.reduce((best, c) => c.pnl > best.pnl ? c : best, categoryPnl[0])
                      if (top.pnl <= 0) return null
                      const emoji = categoryEmojis[top.category] || null
                      if (!emoji) return null
                      return <span className="text-base" title={`Top: ${top.category}`}>{emoji}</span>
                    })()}
                  </div>

                  {/* Wallet Address */}
                  <button
                    onClick={copyAddress}
                    className="flex items-center gap-2 px-2 py-1 bg-muted/50 rounded hover:bg-muted transition-colors group w-fit"
                  >
                    <span className="text-xs text-muted-foreground font-mono">
                      {formatAddress(address)}
                    </span>
                    <Copy className={`h-3 w-3 transition-colors ${copied ? "text-emerald-400" : "text-muted-foreground group-hover:text-foreground"}`} />
                  </button>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="flex flex-col gap-4">
                {/* Portfolio Value + Cash - side by side cards */}
                <div className="grid grid-cols-2 gap-3 pb-4 border-b border-border">
                  {/* Portfolio Value */}
                  <div className="flex items-center gap-3" data-testid="portfolio-value-stat">
                    <div className="h-10 w-10 rounded-lg bg-blue-600/20 flex items-center justify-center shrink-0">
                      <BarChart3 className="h-5 w-5 text-blue-400" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-muted-foreground leading-tight">Portfolio Value</span>
                      {isPortfolioLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mt-0.5" />
                      ) : (
                        <>
                          <span className="text-3xl font-bold text-foreground leading-tight" data-testid="portfolio-value">
                            {fmtUsd(Math.round(portfolioValue))}
                          </span>
                          {unrealizedPnl !== 0 && (
                            <span className={`text-xs font-medium leading-tight ${unrealizedPnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {formatCompactCurrency(unrealizedPnl, true)} ({unrealizedPnl !== 0 && portfolioValue > 0 ? `${((unrealizedPnl / portfolioValue) * 100).toFixed(unrealizedPnl / portfolioValue * 100 % 1 === 0 ? 0 : 1)}%` : ""})
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Cash (USDC balance) */}
                  <div className="flex items-center gap-3" data-testid="cash-stat">
                    <div className="h-10 w-10 rounded-lg bg-emerald-600/20 flex items-center justify-center shrink-0">
                      <DollarSign className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-muted-foreground leading-tight">Cash</span>
                      {isCashLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mt-0.5" />
                      ) : (
                        <span className="text-3xl font-bold text-foreground leading-tight" data-testid="cash-balance">
                          {fmtUsd(Math.round(cashBalance))}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Period P&L - 1D, 7D, 30D */}
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: "1D", value: pnl1d, pct: pnl1dPercent },
                    { label: "7D", value: pnl7d, pct: pnl7dPercent },
                    { label: "30D", value: pnl30d, pct: pnl30dPercent },
                  ].map(({ label, value, pct }) => (
                    <div key={label} className="flex flex-col" data-testid={`pnl-${label.toLowerCase()}-stat`}>
                      <span className="text-xs text-muted-foreground mb-1 font-medium">{label}</span>
                      {isPnlHistoryLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      ) : (
                        <>
                          <span className={`text-xl font-bold ${value >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {value > 0 ? "+" : ""}{fmtUsd(Math.round(value))}
                          </span>
                          <span className={`text-xs ${pct >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {pct >= 0 ? "+" : ""}{pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2)}%
                          </span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: PNL Chart using TradingView Lightweight Charts */}
          <Card className="rounded border-border h-full flex flex-col">
            <CardContent className="p-4 flex-1 flex flex-col">
              {/* Chart Header */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-medium text-foreground">Profit/Loss</h2>
                  <span className={`text-sm font-bold ${chartPnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    ({formatCompactCurrency(chartPnl, true)})
                  </span>
                </div>

                {/* Time Scale Buttons */}
                <div className="flex items-center gap-0.5 bg-muted rounded p-0.5">
                  {timeScales.map((scale) => (
                    <button
                      key={scale}
                      onClick={() => setActiveTimeScale(scale)}
                      className={`px-2.5 py-1 text-[10px] font-medium rounded transition-colors ${
                        activeTimeScale === scale
                          ? "bg-blue-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {scale}
                    </button>
                  ))}
                </div>
              </div>

              {/* TradingView Lightweight Charts Container */}
              <div className="flex-1 min-h-[200px] relative" ref={chartContainerRef}>
                {/* Loading State */}
                {isPnlHistoryLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/50">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                )}
                {/* No Data State */}
                {!isPnlHistoryLoading && pnlTimeseries.ALL.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No trading history available</p>
                  </div>
                )}
                {/* Custom Tooltip - updated via DOM ref to avoid React re-renders */}
                <div
                  ref={tooltipRef}
                  className="absolute z-10 pointer-events-none bg-popover border border-border rounded px-2.5 py-1.5 shadow-lg"
                  style={{ display: 'none' }}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Positions Section */}
        <Card className="rounded border-border">
          <CardContent className="p-0">
            {/* Tabs */}
            <div className="flex items-center gap-4 px-4 pt-3 border-b border-border">
              <button
                onClick={() => setActiveTab("positions")}
                className={`flex items-center gap-2 pb-3 text-xs font-medium transition-colors relative ${
                  activeTab === "positions"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Positions</span>
                <span className="px-1.5 py-0.5 bg-muted rounded text-[10px]">
                  {positionsCount}
                </span>
                {activeTab === "positions" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                )}
              </button>

              {/* Open Orders tab - only visible to profile owner */}
              {isOwner && (
                <>
                  <div className="h-4 w-px bg-border" />
                  <button
                    onClick={() => setActiveTab("openOrders")}
                    className={`flex items-center gap-2 pb-3 text-xs font-medium transition-colors relative ${
                      activeTab === "openOrders"
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span>Open Orders</span>
                    {activeTab === "openOrders" && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                    )}
                  </button>
                </>
              )}

              {/* Separator */}
              <div className="h-4 w-px bg-border" />

              <button
                onClick={() => setActiveTab("activity")}
                className={`flex items-center gap-2 pb-3 text-xs font-medium transition-colors relative ${
                  activeTab === "activity"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Activity History</span>
                {activeTab === "activity" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                )}
              </button>

              {/* Separator */}
              <div className="h-4 w-px bg-border" />

              <button
                onClick={() => setActiveTab("additional")}
                className={`flex items-center gap-2 pb-3 text-xs font-medium transition-colors relative ${
                  activeTab === "additional"
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Additional Info</span>
                {activeTab === "additional" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                )}
              </button>
            </div>

            {/* Conditional Filters based on active tab */}
            {activeTab === "positions" && (
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                {/* Search */}
                <div className="relative w-[200px] shrink-0">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search positions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 pl-7 text-xs bg-muted border-border"
                  />
                </div>

                {/* Desktop: Inline sort buttons */}
                <div className="hidden md:flex items-center gap-1">
                  <span className="text-[10px] text-muted-foreground mr-1">Sort:</span>
                  {sortOptions.map((option) => {
                    const isActive = sortBy === option
                    return (
                      <button
                        key={option}
                        onClick={() => {
                          if (isActive) {
                            setSortDirection(sortDirection === "desc" ? "asc" : "desc")
                          } else {
                            setSortBy(option)
                            setSortDirection(option === "A-Z" ? "asc" : "desc")
                          }
                        }}
                        className={`px-2.5 py-1 text-[11px] rounded transition-colors flex items-center gap-1 ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option}
                        {isActive && (
                          <span className="text-[9px]">{sortDirection === "desc" ? "\u2193" : "\u2191"}</span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {/* Mobile: Sort dropdown */}
                <div className="md:hidden relative" ref={sortDropdownRef}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowSortDropdown(!showSortDropdown)}
                    className="h-8 px-3 text-xs gap-2 border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                    {sortBy}
                    <span className="text-[9px]">{sortDirection === "desc" ? "\u2193" : "\u2191"}</span>
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                  {showSortDropdown && (
                    <div className="absolute top-full left-0 mt-1 bg-popover border border-border rounded-md shadow-lg z-50 min-w-[140px]">
                      {sortOptions.map((option) => (
                        <button
                          key={option}
                          onClick={() => {
                            if (sortBy === option) {
                              setSortDirection(sortDirection === "desc" ? "asc" : "desc")
                            } else {
                              setSortBy(option)
                              setSortDirection(option === "A-Z" ? "asc" : "desc")
                            }
                            setShowSortDropdown(false)
                          }}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center justify-between ${
                            sortBy === option ? "text-blue-400 bg-muted/50" : "text-foreground"
                          }`}
                        >
                          {option}
                          {sortBy === option && (
                            <span className="text-[9px]">{sortDirection === "desc" ? "\u2193" : "\u2191"}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "activity" && (
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                {/* Desktop: Inline activity type toggles */}
                <div className="hidden md:flex items-center gap-1">
                  <span className="text-[10px] text-muted-foreground mr-1">Show:</span>
                  {activityTypes.map((type) => {
                    const isActive = activeActivityTypes.has(type)
                    return (
                      <button
                        key={type}
                        onClick={() => toggleActivityType(type)}
                        className={`px-2.5 py-1 text-[11px] rounded transition-colors ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "text-muted-foreground/40 hover:text-muted-foreground line-through"
                        }`}
                      >
                        {type}
                      </button>
                    )
                  })}
                </div>

                {/* Mobile: Activity filter dropdown */}
                <div className="md:hidden relative" ref={activityFilterDropdownRef}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowActivityFilterDropdown(!showActivityFilterDropdown)}
                    className="h-8 px-3 text-xs gap-2 border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Show ({activeActivityTypes.size}/{activityTypes.length})
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                  {showActivityFilterDropdown && (
                    <div className="absolute top-full left-0 mt-1 bg-popover border border-border rounded-md shadow-lg z-50 min-w-[140px]">
                      {activityTypes.map((type) => {
                        const isActive = activeActivityTypes.has(type)
                        return (
                          <button
                            key={type}
                            onClick={() => toggleActivityType(type)}
                            className={`w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors ${
                              isActive ? "text-blue-400" : "text-muted-foreground line-through"
                            }`}
                          >
                            {type}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Positions Table */}
            {activeTab === "positions" && (
              <div className="overflow-x-auto">
                {isPositionsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : positionsError ? (
                  <div className="flex flex-col items-center justify-center py-12 text-red-400">
                    <BarChart3 className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">Failed to load positions</p>
                    <p className="text-xs mt-1 text-muted-foreground">{positionsError.message}</p>
                  </div>
                ) : sortedPositions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <BarChart3 className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">No positions found</p>
                    {searchQuery && (
                      <p className="text-xs mt-1">Try adjusting your search query</p>
                    )}
                  </div>
                ) : (
                  <table className="w-full" data-testid="positions-table">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Market
                        </th>
                        <th className="text-center px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Outcome
                        </th>
                        <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Shares
                        </th>
                        <th className="text-center px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          <span className="flex items-center justify-center gap-1">
                            AVG <span className="text-muted-foreground/60">-&gt;</span> NOW
                          </span>
                        </th>
                        <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Initial
                        </th>
                        <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          To Win
                        </th>
                        <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Current Value
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedPositions.map((position) => {
                        // Calculate values for display
                        const avgPriceCents = Math.round(position.avgPrice * 100)
                        const currentPriceCents = Math.round(position.curPrice * 100)
                        const toWin = position.size // Size represents potential payout if outcome wins

                        return (
                          <tr
                            key={position.asset}
                            className={`border-b border-border/50 hover:bg-muted/20 transition-colors ${isResolved(position) ? "opacity-60" : ""}`}
                            data-testid="position-row"
                          >
                            {/* Market */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {position.icon ? (
                                  <Image
                                    src={position.icon}
                                    alt=""
                                    width={28}
                                    height={28}
                                    className="h-7 w-7 rounded-full object-cover shrink-0"
                                    unoptimized
                                  />
                                ) : (
                                  <div className="h-7 w-7 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-xs shrink-0">
                                    📊
                                  </div>
                                )}
                                <Link
                                  href={`/events/${position.eventSlug}?market=${encodeURIComponent(position.slug || "")}&outcome=${encodeURIComponent(position.outcome || "")}`}
                                  className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer font-medium"
                                  data-testid="position-market-link"
                                >
                                  {position.title}
                                </Link>
                                {isResolved(position) && (
                                  <span className={`ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium ${
                                    position.curPrice === 1
                                      ? "bg-green-500/15 text-green-500"
                                      : "bg-red-400/15 text-red-400"
                                  }`}>
                                    {position.curPrice === 1 ? "Won" : "Lost"}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Outcome */}
                            <td className="text-center px-3 py-3">
                              <span className="text-xs font-medium text-foreground">
                                {position.outcome}
                              </span>
                            </td>

                            {/* Shares */}
                            <td className="text-right px-3 py-3">
                              <span className="text-xs text-foreground font-medium">
                                {fmtNum(position.size)}
                              </span>
                            </td>

                            {/* AVG -> NOW */}
                            <td className="text-center px-3 py-3">
                              <span className="text-xs">
                                <span className="text-muted-foreground">{avgPriceCents}c</span>
                                <span className="text-muted-foreground/60 mx-1">-&gt;</span>
                                <span className={currentPriceCents > avgPriceCents ? "text-emerald-400" : currentPriceCents < avgPriceCents ? "text-red-400" : "text-foreground"}>
                                  {currentPriceCents}c
                                </span>
                              </span>
                            </td>

                            {/* Initial */}
                            <td className="text-right px-3 py-3">
                              <span className="text-xs text-foreground">
                                {fmtUsd(position.initialValue)}
                              </span>
                            </td>

                            {/* To Win */}
                            <td className="text-right px-3 py-3">
                              <span className="text-xs text-blue-400 font-medium">
                                {fmtUsd(toWin)}
                              </span>
                            </td>

                            {/* Current Value */}
                            <td className="text-right px-3 py-3">
                              <div className="flex flex-col items-end">
                                <span className="text-xs text-foreground font-bold">
                                  {fmtUsd(position.currentValue)}
                                </span>
                                <span className={`text-[10px] ${position.cashPnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                                  {position.cashPnl >= 0 ? "+" : ""}{fmtUsd(position.cashPnl)} ({position.percentPnl % 1 === 0 ? position.percentPnl.toFixed(0) : position.percentPnl.toFixed(2)}%)
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Open Orders Tab - owner only */}
            {activeTab === "openOrders" && isOwner && (
              <OpenOrdersTab />
            )}

            {/* Activity History Table */}
            {activeTab === "activity" && (
              <div className="overflow-x-auto">
                {isActivityLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : activityError ? (
                  <div className="flex flex-col items-center justify-center py-12 text-red-400">
                    <Activity className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">Failed to load activity</p>
                    <p className="text-xs mt-1 text-muted-foreground">{activityError.message}</p>
                  </div>
                ) : !activityData?.activity || activityData.activity.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <Activity className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-sm">No activity history found</p>
                  </div>
                ) : (
                  <table className="w-full" data-testid="activity-table">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Type
                        </th>
                        <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Amount
                        </th>
                        <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Outcome
                        </th>
                        <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Market
                        </th>
                        <th className="text-right px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                          Time
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityData.activity.filter((a) => activeActivityTypes.has(a.type)).map((activity) => (
                        <tr
                          key={activity.id}
                          className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                          data-testid="activity-row"
                        >
                          <td className="px-4 py-3">
                            <span className={`text-xs font-medium ${
                              activity.type === "Buy" ? "text-emerald-400" :
                              activity.type === "Sell" ? "text-red-400" :
                              "text-blue-400"
                            }`} data-testid="activity-type">
                              {activity.type}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="text-xs text-foreground font-medium" data-testid="activity-amount">
                                ${activity.amount.toFixed(2)}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {activity.shares.toFixed(2)} shares
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            {activity.outcome ? (
                              <span className="text-xs text-foreground" data-testid="activity-outcome">
                                {activity.outcome} <span className="text-muted-foreground">({Math.round(activity.price * 100)}c)</span>
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                ({Math.round(activity.price * 100)}c)
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {activity.marketIcon ? (
                                <Image
                                  src={activity.marketIcon}
                                  alt=""
                                  width={24}
                                  height={24}
                                  className="h-6 w-6 rounded-full object-cover shrink-0"
                                  unoptimized
                                />
                              ) : (
                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-[10px] shrink-0">
                                  📊
                                </div>
                              )}
                              {activity.eventSlug ? (
                                <Link
                                  href={`/events/${activity.eventSlug}?market=${encodeURIComponent(activity.marketSlug || "")}&outcome=${encodeURIComponent(activity.outcome || "")}`}
                                  className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                                  data-testid="activity-market-link"
                                >
                                  {activity.market}
                                </Link>
                              ) : activity.marketSlug ? (
                                <Link
                                  href={`/events/${activity.marketSlug}`}
                                  className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                                  data-testid="activity-market-link"
                                >
                                  {activity.market}
                                </Link>
                              ) : (
                                <span className="text-xs text-foreground">
                                  {activity.market}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="text-right px-4 py-3">
                            <span className="text-xs text-muted-foreground" data-testid="activity-time">
                              {activity.relativeTime}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Additional Info Content */}
            {activeTab === "additional" && (
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Category Performance - horizontal bar chart with center axis */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Performance by Category</h3>
                    {isCategoryLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : categoryPnl && categoryPnl.length > 0 ? (
                      (() => {
                        const sorted = [...categoryPnl].sort((a, b) => b.pnl - a.pnl);
                        const maxAbsPnl = Math.max(...sorted.map(c => Math.abs(c.pnl)), 1);
                        return (
                          <div className="space-y-1.5">
                            {sorted.map((cat) => {
                              const barPercent = (Math.abs(cat.pnl) / maxAbsPnl) * 50;
                              const isPositive = cat.pnl >= 0;
                              const emoji = categoryEmojis[cat.category] || "\uD83D\uDCCA";
                              return (
                                <div key={cat.category} className="flex items-center gap-2 h-8">
                                  {/* Label */}
                                  <div className="w-24 shrink-0 text-right">
                                    <span className="text-[11px] text-muted-foreground capitalize">
                                      {emoji} {cat.category.toLowerCase()}
                                    </span>
                                  </div>
                                  {/* Bar area - left half is negative, right half is positive */}
                                  <div className="flex-1 flex items-center h-full relative">
                                    {/* Center line */}
                                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-border z-10" />
                                    {isPositive ? (
                                      <>
                                        {/* Empty left half */}
                                        <div className="w-1/2" />
                                        {/* Right bar (positive) */}
                                        <div className="w-1/2 flex items-center">
                                          <div
                                            className="h-5 rounded-r bg-emerald-500 transition-all"
                                            style={{ width: `${barPercent}%` }}
                                          />
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        {/* Left bar (negative) - grows from center to left */}
                                        <div className="w-1/2 flex items-center justify-end">
                                          <div
                                            className="h-5 rounded-l bg-red-500 transition-all"
                                            style={{ width: `${barPercent}%` }}
                                          />
                                        </div>
                                        {/* Empty right half */}
                                        <div className="w-1/2" />
                                      </>
                                    )}
                                  </div>
                                  {/* Value */}
                                  <div className="w-16 shrink-0">
                                    <span className={`text-xs font-semibold ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
                                      {cat.pnl > 0 ? "+" : ""}{fmtUsd(Math.round(cat.pnl))}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-xs text-muted-foreground py-4">No category data available</p>
                    )}
                  </div>

                  {/* Right: Account Details + Trading Stats */}
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <h3 className="text-sm font-medium text-foreground">Account Details</h3>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">Wallet Address</span>
                          <span className="text-xs text-foreground font-mono">
                            {formatAddress(address, 8, 6)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">Network</span>
                          <span className="text-xs text-foreground">Polygon</span>
                        </div>
                        <div className="flex justify-between items-center py-2">
                          <span className="text-xs text-muted-foreground">Markets Traded</span>
                          <span className="text-xs text-foreground">
                            {allTimePredictions > 0 ? allTimePredictions : "--"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h3 className="text-sm font-medium text-foreground">Trading Stats</h3>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">Avg. Position Size</span>
                          <span className="text-xs text-foreground">
                            {userStats && userStats.avgPositionSize > 0
                              ? `$${userStats.avgPositionSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : "--"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                          <span className="text-xs text-muted-foreground">Total Volume</span>
                          <span className="text-xs text-foreground">
                            {categoryPnl && categoryPnl.length > 0
                              ? `$${categoryPnl.reduce((sum, c) => sum + c.volume, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                              : "--"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-2">
                          <span className="text-xs text-muted-foreground">Best Trade</span>
                          <span className={`text-xs ${userStats && userStats.bestTrade > 0 ? "text-emerald-400" : "text-muted-foreground"}`}>
                            {userStats && userStats.bestTrade > 0
                              ? `+$${userStats.bestTrade.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : "--"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
