import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { createSubwayAccessToken, verifySubwaySessionToken } from "@/lib/subway-session"

const SUPABASE_SCHEMA = "subway"

function getPublishableKey() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Missing Supabase environment variables")
  }

  return { supabaseUrl, supabasePublishableKey }
}

export function createPublicServerSupabaseClient() {
  const { supabaseUrl, supabasePublishableKey } = getPublishableKey()

  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }).schema(SUPABASE_SCHEMA as never)
}

export async function getAuthenticatedSubwaySession() {
  const cookieStore = await cookies()
  const sessionToken = cookieStore.get("subway_session")?.value

  if (!sessionToken) {
    return null
  }

  return verifySubwaySessionToken(sessionToken)
}

export async function createAuthenticatedServerSupabaseClient() {
  const session = await getAuthenticatedSubwaySession()

  if (!session) {
    throw new Error("Unauthorized")
  }

  const accessToken = await createSubwayAccessToken(session)
  const { supabaseUrl, supabasePublishableKey } = getPublishableKey()

  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  }).schema(SUPABASE_SCHEMA as never)
}

// Both the editor and the save operation must distinguish an empty account
// from a failed read. Never use a failed read as the basis for replacement.
export async function readStationIds(
  client: Awaited<ReturnType<typeof createAuthenticatedServerSupabaseClient>>,
  userId: string,
): Promise<string[] | null> {
  const { data, error } = await client.from("user_stations").select("station_id").eq("user_id", userId)
  if (error || !Array.isArray(data) || !data.every(row => typeof row?.station_id === "string")) return null
  return [...new Set<string>(data.map(row => row.station_id))]
}
