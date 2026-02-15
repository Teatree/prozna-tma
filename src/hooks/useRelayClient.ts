"use client";

import { useCallback, useMemo, useState } from "react";
import { RelayClient } from "@polymarket/builder-relayer-client";
import { BuilderConfig } from "@polymarket/builder-signing-sdk";
import type { WalletClient } from "viem";

import { useWallet } from "@/providers/WalletContext";
import { POLYGON_CHAIN_ID, RELAYER_URL } from "@/constants/polymarket";

type UseRelayClientResult = {
  relayClient: RelayClient | null;
  initializeRelayClient: () => Promise<RelayClient | null>;
  clearRelayClient: () => void;
};

export default function useRelayClient(): UseRelayClientResult {
  const { walletClient, authenticated, isReady } = useWallet();
  const [relayClient, setRelayClient] = useState<RelayClient | null>(null);

  const builderConfig = useMemo(() => {
    if (typeof window === "undefined") {
      return null;
    }

    const remoteSignUrl = `${window.location.origin}/api/polymarket/sign`;

    return new BuilderConfig({
      remoteBuilderConfig: {
        url: remoteSignUrl,
      },
    });
  }, []);

  const clearRelayClient = useCallback(() => {
    setRelayClient(null);
  }, []);

  const initializeRelayClient = useCallback(async () => {
    if (!authenticated) {
      setRelayClient(null);
      return null;
    }

    if (!isReady) {
      setRelayClient(null);
      return null;
    }

    if (!walletClient) {
      setRelayClient(null);
      return null;
    }

    if (!builderConfig) {
      setRelayClient(null);
      return null;
    }

    const viemWalletClient = walletClient as WalletClient;

    const client = new RelayClient(
      RELAYER_URL,
      POLYGON_CHAIN_ID,
      viemWalletClient,
      builderConfig
    );

    setRelayClient(client);
    return client;
  }, [authenticated, isReady, walletClient, builderConfig]);

  return { relayClient, initializeRelayClient, clearRelayClient };
}
