import { useState } from "react";
import Link from "next/link";
import { BuyWidget } from "thirdweb/react";
import { defineChain } from "thirdweb";
import { thirdwebClient } from "@/providers/WalletProvider";
import { encodeFunctionData, isAddress, parseUnits } from "viem";

import useAddressCopy from "@/hooks/useAddressCopy";
import { useWallet } from "@/providers/WalletContext";
import useSafeDeployment from "@/hooks/useSafeDeployment";
import usePolygonBalances from "@/hooks/usePolygonBalances";
import { useTrading } from "@/providers/TradingProvider";
import { USDC_E_CONTRACT_ADDRESS, USDC_E_DECIMALS } from "@/constants/tokens";
import { OperationType } from "@polymarket/builder-relayer-client";

import InfoTooltip from "@/components/shared/InfoTooltip";
import { formatAddress } from "@/utils/formatting";

const USDC_TRANSFER_ABI = [
  {
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" }
    ],
    name: "transfer",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function"
  }
] as const;

export default function WalletInfo({
  onDisconnect,
}: {
  onDisconnect: () => void;
}) {
  const { eoaAddress, walletClient, publicClient } = useWallet();
  const { relayClient } = useTrading();
  const { derivedSafeAddressFromEoa } = useSafeDeployment(eoaAddress);
  const { copied: copiedSafe, copyAddress: copySafeAddress } = useAddressCopy(
    derivedSafeAddressFromEoa || null,
  );

  const [isRecovering, setIsRecovering] = useState(false);

  // Withdraw state
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // EOA balances
  const {
    formattedUsdcBalance: eoaBalanceFormatted,
    rawUsdcBalance: eoaBalanceRaw,
    formattedMaticBalance: eoaMaticFormatted,
    rawMaticBalance: eoaMaticRaw,
  } = usePolygonBalances(eoaAddress);

  // Safe balances
  const {
    formattedUsdcBalance: safeBalanceFormatted,
    usdcBalance: safeBalanceNum,
  } = usePolygonBalances(derivedSafeAddressFromEoa || undefined);

  // Check if user has enough MATIC for gas (roughly 0.005 MATIC should be enough for a transfer)
  const MIN_MATIC_FOR_GAS = BigInt("5000000000000000"); // 0.005 MATIC in wei
  const hasEnoughMatic = eoaMaticRaw ? eoaMaticRaw > MIN_MATIC_FOR_GAS : false;

  const handleRecover = async () => {
    if (!walletClient || !derivedSafeAddressFromEoa || !eoaBalanceRaw || !eoaAddress || !publicClient) return;

    if (!hasEnoughMatic) {
      alert(`You need at least 0.005 MATIC in your EOA wallet to pay for gas. Current balance: ${eoaMaticFormatted} MATIC`);
      return;
    }

    setIsRecovering(true);
    try {
      console.log("Starting Recovery (Standard Transfer)...");
      console.log(`Transferring ${eoaBalanceFormatted} USDC.e from EOA to Safe...`);

      // Encode the transfer function call
      const transferData = encodeFunctionData({
        abi: USDC_TRANSFER_ABI,
        functionName: "transfer",
        args: [
          derivedSafeAddressFromEoa as `0x${string}`,
          eoaBalanceRaw,
        ],
      });

      // Send the transaction from EOA (pays gas)
      const txHash = await walletClient.sendTransaction({
        account: eoaAddress as `0x${string}`,
        to: USDC_E_CONTRACT_ADDRESS,
        data: transferData,
        chain: {
          id: 137,
          name: "Polygon",
          nativeCurrency: { name: "MATIC", symbol: "MATIC", decimals: 18 },
          rpcUrls: { default: { http: [] } },
        },
      });

      console.log("Transaction submitted:", txHash);

      // Wait for confirmation
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

      if (receipt.status === "success") {
        console.log("Recovery successful!");
        alert("Recovery Successful! Funds moved to Safe.");
      } else {
        throw new Error("Transaction failed");
      }

    } catch (e) {
      console.error("Recovery failed:", e);
      alert(`Recovery failed: ${(e as Error).message}`);
    } finally {
      setIsRecovering(false);
    }
  };

  const handleWithdraw = async () => {
    if (!relayClient || !withdrawAddress || !withdrawAmount) return;

    // Validate address
    if (!isAddress(withdrawAddress)) {
      alert("Please enter a valid Ethereum address");
      return;
    }

    // Validate amount
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    if (amount > safeBalanceNum) {
      alert(`Insufficient balance. You have $${safeBalanceFormatted} USDC.e`);
      return;
    }

    setIsWithdrawing(true);
    try {
      console.log(`Withdrawing ${withdrawAmount} USDC.e to ${withdrawAddress}...`);

      // Convert amount to wei (6 decimals for USDC.e)
      const amountWei = parseUnits(withdrawAmount, USDC_E_DECIMALS);

      // Encode the transfer function call
      const transferData = encodeFunctionData({
        abi: USDC_TRANSFER_ABI,
        functionName: "transfer",
        args: [withdrawAddress as `0x${string}`, amountWei],
      });

      // Execute via relayer (gasless from Safe)
      const response = await relayClient.execute([
        {
          to: USDC_E_CONTRACT_ADDRESS,
          data: transferData,
          value: "0",
          operation: OperationType.Call,
        },
      ]);

      console.log("Withdraw submitted:", response.transactionID);
      await response.wait();

      alert(`Successfully withdrew $${withdrawAmount} USDC.e!`);
      setWithdrawAddress("");
      setWithdrawAmount("");
      setShowWithdrawForm(false);
    } catch (e) {
      console.error("Withdraw failed:", e);
      alert(`Withdraw failed: ${(e as Error).message}`);
    } finally {
      setIsWithdrawing(false);
    }
  };

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
      <div className="flex flex-col gap-3">
        {/* Portfolio and Cash Navigation */}
        <div className="flex items-center justify-center gap-4 pb-3 border-b border-white/10">
          <Link
            href="/profile"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 hover:border-blue-500/50 transition-all cursor-pointer"
          >
            <span className="text-xs text-blue-300/80">PORTFOLIO</span>
            <span className="text-sm font-semibold text-blue-300">${safeBalanceFormatted}</span>
          </Link>
          <Link
            href="/profile"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 hover:border-emerald-500/50 transition-all cursor-pointer"
          >
            <span className="text-xs text-emerald-300/80">CASH</span>
            <span className="text-sm font-semibold text-emerald-300">${safeBalanceFormatted}</span>
          </Link>
        </div>

        {/* EOA Wallet */}
        <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm text-white/60 font-medium">
              EOA Wallet
            </span>
            <InfoTooltip text="This is your EOA wallet address. It is only used for signing transactions for the proxy wallet. Do not fund this address!" />
          </div>
          <div className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 transition-all select-none font-mono text-sm w-full sm:w-auto text-center">
            {eoaAddress && formatAddress(eoaAddress)}
          </div>
        </div>

        {/* Safe Wallet */}
        {derivedSafeAddressFromEoa && (
          <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-blue-300 font-medium">
                Safe Wallet
              </span>
              <InfoTooltip text="This is your Safe wallet. It's controlled by your EOA and used for gasless transactions. Send USDC.e to this address." />
            </div>
            <button
              onClick={copySafeAddress}
              className="bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 hover:border-blue-500/50 rounded-lg px-4 py-2 transition-all select-none cursor-pointer font-mono text-sm text-blue-300 hover:text-blue-200 w-full sm:w-auto text-center"
            >
              {copiedSafe
                ? "Copied!"
                : formatAddress(derivedSafeAddressFromEoa)}
            </button>
          </div>
        )}

        {/* Safe Balance & Withdraw */}
        {derivedSafeAddressFromEoa && safeBalanceNum > 0 && (
          <div className="p-3 bg-blue-900/20 border border-blue-600/30 rounded-lg">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-blue-300 text-sm font-medium">
                  ${safeBalanceFormatted} USDC.e
                </span>
                <span className="text-white/40 text-xs">in Safe</span>
              </div>
              <button
                onClick={() => setShowWithdrawForm(!showWithdrawForm)}
                className="shrink-0 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded transition-colors"
              >
                {showWithdrawForm ? "Cancel" : "Withdraw"}
              </button>
            </div>

            {/* Withdraw Form */}
            {showWithdrawForm && (
              <div className="mt-3 pt-3 border-t border-blue-600/30 space-y-3">
                <div>
                  <label className="block text-xs text-white/60 mb-1">
                    Destination Address
                  </label>
                  <input
                    type="text"
                    value={withdrawAddress}
                    onChange={(e) => setWithdrawAddress(e.target.value)}
                    placeholder="0x..."
                    className="w-full px-3 py-2 bg-black/30 border border-white/20 rounded text-sm font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-white/60 mb-1">
                    Amount (USDC.e)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="flex-1 px-3 py-2 bg-black/30 border border-white/20 rounded text-sm font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      onClick={() => setWithdrawAmount(safeBalanceFormatted)}
                      className="px-2 py-1 text-xs text-blue-400 hover:text-blue-300 border border-blue-500/30 rounded"
                    >
                      MAX
                    </button>
                  </div>
                </div>
                <button
                  onClick={handleWithdraw}
                  disabled={isWithdrawing || !withdrawAddress || !withdrawAmount || !relayClient}
                  className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded transition-colors"
                >
                  {isWithdrawing ? "Processing..." : !relayClient ? "Initialize Trading First" : `Withdraw $${withdrawAmount || "0"}`}
                </button>
                <p className="text-xs text-white/40 text-center">
                  Gasless withdrawal via Safe
                </p>
              </div>
            )}
          </div>
        )}

        {/* EOA Fund Recovery Section */}
        {parseFloat(eoaBalanceFormatted) > 0 && derivedSafeAddressFromEoa && (
          <div className="p-3 bg-amber-900/30 border border-amber-600/40 rounded-lg">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 text-sm font-medium">
                    ${eoaBalanceFormatted} USDC.e in EOA
                  </span>
                  <InfoTooltip text="Funds in your EOA wallet cannot be used for trading. Move them to your Safe wallet to start trading." />
                </div>
                {!hasEnoughMatic && (
                  <p className="text-xs text-red-400 mt-1">
                    Need ~0.005 MATIC for gas (current: {eoaMaticFormatted})
                  </p>
                )}
              </div>
              <button
                onClick={handleRecover}
                disabled={isRecovering || !hasEnoughMatic}
                className="shrink-0 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:bg-amber-500/40 disabled:cursor-not-allowed text-black text-xs font-semibold rounded transition-colors"
              >
                {isRecovering ? "Moving..." : !hasEnoughMatic ? "Need MATIC" : "Move to Safe"}
              </button>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 justify-between pt-2 border-t border-white/10">
          <div className="relative group w-full sm:w-auto">
            <button
              disabled
              className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 transition-all select-none cursor-not-allowed font-medium w-full sm:w-auto text-center text-white/40"
            >
              <span className="line-through">Polymarket Profile</span>
            </button>
            <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-64 bg-gray-900 text-white text-xs rounded-lg py-2 px-3 shadow-lg border border-white/20 z-10 text-center">
              This EOA does not have a corresponding Polymarket.com profile.
            </div>
          </div>
          <button
            onClick={onDisconnect}
            className="bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/50 rounded-lg px-4 py-2 transition-all select-none cursor-pointer font-medium text-red-300 hover:text-red-200 w-full sm:w-auto text-center"
          >
            Disconnect
          </button>
        </div>

        {derivedSafeAddressFromEoa && (
          <BuyWidget
            client={thirdwebClient}
            currency={"USD"}
            chain={defineChain(137)}
            tokenAddress={"0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174"}
            receiverAddress={derivedSafeAddressFromEoa as `0x${string}`}
          />
        )}
      </div>
    </div>
  );
}
