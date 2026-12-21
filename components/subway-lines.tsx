"use client"

import { useRef, useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { ArrowDown, ArrowUp, ChevronRight, RefreshCw, TriangleAlert } from "lucide-react"
import { useArrivals } from "@/hooks/use-arrivals"
import { clockTime, minutesUntil } from "@/lib/time"
import { lineLabel } from "@/lib/line-info"
import type { Arrival } from "@/lib/mta"
import { displayName, type Direction, type Station } from "@/lib/station-utils"
import LineFilter from "./line-toggle"
import { RouteBullet } from "./route-bullet"
import SubwayTrain, { Countdown } from "./subway-train"
import { ArrivalSkeleton } from "./subway-loading"

const lineList = new Intl.ListFormat("en", { type: "disjunction" })

type BoardProps = {
  station: Station
  direction: Direction
  onDirection: (direction: Direction) => void
  onSelect: (station: Station) => void
  accountError?: string
  retryAccount: () => void
}

export default function SubwayLines({ station, direction, onDirection, onSelect, accountError, retryAccount }: BoardProps) {
  const [hidden, setHidden] = useState<string[]>([])
  const [trip, setTrip] = useState<Arrival | null>(null)
  const query = new URLSearchParams({ stationId: station.id, direction, lines: station.lines.join(",") })
  const { board, pending, failed, refresh, now } = useArrivals(query.toString(), !!trip)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const refreshButton = useRef<HTMLButtonElement>(null)
  const arrivals = board?.arrivals.filter(item => minutesUntil(item.time, now) >= 0) ?? []
  const running = new Set(arrivals.map(item => lineLabel(item.line)))
  const lines = [...new Set([...station.lines.filter(line => running.has(line)), ...running])]
  const missing = station.lines.filter(line => !running.has(line))
  const visible = arrivals.filter(arrival => !hidden.includes(lineLabel(arrival.line)))
  const hasBothDirections = !Object.values(station.directions).includes("Last Stop")
  const filters = lines.some(line => hidden.includes(line))
  const isLoading = pending && !board
  const status = failed ? "Update failed" : board ? `Updated ${clockTime(board.updatedAt)}` : "Updating…"

  function showTrip(arrival: Arrival, button: HTMLButtonElement) {
    trigger.current = button
    setTrip(arrival)
  }

  function returnFocus() {
    const target = trigger.current?.isConnected ? trigger.current : refreshButton.current
    target?.focus({ preventScroll: true })
  }

  function retry() {
    if (accountError) retryAccount()
    refresh()
  }

  return (
    <>
      {accountError && board && (
        <div className="account-notice" role="alert">
          {accountError}
          <button type="button" className="text-button" onClick={retryAccount}>Retry</button>
        </div>
      )}
      <div className="board-controls">
        {hasBothDirections ? (
          <div className="direction-switch" role="group" aria-label="Direction">
            {(["N", "S"] as const).map(id => {
              const Icon = id === "N" ? ArrowUp : ArrowDown
              return (
                <button key={id} type="button" aria-pressed={direction === id} onClick={() => onDirection(id)}>
                  <Icon size={18} aria-hidden="true" /> {station.directions[id]}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="terminal-direction">Toward {station.directions[direction]}</div>
        )}
        {(board || pending) && (
          <button type="button" ref={refreshButton} className="refresh-control"
            aria-disabled={pending} onClick={() => { if (!pending) refresh() }} title="Refresh arrivals">
            <span className="sr-only">Refresh arrivals. </span>
            <span className="board-status" data-state={failed ? "failed" : pending ? "pending" : "live"}>{status}</span>
            <RefreshCw size={17} className={pending ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        )}
        <h2 className="arrivals-heading">Arrivals <span>Next hour</span></h2>
        <span className="sr-only" role="status">
          {board && !failed && `${visible.length} trains toward ${station.directions[direction]} at ${station.name}`}
        </span>
        {(lines.length > 1 || filters) && <LineFilter lines={lines} hidden={hidden} onChange={setHidden} />}
      </div>

      <div className="board-results" key={direction}>
        {board && (failed || board.partial) && (
          <p className="service-note warning" role="status">
            <TriangleAlert size={16} aria-hidden="true" />
            {failed ? `Couldn’t refresh. Showing times from ${clockTime(board.updatedAt)}.` : "Some live feeds are unavailable. Trains may be missing."}
          </p>
        )}
        {board && !failed && !board.partial && arrivals.length > 0 && missing.length > 0 && !filters && (
          <p className="service-note">No times listed for {lineList.format(missing)} in the next hour.</p>
        )}

        {isLoading ? <ArrivalSkeleton /> : !board ? (
          <div className="empty-results board-empty" role="alert">
            <strong>{accountError ? "Can’t connect right now" : "Live arrivals unavailable"}</strong>
            <p>{accountError
              ? "You can still search and pin stations. Reconnect to see train times and saved stations."
              : "Check your connection and try again."}</p>
            <button className="button secondary" onClick={retry}>Try again</button>
          </div>
        ) : !arrivals.length ? (
          <div className="empty-results board-empty" role="status">
            <strong>{board.partial || failed ? "No times available" : "No arrivals in the next hour"}</strong>
            <p>{hasBothDirections ? "Check the other direction or try another station." : "Try another station or check again later."}</p>
            <button className="button secondary" onClick={refresh} disabled={pending}>Refresh times</button>
          </div>
        ) : !visible.length ? (
          <div className="empty-results board-empty">
            <strong>All lines are hidden</strong>
            <button className="button secondary" onClick={() => setHidden([])}>Show all lines</button>
          </div>
        ) : (
          <ol className="arrivals-list" aria-label="Upcoming trains">
            {visible.map(arrival => (
              <li key={arrival.id}>
                <button type="button" className="arrival-row" aria-haspopup="dialog"
                  onClick={event => showTrip(arrival, event.currentTarget)}>
                  <RouteBullet line={arrival.line} />
                  <span className="arrival-destination">
                    <span className="sr-only"> train to </span>{displayName(arrival.destination)}
                    {arrival.delayed && <small className="delay">Delayed</small>}
                    {arrival.isReroute && <small>Additional service</small>}
                  </span>
                  <time dateTime={arrival.time}>{clockTime(arrival.time)}</time>
                  <Countdown minutes={minutesUntil(arrival.time, now)} />
                  <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}
        <footer className="board-footer">MTA arrival estimates · New York time</footer>
      </div>
      <Dialog.Root open={!!trip} onOpenChange={open => { if (!open) setTrip(null) }}>
        {trip && (
          <SubwayTrain arrival={trip} onReturnFocus={returnFocus}
            onSelect={stop => { setTrip(null); onSelect(stop) }} />
        )}
      </Dialog.Root>
    </>
  )
}
