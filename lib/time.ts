// Both feed decoding and on-screen countdowns use the MTA timestamp.
export const predictionLifetime = 120_000

// Predictions are absolute GTFS times, regardless of the viewer's time zone.
const newYorkTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
})

export function clockTime(time: string | number) {
  return newYorkTime.format(typeof time === "string" ? Date.parse(time) : time)
}

export function minutesUntil(time: string, now: number) {
  return Math.floor((Date.parse(time) - now) / 60_000)
}
