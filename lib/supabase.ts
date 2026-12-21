import type { User } from "@/types"

export class AccountChanged extends Error {}

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(path, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    ...options,
  })
  if (path === "/api/user-stations" && [401, 409].includes(response.status)) throw new AccountChanged()
  if (!response.ok) throw new Error(`Account request failed (${response.status})`)
  const data: unknown = await response.json()
  return data
}

function post(path: string, body: object) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

function readUser(data: unknown): User {
  if (data && typeof data === "object" &&
    "id" in data && typeof data.id === "string" &&
    "phone_number" in data && typeof data.phone_number === "string" &&
    "first_name" in data && typeof data.first_name === "string" &&
    "last_name" in data && typeof data.last_name === "string") {
    return {
      id: data.id,
      phone_number: data.phone_number,
      first_name: data.first_name,
      last_name: data.last_name,
      created_at: "created_at" in data && typeof data.created_at === "string" ? data.created_at : "",
    }
  }
  throw new Error("Invalid account response")
}

export async function getUserByPhone(phoneNumber: string) {
  const data = await post("/api/users/phone", { phoneNumber })
  // Only a successful lookup returning null can start registration.
  return data === null ? null : readUser(data)
}

export async function createUser(phoneNumber: string, firstName: string, lastName: string) {
  return readUser(await post("/api/users", {
    phone_number: phoneNumber,
    first_name: firstName,
    last_name: lastName,
  }))
}

export async function getAccount() {
  const data = await request("/api/session?include=stations")
  if (!data || typeof data !== "object" || !("user" in data)) throw new Error("Invalid session response")
  if (data.user === null) return null
  const stations = "stations" in data ? data.stations : null
  return {
    user: readUser(data.user),
    stations: Array.isArray(stations) && stations.every((id): id is string => typeof id === "string")
      ? stations : null,
  }
}

export async function saveUserStations(stationIds: string[], expectedUserId: string) {
  const data = await post("/api/user-stations", { stationIds, expectedUserId })
  if (!data || typeof data !== "object" || !("success" in data) || data.success !== true) {
    throw new Error("Station save failed")
  }
}

export async function logoutCurrentSession() {
  await request("/api/session", { method: "DELETE" })
}
