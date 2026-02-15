"use client";

/**
 * UserMenu - User account dropdown with wallet info and actions
 * 
 * Shows:
 * - User avatar/icon (colored based on address)
 * - Dropdown with:
 *   - EOA address (signer wallet)
 *   - Safe wallet address (trading wallet)
 *   - Disconnect button
 * 
 * If not connected, shows a Connect button
 */

import { useState, useMemo, useCallback } from "react";
import { ConnectButton, useActiveWallet } from "thirdweb/react";
import { useTrading } from "@/providers/TradingProvider";
import useAddressCopy from "@/hooks/useAddressCopy";
import { formatAddress } from "@/utils/formatting";
import { cn } from "@/utils/classNames";
import {
  thirdwebClient,
  configuredWallets,
  thirdwebPolygonWithRpc,
} from "@/providers/WalletProvider";

interface UserMenuProps {
  onDisconnect?: () => void;
}

/** Generate a consistent color from an address */
function addressToColor(address: string): string {
  // Use first 6 chars of address (after 0x) as hex color
  const hex = address.slice(2, 8);
  return `#${hex}`;
}

export default function UserMenu({ onDisconnect }: UserMenuProps) {
  const { eoaAddress, safeAddress } = useTrading();
  const activeWallet = useActiveWallet();
  const [isOpen, setIsOpen] = useState(false);

  const { copied: copiedEoa, copyAddress: copyEoa } = useAddressCopy(eoaAddress || null);
  const { copied: copiedSafe, copyAddress: copySafe } = useAddressCopy(safeAddress || null);

  // Generate avatar color from address
  const avatarColor = useMemo(() => {
    if (!eoaAddress) return "#666";
    return addressToColor(eoaAddress);
  }, [eoaAddress]);

  // Handle disconnect
  const handleDisconnect = useCallback(async () => {
    setIsOpen(false);
    onDisconnect?.();
    if (activeWallet) {
      await activeWallet.disconnect();
    }
  }, [activeWallet, onDisconnect]);

  // Show connect button if not connected
  if (!eoaAddress) {
    return (
      <ConnectButton
        client={thirdwebClient}
        wallets={configuredWallets}
        chain={thirdwebPolygonWithRpc}
        connectModal={{ size: "compact" }}
        connectButton={{
          label: "Connect",
          className: cn(
            "px-4 py-1.5 rounded-lg text-sm font-medium transition-colors",
            "bg-primary hover:bg-primary/90 text-primary-foreground"
          ),
        }}
      />
    );
  }

  return (
    <div className="relative">
      {/* Avatar Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center",
          "ring-2 ring-border hover:ring-primary/50 transition-all",
          "cursor-pointer"
        )}
        style={{ backgroundColor: avatarColor }}
      >
        {/* User icon */}
        <svg
          className="w-4 h-4 text-white/90"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
        </svg>
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown Content */}
          <div className="absolute right-0 top-full mt-2 z-50 w-72">
            <div className="bg-card border border-border rounded-lg shadow-xl overflow-hidden">
              {/* Header with avatar */}
              <div className="p-4 bg-muted/30 border-b border-border">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: avatarColor }}
                  >
                    <svg
                      className="w-5 h-5 text-white/90"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Connected
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {formatAddress(eoaAddress, 6)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Wallet Addresses */}
              <div className="p-3 space-y-2">
                {/* EOA Wallet */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                      Signer (EOA)
                    </span>
                    <div className="group relative">
                      <svg
                        className="w-3 h-3 text-muted-foreground/60 cursor-help"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 hidden group-hover:block w-48 bg-popover text-popover-foreground text-[10px] rounded px-2 py-1.5 shadow-lg border border-border z-10">
                        Signs transactions. Do not send funds here.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={copyEoa}
                    className="w-full px-2 py-1.5 rounded text-xs font-mono bg-muted/50 hover:bg-muted text-foreground/70 text-left transition-colors"
                  >
                    {copiedEoa ? "✓ Copied!" : formatAddress(eoaAddress, 10)}
                  </button>
                </div>

                {/* Safe Wallet */}
                {safeAddress && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-primary uppercase tracking-wide font-medium">
                        Trading Wallet (Safe)
                      </span>
                      <div className="group relative">
                        <svg
                          className="w-3 h-3 text-primary/60 cursor-help"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 hidden group-hover:block w-48 bg-popover text-popover-foreground text-[10px] rounded px-2 py-1.5 shadow-lg border border-border z-10">
                          Holds your funds. Send USDC.e here.
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={copySafe}
                      className="w-full px-2 py-1.5 rounded text-xs font-mono bg-primary/10 hover:bg-primary/20 text-primary text-left transition-colors"
                    >
                      {copiedSafe ? "✓ Copied!" : formatAddress(safeAddress, 10)}
                    </button>
                  </div>
                )}
              </div>

              {/* Disconnect Button */}
              <div className="p-3 pt-0">
                <button
                  onClick={handleDisconnect}
                  className={cn(
                    "w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    "bg-destructive/10 hover:bg-destructive/20 text-destructive",
                    "flex items-center justify-center gap-2"
                  )}
                >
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
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                  Disconnect
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
