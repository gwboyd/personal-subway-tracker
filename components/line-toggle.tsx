"use client"

import * as Popover from "@radix-ui/react-popover"
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react"
import { RouteBullet } from "./route-bullet"

type FilterProps = {
  lines: string[]
  hidden: string[]
  onChange: (lines: string[]) => void
}

export default function LineFilter({ lines, hidden, onChange }: FilterProps) {
  const visible = lines.filter(line => !hidden.includes(line))
  const all = visible.length === lines.length
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="filter-button" data-filtered={!all}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          {all ? "All lines" : visible.length ? `${visible.join(", ")} only` : "No lines"}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="filter-popover" aria-label="Filter lines" align="end" sideOffset={5} collisionPadding={14}>
          <button type="button" onClick={() => onChange([])} aria-pressed={all}>
            All lines {all && <Check size={18} />}
          </button>
          {lines.map(line => {
            const enabled = !hidden.includes(line)
            return (
              <button type="button" key={line} aria-pressed={enabled}
                onClick={() => onChange(enabled ? [...hidden, line] : hidden.filter(id => id !== line))}>
                <RouteBullet line={line} decorative /> Line {line}
                {enabled && <Check size={18} />}
              </button>
            )
          })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
