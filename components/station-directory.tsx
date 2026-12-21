"use client"

import { useId, useRef, useState, type KeyboardEvent, type Ref } from "react"
import { Check, Search, X } from "lucide-react"
import {
  displayName, popularStations, searchStations, stationsForIds, type Station,
} from "@/lib/station-utils"
import { Routes } from "./route-bullet"

type DirectoryProps = {
  saved: string[]
  pinned: string[]
  suggested?: Station
  onSelect: (station: Station) => void
  inputRef?: Ref<HTMLInputElement>
} & (
  | { current: Station; selection?: never }
  | { current?: never; selection: string[] }
)

function StationRow({ station, showLocation, active, checked, onSelect }: {
  station: Station
  showLocation: boolean
  active: boolean
  checked?: boolean
  onSelect: (station: Station) => void
}) {
  return (
    <button
      type="button"
      className="station-option"
      aria-current={active ? "location" : undefined}
      role={checked === undefined ? undefined : "checkbox"}
      aria-checked={checked}
      onClick={() => onSelect(station)}
    >
      {checked !== undefined && <span className="selection-check">{checked && <Check size={15} strokeWidth={3} />}</span>}
      <span className="station-label">
        <span>{displayName(station.name)}</span>
        {showLocation && <small>{station.borough} · {station.corridor}</small>}
      </span>
      <Routes lines={station.lines} />
    </button>
  )
}

export default function StationDirectory({ saved, pinned, suggested, current, selection, onSelect, inputRef }: DirectoryProps) {
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(30)
  const results = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLDivElement>(null)
  const listId = useId()
  const searching = Boolean(query.trim())
  const favorites = new Set([...saved, ...pinned])
  const matches = searching ? searchStations(query, [...favorites]) : []
  const added = selection?.filter(id => !favorites.has(id) && suggested?.id !== id && !popularStations.some(item => item.id === id)) ?? []
  const groups = searching ? [
    { label: `${matches.length} result${matches.length === 1 ? "" : "s"}`, stations: matches.slice(0, limit) },
  ] : [
    { label: "Current station", stations: suggested && !favorites.has(suggested.id) ? [suggested] : [] },
    { label: "Saved stations", stations: stationsForIds(saved) },
    { label: "Added", stations: stationsForIds(added) },
    { label: "Pinned on this device", stations: stationsForIds(pinned.filter(id => !saved.includes(id))) },
    {
      label: "Popular stations",
      stations: popularStations.filter(station => !favorites.has(station.id) && station !== suggested).slice(0, selection ? undefined : 9),
    },
  ]

  function changeQuery(value: string) {
    setQuery(value)
    setLimit(30)
    const list = results.current
    if (list && selection && getComputedStyle(list).overflowY === "visible") {
      // On phones the document scrolls, and the editor's search bar sticks.
      results.current?.parentElement?.scrollIntoView({ block: "start" })
    } else list?.scrollTo({ top: 0 })
  }

  function select(station: Station) {
    if (!selection) changeQuery("")
    onSelect(station)
  }

  function focusSearch() {
    search.current?.querySelector("input")?.focus()
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return
    const input = event.target instanceof HTMLInputElement
    if (event.key === "Escape" && query) {
      event.preventDefault()
      changeQuery("")
      focusSearch()
    }
    if (input && event.key === "Enter") {
      event.preventDefault()
      if (matches.length) select(matches[0])
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    const buttons = Array.from(results.current?.querySelectorAll("button") ?? [])
    const index = buttons.findIndex(element => element === event.target)
    event.preventDefault()
    if (event.key === "ArrowUp" && index <= 0) focusSearch()
    else buttons[index + (event.key === "ArrowDown" ? 1 : -1)]?.focus()
  }

  return (
    <div className="station-directory" onKeyDown={navigate}>
      <div className="search-field" ref={search}>
        <Search size={20} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint={selection ? "done" : "go"}
          placeholder="Search stations or lines"
          aria-label="Search stations or lines"
          aria-controls={listId}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onChange={event => changeQuery(event.target.value)}
        />
        {query ? (
          <button type="button" className="icon-button clear-search" aria-label="Clear search"
            onClick={() => { changeQuery(""); focusSearch() }}>
            <X size={18} />
          </button>
        ) : current && <kbd aria-hidden="true">⌘ K</kbd>}
      </div>
      <div ref={results} className="station-results" id={listId}>
        <span role="status" className="sr-only">{searching ? groups[0].label : ""}</span>
        {searching && matches.length === 0 && (
          <div className="empty-results">
            <strong>No stations found</strong>
            <p>Try a street, a landmark or a line like A.</p>
            <button type="button" className="text-button" onClick={() => { changeQuery(""); focusSearch() }}>
              Browse stations
            </button>
          </div>
        )}
        {groups.map(group => group.stations.length > 0 && (
          <section key={group.label} className="station-group" aria-label={group.label}>
            <h3>{group.label}</h3>
            {group.stations.map(station => (
              <StationRow
                key={station.id}
                station={station}
                active={current?.id === station.id}
                checked={selection?.includes(station.id)}
                showLocation={searching || !!selection}
                onSelect={select}
              />
            ))}
          </section>
        ))}
        {matches.length > limit && (
          <button type="button" className="text-button show-more" onClick={() => setLimit(limit + 30)}>
            Show more stations
          </button>
        )}
      </div>
    </div>
  )
}
