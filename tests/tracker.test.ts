import { test } from "node:test"
import assert from "node:assert/strict"
import { transit_realtime as gtfs } from "gtfs-realtime-bindings"
import { requestBoard } from "../lib/arrival-data"
import { AccountChanged, getAccount, getUserByPhone, saveUserStations } from "../lib/supabase"
import stationData from "../lib/station-data.json"
import {
  boardingDirection, connectionsAt, displayName, getStation, searchStations, stationsForIds,
} from "../lib/station-utils"
import { getStationBoard, getDestinationTimes } from "../lib/mta"
import { lineLabel } from "../lib/line-info"
import { clockTime, minutesUntil } from "../lib/time"

test("riders can type street numbers, abbreviations, landmarks and line groups", () => {
  for (const term of ["West 4th", "W4", "W 4 St", "Washington Square"]) {
    assert.deepEqual(searchStations(term).map(s => s.id).sort(), ["A32", "D20"], term)
  }
  assert.equal(searchStations("23")[0].name, "23 St")
  assert.equal(searchStations("231")[0].name, "231 St")
  const matches = searchStations("23rd street")
  assert.ok(matches.some(s => s.id === "634"))
  assert.ok(matches.every(s => /\b23 St\b/.test(s.name)))
  assert.equal(searchStations("Penn Station").length, 2)
  assert.equal(searchStations("Time Square").length, 4)
  assert.equal(searchStations("Grandcentral", ["631"])[0].id, "631")
  assert.equal(searchStations("JFK").length, 2)
  assert.equal(searchStations("Q train", ["R17"])[0].id, "R17")
  assert.equal(searchStations("A C E", ["A32"])[0].id, "A32")
  assert.equal(searchStations("4 5 6", ["635"])[0].id, "635")
  assert.ok(searchStations("ace").every(s => ["A", "C", "E"].every(line => s.lines.includes(line))))
  assert.ok(searchStations("4 train").every(s => s.lines.includes("4")))
  assert.equal(searchStations("4th Street").length, 2)
  assert.equal(searchStations("14 st a")[0].name, "14 St")
  assert.equal(searchStations("~?!").length, 0)
})

test("preserves distinct platforms, pins, transfers, and direction labels", () => {
  const station = getStation("A32")!
  assert.deepEqual(stationsForIds(["A32", "D20", "unknown", "A32"]).map(s => s.id), ["A32", "D20"])
  assert.deepEqual(connectionsAt(station).map(other => other.id), ["D20"])
  assert.deepEqual(getStation("725")?.directions, { N: "Queens", S: "Hudson Yards" })
  for (const terminal of ["902", "F01", "S31", "701", "A02"]) {
    assert.equal(boardingDirection(getStation(terminal)!, "N"), "S")
  }
  const hudsonYards = getStation("726")!
  assert.equal(boardingDirection(hudsonYards, "S"), "N")
  assert.equal(hudsonYards.directions.N, "Queens")
  assert.equal(boardingDirection(getStation("M01")!, "S"), "N")
  assert.equal(boardingDirection(station, "S"), "S")
  assert.equal(displayName("47-50 Sts-Rockefeller Ctr"), "47-50 Sts – Rockefeller Ctr")
  assert.deepEqual(["GS", "FS", "H", "SI", "6X", "FX", "7X"].map(lineLabel), ["S", "S", "S", "SIR", "6", "F", "7"])
})

test("each platform can be found by its displayed name, including ranges and interchanges", () => {
  for (const row of stationData.data) {
    const station = getStation(String(row[8]))!
    const label = displayName(station.name)
    assert.ok(searchStations(label).some(match => match.id === station.id), label)
  }
})

test("a malformed timetable cannot look like an empty station or a completed trip", async t => {
  const empty = { arrivals: [], partial: false, updatedAt: Date.now() }
  const station = "stationId=A32&direction=N&lines=A,C,E"
  const trip = "tripId=synthetic&line=C"
  const signal = new AbortController().signal
  let data: unknown = empty
  t.mock.method(globalThis, "fetch", async () => Response.json(data))
  assert.deepEqual(await requestBoard(station, signal), empty)
  await assert.rejects(requestBoard(trip, signal))
  data = { destinations: [], updatedAt: empty.updatedAt }
  assert.deepEqual(await requestBoard(trip, signal), empty)
  await assert.rejects(requestBoard(station, signal))
  for (data of [{ ...empty, updatedAt: null }, { ...empty, arrivals: [null] }, { ...empty, partial: "no" }]) {
    await assert.rejects(requestBoard(station, signal))
  }
})

test("an unavailable saved list stays distinct from an empty account and a guest", async t => {
  const user = { id: "example", phone_number: "2125550141", first_name: "Alex", last_name: "Chen" }
  let data: unknown = { user, stations: [] }
  t.mock.method(globalThis, "fetch", async () => Response.json(data))
  assert.deepEqual((await getAccount())?.stations, [])
  for (data of [{ user }, { user, stations: null }, { user, stations: ["A32", null] }]) {
    const account = await getAccount()
    assert.equal(account?.user.id, user.id)
    assert.equal(account?.stations, null)
  }
  data = { user: null }
  assert.equal(await getAccount(), null)
})

test("only a successful phone lookup with no match starts registration", async t => {
  const phone = "2125550142"
  let response = Response.json(null, { status: 503 })
  t.mock.method(globalThis, "fetch", async () => response)
  await assert.rejects(getUserByPhone(phone))
  response = Response.json({})
  await assert.rejects(getUserByPhone(phone))
  response = Response.json(null)
  assert.equal(await getUserByPhone(phone), null)
})

test("expired or switched sessions interrupt a save and a missing acknowledgement is never success", async t => {
  let status = 401
  t.mock.method(globalThis, "fetch", async () => Response.json({}, { status }))
  const save = () => saveUserStations(["A32"], "example")
  await assert.rejects(save(), AccountChanged)
  status = 409
  await assert.rejects(save(), AccountChanged)
  status = 200
  await assert.rejects(save())
})

test("uses New York time year-round and removes elapsed predictions", () => {
  const departure = "2026-01-01T02:15:00Z"
  assert.equal(clockTime(departure), "9:15 PM")
  assert.equal(clockTime("2026-07-01T02:15:00Z"), "10:15 PM")
  const time = Date.parse(departure)
  assert.equal(minutesUntil(departure, time - 60_000), 1)
  assert.equal(minutesUntil(departure, time - 50_000), 0)
  assert.equal(minutesUntil(departure, time + 1), -1)
})

// Encode actual GTFS wire messages so the tests exercise the feed decoder
// without an MTA connection or live accounts.
function feed(timestamp: number, entity: gtfs.IFeedEntity[] = []) {
  const bytes = gtfs.FeedMessage.encode({ header: { gtfsRealtimeVersion: "2.0", timestamp }, entity }).finish()
  return new Response(Uint8Array.from(bytes))
}

function trip(id: string, routeId: string, stopId: string, time: number): gtfs.IFeedEntity {
  return {
    id, tripUpdate: {
      trip: { tripId: id, routeId },
      stopTimeUpdate: [
        { stopId, arrival: { time } },
        { stopId: "A02N", arrival: { time: time + 1800 } },
      ],
    },
  }
}

test("arrivals merge diverted trains, sort by time, and exclude other directions, expired and skipped stops", async t => {
  const now = Math.floor(Date.now() / 1000)
  const skipped = trip("skip", "C", "A32N", now + 70)
  skipped.tripUpdate!.stopTimeUpdate![0].scheduleRelationship = gtfs.TripUpdate.StopTimeUpdate.ScheduleRelationship.SKIPPED
  const canceled = trip("cancel", "C", "A32N", now + 75)
  canceled.tripUpdate!.trip.scheduleRelationship = gtfs.TripDescriptor.ScheduleRelationship.CANCELED
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("-ace")) return feed(now, [
      trip("past", "C", "A32N", now - 20), trip("south", "C", "A32S", now + 60),
      trip("local", "A", "A32N", now + 200), trip("later", "A", "A32N", now + 3700), skipped, canceled,
    ])
    if (url.endsWith("-bdfm")) return feed(now, [trip("diverted", "F", "A32N", now + 90)])
    return feed(now)
  })
  const board = await getStationBoard("A32", "N", ["A", "C", "E"])
  assert.equal(board.updatedAt, now * 1000)
  assert.equal(board.partial, false)
  assert.deepEqual(board.arrivals.map(item => [item.line, item.isReroute]), [["F", true], ["A", false]])
  assert.equal(board.arrivals[0].destination, "Inwood-207 St")
  assert.deepEqual((await getDestinationTimes("local", "A")).destinations.map(s => s.stationId), ["A32", "A02"])
})

test("partial service is distinct from no trains and stale data never reports live", async t => {
  const now = Math.floor(Date.now() / 1000)
  let stale = false
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (stale) return feed(now - 180)
    return url.endsWith("-ace") ? feed(now) : new Response(null, { status: 503 })
  })
  const board = await getStationBoard("A32", "N", ["A"])
  assert.equal(board.partial, true)
  assert.equal(board.arrivals.length, 0)
  stale = true
  await assert.rejects(getStationBoard("A32", "N", ["A"]))
})

test("a stale cache is bypassed and Staten Island only uses the railway feed", async t => {
  const now = Math.floor(Date.now() / 1000)
  const calls: string[] = []
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push(url)
    return init.cache === "no-store" ? feed(now, [trip("ferry", "SI", "S31S", now + 50)]) : feed(now - 140)
  })
  const board = await getStationBoard("S31", "S", ["SIR"])
  assert.equal(calls.length, 2)
  assert.ok(calls.every(url => url.endsWith("-si")))
  assert.equal(board.arrivals[0].isReroute, false)
})
