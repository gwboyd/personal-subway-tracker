"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { AccountChanged, saveUserStations } from "@/lib/supabase"
import { getTempStationsFromLocalStorage } from "@/lib/temp-stations"
import type { Station } from "@/lib/station-utils"
import StationDirectory from "@/components/station-directory"

type Props = {
  initialStations: string[]
  setup: boolean
  userId: string
  suggested?: Station
  returnTo: string
  onBusy: (busy: boolean) => void
}

export default function StationEditor({ initialStations, setup, userId, suggested, returnTo, onBusy }: Props) {
  const router = useRouter()
  const [pinned] = useState(getTempStationsFromLocalStorage)
  const [selection, setSelection] = useState(initialStations)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  // An interrupted replacement can leave an added station on the server.
  // Even a return to the original choices then needs a confirmed save.
  const needsSave = !!error || initialStations.length !== selection.length || initialStations.some(id => !selection.includes(id))

  function toggle(station: Station) {
    setSelection(current => current.includes(station.id)
      ? current.filter(id => id !== station.id) : [...current, station.id])
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !selection.length || !needsSave) return
    setError("")
    setBusy(true)
    onBusy(true)
    try {
      await saveUserStations(selection, userId)
      router.replace(setup && suggested && !selection.includes(suggested.id) ? "/" : returnTo)
    } catch (error) {
      setError(error instanceof AccountChanged
        ? "Your account changed. Return to arrivals and sign in again."
        : "Couldn’t save all changes. Your choices are still here. Try again.")
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }

  return (
    <form className="station-editor" onSubmit={save}>
      <h2>Your stations</h2>
      <p className="note">Select stations to keep within reach on all your devices.</p>
      <fieldset disabled={busy}>
        <legend className="sr-only">Choose stations</legend>
        <StationDirectory saved={initialStations} pinned={pinned} suggested={suggested} onSelect={toggle} selection={selection} />
      </fieldset>
      <div className="editor-footer">
        {error && <p role="alert" className="form-error">{error}</p>}
        <span role="status">{selection.length ? `${selection.length} selected` : "Select at least one station"}</span>
        <button type="submit" disabled={!needsSave || !selection.length || busy} className="button primary">
          {busy ? "Saving…" : setup ? "Save stations" : "Save changes"}
        </button>
      </div>
    </form>
  )
}
