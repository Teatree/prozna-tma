"use client";

/**
 * DepositButton - Opens deposit modal/flow for adding funds
 * 
 * Currently implements:
 * - Copy Safe wallet address for manual transfers
 * - Future: Integration with Thirdweb BuyWidget for fiat onramp
 * 
 * The button uses a distinctive teal/green color to stand out as a CTA
 */

import { useState } from "react";
import { useTrading } from "@/providers/TradingProvider";
import useAddressCopy from "@/hooks/useAddressCopy";
import { formatAddress } from "@/utils/formatting";
import { cn } from "@/utils/classNames";

export default function DepositButton() {
  const { safeAddress, eoaAddress } = useTrading();
  const [isOpen, setIsOpen] = useState(false);
  const { copied, copyAddress } = useAddressCopy(safeAddress || null);

  // Don't show if user is not connected
  if (!eoaAddress) {
    return null;
  }

  return (
    <div className="relative">
      {/* Main Deposit Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "px-4 py-1.5 rounded-lg text-sm font-semibold transition-all",
          "bg-emerald-500 hover:bg-emerald-400 text-white",
          "shadow-sm hover:shadow-md",
          "flex items-center gap-1.5"
        )}
      >
        Deposit
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <>
          {/* Backdrop to close dropdown */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          
          {/* Dropdown Content */}
          <div className="absolute right-0 top-full mt-2 z-50 w-72">
            <div className="bg-card border border-border rounded-lg shadow-xl p-4 space-y-3">
              {/* Header */}
              <div className="text-sm font-medium text-foreground">
                Deposit USDC.e
              </div>
              
              {/* Instructions */}
              <p className="text-xs text-muted-foreground">
                Send USDC.e (Polygon) to your Safe wallet address below.
                This is the address that holds your trading funds.
              </p>

              {/* Safe Address with Copy Button */}
              {safeAddress && (
                <button
                  onClick={copyAddress}
                  className={cn(
                    "w-full px-3 py-2 rounded-lg text-xs font-mono",
                    "bg-primary/10 hover:bg-primary/20 border border-primary/30",
                    "text-primary transition-all",
                    "flex items-center justify-between gap-2"
                  )}
                >
                  <span className="truncate">
                    {copied ? "Copied!" : formatAddress(safeAddress, 8)}
                  </span>
                  {/* Copy Icon */}
                  <svg
                    className="w-4 h-4 flex-shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                </button>
              )}

              {/* Full Address Display */}
              {safeAddress && (
                <div className="text-[10px] text-muted-foreground font-mono break-all bg-muted/50 rounded p-2">
                  {safeAddress}
                </div>
              )}

              {/* Note about supported tokens */}
              <p className="text-[10px] text-muted-foreground/70 pt-2 border-t border-border">
                ⓘ Only send USDC.e on Polygon network. Other tokens may be lost.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
