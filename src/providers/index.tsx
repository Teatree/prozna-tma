"use client";

import { ReactNode } from "react";
import QueryProvider from "./QueryProvider";
import WalletProvider from "./WalletProvider";
import TradingProvider from "./TradingProvider";
import ConvexClientProvider from "./ConvexClientProvider";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <ConvexClientProvider>
      <WalletProvider>
        <QueryProvider>
          <TradingProvider>{children}</TradingProvider>
        </QueryProvider>
      </WalletProvider>
    </ConvexClientProvider>
  );
}
