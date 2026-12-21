"use client"

import AppHeader from "@/components/app-header"

export default function TrackerError({ reset }: { reset: () => void }) {
  return (
    <>
      <AppHeader />
      <main className="page-width empty-results page-message" role="alert">
        <h1>Couldn’t open the tracker</h1>
        <p>Try loading this page again.</p>
        <button type="button" className="button primary" onClick={reset}>Try again</button>
      </main>
    </>
  )
}
