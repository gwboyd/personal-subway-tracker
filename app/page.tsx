"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import StationSelector from "@/components/station-selector"
import SubwayLoading from "@/components/subway-loading"
import { useAccount } from "@/hooks/use-account"
import { getStation } from "@/lib/station-utils"
import "./board.css"

function Tracker() {
  const params = useSearchParams()
  const requested = getStation(params.get("station"))
  const { account, reloadAccount } = useAccount()

  // Only the home station depends on the rider's saved list. Open shared
  // or bookmarked stations while that list is still loading.
  if (!requested && account.status === "loading") return <SubwayLoading />

  return (
    <>
      <a className="skip-link" href="#arrivals">Skip to arrivals</a>
      <StationSelector
        requested={requested}
        requestedDirection={params.get("direction") === "S" ? "S" : "N"}
        account={account}
        reloadAccount={reloadAccount}
      />
    </>
  )
}

export default function Home() {
  // Give Next's scroll restoration a normal-flow target before the fixed
  // mobile controls, including while the board is loading.
  return (
    <div>
      <Suspense fallback={<SubwayLoading />}><Tracker /></Suspense>
    </div>
  )
}
