"use client";

import { createContext, useContext } from "react";
import type { WalletClient, PublicClient } from "viem";
import type { JsonRpcSigner } from "@ethersproject/providers";

export type WalletContextType = {
  eoaAddress?: `0x${string}`;
  walletClient: WalletClient | null;
  publicClient: PublicClient;
  ethersSigner: JsonRpcSigner | null;
  isReady: boolean;
  authenticated: boolean;
  isConnecting: boolean; // True when Thirdweb is restoring session on page refresh
};

export const WalletContext = createContext<WalletContextType>({
  eoaAddress: undefined,
  walletClient: null,
  publicClient: {} as PublicClient,
  ethersSigner: null,
  isReady: false,
  authenticated: false,
  isConnecting: true, // Default to true - assume connecting on mount
});

export function useWallet() {
  return useContext(WalletContext);
}
