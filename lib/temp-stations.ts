// Pins belong to this browser. Keep the original key across upgrades.
const STORAGE_KEY = "subway_temp_stations"

export function getTempStationsFromLocalStorage(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))] : []
  } catch {
    return []
  }
}

export function saveTempStationsToLocalStorage(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
    else localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
