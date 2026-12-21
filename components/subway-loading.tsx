import AppHeader from "./app-header"

export function ArrivalSkeleton() {
  return (
    <div className="arrival-skeleton" role="status">
      <span className="sr-only">Loading arrivals…</span>
      {[0, 1, 2, 3, 4].map(index => (
        <div className="arrival-row" key={index}>
          <i className="skeleton" /><i className="skeleton" /><i className="skeleton" />
        </div>
      ))}
    </div>
  )
}

export default function SubwayLoading() {
  return (
    <>
      <AppHeader mobileNavigation={<div className="mobile-directory skeleton search-placeholder" />} />
      <main className="page-width tracker-layout loading-layout">
        <div className="desktop-directory skeleton search-placeholder" />
        <div>
          <div className="skeleton station-sign" />
          <div className="skeleton toolbar-placeholder" />
          <ArrivalSkeleton />
        </div>
      </main>
    </>
  )
}
