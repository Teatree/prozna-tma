"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Search, X, Loader2 } from "lucide-react"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import useSearch, {
  type SearchMarket,
  type SearchEventResult,
  type SearchProfile,
} from "@/hooks/useSearch"
import useDebouncedValue from "@/hooks/useDebouncedValue"
import { formatAddress, formatVolume, formatLiquidity, formatCompactCurrency } from "@/utils/formatting"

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

type TabKey = "all" | "active" | "events" | "resolved" | "profiles"

function formatEndDate(dateString: string | null): string {
  if (!dateString) return ""
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return ""
  }
}

function formatTimeAgo(dateString: string | null): string {
  if (!dateString) return ""
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${diffHr}h ago`
    const diffDay = Math.floor(diffHr / 24)
    if (diffDay < 30) return `${diffDay}d ago`
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return ""
  }
}

// --- Sub-components for result items ---

function MarketOutcomes({ market, resolved }: { market: SearchMarket; resolved?: boolean }) {
  if (market.outcomes.length === 0 || market.outcomePrices.length === 0) return null

  if (resolved) {
    // Show winner only
    const winnerIdx = market.outcomePrices.indexOf(1)
    if (winnerIdx === -1) {
      // No clear winner — show all at final price
      return (
        <div className="flex flex-col items-end gap-0.5 shrink-0 text-[11px]">
          {market.outcomes.map((o, i) => (
            <span key={i} className="text-muted-foreground">
              {o}: {Math.round((market.outcomePrices[i] ?? 0) * 100)}%
            </span>
          ))}
        </div>
      )
    }
    return (
      <span className="text-[11px] font-medium text-green-500 shrink-0">
        {market.outcomes[winnerIdx]}
      </span>
    )
  }

  // Active: show all outcome prices — Yes always green, No always red
  return (
    <div className="flex flex-col items-end gap-0.5 shrink-0 text-[11px]">
      {market.outcomes.map((outcome, i) => {
        const pct = Math.round((market.outcomePrices[i] ?? 0) * 100)
        const isYes = outcome.toLowerCase() === "yes"
        const colorClass = isYes ? "text-green-500" : "text-red-400"
        return (
          <span key={i}>
            <span className={colorClass}>
              {outcome}:
            </span>{" "}
            <span className={`${colorClass} font-medium`}>
              {pct}%
            </span>
          </span>
        )
      })}
    </div>
  )
}

function MarketResultItem({
  market,
  highlighted,
  resolved,
  onClick,
}: {
  market: SearchMarket
  highlighted: boolean
  resolved?: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
        highlighted ? "bg-muted" : "hover:bg-muted/50"
      }`}
    >
      <div className="h-9 w-9 rounded-md overflow-hidden bg-muted shrink-0 flex items-center justify-center">
        {(market.icon || market.image) ? (
          <img src={market.icon || market.image || ""} alt="" className="h-full w-full object-cover" />
        ) : (
          <Search className="h-4 w-4 text-muted-foreground" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate leading-tight">
          {market.question || "Untitled"}
        </div>
        <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
          {market.eventTitle && (
            <span>{market.eventTitle}</span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
          {market.volume != null && <span>Vol {formatVolume(market.volume)}</span>}
          {market.liquidity != null && (
            <>
              <span className="text-border">/</span>
              <span>Liq {formatLiquidity(market.liquidity)}</span>
            </>
          )}
          {resolved && market.closedTime && (
            <>
              <span className="text-border">&middot;</span>
              <span>Resolved {formatTimeAgo(market.closedTime)}</span>
            </>
          )}
        </div>
      </div>

      <MarketOutcomes market={market} resolved={resolved} />
    </button>
  )
}

function EventResultItem({
  event,
  highlighted,
  onClick,
}: {
  event: SearchEventResult
  highlighted: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
        highlighted ? "bg-muted" : "hover:bg-muted/50"
      }`}
    >
      <div className="h-9 w-9 rounded-md overflow-hidden bg-muted shrink-0 flex items-center justify-center">
        {(event.icon || event.image) ? (
          <img src={event.icon || event.image || ""} alt="" className="h-full w-full object-cover" />
        ) : (
          <Search className="h-4 w-4 text-muted-foreground" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate leading-tight">
          {event.title || "Untitled"}
        </div>
        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
          {event.volume != null && <span>Vol {formatVolume(event.volume)}</span>}
          {event.liquidity != null && (
            <>
              <span className="text-border">/</span>
              <span>Liq {formatLiquidity(event.liquidity)}</span>
            </>
          )}
          {event.endDate && (
            <>
              <span className="text-border">&middot;</span>
              <span>End {formatEndDate(event.endDate)}</span>
            </>
          )}
        </div>
      </div>

      {event.marketCount > 0 && (
        <span className="shrink-0 bg-muted rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          {event.marketCount}
        </span>
      )}
    </button>
  )
}

function ProfileResultItem({
  profile,
  highlighted,
  onClick,
}: {
  profile: SearchProfile
  highlighted: boolean
  onClick: () => void
}) {
  const displayName =
    (profile.displayUsernamePublic !== false
      ? profile.username || profile.name || profile.pseudonym
      : null) || "Anonymous"

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
        highlighted ? "bg-muted" : "hover:bg-muted/50"
      }`}
    >
      <Avatar size="sm">
        <AvatarImage src={profile.profileImageOptimized || profile.profileImage || undefined} />
        <AvatarFallback className="text-[10px]">
          {displayName[0]?.toUpperCase() || "?"}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate leading-tight">
          {displayName}
          {profile.topCategory && categoryEmojis[profile.topCategory] && (
            <span className="ml-1" title={profile.topCategory}>{categoryEmojis[profile.topCategory]}</span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground mt-0.5">
          {formatAddress(profile.address)}
        </div>
        {profile.bio && (
          <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {profile.bio}
          </div>
        )}
      </div>

      {profile.pnl != null && (
        <span className={`shrink-0 text-xs font-medium ${profile.pnl >= 0 ? "text-green-500" : "text-red-400"}`}>
          {formatCompactCurrency(profile.pnl, true)}
        </span>
      )}
    </button>
  )
}

function SectionHeader({
  label,
  count,
  onSeeAll,
}: {
  label: string
  count: number
  onSeeAll: () => void
}) {
  return (
    <div className="flex items-center justify-between px-3 py-1.5 bg-muted/30 border-b border-border">
      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
      <button
        onClick={onSeeAll}
        className="text-[11px] text-blue-500 hover:text-blue-400 font-medium transition-colors"
      >
        See all ({count})
      </button>
    </div>
  )
}

// --- Main SearchBar component ---

export default function SearchBar() {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<TabKey>("all")
  const [highlightedIndex, setHighlightedIndex] = useState(-1)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const debouncedQuery = useDebouncedValue(query, 300)
  const { data, isLoading } = useSearch(debouncedQuery)

  const activeMarkets = data?.activeMarkets ?? []
  const resolvedMarkets = data?.resolvedMarkets ?? []
  const events = data?.events ?? []
  const profiles = data?.profiles ?? []

  const totalCount = activeMarkets.length + resolvedMarkets.length + events.length + profiles.length

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: totalCount },
    { key: "active", label: "Active", count: activeMarkets.length },
    { key: "events", label: "Events", count: events.length },
    { key: "resolved", label: "Resolved", count: resolvedMarkets.length },
    { key: "profiles", label: "Profiles", count: profiles.length },
  ]

  // Reset highlight when results or tab change
  useEffect(() => {
    setHighlightedIndex(-1)
  }, [debouncedQuery, activeTab])

  // Click outside to close
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleMouseDown)
    return () => document.removeEventListener("mousedown", handleMouseDown)
  }, [])

  const clearSearch = useCallback(() => {
    setQuery("")
    setIsOpen(false)
    inputRef.current?.blur()
  }, [])

  const navigateToEvent = useCallback((slug: string | null) => {
    if (slug) {
      router.push(`/events/${slug}`)
      clearSearch()
    }
  }, [router, clearSearch])

  const navigateToProfile = useCallback((address: string) => {
    if (address) {
      router.push(`/profile/${address}`)
      clearSearch()
    }
  }, [router, clearSearch])

  // Compute flat list of items for keyboard navigation in current tab
  const getNavigableCount = useCallback((): number => {
    switch (activeTab) {
      case "active": return activeMarkets.length
      case "events": return events.length
      case "resolved": return resolvedMarkets.length
      case "profiles": return profiles.length
      case "all": return Math.min(activeMarkets.length, 3) + Math.min(events.length, 3) + Math.min(resolvedMarkets.length, 3) + Math.min(profiles.length, 3)
    }
  }, [activeTab, activeMarkets.length, events.length, resolvedMarkets.length, profiles.length])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      clearSearch()
      return
    }

    const maxIndex = getNavigableCount() - 1
    if (maxIndex < 0) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setHighlightedIndex(prev => prev < maxIndex ? prev + 1 : 0)
      return
    }

    if (e.key === "ArrowUp") {
      e.preventDefault()
      setHighlightedIndex(prev => prev > 0 ? prev - 1 : maxIndex)
      return
    }

    if (e.key === "Enter") {
      e.preventDefault()
      if (highlightedIndex < 0) return
      // Navigate based on current tab and index
      if (activeTab === "active") {
        const m = activeMarkets[highlightedIndex]
        if (m) navigateToEvent(m.eventSlug)
      } else if (activeTab === "events") {
        const ev = events[highlightedIndex]
        if (ev) navigateToEvent(ev.slug)
      } else if (activeTab === "resolved") {
        const m = resolvedMarkets[highlightedIndex]
        if (m) navigateToEvent(m.eventSlug)
      } else if (activeTab === "profiles") {
        const p = profiles[highlightedIndex]
        if (p) navigateToProfile(p.address)
      }
    }
  }, [clearSearch, getNavigableCount, highlightedIndex, activeTab, activeMarkets, events, resolvedMarkets, profiles, navigateToEvent, navigateToProfile])

  const showDropdown = isOpen && debouncedQuery.trim().length >= 2

  // --- Render "All" tab content ---
  function renderAllTab() {
    const sections: { key: TabKey; label: string; items: React.ReactNode }[] = []

    if (activeMarkets.length > 0) {
      sections.push({
        key: "active",
        label: "Active Markets",
        items: activeMarkets.slice(0, 3).map((m, i) => (
          <MarketResultItem
            key={m.id || i}
            market={m}
            highlighted={false}
            onClick={() => navigateToEvent(m.eventSlug)}
          />
        )),
      })
    }

    if (events.length > 0) {
      sections.push({
        key: "events",
        label: "Active Events",
        items: events.slice(0, 3).map((ev, i) => (
          <EventResultItem
            key={ev.id || i}
            event={ev}
            highlighted={false}
            onClick={() => navigateToEvent(ev.slug)}
          />
        )),
      })
    }

    if (resolvedMarkets.length > 0) {
      sections.push({
        key: "resolved",
        label: "Resolved Markets",
        items: resolvedMarkets.slice(0, 3).map((m, i) => (
          <MarketResultItem
            key={m.id || i}
            market={m}
            highlighted={false}
            resolved
            onClick={() => navigateToEvent(m.eventSlug)}
          />
        )),
      })
    }

    if (profiles.length > 0) {
      sections.push({
        key: "profiles",
        label: "Profiles",
        items: profiles.slice(0, 3).map((p, i) => (
          <ProfileResultItem
            key={p.address || i}
            profile={p}
            highlighted={false}
            onClick={() => navigateToProfile(p.address)}
          />
        )),
      })
    }

    if (sections.length === 0) {
      return (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">
          No results found
        </div>
      )
    }

    return sections.map((section) => {
      const count = section.key === "active" ? activeMarkets.length
        : section.key === "events" ? events.length
        : section.key === "resolved" ? resolvedMarkets.length
        : profiles.length

      return (
        <div key={section.key}>
          <SectionHeader
            label={section.label}
            count={count}
            onSeeAll={() => setActiveTab(section.key)}
          />
          {section.items}
        </div>
      )
    })
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Search input */}
      <div className="flex items-center bg-muted/50 border border-border rounded-md px-2.5 h-7 gap-1.5 focus-within:border-foreground/30 transition-colors">
        <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!isOpen) setIsOpen(true)
            if (activeTab !== "all") setActiveTab("all")
          }}
          onFocus={() => { if (query.length >= 2) setIsOpen(true) }}
          onKeyDown={handleKeyDown}
          placeholder="Search"
          className="bg-transparent border-none outline-none text-xs text-foreground placeholder:text-muted-foreground w-full min-w-0"
        />
        {query && (
          <button
            onClick={clearSearch}
            className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute top-full right-0 mt-1 bg-popover border border-border rounded-lg shadow-xl z-[60] overflow-hidden w-[480px] max-w-[95vw]">
          {/* Tabs */}
          <div className="flex border-b border-border overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.key
                    ? "text-blue-500 border-b-2 border-blue-500"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Results */}
          <div className="overflow-y-auto max-h-[400px]">
            {isLoading && (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}

            {!isLoading && activeTab === "all" && renderAllTab()}

            {!isLoading && activeTab === "active" && (
              activeMarkets.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">No active markets found</div>
              ) : (
                activeMarkets.map((m, i) => (
                  <MarketResultItem
                    key={m.id || i}
                    market={m}
                    highlighted={i === highlightedIndex}
                    onClick={() => navigateToEvent(m.eventSlug)}
                  />
                ))
              )
            )}

            {!isLoading && activeTab === "events" && (
              events.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">No events found</div>
              ) : (
                events.map((ev, i) => (
                  <EventResultItem
                    key={ev.id || i}
                    event={ev}
                    highlighted={i === highlightedIndex}
                    onClick={() => navigateToEvent(ev.slug)}
                  />
                ))
              )
            )}

            {!isLoading && activeTab === "resolved" && (
              resolvedMarkets.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">No resolved markets found</div>
              ) : (
                resolvedMarkets.map((m, i) => (
                  <MarketResultItem
                    key={m.id || i}
                    market={m}
                    highlighted={i === highlightedIndex}
                    resolved
                    onClick={() => navigateToEvent(m.eventSlug)}
                  />
                ))
              )
            )}

            {!isLoading && activeTab === "profiles" && (
              profiles.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">No profiles found</div>
              ) : (
                profiles.map((p, i) => (
                  <ProfileResultItem
                    key={p.address || i}
                    profile={p}
                    highlighted={i === highlightedIndex}
                    onClick={() => navigateToProfile(p.address)}
                  />
                ))
              )
            )}
          </div>
        </div>
      )}
    </div>
  )
}
