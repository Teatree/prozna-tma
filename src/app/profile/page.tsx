"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useWallet } from "@/providers/WalletContext"
import { useTrading } from "@/providers/TradingProvider"
import { Loader2 } from "lucide-react"

export default function ProfilePage() {
  const { eoaAddress, authenticated, isConnecting } = useWallet()
  const { safeAddress } = useTrading()
  const router = useRouter()

  // Redirect to public profile page with the user's safe address
  useEffect(() => {
    if (safeAddress) {
      router.replace(`/profile/${safeAddress}`)
    }
  }, [safeAddress, router])

  // Not connected
  if (!isConnecting && !authenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Please connect your wallet to view your profile.</p>
          <Link href="/">
            <Button>Go to Home</Button>
          </Link>
        </div>
      </div>
    )
  }

  // Loading / waiting for safe address derivation
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm">Loading profile...</span>
      </div>
    </div>
  )
}
