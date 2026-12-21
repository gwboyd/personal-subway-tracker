"use client"

import { useEffect, useRef, useState } from "react"
import { requestBoard, type Board } from "@/lib/arrival-data"
import { predictionLifetime } from "@/lib/time"

const refreshInterval = 30_000

// Short-lived public predictions only. Keep direction changes and comparisons
// between nearby stations instant without persisting timetables on the device.
const recent = new Map<string, { board: Board; checked: number }>()

type State = {
  query: string
  board?: Board
  pending: boolean
  failed: boolean
}

function initialState(query: string, now: number): State {
  const cached = recent.get(query)
  if (!cached || now - cached.board.updatedAt > predictionLifetime) return { query, pending: true, failed: false }
  return { query, board: cached.board, pending: now - cached.checked >= refreshInterval, failed: false }
}

export function useArrivals(query: string, paused = false) {
  const [now, setNow] = useState(Date.now)
  const [state, setState] = useState(() => initialState(query, now))
  const refresh = useRef<() => void>(() => {})

  useEffect(() => {
    if (paused) return
    let active = true
    let request: AbortController | undefined
    let timer: ReturnType<typeof setTimeout>
    let tick: ReturnType<typeof setInterval>
    let checked = recent.get(query)?.checked ?? 0

    function schedule() {
      clearTimeout(timer)
      if (document.visibilityState === "visible" && navigator.onLine) {
        timer = setTimeout(load, Math.max(0, checked + refreshInterval - Date.now()))
      }
    }

    async function load() {
      if (request || !active) return
      clearTimeout(timer)
      request = new AbortController()
      const timeout = setTimeout(() => request?.abort(), 18_000)
      setState(previous => ({ query, pending: true, failed: false,
        board: previous.query === query ? previous.board : undefined }))
      try {
        const board = await requestBoard(query, request.signal)
        if (!active) return
        if (Date.now() - board.updatedAt > predictionLifetime) throw new Error("Expired predictions")
        recent.delete(query)
        recent.set(query, { board, checked: Date.now() })
        const oldest = recent.keys().next().value
        if (recent.size > 8 && oldest) recent.delete(oldest)
        setState({ query, board, pending: false, failed: false })
      } catch {
        if (active) setState(previous => ({ ...previous, pending: false, failed: true }))
      } finally {
        clearTimeout(timeout)
        request = undefined
        checked = Date.now()
        if (active) {
          setNow(checked)
          schedule()
        }
      }
    }

    function visibilityChanged() {
      clearInterval(tick)
      if (document.visibilityState === "visible") {
        setNow(Date.now())
        tick = setInterval(() => setNow(Date.now()), 10_000)
      }
      schedule()
    }

    function disconnect() {
      clearTimeout(timer)
      request?.abort()
      setState(previous => ({ ...previous, pending: false, failed: true }))
    }

    function reconnect() {
      checked = 0
      schedule()
    }

    refresh.current = load
    const initial = initialState(query, Date.now())
    setState(initial)
    if (!initial.board) checked = 0
    visibilityChanged()
    if (!navigator.onLine) disconnect()
    document.addEventListener("visibilitychange", visibilityChanged)
    window.addEventListener("online", reconnect)
    window.addEventListener("offline", disconnect)
    return () => {
      active = false
      clearInterval(tick)
      clearTimeout(timer)
      request?.abort()
      document.removeEventListener("visibilitychange", visibilityChanged)
      window.removeEventListener("online", reconnect)
      window.removeEventListener("offline", disconnect)
    }
  }, [query, paused])

  const current = state.query === query ? state : initialState(query, now)
  const expired = !!current.board && now - current.board.updatedAt > predictionLifetime
  // Waking a phone can expire the previous snapshot before the next
  // request begins. Only announce a failure if that request actually fails.
  return {
    now,
    pending: current.pending || (expired && !current.failed),
    board: expired ? undefined : current.board,
    failed: current.failed,
    refresh: () => refresh.current(),
  }
}
