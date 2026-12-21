import { transit_realtime as gtfs } from "gtfs-realtime-bindings"
import { lineLabel } from "./line-info"
import { predictionLifetime } from "./time"
import { getStationName, type Direction } from "./station-utils"

export interface Arrival {
  id: string
  line: string
  time: string
  minutesAway: number
  delayed: boolean
  destination: string
  tripId: string
  stationId: string
  stationName: string
  isReroute?: boolean
}

const baseUrl = "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs"
const feeds = [
  { url: baseUrl, routes: ["1", "2", "3", "4", "5", "6", "6X", "7", "7X", "GS", "S"] },
  { url: baseUrl + "-ace", routes: ["A", "C", "E", "H"] },
  { url: baseUrl + "-bdfm", routes: ["B", "D", "F", "FX", "M", "FS"] },
  { url: baseUrl + "-nqrw", routes: ["N", "Q", "R", "W"] },
  { url: baseUrl + "-jz", routes: ["J", "Z"] },
  { url: baseUrl + "-g", routes: ["G"] },
  { url: baseUrl + "-l", routes: ["L"] },
]
const railway = { url: baseUrl + "-si", routes: ["SI", "SIR"] }
const feedByRoute = new Map([...feeds, railway].flatMap(feed =>
  feed.routes.map(route => [route, feed.url] as const)
))

export function getFeedUrlForLine(line: string) {
  return feedByRoute.get(line) ?? (/^[1-79]\d+$/.test(line) ? baseUrl : undefined)
}

function feedTime(feed: gtfs.IFeedMessage) {
  return Number(feed.header.timestamp) * 1000
}

export async function fetchFeed(url: string) {
  const headers: Record<string, string> = {
    Accept: "application/x-protobuf",
    "User-Agent": "personal-subway-tracker/1.0.0",
  }
  if (process.env.MTA_API_KEY) headers["x-api-key"] = process.env.MTA_API_KEY

  async function read(cached: boolean) {
    const response = await fetch(url, {
      ...(cached ? { next: { revalidate: 30 } } : { cache: "no-store" }),
      headers,
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error(`MTA feed returned ${response.status}`)
    return gtfs.FeedMessage.decode(new Uint8Array(await response.arrayBuffer()))
  }

  // After an idle period Next may serve an old response while revalidating it.
  // An expired timetable must never look like a station with no service.
  const isStale = (feed: gtfs.IFeedMessage) =>
    !Number.isFinite(feedTime(feed)) || Date.now() - feedTime(feed) > predictionLifetime
  const cached = await read(true)
  if (!isStale(cached)) return cached
  const fresh = await read(false)
  if (isStale(fresh)) throw new Error("Outdated MTA feed")
  return fresh
}

type Stop = gtfs.TripUpdate.IStopTimeUpdate

function scheduledStop(stop: Stop) {
  return stop.stopId && stop.scheduleRelationship !== gtfs.TripUpdate.StopTimeUpdate.ScheduleRelationship.SKIPPED
    && (stop.arrival?.time || stop.departure?.time)
}

function readTrip(update: gtfs.ITripUpdate, now: number, targetStop?: string): Arrival[] {
  const { trip, stopTimeUpdate: stops } = update
  if (!trip.tripId || !trip.routeId || !stops?.length ||
    trip.scheduleRelationship === gtfs.TripDescriptor.ScheduleRelationship.CANCELED) return []

  const matches = targetStop ? stops.filter(stop => stop.stopId === targetStop) : stops
  if (!matches.length) return []
  const last = stops.findLast(scheduledStop)
  if (!last?.stopId) return []
  const destination = getStationName(last.stopId.slice(0, -1))
  const arrivals: Arrival[] = []
  for (const stop of matches) {
    if (!stop.stopId || !scheduledStop(stop)) continue
    const event = stop.arrival?.time ? stop.arrival : stop.departure
    const timestamp = Number(event?.time)
    const minutesAway = Math.floor((timestamp - now) / 60)
    if (!Number.isFinite(timestamp) || minutesAway < 0 || (targetStop && minutesAway > 60)) continue

    const stationId = stop.stopId.slice(0, -1)
    arrivals.push({
      id: `${trip.tripId}-${stationId}`,
      line: trip.routeId === "GS" ? "S" : trip.routeId,
      time: new Date(timestamp * 1000).toISOString(),
      minutesAway,
      delayed: (event?.delay ?? 0) > 300,
      destination,
      tripId: trip.tripId,
      stationId,
      stationName: getStationName(stationId),
    })
  }
  return arrivals
}

export async function getStationBoard(stationId: string, direction: Direction, lines: string[]) {
  // A diverted train can come from any subway feed. The Staten Island Railway
  // has its own disconnected network.
  const sources = lines.includes("SIR") || lines.includes("SI") ? [railway] : feeds
  const results = await Promise.allSettled(sources.map(source => fetchFeed(source.url)))
  const available = results.flatMap(result => result.status === "fulfilled" ? [result.value] : [])
  if (!available.length) throw new Error("Subway service data unavailable")

  const now = Math.floor(Date.now() / 1000)
  const arrivals: Arrival[] = []
  for (const feed of available) {
    for (const entity of feed.entity) {
      if (!entity.tripUpdate || entity.isDeleted) continue
      for (const arrival of readTrip(entity.tripUpdate, now, stationId + direction)) {
        arrival.isReroute = !lines.includes(lineLabel(arrival.line))
        arrivals.push(arrival)
      }
    }
  }
  return {
    arrivals: arrivals.sort((a, b) => a.time.localeCompare(b.time)),
    updatedAt: Math.min(...available.map(feedTime)),
    partial: available.length !== results.length,
  }
}

export async function getAvailableLines(stationId: string, direction: Direction, lines: string[]) {
  const { arrivals } = await getStationBoard(stationId, direction, lines)
  return [...new Set(arrivals.map(arrival => arrival.line))]
}

export async function getDestinationTimes(tripId: string, line: string) {
  const url = getFeedUrlForLine(line)
  if (!url) throw new Error("Unknown train line")
  const feed = await fetchFeed(url)
  const trip = feed.entity.find(entity =>
    !entity.isDeleted && entity.tripUpdate?.trip.tripId === tripId
  )?.tripUpdate
  return {
    destinations: trip ? readTrip(trip, Math.floor(Date.now() / 1000)) : [],
    updatedAt: feedTime(feed),
  }
}
