import Link from "next/link"
import AppHeader from "@/components/app-header"

export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="page-width empty-results page-message">
        <h1>Page not found</h1>
        <Link className="button primary" href="/">Return to arrivals</Link>
      </main>
    </>
  )
}
