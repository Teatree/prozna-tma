"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  createPublicClient,
  http,
  type WalletClient,
  type PublicClient,
} from "viem";
import { polygon as viemPolygon } from "viem/chains";
import type { JsonRpcSigner } from "@ethersproject/providers";

import {
  useActiveAccount,
  useActiveWalletChain,
  useSwitchActiveWalletChain,
  useActiveWalletConnectionStatus,
  useAutoConnect,
} from "thirdweb/react";
import { createThirdwebClient } from "thirdweb";
import { defineChain } from "thirdweb/chains";
import { viemAdapter } from "thirdweb/adapters/viem";
import { ethers5Adapter } from "thirdweb/adapters/ethers5";
import { createWallet, inAppWallet } from "thirdweb/wallets";
import { ThirdwebProvider } from "thirdweb/react";

import { POLYGON_RPC_URL } from "@/constants/polymarket";
import { WalletContext } from "@/providers/WalletContext";

export const thirdwebClient = createThirdwebClient({
  clientId: process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID as string,
});

export const thirdwebPolygonWithRpc = defineChain({
  id: 137,
  rpc: POLYGON_RPC_URL,
});

export const configuredWallets = [
  inAppWallet({
    auth: {
      options: ["email", "google", "facebook", "x"],
    },
  }),
  createWallet("io.metamask"),
  createWallet("com.coinbase.wallet"),
  createWallet("me.rainbow"),
];

const publicClient: PublicClient = createPublicClient({
  chain: viemPolygon,
  transport: http(POLYGON_RPC_URL),
});

function WalletContextProvider({ children }: { children: ReactNode }) {
  const [walletClient, setWalletClient] = useState<WalletClient | null>(null);
  const [ethersSigner, setEthersSigner] = useState<JsonRpcSigner | null>(null);

  const activeAccount = useActiveAccount();
  const connectionStatus = useActiveWalletConnectionStatus();
  const activeWalletChain = useActiveWalletChain();
  const switchActiveWalletChain = useSwitchActiveWalletChain();

  // Auto-connect: Restore wallet connection on page refresh
  // This is essential for maintaining user session across page reloads
  // Note: useAutoConnect returns a UseQueryResult, so we use isLoading/isPending
  const autoConnectResult = useAutoConnect({
    client: thirdwebClient,
    wallets: configuredWallets,
  });
  const isAutoConnecting = autoConnectResult.isLoading || autoConnectResult.isPending;

  // isConnecting is true when Thirdweb is restoring session (e.g., on page refresh)
  // Also true when status is "connected" but activeAccount is not yet available
  // This prevents brief flashes of "$0" during session restoration
  const isConnecting = useMemo(() => {
    // Auto-connect in progress (restoring session from storage)
    if (isAutoConnecting) {
      return true;
    }
    // Explicitly connecting
    if (connectionStatus === "connecting") {
      return true;
    }
    // Connected but account not yet loaded - still restoring
    if (connectionStatus === "connected" && !activeAccount) {
      return true;
    }
    return false;
  }, [isAutoConnecting, connectionStatus, activeAccount]);

  const authenticated = useMemo(() => {
    if (connectionStatus !== "connected") {
      return false;
    }

    if (!activeAccount) {
      return false;
    }

    return true;
  }, [connectionStatus, activeAccount]);

  const eoaAddress = useMemo(() => {
    if (!authenticated) {
      return undefined;
    }

    if (!activeAccount?.address) {
      return undefined;
    }

    return activeAccount.address as `0x${string}`;
  }, [authenticated, activeAccount]);

  useEffect(() => {
    async function initWalletClients() {
      if (!authenticated || !activeAccount || !eoaAddress) {
        setWalletClient(null);
        setEthersSigner(null);
        return;
      }

      try {
        const newViemWalletClient = viemAdapter.walletClient.toViem({
          client: thirdwebClient,
          chain: thirdwebPolygonWithRpc,
          account: activeAccount,
        });

        setWalletClient(newViemWalletClient as unknown as WalletClient);

        const signerFromAdapter = await ethers5Adapter.signer.toEthers({
          client: thirdwebClient,
          chain: thirdwebPolygonWithRpc,
          account: activeAccount,
        });

        setEthersSigner(signerFromAdapter as unknown as JsonRpcSigner);
      } catch (error) {
        console.error("Failed to initialize wallet clients:", error);
        setWalletClient(null);
        setEthersSigner(null);
      }
    }

    initWalletClients();
  }, [authenticated, activeAccount, eoaAddress]);

  useEffect(() => {
    async function ensurePolygonChain() {
      if (!authenticated) {
        return;
      }

      if (!activeWalletChain) {
        return;
      }

      if (activeWalletChain.id === 137) {
        return;
      }

      try {
        await switchActiveWalletChain(thirdwebPolygonWithRpc);
      } catch (error) {
        console.error("Failed to switch chain:", error);
      }
    }

    ensurePolygonChain();
  }, [authenticated, activeWalletChain, switchActiveWalletChain]);

  const isReady = useMemo(() => {
    if (!authenticated) {
      return false;
    }

    if (!walletClient) {
      return false;
    }

    if (!ethersSigner) {
      return false;
    }

    return true;
  }, [authenticated, walletClient, ethersSigner]);

  return (
    <WalletContext.Provider
      value={{
        eoaAddress,
        walletClient,
        publicClient,
        ethersSigner,
        isReady,
        authenticated,
        isConnecting,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export default function Provider({ children }: { children: ReactNode }) {
  return (
    <ThirdwebProvider>
      <WalletContextProvider>{children}</WalletContextProvider>
    </ThirdwebProvider>
  );
}
