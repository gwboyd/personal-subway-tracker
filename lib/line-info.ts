// Keep route colors recognizable with enough contrast for small white letters.
const colors: Record<string, string> = {
  A: "#164bb7", C: "#164bb7", E: "#164bb7",
  B: "#cd430b", D: "#cd430b", F: "#cd430b", M: "#cd430b",
  N: "#ffcb20", Q: "#ffcb20", R: "#ffcb20", W: "#ffcb20",
  "1": "#d82e2b", "2": "#d82e2b", "3": "#d82e2b",
  "4": "#007e43", "5": "#007e43", "6": "#007e43",
  "7": "#ae308d", G: "#397931", J: "#905b31", Z: "#905b31",
  L: "#636d7b", S: "#636d7b", SIR: "#18548b",
}

// Keep the feed's route ID on each trip. Express and shuttle variants share
// a rider-facing label and filter with the corresponding local route.
export function lineLabel(line: string): string {
  if (["GS", "FS", "H"].includes(line)) return "S"
  if (line === "SI") return "SIR"
  return line.replace(/^([67F])X$/, "$1")
}

export function getLineColor(line: string): string {
  return colors[lineLabel(line)] ?? "#636d7b"
}

export function shouldUseBlackText(line: string): boolean {
  return ["N", "Q", "R", "W"].includes(lineLabel(line))
}
