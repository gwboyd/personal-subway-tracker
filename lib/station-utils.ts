import stationData from "./station-data.json"

export type Direction = "N" | "S"

export type Station = {
  id: string
  name: string
  borough: string
  corridor: string
  complex: string
  lines: string[]
  directions: Record<Direction, string>
}

const boroughs: Record<string, string> = {
  M: "Manhattan",
  Bk: "Brooklyn",
  Q: "Queens",
  Bx: "The Bronx",
  SI: "Staten Island",
}

function platformDirections(id: string, north: string, south: string) {
  // The export reverses the 7 at Hudson Yards. In the live feed 726S
  // ends the trip and service to Queens departs 726N.
  if (id === "726") return { N: "Queens", S: "Last Stop" }
  // Use familiar direction names on the crosstown lines. The train rows
  // still give the actual terminus, including short turns.
  if (id.startsWith("L") && south === "Outbound") south = "Canarsie"
  if (id.startsWith("7") && north === "Outbound") north = "Flushing"
  return { N: north, S: south }
}

// The bundled MTA export has one row per GTFS stop, even when two platforms
// share a name. Keep those IDs distinct for arrivals, saved stations and pins.
const stations = stationData.data.map((row): Station => ({
  id: String(row[8]),
  complex: String(row[10]),
  corridor: String(row[12]),
  name: String(row[13]),
  borough: boroughs[String(row[14])] ?? String(row[14]),
  lines: String(row[16]).split(" ").filter(Boolean),
  directions: platformDirections(String(row[8]), String(row[20]), String(row[21])),
}))
const byId = new Map(stations.map(station => [station.id, station]))

export const defaultStation = byId.get("A32") ?? stations[0]
export const popularStations = stationsForIds([
  "A32", "127", "635", "631", "R17", "A24", "L08", "R31", "G14", "701",
  "D18", "R19", "634", "R16", "A27", "L01", "A15", "120", "123", "132",
  "137", "A38", "R26", "142", "R27", "A02", "112", "A09", "A12", "D13",
  "621", "A22", "R14", "D15",
])

export function getStation(id?: string | null) {
  return id ? byId.get(id) : undefined
}

export function stationsForIds(ids: string[]) {
  return [...new Set(ids)].flatMap(id => byId.get(id) ?? [])
}

export function connectionsAt(station: Station) {
  return stations.filter(other => other.complex === station.complex && other.id !== station.id)
}

export function getStationName(id: string) {
  return byId.get(id)?.name ?? `Station ${id}`
}

export function displayName(name: string) {
  // Separate station landmarks without splitting ranges such as "47-50 Sts".
  return name.replace(/([^\d])-|-(?=\D)/g, "$1 – ")
}

export function boardingDirection(station: Station, requested: Direction): Direction {
  return station.directions[requested] === "Last Stop" ? (requested === "N" ? "S" : "N") : requested
}

function normalize(value: string) {
  return value.toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(west|east|w|e)(?=\d)/g, "$1 ")
    .replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/(\d)(?=av|st)/g, "$1 ")
    .replace(/\bwest\b/g, "w").replace(/\beast\b/g, "e")
    .replace(/\b(?:streets?|sts)\b/g, "st").replace(/\b(?:ave|avenue|avs)\b/g, "av")
    .replace(/\btime square\b/g, "times sq").replace(/\bsquare\b/g, "sq")
    .replace(/\bwashington\b/g, "wash").replace(/\bcenter\b/g, "ctr")
    .replace(/\bparkway\b/g, "pkwy").replace(/\bpark\b/g, "pk")
    .replace(/\bheights\b/g, "hts").replace(/\bboulevard\b/g, "blvd")
    .replace(/\bjct\b/g, "junction").replace(/\broad\b/g, "rd").replace(/\bbway\b/g, "broadway")
    .trim().replace(/^(\w) (?:line|train)$/, "$1")
}

const collator = new Intl.Collator("en", { numeric: true })
const routes = new Set(stations.flatMap(station => station.lines))
const lineGroups = new Set(stations.map(station => station.lines.slice().sort().join("")))
const index = stations.map(station => {
  const name = normalize(station.name)
  return {
    station, name, words: name.split(" "), compact: name.replaceAll(" ", ""),
    place: normalize(station.borough + " " + station.corridor),
  }
})

export function searchStations(query: string, preferredIds: string[] = []): Station[] {
  const term = normalize(query)
  if (!term) return []
  const words = term.split(" ")
  const compact = words.join("")
  const route = compact.toUpperCase()
  const singleLine = routes.has(route)
  // "23" and "231" are streets. Riders can still type "2 3" or "1 2 3".
  const numericStreet = /^\d+$/.test(term) && !singleLine && index.some(item => item.words.includes(term))
  const routeGroup = !singleLine && !numericStreet && lineGroups.has([...route].sort().join(""))
  const numberedStreet = /^\d+ (?:st|av)$/.test(term)
  const ordinal = /^\d+(?:st|nd|rd|th)$/i.test(query.trim())
  const lineQuery = !ordinal && (singleLine || routeGroup)
  const trailingLine = words.length > 1 && routes.has(words[words.length - 1].toUpperCase())
    && words.slice(0, -1).some(word => word.length > 1)
  const stationTerm = trailingLine ? words.slice(0, -1).join(" ") : term
  const preferred = new Set(preferredIds)

  const matches = index.flatMap(({ station, name, words: tokens, compact: unspaced, place }) => {
    const hasLine = (line: string) => station.lines.includes(line)
    let rank: number
    if (lineQuery) {
      if (singleLine ? !hasLine(route) : ![...route].every(hasLine)) return []
      rank = 1
    } else if (name === term) rank = 0
    else if (name.startsWith(term + " ")) rank = 2
    else if ((" " + name + " ").includes(" " + term + " ")) rank = 3
    else if (trailingLine && hasLine(words[words.length - 1].toUpperCase()) && (" " + name + " ").includes(" " + stationTerm + " ")) rank = 3
    else if (numberedStreet || ordinal) return []
    else if (name.startsWith(term)) rank = 4
    else if ((" " + name).includes(" " + term)) rank = 5
    else if (!/\d/.test(term) && term.length >= 3 && unspaced.includes(compact)) rank = 6
    // Treat numbers in multi-word searches as complete street numbers.
    // "West 4th" should never suggest a W train or a stop on 49th Street.
    else if (words.every(word => {
      if (/^\d+$/.test(word) || word.length === 1) return tokens.includes(word)
      return tokens.some(token => token.startsWith(word)) || place.includes(word)
    })) rank = 7
    else return []
    return [{ station, rank, preferred: preferred.has(station.id) }]
  })

  return matches.sort((a, b) => a.rank - b.rank || Number(b.preferred) - Number(a.preferred)
    || collator.compare(a.station.name, b.station.name)).map(match => match.station)
}
