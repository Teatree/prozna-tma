"use client";

import { useCallback } from "react";
import { ConnectButton, useActiveWallet } from "thirdweb/react";
import { useWallet } from "@/providers/WalletContext";
import WalletInfo from "@/components/Header/WalletInfo";
import {
  thirdwebClient,
  configuredWallets,
  thirdwebPolygonWithRpc,
} from "@/providers/WalletProvider";

export default function Header({
  onEndSession,
}: {
  onEndSession?: () => void;
}) {
  const { eoaAddress } = useWallet();
  const activeWallet = useActiveWallet();

  const handleDisconnect = useCallback(async () => {
    onEndSession?.();

    if (activeWallet) {
      await activeWallet.disconnect();
    }
  }, [activeWallet, onEndSession]);

  return (
    <div className="flex flex-col items-center relative">
      {eoaAddress ? (
        <WalletInfo onDisconnect={handleDisconnect} />
      ) : (
        <ConnectButton
          client={thirdwebClient}
          wallets={configuredWallets}
          chain={thirdwebPolygonWithRpc}
          connectModal={{ size: "compact" }}
          connectButton={{
            label: "Connect Wallet",
            className:
              "bg-white/10 backdrop-blur-md rounded-lg px-6 py-3 hover:bg-white/20 cursor-pointer transition-colors font-semibold select-none",
          }}
        />
      )}
    </div>
  );
}
