import { getLineColor, lineLabel, shouldUseBlackText } from "@/lib/line-info"

export function RouteBullet({ line, decorative }: { line: string; decorative?: boolean }) {
  const label = lineLabel(line)
  const express = line.endsWith("X")

  return (
    <span
      aria-hidden={decorative}
      className={`route-bullet${express ? " express" : ""}${label.length > 1 ? " long" : ""}`}
      style={{ backgroundColor: getLineColor(line), color: shouldUseBlackText(line) ? "#11151d" : "white" }}
    >
      <span>{label}{express && <span className="sr-only"> express</span>}</span>
    </span>
  )
}

export function Routes({ lines }: { lines: string[] }) {
  return (
    <span className="routes" role="img" aria-label={`Lines ${lines.join(", ")}`}>
      {lines.map(line => <RouteBullet line={line} key={line} />)}
    </span>
  )
}
