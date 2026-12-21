import type { Arrival } from "./mta"

export type Board = { arrivals: Arrival[]; updatedAt: number; partial: boolean }

function isArrival(value: unknown): value is Arrival {
  return !!value && typeof value === "object"
    && "id" in value && typeof value.id === "string"
    && "tripId" in value && typeof value.tripId === "string"
    && "stationId" in value && typeof value.stationId === "string"
    && "stationName" in value && typeof value.stationName === "string"
    && "line" in value && typeof value.line === "string"
    && "time" in value && typeof value.time === "string" && Number.isFinite(Date.parse(value.time))
    && "destination" in value && typeof value.destination === "string"
    && "minutesAway" in value && typeof value.minutesAway === "number"
    && "delayed" in value && typeof value.delayed === "boolean"
}

export async function requestBoard(query: string, signal: AbortSignal): Promise<Board> {
  const response = await fetch(`/api/subway?${query}`, { signal, cache: "no-store" })
  if (!response.ok) throw new Error("Train times unavailable")
  const data: unknown = await response.json()
  if (!data || typeof data !== "object" || !("updatedAt" in data)
    || typeof data.updatedAt !== "number" || !Number.isFinite(data.updatedAt)) {
    throw new Error("Missing update time")
  }
  // A trip's destinations and a station's trains have the same time,
  // freshness and cancellation semantics.
  const trip = new URLSearchParams(query).has("tripId")
  const arrivals = trip
    ? "destinations" in data && data.destinations
    : "arrivals" in data && data.arrivals
  const partial = trip ? false : "partial" in data ? data.partial : undefined
  if (!Array.isArray(arrivals) || !arrivals.every(isArrival) || typeof partial !== "boolean") {
    throw new Error("Invalid arrival data")
  }
  return { arrivals, updatedAt: data.updatedAt, partial }
}
