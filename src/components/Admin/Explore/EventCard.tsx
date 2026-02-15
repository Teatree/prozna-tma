"use client";

import { ExternalLink, Plus, ArrowRight } from "lucide-react";

import {
  formatDate,
  formatPrice,
  formatVolume,
  formatCurrency,
  formatLiquidity,
} from "@/utils/formatting";
import { cn } from "@/lib/utils";
import type { PolymarketEvent } from "@/types/polymarket-event";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface EventCardProps {
  event: PolymarketEvent;
}

export default function EventCard({ event }: EventCardProps) {
  const volumeUSD = event.volume || 0;
  const liquidityUSD = event.liquidity || 0;
  const spread = event.spread;
  const comments = event.commentCount ?? event.comments ?? null;
  const reward1d =
    event.reward ?? event.rewardsMinSize ?? event.rewardsMaxSpread ?? null;
  const markets = event.markets || [];
  const marketCount = markets.length;

  const statusTags = [
    { key: "featured", label: "Featured", active: !!event.featured },
    { key: "new", label: "New", active: !!event.new },
    { key: "restricted", label: "Restricted", active: !!event.restricted },
    { key: "active", label: "Active", active: !!event.active },
    { key: "closed", label: "Closed", active: !!event.closed },
    { key: "cyom", label: "CYOM", active: !!event.cyom },
  ].filter((tag) => tag.active);

  const handleView = () => {
    window.open(`https://polymarket.com/event/${event.slug}`, "_blank");
  };

  const handleAdd = () => {
    // TODO: wire up add action
  };

  return (
    <Card className="group h-full border-border/60 transition-shadow hover:shadow-md">
      <CardHeader>
        <div className="flex items-start gap-3">
          {(event.image || event.icon) && (
            <img
              src={event.image || event.icon || ""}
              alt=""
              className="h-9 w-9 rounded-md object-cover"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="text-sm font-semibold leading-snug line-clamp-2">
              {event.title}
            </CardTitle>
            {statusTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {statusTags.map((tag) => (
                  <Badge key={tag.key} variant="secondary">
                    {tag.label}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
          <StatItem
            label="Start date"
            value={event.startDate ? formatDate(event.startDate) : "—"}
          />
          <ArrowRight className="h-4 w-4" />
          <StatItem
            label="End date"
            value={event.endDate ? formatDate(event.endDate) : "—"}
          />
        </div>
        <div className="grid grid-cols-3 gap-x-6 gap-y-3 rounded-md border border-border px-3 py-2">
          <StatItem label="Volume" value={formatVolume(volumeUSD)} />
          <StatItem label="Liquidity" value={formatLiquidity(liquidityUSD)} />
          <StatItem
            label="Spread"
            value={
              spread === undefined || spread === null
                ? "—"
                : spread <= 1
                  ? formatPrice(spread)
                  : formatCurrency(spread)
            }
          />
          <StatItem
            label="1d Reward"
            value={
              reward1d === null || reward1d === undefined
                ? "—"
                : formatCurrency(Number(reward1d))
            }
          />
          <StatItem label="Comments" value={comments ?? "—"} />
          <StatItem label="Markets" value={marketCount} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" className="h-9">
            <Plus className="h-4 w-4" />
            Add event
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={handleView}
          >
            View
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function StatItem({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "text-[13px] font-semibold leading-tight tabular-nums",
          accent && "text-emerald-600"
        )}
      >
        {value}
      </p>
    </div>
  );
}
