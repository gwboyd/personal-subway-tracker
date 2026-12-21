import { type NextRequest, NextResponse } from "next/server"
import { getStationBoard, getDestinationTimes } from "@/lib/mta"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const stationId = searchParams.get("stationId")
  const direction = searchParams.get("direction")
  const lines = searchParams.get("lines")?.split(",") || []
  const tripId = searchParams.get("tripId")
  const line = searchParams.get("line")

  try {
    if (tripId && line) {
      // Get destination times for a specific trip
      return NextResponse.json(await getDestinationTimes(tripId, line))
    } else if (stationId && (direction === "N" || direction === "S") && lines.length > 0) {
      return NextResponse.json(await getStationBoard(stationId, direction, lines))
    } else {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 })
    }
  } catch (error) {
    console.error("API error:", error)
    return NextResponse.json({ error: "Failed to fetch subway data" }, { status: 503 })
  }
}
