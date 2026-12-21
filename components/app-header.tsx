"use client"

import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { clockTime } from "@/lib/time"

function NewYorkClock() {
  const [time, setTime] = useState("")
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      const now = Date.now()
      setTime(clockTime(now))
      timer = setTimeout(update, 60_000 - now % 60_000)
    }
    update()
    return () => clearTimeout(timer)
  }, [])
  return <div className="ny-clock"><span>New York</span> {time}</div>
}

export default function AppHeader({ children, mobileNavigation }: { children?: ReactNode; mobileNavigation?: ReactNode }) {
  return (
    <header className={mobileNavigation ? "app-header tracker-header" : "app-header"}>
      <div className="page-width header-inner">
        <Link href="/" className="wordmark" aria-label="NYC Subway home">
          <span className="train-symbol" aria-hidden="true" />
          NYC Subway
        </Link>
        <NewYorkClock />
        {mobileNavigation}
        {children}
      </div>
    </header>
  )
}
