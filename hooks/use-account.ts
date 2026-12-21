"use client"

import { useEffect, useState } from "react"
import { getAccount } from "@/lib/supabase"
import type { User } from "@/types"

export type Account =
  | { status: "loading" | "guest" | "unavailable"; user: null; stations: null }
  | { status: "signed-in"; user: User; stations: string[] | null }

const loading: Account = { status: "loading", user: null, stations: null }

export function accountIssue(account: Account) {
  if (account.status === "unavailable") return "Couldn’t load your account."
  if (account.status === "signed-in" && !account.stations) return "Couldn’t load your saved stations."
}

export function useAccount() {
  const [account, setAccount] = useState<Account>(loading)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const session = await getAccount()
        if (!active) return
        setAccount(session
          ? { status: "signed-in", ...session }
          : { status: "guest", user: null, stations: null })
      } catch {
        if (active) setAccount({ status: "unavailable", user: null, stations: null })
      }
    }
    void load()
    return () => { active = false }
  }, [attempt])

  // Retry an interrupted startup on reconnect. Leave a successfully loaded
  // editor alone so a connection change cannot replace a rider's draft.
  useEffect(() => {
    if (!accountIssue(account)) return
    const reconnect = () => setAttempt(value => value + 1)
    window.addEventListener("online", reconnect)
    return () => window.removeEventListener("online", reconnect)
  }, [account])

  function reloadAccount() {
    setAccount(loading)
    setAttempt(value => value + 1)
  }

  return { account, reloadAccount }
}
