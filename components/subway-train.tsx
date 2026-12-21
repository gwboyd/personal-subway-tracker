"use client"

import { ChevronRight, TriangleAlert } from "lucide-react"
import { clockTime, minutesUntil } from "@/lib/time"
import type { Arrival } from "@/lib/mta"
import { useArrivals } from "@/hooks/use-arrivals"
import { getLineColor } from "@/lib/line-info"
import { displayName, getStation, type Station } from "@/lib/station-utils"
import { RouteBullet } from "./route-bullet"
import Panel from "./panel"

export function Countdown({ minutes }: { minutes: number }) {
  return (
    <span className="countdown">
      {minutes <= 0 ? "Due" : <>{minutes} <span>min</span></>}
    </span>
  )
}

type TripProps = {
  arrival: Arrival
  onSelect: (station: Station) => void
  onReturnFocus: () => void
}

export default function SubwayTrain({ arrival, onSelect, onReturnFocus }: TripProps) {
  const query = new URLSearchParams({ tripId: arrival.tripId, line: arrival.line })
  const { board, now, failed, refresh } = useArrivals(query.toString())
  const stops = board?.arrivals.filter(stop => minutesUntil(stop.time, now) >= 0) ?? []
  const origin = stops.findIndex(stop => stop.stationId === arrival.stationId)
  const upcoming = stops.slice(Math.max(0, origin))

  function renderStop(stop: Arrival) {
    const station = getStation(stop.stationId)
    const selected = stop.stationId === arrival.stationId
    const content = (
      <>
        <span className="stop-label">
          {selected && <small>Selected station</small>}
          {displayName(stop.stationName)}
        </span>
        <span className="stop-time">
          <time dateTime={stop.time}>{clockTime(stop.time)}</time>
          <Countdown minutes={minutesUntil(stop.time, now)} />
        </span>
        {station && !selected && <ChevronRight size={16} aria-hidden="true" />}
      </>
    )

    return (
      <li key={stop.id} className={selected ? "boarding-stop" : undefined}>
        {station && !selected ? (
          <button type="button" className="trip-stop" onClick={() => onSelect(station)}>{content}</button>
        ) : <div className="trip-stop">{content}</div>}
      </li>
    )
  }

  return (
    <Panel
      className="trip-panel"
      title={<><RouteBullet line={arrival.line} /> <span>To {displayName(arrival.destination)}</span></>}
      description={stops.length ? "Select a stop to see its arrivals." : "Stops along this trip"}
      onCloseAutoFocus={event => { event.preventDefault(); onReturnFocus() }}
    >
      <div className="trip-body">
        {board && failed && (
          <p className="service-note warning" role="status">
            <TriangleAlert size={16} aria-hidden="true" />
            Couldn’t refresh. Showing times from {clockTime(board.updatedAt)}.
          </p>
        )}
        {!board && failed ? (
          <div className="empty-results" role="alert">
            <TriangleAlert size={22} aria-hidden="true" />
            <strong>Couldn’t load stops</strong>
            <button className="text-button" onClick={refresh}>Try again</button>
          </div>
        ) : !board ? (
          <div className="stop-skeleton" role="status">
            <span className="sr-only">Loading stops…</span>
            {[1, 2, 3, 4].map(i => <i key={i} className="skeleton" />)}
          </div>
        ) : stops.length ? (
          <div className="stop-list" style={{ borderColor: getLineColor(arrival.line) }}>
            {origin > 0 && (
              <details>
                <summary>{origin} earlier {origin === 1 ? "stop" : "stops"}</summary>
                <ol>{stops.slice(0, origin).map(renderStop)}</ol>
              </details>
            )}
            <ol>{upcoming.map(renderStop)}</ol>
          </div>
        ) : (
          <div className="empty-results" role="status">
            <strong>No more stops listed</strong>
            <p>This trip may have ended. Check the board for another train.</p>
          </div>
        )}
      </div>
    </Panel>
  )
}
