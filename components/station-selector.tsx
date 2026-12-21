"use client"

import { useEffect, useRef, useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import * as Popover from "@radix-ui/react-popover"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { accountIssue, type Account } from "@/hooks/use-account"
import { BookmarkCheck, Check, ChevronDown, Pin, Search, Settings } from "lucide-react"
import {
  boardingDirection, connectionsAt, defaultStation, displayName,
  stationsForIds, type Direction, type Station,
} from "@/lib/station-utils"
import { getTempStationsFromLocalStorage, saveTempStationsToLocalStorage } from "@/lib/temp-stations"
import AppHeader from "./app-header"
import LoginFlow from "./auth/login-flow"
import { RouteBullet, Routes } from "./route-bullet"
import Panel from "./panel"
import StationDirectory from "./station-directory"
import StationArt from "./station-art"
import SubwayLines from "./subway-lines"

function Platforms({ station, onSelect }: { station: Station; onSelect: (station: Station) => void }) {
  const otherPlatforms = connectionsAt(station)
  if (!otherPlatforms.length) return <Routes lines={station.lines} />
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button className="platform-button" type="button">
          <span className="sr-only">Change platform, lines {station.lines.join(", ")}</span>
          <span aria-hidden="true"><Routes lines={station.lines} /></span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="platform-menu" aria-label="Platforms" align="start" sideOffset={7} collisionPadding={14}>
          <h3>Platforms at this station</h3>
          {[station, ...otherPlatforms].map(item => (
            <Popover.Close asChild key={item.id}>
              <button type="button" className="station-option" aria-current={item === station ? "location" : undefined}
                onClick={() => onSelect(item)}>
                <span className="station-label">{displayName(item.name)}<small>{item.corridor}</small></span>
                <Routes lines={item.lines} />
                {item === station && <Check size={16} aria-hidden="true" />}
              </button>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function StationShortcuts({ stations, onSelect }: { stations: Station[]; onSelect: (station: Station) => void }) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = nav.current
    if (!row) return
    function updateEdges() {
      if (!row) return
      row.toggleAttribute("data-left", row.scrollLeft > 1)
      row.toggleAttribute("data-right", row.scrollWidth - row.clientWidth - row.scrollLeft > 1)
    }
    const observer = new ResizeObserver(updateEdges)
    observer.observe(row)
    row.addEventListener("scroll", updateEdges)
    return () => {
      observer.disconnect()
      row.removeEventListener("scroll", updateEdges)
    }
  }, [stations])

  return (
    <nav ref={nav} className="station-shortcuts" aria-label="Your stations">
      {stations.map(item => (
        <button key={item.id} type="button" onClick={() => onSelect(item)}>
          <span aria-hidden="true" className="shortcut-lines">
            {stations.length === 1 ? <Routes lines={item.lines} /> : <RouteBullet line={item.lines[0]} />}
          </span>
          <span>{displayName(item.name)}<span className="sr-only">, lines {item.lines.join(", ")}</span></span>
        </button>
      ))}
    </nav>
  )
}

type StationSelectorProps = {
  requested?: Station
  requestedDirection: Direction
  account: Account
  reloadAccount: () => void
}

export default function StationSelector({ requested, requestedDirection, account, reloadAccount }: StationSelectorProps) {
  const router = useRouter()
  const signedIn = account.status === "signed-in"
  const loadingAccount = account.status === "loading"
  const accountError = accountIssue(account)
  const saved = account.stations ?? []
  const [pinned, setPinned] = useState(getTempStationsFromLocalStorage)
  const [initialPin] = useState(() => stationsForIds(pinned)[0])
  const [searchOpen, setSearchOpen] = useState(false)
  const [pinMessage, setPinMessage] = useState("")
  const searchInput = useRef<HTMLInputElement>(null)
  const mobileInput = useRef<HTMLInputElement>(null)
  const board = useRef<HTMLElement>(null)
  const selectionMade = useRef(false)

  const station = requested ?? stationsForIds(saved)[0] ?? initialPin ?? defaultStation
  const direction = boardingDirection(station, requestedDirection)
  const settings = `/settings?${new URLSearchParams({ station: station.id, direction })}`
  const isSaved = saved.includes(station.id)
  const isPinned = pinned.includes(station.id)
  const shortcuts = stationsForIds([...saved, ...pinned]).filter(item => item !== station)

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return
      if (document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      if (searchInput.current?.offsetWidth) {
        searchInput.current.focus()
        searchInput.current.select()
      } else setSearchOpen(true)
    }
    document.addEventListener("keydown", shortcut)
    return () => document.removeEventListener("keydown", shortcut)
  }, [])

  useEffect(() => {
    if (!pinMessage) return
    const timer = setTimeout(() => setPinMessage(""), 3000)
    return () => clearTimeout(timer)
  }, [pinMessage])

  function togglePin() {
    const updated = isPinned ? pinned.filter(id => id !== station.id) : [...pinned, station.id]
    setPinned(updated)
    const persisted = saveTempStationsToLocalStorage(updated)
    setPinMessage(!persisted ? "Storage unavailable. This change only applies to this page."
      : isPinned ? "Station unpinned" : "Station pinned on this device")
  }

  function selectStation(next: Station) {
    selectionMade.current = searchOpen
    setSearchOpen(false)
    if (station.id !== next.id) {
      const query = new URLSearchParams({ station: next.id, direction: boardingDirection(next, direction) })
      window.history.pushState(null, "", `/?${query}`)
    }
    window.scrollTo({ top: 0 })
    requestAnimationFrame(() => board.current?.focus({ preventScroll: true }))
  }

  function selectDirection(next: Direction) {
    if (next === direction) return
    const query = new URLSearchParams({ station: station.id, direction: next })
    window.history.replaceState(null, "", `/?${query}`)
  }

  const directory = { saved, pinned, current: station, onSelect: selectStation }
  const navigation = (
    <div className="mobile-directory" data-shortcuts={shortcuts.length > 0}>
      <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
        <Dialog.Trigger asChild>
          <button type="button" className="search-field" aria-label="Search stations or lines">
            <Search size={19} aria-hidden="true" /><span>Search stations or lines</span>
          </button>
        </Dialog.Trigger>
        <Panel title="Stations" description="Choose a station to view arrivals." className="directory-panel"
          onOpenAutoFocus={event => { event.preventDefault(); mobileInput.current?.focus() }}
          onCloseAutoFocus={event => {
            if (!selectionMade.current) return
            event.preventDefault()
            selectionMade.current = false
            board.current?.focus({ preventScroll: true })
          }}
          onEscapeKeyDown={event => { if (mobileInput.current?.value) event.preventDefault() }}>
          <StationDirectory {...directory} inputRef={mobileInput} />
        </Panel>
      </Dialog.Root>
      {shortcuts.length > 0 && <StationShortcuts stations={shortcuts} onSelect={selectStation} />}
    </div>
  )

  return (
    <>
      <AppHeader mobileNavigation={navigation}>
        {loadingAccount ? <span className="skeleton account-placeholder" aria-label="Loading account" role="status" /> : signedIn ? (
          <Link href={settings} className="button secondary account-button" aria-label="Settings">
            <Settings aria-hidden="true" size={17} /><span>Settings</span>
          </Link>
        ) : !accountError && <LoginFlow onComplete={created => {
          if (created) router.push(`${settings}&setup=1`)
          else reloadAccount()
        }} />}
      </AppHeader>
      <main className="page-width tracker-layout">
        <aside className="desktop-directory" aria-label="Stations">
          <StationDirectory {...directory} inputRef={searchInput} />
        </aside>
        <section className="arrival-board" aria-label="Station arrivals" tabIndex={-1} id="arrivals" ref={board}>
          <div className="station-sign">
            <StationArt />
            <div className="station-identity">
              <p>
                <Link href="/" className="mobile-brand" aria-label="NYC Subway home">
                  <span className="train-symbol" aria-hidden="true" /><span>NYC Subway</span>
                </Link>
                {station.borough}
              </p>
              <h1 data-long={station.name.length > 23}>{displayName(station.name)}</h1>
              <div className="station-actions">
                <Platforms station={station} onSelect={selectStation} />
                <span className="action-divider" />
                {loadingAccount ? <span className="skeleton pin-placeholder" /> : isSaved ? (
                  <Link href={settings} className="sign-action" aria-label="Manage saved stations">
                    <BookmarkCheck aria-hidden="true" size={17} /> Saved
                  </Link>
                ) : (
                  <button type="button" className="sign-action" onClick={togglePin}
                    aria-label={isPinned ? "Pinned on this device, unpin station" : "Pin station on this device"} aria-pressed={isPinned}>
                    <Pin aria-hidden="true" size={16} fill={isPinned ? "currentColor" : "none"} />
                    {isPinned ? "Pinned" : <span>Pin<span className="pin-word"> station</span></span>}
                  </button>
                )}
              </div>
            </div>
          </div>
          {signedIn && !accountError && saved.length === 0 && (
            <div className="account-notice">
              No saved stations yet. <Link className="text-button" href={settings}>Choose stations</Link>
            </div>
          )}
          <SubwayLines key={station.id} station={station} direction={direction} onSelect={selectStation}
            onDirection={selectDirection} accountError={accountError} retryAccount={reloadAccount} />
        </section>
        <div role="status" className="pin-notice">{pinMessage}</div>
      </main>
    </>
  )
}
