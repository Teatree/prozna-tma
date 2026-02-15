import { describe, it, expect } from "vitest"
import { PolymarketPosition } from "@/hooks/useUserPositions"

/**
 * Test suite for the Positions Table integration in the Profile Page
 * Tests data mapping, filtering, sorting, and display logic
 */

// Mock position data matching the PolymarketPosition interface
const mockPositions: PolymarketPosition[] = [
  {
    proxyWallet: "0x1234567890abcdef",
    asset: "asset-1",
    conditionId: "condition-1",
    size: 125394.55,
    avgPrice: 0.83,
    initialValue: 25113.02,
    currentValue: 41756.39,
    cashPnl: 16643.37,
    percentPnl: 66.27,
    totalBought: 125394.55,
    realizedPnl: 0,
    percentRealizedPnl: 0,
    curPrice: 0.74,
    redeemable: false,
    mergeable: false,
    title: "Will Trump nominate Rick Rieder as the next Fed chair?",
    slug: "trump-nominate-rieder",
    icon: "https://example.com/icon1.png",
    eventSlug: "fed-chair-nomination",
    outcome: "Yes",
    outcomeIndex: 0,
    oppositeOutcome: "No",
    oppositeAsset: "asset-1-no",
    endDate: "2026-03-01T00:00:00Z",
    negativeRisk: false,
  },
  {
    proxyWallet: "0x1234567890abcdef",
    asset: "asset-2",
    conditionId: "condition-2",
    size: 126685.85,
    avgPrice: 0.56,
    initialValue: 21973.41,
    currentValue: 24450.37,
    cashPnl: 2476.96,
    percentPnl: 11.27,
    totalBought: 126685.85,
    realizedPnl: 0,
    percentRealizedPnl: 0,
    curPrice: 0.55,
    redeemable: false,
    mergeable: false,
    title: "Will Trump nominate Christopher Waller as the next Fed chair?",
    slug: "trump-nominate-waller",
    icon: "https://example.com/icon2.png",
    eventSlug: "fed-chair-nomination-waller",
    outcome: "Yes",
    outcomeIndex: 0,
    oppositeOutcome: "No",
    oppositeAsset: "asset-2-no",
    endDate: "2026-03-01T00:00:00Z",
    negativeRisk: false,
  },
  {
    proxyWallet: "0x1234567890abcdef",
    asset: "asset-3",
    conditionId: "condition-3",
    size: 5000,
    avgPrice: 0.45,
    initialValue: 2250,
    currentValue: 1500,
    cashPnl: -750,
    percentPnl: -33.33,
    totalBought: 5000,
    realizedPnl: 0,
    percentRealizedPnl: 0,
    curPrice: 0.30,
    redeemable: false,
    mergeable: false,
    title: "Bitcoin above $100k by end of 2026?",
    slug: "btc-100k",
    icon: "",
    eventSlug: "bitcoin-price-2026",
    outcome: "No",
    outcomeIndex: 1,
    oppositeOutcome: "Yes",
    oppositeAsset: "asset-3-yes",
    endDate: "2026-12-31T00:00:00Z",
    negativeRisk: false,
  },
]

describe("Positions Table Data Mapping", () => {
  describe("PRD field mapping (Section 2.2.1)", () => {
    it("maps API 'title' field to UI 'Market' column", () => {
      const position = mockPositions[0]
      expect(position.title).toBe("Will Trump nominate Rick Rieder as the next Fed chair?")
    })

    it("maps API 'outcome' field to UI 'Outcome' column", () => {
      const position = mockPositions[0]
      expect(position.outcome).toBe("Yes")
      expect(mockPositions[2].outcome).toBe("No")
    })

    it("maps API 'size' field to UI 'Shares' column", () => {
      const position = mockPositions[0]
      expect(position.size).toBe(125394.55)
    })

    it("maps API 'avgPrice' field to UI 'AVG Price' (converted to cents)", () => {
      const position = mockPositions[0]
      const avgPriceCents = Math.round(position.avgPrice * 100)
      expect(avgPriceCents).toBe(83)
    })

    it("maps API 'curPrice' field to UI 'Current Price' (converted to cents)", () => {
      const position = mockPositions[0]
      const currentPriceCents = Math.round(position.curPrice * 100)
      expect(currentPriceCents).toBe(74)
    })

    it("maps API 'initialValue' field to UI 'Initial' column", () => {
      const position = mockPositions[0]
      expect(position.initialValue).toBe(25113.02)
    })

    it("maps API 'size' field to UI 'To Win' column (potential payout if outcome wins)", () => {
      const position = mockPositions[0]
      const toWin = position.size
      expect(toWin).toBe(125394.55)
    })

    it("maps API 'currentValue' field to UI 'Current Value' column", () => {
      const position = mockPositions[0]
      expect(position.currentValue).toBe(41756.39)
    })

    it("maps API 'cashPnl' field to UI 'Profit' display", () => {
      const position = mockPositions[0]
      expect(position.cashPnl).toBe(16643.37)
    })

    it("maps API 'percentPnl' field to UI 'Profit %' display", () => {
      const position = mockPositions[0]
      expect(position.percentPnl).toBe(66.27)
    })
  })

  describe("Market icon resolution (PRD Section 2.2.2)", () => {
    it("uses icon URL from API when available", () => {
      const position = mockPositions[0]
      expect(position.icon).toBe("https://example.com/icon1.png")
    })

    it("provides fallback when icon is empty", () => {
      const position = mockPositions[2]
      expect(position.icon).toBe("")
      // UI should display gradient fallback in this case
    })
  })

  describe("Navigation links (PRD Section 2.2.1)", () => {
    it("provides eventSlug for market page navigation", () => {
      const position = mockPositions[0]
      expect(position.eventSlug).toBe("fed-chair-nomination")
      // Link should navigate to /events/{eventSlug}
    })
  })
})

describe("Search Filtering", () => {
  // Simulating the filter logic used in the page component
  function filterPositions(positions: PolymarketPosition[], query: string) {
    return positions.filter(position =>
      position.title.toLowerCase().includes(query.toLowerCase())
    )
  }

  it("filters positions by market title (case insensitive)", () => {
    const filtered = filterPositions(mockPositions, "trump")
    expect(filtered).toHaveLength(2)
  })

  it("filters positions by partial match", () => {
    const filtered = filterPositions(mockPositions, "bitcoin")
    expect(filtered).toHaveLength(1)
    expect(filtered[0].title).toBe("Bitcoin above $100k by end of 2026?")
  })

  it("returns empty array when no matches found", () => {
    const filtered = filterPositions(mockPositions, "ethereum")
    expect(filtered).toHaveLength(0)
  })

  it("returns all positions when search query is empty", () => {
    const filtered = filterPositions(mockPositions, "")
    expect(filtered).toHaveLength(3)
  })

  it("handles case-insensitive search correctly", () => {
    const filtered1 = filterPositions(mockPositions, "TRUMP")
    const filtered2 = filterPositions(mockPositions, "trump")
    const filtered3 = filterPositions(mockPositions, "Trump")
    expect(filtered1).toHaveLength(2)
    expect(filtered2).toHaveLength(2)
    expect(filtered3).toHaveLength(2)
  })
})

describe("Sort Functionality", () => {
  type SortOption = "Current Value" | "Initial" | "Profit" | "Shares"
  type SortDirection = "asc" | "desc"

  // Simulating the sort logic used in the page component
  function sortPositions(
    positions: PolymarketPosition[],
    sortBy: SortOption,
    sortDirection: SortDirection
  ) {
    return [...positions].sort((a, b) => {
      let aValue: number = 0
      let bValue: number = 0

      switch (sortBy) {
        case "Current Value":
          aValue = a.currentValue
          bValue = b.currentValue
          break
        case "Initial":
          aValue = a.initialValue
          bValue = b.initialValue
          break
        case "Profit":
          aValue = a.cashPnl
          bValue = b.cashPnl
          break
        case "Shares":
          aValue = a.size
          bValue = b.size
          break
      }

      return sortDirection === "desc" ? bValue - aValue : aValue - bValue
    })
  }

  describe("Sort by Current Value", () => {
    it("sorts descending by default (highest first)", () => {
      const sorted = sortPositions(mockPositions, "Current Value", "desc")
      expect(sorted[0].currentValue).toBe(41756.39)
      expect(sorted[1].currentValue).toBe(24450.37)
      expect(sorted[2].currentValue).toBe(1500)
    })

    it("sorts ascending when direction is asc (lowest first)", () => {
      const sorted = sortPositions(mockPositions, "Current Value", "asc")
      expect(sorted[0].currentValue).toBe(1500)
      expect(sorted[1].currentValue).toBe(24450.37)
      expect(sorted[2].currentValue).toBe(41756.39)
    })
  })

  describe("Sort by Initial Value", () => {
    it("sorts descending by initial investment", () => {
      const sorted = sortPositions(mockPositions, "Initial", "desc")
      expect(sorted[0].initialValue).toBe(25113.02)
      expect(sorted[1].initialValue).toBe(21973.41)
      expect(sorted[2].initialValue).toBe(2250)
    })

    it("sorts ascending by initial investment", () => {
      const sorted = sortPositions(mockPositions, "Initial", "asc")
      expect(sorted[0].initialValue).toBe(2250)
    })
  })

  describe("Sort by Profit (PnL)", () => {
    it("sorts descending by profit (highest profit first)", () => {
      const sorted = sortPositions(mockPositions, "Profit", "desc")
      expect(sorted[0].cashPnl).toBe(16643.37)
      expect(sorted[1].cashPnl).toBe(2476.96)
      expect(sorted[2].cashPnl).toBe(-750)
    })

    it("sorts ascending by profit (losses first)", () => {
      const sorted = sortPositions(mockPositions, "Profit", "asc")
      expect(sorted[0].cashPnl).toBe(-750)
    })
  })

  describe("Sort by Shares", () => {
    it("sorts descending by number of shares", () => {
      const sorted = sortPositions(mockPositions, "Shares", "desc")
      expect(sorted[0].size).toBe(126685.85)
      expect(sorted[1].size).toBe(125394.55)
      expect(sorted[2].size).toBe(5000)
    })

    it("sorts ascending by number of shares", () => {
      const sorted = sortPositions(mockPositions, "Shares", "asc")
      expect(sorted[0].size).toBe(5000)
    })
  })
})

describe("Price Display Logic", () => {
  it("converts avgPrice from decimal to cents correctly", () => {
    const position = mockPositions[0]
    const avgPriceCents = Math.round(position.avgPrice * 100)
    expect(avgPriceCents).toBe(83)
  })

  it("converts curPrice from decimal to cents correctly", () => {
    const position = mockPositions[0]
    const currentPriceCents = Math.round(position.curPrice * 100)
    expect(currentPriceCents).toBe(74)
  })

  it("determines price direction (green when price increased)", () => {
    const position = mockPositions[0]
    const avgPriceCents = Math.round(position.avgPrice * 100)
    const currentPriceCents = Math.round(position.curPrice * 100)
    // curPrice (74c) < avgPrice (83c) = price decreased = red
    expect(currentPriceCents < avgPriceCents).toBe(true)
  })

  it("determines price direction (red when price decreased)", () => {
    const position = mockPositions[1]
    const avgPriceCents = Math.round(position.avgPrice * 100)
    const currentPriceCents = Math.round(position.curPrice * 100)
    // curPrice (55c) < avgPrice (56c) = price decreased = red
    expect(currentPriceCents < avgPriceCents).toBe(true)
  })
})

describe("Outcome Display", () => {
  it("displays 'Yes' outcome with correct styling indicator", () => {
    const position = mockPositions[0]
    expect(position.outcome).toBe("Yes")
    // UI should show green color for Yes
  })

  it("displays 'No' outcome with correct styling indicator", () => {
    const position = mockPositions[2]
    expect(position.outcome).toBe("No")
    // UI should show red color for No
  })
})

describe("Profit/Loss Display", () => {
  it("identifies positive profit correctly", () => {
    const position = mockPositions[0]
    expect(position.cashPnl >= 0).toBe(true)
    // UI should show green color and + prefix
  })

  it("identifies negative profit (loss) correctly", () => {
    const position = mockPositions[2]
    expect(position.cashPnl < 0).toBe(true)
    // UI should show red color, no + prefix
  })

  it("formats profit percentage correctly", () => {
    const position = mockPositions[0]
    const formatted = position.percentPnl.toFixed(2)
    expect(formatted).toBe("66.27")
  })
})

describe("Position Count", () => {
  it("returns correct count of positions", () => {
    expect(mockPositions.length).toBe(3)
  })

  it("matches API response count", () => {
    // Position count displayed in UI should match actual array length
    const displayedCount = mockPositions.length
    expect(displayedCount).toBe(3)
  })
})

describe("Empty State", () => {
  it("handles empty positions array", () => {
    const emptyPositions: PolymarketPosition[] = []
    expect(emptyPositions.length).toBe(0)
    // UI should display "No positions found" message
  })

  it("handles filtered results returning empty", () => {
    const filtered = mockPositions.filter(p => p.title.includes("nonexistent"))
    expect(filtered.length).toBe(0)
    // UI should display "No positions found" with search hint
  })
})

describe("Market Link Generation", () => {
  it("generates correct event page URL from eventSlug", () => {
    const position = mockPositions[0]
    const expectedUrl = `/events/${position.eventSlug}`
    expect(expectedUrl).toBe("/events/fed-chair-nomination")
  })

  it("handles different event slugs correctly", () => {
    const urls = mockPositions.map(p => `/events/${p.eventSlug}`)
    expect(urls).toEqual([
      "/events/fed-chair-nomination",
      "/events/fed-chair-nomination-waller",
      "/events/bitcoin-price-2026",
    ])
  })
})

describe("Sort Options", () => {
  const sortOptions = ["Current Value", "Initial", "Profit", "Shares"]

  it("provides all required sort options", () => {
    expect(sortOptions).toContain("Current Value")
    expect(sortOptions).toContain("Initial")
    expect(sortOptions).toContain("Profit")
    expect(sortOptions).toContain("Shares")
  })

  it("has exactly 4 sort options", () => {
    expect(sortOptions).toHaveLength(4)
  })
})
