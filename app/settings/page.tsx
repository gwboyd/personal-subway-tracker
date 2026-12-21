"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, LogOut } from "lucide-react"
import AppHeader from "@/components/app-header"
import { formatPhone } from "@/components/auth/login-flow"
import StationEditor from "@/components/auth/station-selector"
import { useAccount } from "@/hooks/use-account"
import { getStation } from "@/lib/station-utils"
import { logoutCurrentSession } from "@/lib/supabase"
import { saveTempStationsToLocalStorage } from "@/lib/temp-stations"
import "./settings.css"

function SettingsLoading() {
  return (
    <>
      <AppHeader />
      <main className="page-width settings-layout" role="status">
        <span className="sr-only">Loading settings…</span>
        <div className="skeleton toolbar-placeholder" />
        <div className="skeleton settings-placeholder" />
      </main>
    </>
  )
}

function Settings() {
  const router = useRouter()
  const params = useSearchParams()
  const { account, reloadAccount } = useAccount()
  const [loggingOut, setLoggingOut] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const station = getStation(params.get("station"))
  const direction = params.get("direction") === "S" ? "S" : "N"
  const returnTo = station ? `/?${new URLSearchParams({ station: station.id, direction })}` : "/"
  const setup = params.get("setup") === "1" && !account.stations?.length

  useEffect(() => {
    if (account.status === "guest") router.replace("/")
  }, [account.status, router])

  async function logout() {
    setLoggingOut(true)
    setError("")
    try {
      await logoutCurrentSession()
      saveTempStationsToLocalStorage([])
      router.replace("/")
    } catch {
      setError("Couldn’t sign out. Check your connection and try again.")
      setLoggingOut(false)
    }
  }

  if (account.status === "loading" || account.status === "guest") return <SettingsLoading />

  return (
    <>
      <AppHeader>
        <Link className="button secondary account-button" href={returnTo}>
          <ArrowLeft size={17} /> {setup ? "Skip for now" : "Arrivals"}
        </Link>
      </AppHeader>
      <main className="page-width settings-layout">
        <div className="profile">
          <h1>{setup ? "Choose stations" : "Settings"}</h1>
          {account.user && (
            <>
              <div>
                <p>{account.user.first_name} {account.user.last_name}</p>
                <p className="note">{formatPhone(account.user.phone_number)}</p>
              </div>
              <button className="text-button logout" onClick={logout} disabled={loggingOut || saving}>
                <LogOut size={16} /> {loggingOut ? "Signing out…" : "Sign out"}
              </button>
              {error && <p className="form-error" role="alert">{error}</p>}
            </>
          )}
        </div>
        {account.user && account.stations ? (
          <StationEditor initialStations={account.stations} setup={setup} userId={account.user.id}
            onBusy={setSaving} suggested={station} returnTo={returnTo} />
        ) : (
          <div className="empty-results" role="alert">
            <strong>Couldn’t load your {account.user ? "stations" : "account"}</strong>
            <p>Check your connection before editing your stations.</p>
            <button className="button secondary" onClick={reloadAccount}>Try again</button>
          </div>
        )}
      </main>
    </>
  )
}

export default function SettingsPage() {
  return <Suspense fallback={<SettingsLoading />}><Settings /></Suspense>
}
