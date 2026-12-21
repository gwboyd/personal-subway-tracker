import { type NextRequest, NextResponse } from "next/server"
import { createAuthenticatedServerSupabaseClient, getAuthenticatedSubwaySession, readStationIds } from "@/lib/server-supabase"

export async function GET(request: NextRequest) {
  const includeStations = request.nextUrl.searchParams.get("include") === "stations"
  try {
    const session = await getAuthenticatedSubwaySession()

    if (!session) {
      return NextResponse.json({ user: null }, { status: includeStations ? 200 : 401 })
    }

    const supabase = await createAuthenticatedServerSupabaseClient()
    // Resolve the board's startup data together under the same signed session.
    const [{ data, error }, stations] = await Promise.all([
      supabase.from("users").select("*").eq("id", session.userId).single(),
      includeStations ? readStationIds(supabase, session.userId) : undefined,
    ])

    if (error) {
      // An unreachable profile store is different from a signed-out rider.
      return NextResponse.json({ user: null }, { status: error.code === "PGRST116" ? (includeStations ? 200 : 401) : 503 })
    }

    return NextResponse.json({ user: data, stations }, { headers: { "Cache-Control": "private, no-store" } })
  } catch {
    return NextResponse.json({ user: null }, { status: 500 })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true })
  response.cookies.set("subway_session", "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
  return response
}
