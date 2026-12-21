# NYC Subway Tracker

A mobile-first Next.js arrivals board for the New York City subway and Staten Island Railway. Predictions come from the MTA's GTFS Realtime feeds. The app uses React, TypeScript, Tailwind CSS and Radix UI. Account storage uses Supabase Postgres and PostgREST.

## Using the board

- Open the tracker to see the first saved station, the first pin on this device, or W 4 St – Wash Sq. You can use search, filters, pins and trip details as a guest.
- Tap **Search** at the bottom of the screen. Try `West 4th`, `Grand Central`, `4 train` or `A C E`. Matching platforms include the borough, corridor and lines. On larger screens the directory stays alongside arrivals.
- Tap the route circles with a chevron to switch platforms in a station complex. Choose a direction and use **All lines** to filter trains. Terminal stations show their departing direction.
- Tap a train for its stops and estimated times. The selected station is highlighted. Tap another stop to see its arrivals. Use Back to return to a previous station.
- **Pin station** keeps a shortcut in this browser. Sign in and use **Settings** to save stations across devices. Signing out clears local pins. On phones, swipe the shortcuts next to Search to reach more stations.
- Bookmark an exact board with its GTFS stop ID and direction, such as [W 4 St downtown](http://localhost:3000/?station=A32&direction=S). Use ⌘K or Ctrl+K to search, arrow keys to move, Enter to select and Escape to clear or close.

All times use New York time. The active board or trip refreshes every 30 seconds while the page is visible and online. A delayed refresh can show the last estimates with a warning. Predictions expire after two minutes. A missing prediction alone does not establish a service suspension.

## Local development

Use Node.js 20 or newer and npm. Guest mode needs network access to the MTA feeds. Supabase is optional.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). To check the app, run the following commands.

```sh
npm run typecheck
npm test
npm run build
npm run start
```

Tests compile to `build/tests` and use synthetic GTFS messages and account responses. They need no credentials or network.

## Offline behavior

Production builds enable the PWA and regenerate service worker files under `public/`. The App Router layout registers the worker after the page loads. Once installed, the cached app shell can reopen the board and station links offline. Search and device pins still work. Account information and predictions use the network. Reconnecting refreshes arrivals and retries interrupted account reads without replacing an open station editor.

To verify a build locally, visit the production server at `localhost`, let the worker activate and reload a station link with the server stopped. The station and direction should remain visible with a single retry action. Check that every precache URL is served successfully. One missing asset prevents installation.

## Optional account setup

Use a development Supabase project with the existing `subway` schema, `users` and `user_stations` tables, row level security policies, and the `find_user_by_phone` and `create_subway_user` RPCs. Set the following in `.env.local`.

```bash
NEXT_PUBLIC_SUPABASE_URL=<your Supabase project URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your Supabase publishable key>
SUPABASE_JWT_SECRET=<your Supabase legacy JWT secret>
SUBWAY_SESSION_SECRET=<your app session secret>
```

**Phone numbers are unverified.** Anyone who knows a registered number can sign into that account. This app uses a phone lookup and a signed HTTP-only session cookie. The server derives a Supabase JWT from the session for scoped station access. Keep both signing secrets on the server.

## API routes

- `GET /api/subway?stationId=A32&direction=N&lines=A,C,E` returns `arrivals`, the feed timestamp `updatedAt` in milliseconds and a `partial` flag when some feeds failed.
- `GET /api/subway?tripId=…&line=A` returns `destinations` and `updatedAt`.
- `GET /api/subway/available-lines?stationId=A32&direction=N&lines=A,C,E` returns `availableLines`. The board derives filters directly from arrivals.
- `POST /api/users/phone` looks up a phone number and `POST /api/users` registers a new rider.
- `GET /api/session` returns the signed-in user or HTTP 401. `GET /api/session?include=stations` also returns station IDs. Guests receive `{ "user": null }`. For a signed-in user, `stations: null` means the read failed and `stations: []` means the list is empty.
- `DELETE /api/session` signs out.
- `GET /api/user-stations` reads the current user's station IDs. `POST /api/user-stations` takes `stationIds` and an optional `expectedUserId` for detecting an account switch. The session determines ownership. Additions are saved before removals. These writes are separate, so an interrupted removal can leave extra entries. Retry with the same choices to reconcile the list.

## Source layout

- `app/` contains the board, settings, responsive styles and API routes.
- `components/` contains station search, trip details, account flows and shared controls.
- `hooks/` handles account loading, refresh timing and short-lived prediction caching.
- `lib/` contains feed decoding, station lookup, time handling and session helpers.
- `public/` contains the app icons, manifest and generated PWA assets.
- `tests/` contains the offline regression suite.
