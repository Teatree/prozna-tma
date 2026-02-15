"use client";

/**
 * useProfileOrders — Fetches open orders for the profile page.
 * Uses a lightweight credential derivation flow instead of the full trading session.
 * This way the user can see their orders without Safe deployment or token approvals.
 */

import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClobClient } from "@polymarket/clob-client";
import { useWallet } from "@/providers/WalletContext";
import useSafeDeployment from "@/hooks/useSafeDeployment";
import { CLOB_API_URL, POLYGON_CHAIN_ID } from "@/constants/polymarket";
import { loadSession } from "@/utils/session";
import type { PolymarketOrder } from "@/hooks/useActiveOrders";

/**
 * Lightweight hook that derives CLOB API credentials and fetches open orders.
 * Does NOT require a full trading session (no relay, no Safe deploy, no approvals).
 */
export default function useProfileOrders(enabled: boolean) {
  const { eoaAddress, ethersSigner } = useWallet();
  const { derivedSafeAddressFromEoa } = useSafeDeployment(eoaAddress);

  const [readOnlyClient, setReadOnlyClient] = useState<ClobClient | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const initAttempted = useRef(false);

  // Try to create a read-only CLOB client using stored or derived credentials
  useEffect(() => {
    if (!enabled || !eoaAddress || !ethersSigner || !derivedSafeAddressFromEoa) return;
    if (initAttempted.current || readOnlyClient) return;

    initAttempted.current = true;
    setIsInitializing(true);

    const init = async () => {
      try {
        // 1. Check if we have stored credentials from a previous trading session
        const storedSession = loadSession(eoaAddress);
        let apiCreds = storedSession?.apiCredentials;

        if (!apiCreds?.key || !apiCreds?.secret || !apiCreds?.passphrase) {
          // 2. Derive credentials using a temporary client (single API call)
          const tempClient = new ClobClient(
            CLOB_API_URL,
            POLYGON_CHAIN_ID,
            ethersSigner
          );

          const derived = await tempClient.deriveApiKey().catch(() => null);
          if (derived?.key && derived?.secret && derived?.passphrase) {
            apiCreds = derived;
          } else {
            // Create new credentials if derive fails
            apiCreds = await tempClient.createApiKey();
          }
        }

        if (!apiCreds?.key) {
          console.error("[useProfileOrders] Failed to obtain API credentials");
          return;
        }

        // 3. Create authenticated client for reading orders
        const client = new ClobClient(
          CLOB_API_URL,
          POLYGON_CHAIN_ID,
          ethersSigner,
          apiCreds,
          2, // signatureType for Safe proxy
          derivedSafeAddressFromEoa
        );

        setReadOnlyClient(client);
      } catch (err) {
        console.error("[useProfileOrders] Init failed:", err);
      } finally {
        setIsInitializing(false);
      }
    };

    init();
  }, [enabled, eoaAddress, ethersSigner, derivedSafeAddressFromEoa, readOnlyClient]);

  // Fetch orders using the read-only client
  const {
    data: orders = [],
    isLoading: isOrdersLoading,
  } = useQuery({
    queryKey: ["profile-open-orders", derivedSafeAddressFromEoa],
    queryFn: async (): Promise<PolymarketOrder[]> => {
      if (!readOnlyClient || !derivedSafeAddressFromEoa) return [];

      try {
        const allOrders = await readOnlyClient.getOpenOrders();

        return allOrders
          .filter((order: any) => {
            const maker = (order.maker_address || "").toLowerCase();
            return maker === derivedSafeAddressFromEoa.toLowerCase();
          })
          .filter((order: any) => order.status === "LIVE") as PolymarketOrder[];
      } catch (err) {
        const errStr = String(err);
        if (!errStr.includes('"status":0')) {
          console.error("[useProfileOrders] Fetch error:", err);
        }
        return [];
      }
    },
    enabled: !!readOnlyClient && !!derivedSafeAddressFromEoa,
    staleTime: 5_000,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  return {
    orders,
    isLoading: isInitializing || (!readOnlyClient && enabled) || isOrdersLoading,
    clobClient: readOnlyClient,
    safeAddress: derivedSafeAddressFromEoa,
  };
}
