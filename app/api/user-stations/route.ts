import { NextResponse } from "next/server"
import { createAuthenticatedServerSupabaseClient, getAuthenticatedSubwaySession, readStationIds } from "@/lib/server-supabase"

export async function GET() {
  try {
    const session = await getAuthenticatedSubwaySession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const supabase = await createAuthenticatedServerSupabaseClient()
    const ids = await readStationIds(supabase, session.userId)

    if (!ids) {
      return NextResponse.json({ error: "Failed to fetch user stations" }, { status: 500 })
    }

    return NextResponse.json(ids, { headers: { "Cache-Control": "private, no-store" } })
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthenticatedSubwaySession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { stationIds, expectedUserId } = await request.json()
    // A different tab may have signed in since this editor was opened. Only
    // the signed session determines whose rows this request can access.
    if (expectedUserId !== undefined && expectedUserId !== session.userId) {
      return NextResponse.json({ error: "Account changed" }, { status: 409 })
    }
    if (!Array.isArray(stationIds) || !stationIds.every(id => typeof id === "string" && id.length > 0)) {
      return NextResponse.json({ error: "Station IDs are required" }, { status: 400 })
    }

    const supabase = await createAuthenticatedServerSupabaseClient()
    const ids = await readStationIds(supabase, session.userId)
    if (!ids) return NextResponse.json({ error: "Failed to read existing stations" }, { status: 500 })

    // Keep unchanged rows in place. An interrupted insertion must not erase
    // the saved list. A retry after a failed removal only has to remove rows.
    const existing = new Set(ids)
    const wanted = new Set<string>(stationIds)
    const added = [...wanted].filter(id => !existing.has(id))
    const removed = [...existing].filter(id => !wanted.has(id))

    if (added.length) {
      const { error } = await supabase.from("user_stations").insert(
        added.map(station_id => ({ user_id: session.userId, station_id }))
      )
      if (error) return NextResponse.json({ error: "Failed to add stations" }, { status: 500 })
    }
    if (removed.length) {
      const { error } = await supabase.from("user_stations").delete()
        .eq("user_id", session.userId).in("station_id", removed)
      if (error) return NextResponse.json({ error: "Failed to remove stations" }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
