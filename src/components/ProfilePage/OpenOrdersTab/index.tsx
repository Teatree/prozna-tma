"use client";

/**
 * OpenOrdersTab — Profile page tab showing all open orders for the logged-in user.
 * Features: search, sort, table with market links, inline edit, cancel, toast notifications.
 * Uses useProfileOrders for lightweight credential derivation (no full trading session needed).
 */

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { Pencil, Loader2, Search, ArrowUpDown, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Notification, {
  type NotificationData,
} from "@/components/MarketPage/Notification";
import useProfileOrders from "@/hooks/useProfileOrders";
import useClobOrder from "@/hooks/useClobOrder";

/** Market info returned by /api/polymarket/order-markets */
interface MarketInfo {
  question: string;
  slug: string;
  image: string;
  eventSlug: string;
  outcomeName: string;
}

/** Enriched order with market info attached */
interface EnrichedOrder {
  raw: {
    id: string;
    market: string;
    asset_id: string;
    side: "BUY" | "SELL";
    price: string;
    original_size: string;
    size_matched: string;
    outcome: string;
    order_type: string;
  };
  side: "Buy" | "Sell";
  outcome: string;
  isFirstOutcome: boolean;
  priceCents: number;
  filledShares: number;
  totalShares: number;
  remaining: number;
  orderType: string;
  market: MarketInfo | null;
}

const sortOptions = ["A-Z", "Price", "Shares", "Remaining", "Side"] as const;
type SortOption = (typeof sortOptions)[number];

export default function OpenOrdersTab() {
  // Lightweight credential derivation — no full trading session needed
  const { orders: rawOrders, isLoading, clobClient, safeAddress } =
    useProfileOrders(true);

  // Search & sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("A-Z");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setShowSortDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Batch-fetch market info for all unique token IDs (asset_ids)
  const tokenIds = useMemo(() => {
    const ids = rawOrders.map((o: any) => o.asset_id);
    return [...new Set(ids)] as string[];
  }, [rawOrders]);

  const { data: marketMap = {} } = useQuery<Record<string, MarketInfo>>({
    queryKey: ["order-markets", tokenIds.join(",")],
    queryFn: async () => {
      if (tokenIds.length === 0) return {};
      const res = await fetch(
        `/api/polymarket/order-markets?tokenIds=${tokenIds.join(",")}`
      );
      if (!res.ok) return {};
      return res.json();
    },
    enabled: tokenIds.length > 0,
    staleTime: 60_000,
  });

  // Order management
  const { cancelOrder, submitOrder, isSubmitting } = useClobOrder(
    clobClient,
    safeAddress
  );

  // Notifications
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const addNotification = useCallback(
    (n: Omit<NotificationData, "id">) => {
      setNotifications((prev) => [
        ...prev,
        { ...n, id: `${Date.now()}-${Math.random()}` },
      ]);
    },
    []
  );
  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editShares, setEditShares] = useState("");
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Enrich orders
  const enrichedOrders: EnrichedOrder[] = useMemo(() => {
    return rawOrders.map((o: any) => {
      const price = parseFloat(o.price);
      const total = parseFloat(o.original_size);
      const filled = parseFloat(o.size_matched);
      return {
        raw: o,
        side: o.side === "BUY" ? "Buy" : "Sell",
        outcome: (marketMap[o.asset_id] || marketMap[o.market])?.outcomeName || o.outcome || "Yes",
        isFirstOutcome: o.outcome === "Yes" || o.outcome === "1" || o.outcome === "true",
        priceCents: Math.round(price * 100),
        filledShares: filled,
        totalShares: total,
        remaining: (total - filled) * price,
        orderType:
          o.order_type === "GTC" ? "Until Canceled" : o.order_type || "Limit",
        market: marketMap[o.asset_id] || marketMap[o.market] || null,
      };
    });
  }, [rawOrders, marketMap]);

  // Filter by search query (match market name or outcome)
  const filteredOrders = useMemo(() => {
    if (!searchQuery) return enrichedOrders;
    const q = searchQuery.toLowerCase();
    return enrichedOrders.filter(
      (o) =>
        (o.market?.question || "").toLowerCase().includes(q) ||
        o.outcome.toLowerCase().includes(q)
    );
  }, [enrichedOrders, searchQuery]);

  // Sort
  const orders = useMemo(() => {
    const sorted = [...filteredOrders];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "A-Z":
          cmp = (a.market?.question || "").localeCompare(b.market?.question || "");
          break;
        case "Price":
          cmp = a.priceCents - b.priceCents;
          break;
        case "Shares":
          cmp = a.totalShares - b.totalShares;
          break;
        case "Remaining":
          cmp = a.remaining - b.remaining;
          break;
        case "Side":
          cmp = a.side.localeCompare(b.side);
          break;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [filteredOrders, sortBy, sortDirection]);

  // Inline edit handlers
  const startEdit = useCallback((order: EnrichedOrder) => {
    setEditingId(order.raw.id);
    setEditPrice(String(order.priceCents));
    setEditShares(
      String(
        Math.round((order.totalShares - order.filledShares) * 100) / 100
      )
    );
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditPrice("");
    setEditShares("");
  }, []);

  const submitEdit = useCallback(
    async (order: EnrichedOrder) => {
      const priceNum = parseFloat(editPrice);
      const sharesNum = parseFloat(editShares);
      if (
        isNaN(priceNum) ||
        isNaN(sharesNum) ||
        priceNum <= 0 ||
        sharesNum <= 0
      ) {
        addNotification({ type: "error", message: "Invalid price or shares" });
        return;
      }

      setIsSubmittingEdit(true);
      try {
        await cancelOrder(order.raw.id);
        const result = await submitOrder({
          tokenId: order.raw.asset_id,
          side: order.raw.side,
          price: priceNum / 100,
          size: sharesNum,
          isMarketOrder: false,
        });
        if (result.success) {
          addNotification({
            type: "success",
            message: `Order updated\n${order.outcome} · ${sharesNum} shares @ ${priceNum}¢`,
          });
          cancelEdit();
        }
      } catch (err) {
        addNotification({
          type: "error",
          message: `Edit failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        });
      } finally {
        setIsSubmittingEdit(false);
      }
    },
    [editPrice, editShares, cancelOrder, submitOrder, addNotification, cancelEdit]
  );

  const handleCancel = useCallback(
    async (order: EnrichedOrder) => {
      try {
        await cancelOrder(order.raw.id);
        addNotification({
          type: "success",
          message: `Order cancelled\n${order.market?.question || "Order"}\n${order.side} ${order.outcome} @ ${order.priceCents}¢`,
        });
      } catch (err) {
        addNotification({
          type: "error",
          message: `Cancel failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        });
      }
    },
    [cancelOrder, addNotification]
  );

  const editTotal = useMemo(() => {
    const p = parseFloat(editPrice) || 0;
    const s = parseFloat(editShares) || 0;
    return (p / 100) * s;
  }, [editPrice, editShares]);

  // Loading state while credentials are derived or orders are being fetched
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mb-2" />
        <p className="text-sm">Loading orders...</p>
      </div>
    );
  }

  if (enrichedOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <p className="text-sm">No open orders</p>
      </div>
    );
  }

  return (
    <>
      {/* Search & Sort bar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        {/* Search */}
        <div className="relative w-[200px] shrink-0">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-7 text-xs bg-muted border-border"
          />
        </div>

        {/* Desktop: Inline sort buttons */}
        <div className="hidden md:flex items-center gap-1">
          <span className="text-[10px] text-muted-foreground mr-1">Sort:</span>
          {sortOptions.map((option) => {
            const isActive = sortBy === option;
            return (
              <button
                key={option}
                onClick={() => {
                  if (isActive) {
                    setSortDirection(sortDirection === "desc" ? "asc" : "desc");
                  } else {
                    setSortBy(option);
                    setSortDirection(option === "A-Z" ? "asc" : "desc");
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
            );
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
                      setSortDirection(sortDirection === "desc" ? "asc" : "desc");
                    } else {
                      setSortBy(option);
                      setSortDirection(option === "A-Z" ? "asc" : "desc");
                    }
                    setShowSortDropdown(false);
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

      {/* Table */}
      <div className="overflow-x-auto">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <p className="text-sm">No orders match your search</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Market
                </th>
                <th className="text-left px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Side
                </th>
                <th className="text-left px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Outcome
                </th>
                <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Price
                </th>
                <th className="text-center px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Filled
                </th>
                <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Remaining
                </th>
                <th className="text-left px-3 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Type
                </th>
                <th className="text-right px-4 py-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const isEditing = editingId === order.raw.id;

                if (isEditing) {
                  return (
                    <tr
                      key={order.raw.id}
                      className="border-b border-border/50 bg-muted/30"
                    >
                      <td colSpan={8} className="px-4 py-3">
                        <InlineEditRow
                          order={order}
                          editPrice={editPrice}
                          editShares={editShares}
                          editTotal={editTotal}
                          isSubmitting={isSubmittingEdit}
                          onPriceChange={setEditPrice}
                          onSharesChange={setEditShares}
                          onConfirm={() => submitEdit(order)}
                          onCancel={cancelEdit}
                        />
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={order.raw.id}
                    className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                  >
                    {/* Market */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {order.market?.image ? (
                          <Image
                            src={order.market.image}
                            alt=""
                            width={28}
                            height={28}
                            className="h-7 w-7 rounded-full object-cover shrink-0"
                            unoptimized
                          />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 shrink-0" />
                        )}
                        <Link
                          href={`/events/${order.market?.eventSlug || ""}`}
                          className="text-xs text-blue-400 hover:text-blue-300 font-medium max-w-[250px] truncate"
                        >
                          {order.market?.question || "Loading..."}
                        </Link>
                      </div>
                    </td>
                    {/* Side */}
                    <td className="px-3 py-3">
                      <span
                        className={`text-xs font-semibold ${order.side === "Buy" ? "text-emerald-400" : "text-red-400"}`}
                      >
                        {order.side}
                      </span>
                    </td>
                    {/* Outcome */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          {order.outcome}
                        </span>
                        <span
                          className={`inline-block w-3 h-3 rounded-sm ${order.isFirstOutcome ? "bg-emerald-500" : "bg-red-500"}`}
                        />
                      </div>
                    </td>
                    {/* Price */}
                    <td className="text-right px-3 py-3">
                      <span className="text-xs text-foreground">
                        {order.priceCents}¢
                      </span>
                    </td>
                    {/* Filled */}
                    <td className="text-center px-3 py-3">
                      <span className="text-xs text-foreground">
                        {Math.round(order.filledShares)}/
                        {Math.round(order.totalShares)}
                      </span>
                    </td>
                    {/* Remaining */}
                    <td className="text-right px-3 py-3">
                      <span className="text-xs text-foreground">
                        ${order.remaining.toFixed(2)}
                      </span>
                    </td>
                    {/* Type */}
                    <td className="px-3 py-3">
                      <span className="text-xs text-muted-foreground">
                        {order.orderType}
                      </span>
                    </td>
                    {/* Action */}
                    <td className="text-right px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          onClick={() => startEdit(order)}
                          disabled={isSubmitting}
                        >
                          <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 px-2.5 rounded text-xs font-medium bg-red-600 hover:bg-red-500 text-white border-red-600"
                          onClick={() => handleCancel(order)}
                          disabled={isSubmitting}
                        >
                          Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Notification
        notifications={notifications}
        onDismiss={dismissNotification}
      />
    </>
  );
}

/** Inline edit row shown when user clicks the edit pencil */
function InlineEditRow({
  order,
  editPrice,
  editShares,
  editTotal,
  isSubmitting,
  onPriceChange,
  onSharesChange,
  onConfirm,
  onCancel,
}: {
  order: EnrichedOrder;
  editPrice: string;
  editShares: string;
  editTotal: number;
  isSubmitting: boolean;
  onPriceChange: (v: string) => void;
  onSharesChange: (v: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex items-center gap-4 flex-wrap">
      {/* Order info */}
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`font-semibold text-sm ${order.side === "Buy" ? "text-emerald-400" : "text-red-400"}`}
        >
          {order.side}
        </span>
        <span
          className={`font-semibold text-sm ${order.isFirstOutcome ? "text-emerald-400" : "text-red-400"}`}
        >
          {order.outcome}
        </span>
        <span className="text-xs text-muted-foreground truncate max-w-[200px]">
          {order.market?.question}
        </span>
      </div>

      {/* Price input */}
      <div className="flex items-center gap-1.5 bg-background/50 border border-border/50 rounded px-2 py-1.5">
        <span className="text-xs text-muted-foreground">Price</span>
        <input
          type="number"
          value={editPrice}
          onChange={(e) => onPriceChange(e.target.value)}
          className="w-14 bg-transparent text-foreground font-medium text-sm text-right outline-none"
          min="1"
          max="99"
          step="1"
        />
        <span className="text-xs text-muted-foreground">¢</span>
      </div>

      {/* Shares input */}
      <div className="flex items-center gap-1.5 bg-background/50 border border-border/50 rounded px-2 py-1.5">
        <span className="text-xs text-muted-foreground">Shares</span>
        <input
          type="number"
          value={editShares}
          onChange={(e) => onSharesChange(e.target.value)}
          className="w-16 bg-transparent text-foreground font-medium text-sm text-right outline-none"
          min="1"
          step="1"
        />
      </div>

      {/* Total */}
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Total</span>
        <span className="text-sm text-foreground font-medium">
          ${editTotal.toFixed(2)}
        </span>
      </div>

      {/* Confirm / Cancel */}
      <div className="flex items-center gap-1.5 ml-auto">
        <button
          onClick={onConfirm}
          disabled={isSubmitting}
          className="w-8 h-8 flex items-center justify-center rounded-lg border-2 border-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
          ) : (
            <svg
              className="w-4 h-4 text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={3}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </button>
        <button
          onClick={onCancel}
          disabled={isSubmitting}
          className="w-8 h-8 flex items-center justify-center rounded-lg border-2 border-red-500 bg-red-500/10 hover:bg-red-500/20 transition-colors disabled:opacity-50"
        >
          <svg
            className="w-4 h-4 text-red-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
