# Italy Christmas 2026: Trip Map App (PRD)

Owner: Matan Rosen
Users: Matan and Amit (2 phones)
Trip: Wed 16 to Tue 22 December 2026. A car loop from Malpensa through Lake Iseo, Valle Camonica, Val di Sole, Merano, Bolzano, Trento, Rovereto, Arco and Verona, with the last night in Milan.
Status: v0.6, 5 Dec 2026. Hand-off from Claude chat to Claude Code. The plan data is current. NOTES.md has everything else gathered so far: bookings, the other places the plan lives, decisions, sources and drive-time checks.

## 1. Summary

A mobile-first web app that shows our trip on a Google map with the day's route drawn on the real roads. On a phone the map fills the screen and a bottom sheet holds the trip list. On desktop the map and the list sit side by side.

The list is **day by day**: one collapsible section per day, and inside each day the places we pass through, each with its rows in time order. Before each row, a quiet line gives the time and distance from the previous row. Between places, a drive line does the same. Tapping a row shows it on the map.

The data is the set of CSV files in `data/`. We edit them on desktop, push to GitHub, and both phones show the change on the next load.

`reference/spots-page.html` is the current version of this list, built in Claude chat as a static page with a hand-drawn map. It has the latest look and behaviour Matan approved. Match it, then add what it cannot do: a real map, routes on the roads, live times, bookings, offline.

## 2. Problem

- The plan lives in a Google Maps list, a My Map, chat threads, Booking tabs and emails. On the road nobody knows "what is next today, how far, and is it open".
- Google Maps lists have no days, no order, no hours, no status.
- We change the plan as we go. Changes need to reach both phones without a backend.

## 3. Goals

1. See today, or the whole trip, on a map with the route on the roads, in under 3 seconds on 4G.
2. Know what is next: time, place, hours, price, how to get there, booking details.
3. Edit the plan on desktop (CSV) and see it on both phones after a push.
4. Open any row, a day, or the drive to the next place, in the Google Maps app.

## 4. Non-goals

- Booking, payments, accounts, login.
- A backend or database (v1).
- Turn-by-turn navigation inside the app (we hand off to Google Maps).
- App store apps. It is a web app we add to the home screen.

## 5. The trip list

Follow `reference/spots-page.html` for the look. The rules below are what Matan asked for.

### 5.1 Layout
- No header, title bar, filter chips or zoom buttons on top of the page. The map and the list are the page.
- Phone: map full screen, bottom sheet with snap points 25% (default), 55%, 92%.
- Desktop: map left, list right (about 420 px).
- Light and dark theme from the system setting.

### 5.2 Day sections
- One section per day, 7 in all. The header is a button with a chevron: "Fri 18 Dec - Day 3". The day header background is darker than the rows.
- On a trip day, only today's section is open and the others are closed. Before and after the trip, all sections are open. "Today" is the date in Europe/Rome. Today's header shows a small "Today" badge.
- Tapping a header opens or closes that day. Selecting a row on the map opens its day.
- On the right of the header: "Day in Google Maps", a directions link through that day's driving stops (see 5.6).
- No "Night in ..." line under the header.

### 5.3 Places inside a day
- When the place changes inside a day, show the place name (for example "Merano") and the day summary for that place from `days.csv`.
- A place can appear on more than one day (Val di Sole on days 2 and 3, Trento on days 4 and 5, Arco on days 5 and 6, Milan on days 6 and 7).
- Places with parking (`park_*` in `places.csv`, for now only Cascata di Tret) show a parking line and a P pin.

### 5.4 Rows
- Grid: time | kind icon | title + status chip, then one line under it: the note, and the price when set, after a dot: "Thermal pools, 2 hours · €19 for 2 h, €30 with sauna (weekday price)".
- The marker is the kind icon (Lucide outline icons) in the text colour, never a dot coloured by status. Status shows only in the chip.
- Status chips: **Booked**, **Your list** (from our Google Maps list or our own route), **Suggested** (added by Claude), **Optional**. Skipped rows are hidden.
- Rows with no time (options) sit in file order.
- Tapping a row selects it (see 5.7) and opens the details drawer.

### 5.5 Go lines and drive lines
- **Go line**, before a row: car or walking icon, then only time and distance: "18 min · 14 km". Grey icon, grey 13 px text, no background, lined up under the kind icons. It must read quieter than the rows and place names. The route note goes in the details drawer, not here.
- **Drive line**, between places: the same style, from `legs.csv`: "1 h 33 · 116 km". It replaces the go line of the first row after it.
- Times: show the live Routes API time when it loaded, otherwise the CSV value. The CSV values are Google driving times without traffic, checked on 5 Dec 2026 (see `data/drive-times.csv`).
- Where Google expects traffic at the planned departure, the leg note in `legs.csv` gives the typical range. Show it in the details drawer for that drive.

### 5.6 Day route on the map
- Each day's route is drawn along the real roads, from the previous night's bed through that day's driving stops in order, ending at the night's bed. Use the Routes API polylines, one request per drive.
- Driving stops: rows with status booked, list or sugg, that have coordinates and are not reached on foot (`go_mode` is not `walk`). Optional rows are not on the route.
- The selected day's route is bold; other days are thin and faded. "Whole trip" view shows all seven in their day colours.
- If routes fail (no key, quota, no signal), draw straight lines between the stops and keep the CSV times.
- "Day in Google Maps" uses the same stops, up to 10 points (Google's limit), as a `https://www.google.com/maps/dir/...` link.

### 5.7 Map sync
- **Tap a row**: its pin highlights, the map centres on it, the hop from the previous row is drawn on the roads (dashed for walks), and on phones the sheet drops to 25% so the map shows.
- **Tap a pin**: a card on the map with title, day and time, place, note, price, and buttons "Google Maps" and "Show in the plan". "Show in the plan" opens the day and scrolls to the row.
- **Desktop hover**: hovering a row highlights its pin; hovering a pin highlights its row.
- Pin labels for small stops appear only when zoomed in. Pin style: the kind icon in a round marker; booked rows get a filled marker.

### 5.8 Details drawer
- Bottom drawer on phones, side drawer on desktop.
- Title, meta (day · time · place), status chip, note, more text, hours, price, source link (`url`), the go-line route note, and booking details when the row has a `booking` key.
- Booked rows get **Confirmation** (the PDF in the Drive folder, `doc`) and **Email** (the Gmail thread). Both show only when `bookings.csv` is loaded on that phone (see 7, Privacy).
- Buttons: Open in Google Maps (or Directions for drive lines), Show on map.

### 5.9 Bookings drawer
- Everything confirmed, in one list, from `bookings.csv`: flights out and back, the car, night 1, night 2, the sled ride.
- Each booking shows its details, an **Email** button and, when `doc` is set, a **Ticket** button.

### 5.10 Checklists (P2)
- Before the flight, After landing, Every day, Driving in Italy (ZTL, parking colours, tolls and the A36 Pedemontana online payment, winter tyres or chains).
- Ticks saved on the phone only (localStorage).

## 6. Other screens (P2, only if time allows before 13 Dec)

- **Table**: all rows in one table, the columns of `stops.csv`, filter by day, place, kind, status. Edit a cell. Export CSV.
- **Add stop**: Places search, pick day, time, kind, status. Saved on the phone until exported.
- **Settings**: data source and last load time, Maps key status, load `bookings.csv` from a file, show skipped rows.
- **Export for My Maps**: produce `google-my-maps.csv` (see `tools/export_my_maps.py`) so the My Map can be reimported.

## 7. Data (`data/`)

| File | One row per | Key columns |
|---|---|---|
| `places.csv` | place, in trip order | id, name, kind (base or stop), stay, dates, lat, lng, blurb, park_name, park_note, park_lat, park_lng, park_query |
| `stops.csv` | row in the list | id, place, track, day, date, time, kind, title, note, more, status, go_mode, go_dist, go_time, go_note, lat, lng, query, url, hours, price, source, booking |
| `days.csv` | place and day | place, day, track, title, summary |
| `legs.csv` | drive between places | from, to, dep_day, dep_time, mode, note, km_est, min_est |
| `bookings.csv` | booking | key, label, details, email, doc (**not committed**, see Privacy) |
| `options.csv` | hotel candidate | for the nights not booked yet; not on the map in v1 |
| `drive-times.csv` | checked drive | from, to, day, depart, km, min_no_traffic, google_typical_at_depart, checked. Reference only, the app does not need it |

Current counts: 15 places, 14 legs, 19 day summaries, 48 rows (43 shown, 5 skipped), 6 bookings.

Rules:
- `status`: booked, list, sugg, opt, skip.
- `kind` picks the icon: plane, train, car, bed, food, cafe, museum, church, ruins, market, view, spa, farm, activity, walk, cable, castle, wine. Lucide names: plane, train-front, car, bed-double, utensils, coffee, landmark, church, pyramid, tree-pine, mountain-snow, waves, milk, ticket, footprints, cable-car, castle, wine.
- Row order inside a day: by `time`, then file order.
- `go_mode`, `go_dist`, `go_time`: how to reach this row from the previous one. Live Routes API values replace them when available.
- `track` is "both" for every row. The Main / Local split from earlier drafts is dropped for v1.
- `booking` links a row to a `bookings.csv` key.
- Ids are stable: a new row gets the next free id (now r49), and ids never move when rows are reordered.

**Privacy.** The repo is public (GitHub Pages on a free account).
- `bookings.csv` holds seat numbers and other booking details: keep it out of git (`.gitignore`). Each phone loads it once from Settings and keeps it in localStorage.
- Confirmation codes and PINs are not in any file. They stay in Gmail.
- Confirmation links (`doc`) and Gmail links live only in `bookings.csv`. The PDFs sit in a private Drive folder shared with Amit.
- Gmail thread links (`email`) are fine in the public data: they only open for Matan's account.

## 8. Tech

- Static site. Vite + TypeScript, Preact or no framework. One page.
- **Map: Google Maps JavaScript API** with a Map ID (vector map, Advanced Markers). Reason: the routes come from the Routes API, and Google's terms do not allow showing its route results on a non-Google map. Alternative if Matan prefers OpenStreetMap: MapLibre GL with an OSM vector style (credit "© OpenStreetMap contributors", per openstreetmap.org/copyright) and an open routing service instead of the Routes API. Confirm with Matan before building.
- Routes API (computeRoutes) for drives and walks, with `departureTime` set to the planned time where it is in the future. Cache results on the phone for the session.
- Places API (New) for Add stop (P2).
- PWA: manifest + service worker for the app shell and the CSV files. Map tiles need a connection.
- Hosting: GitHub Pages from Matan's repo.
- API key restricted by HTTP referrer and by API, with daily quotas (Appendix A).

## 9. Non-functional

- Mobile first, 375 to 430 px wide, one-hand use.
- Safari iOS and Chrome Android, added to the home screen.
- First load under 3 s on 4G; later loads from cache.
- High contrast, 16 px body text, nothing under 13 px, 44 px touch targets.
- If routes fail, pins, rows and CSV times still show.
- Copy style: plain and short. No em dashes anywhere in the UI text.

## 10. Acceptance criteria (v1)

1. With the provided data, the list shows 7 day sections, 43 rows and 14 drive lines between places; the 5 skipped rows are hidden.
2. On Fri 18 Dec (Europe/Rome) only Day 3 is open and has the "Today" badge. On 5 Dec all days are open.
3. Day 3 draws one route on the roads: Kaiserkrone, Presanella, Cercen, Cles terrace, St. Felix car park, Lana, Merano 2000 valley station, Terme Merano, Trauttmansdorff, Gasthof Falkenstein.
4. Each row shows its go line; the Cles terrace row shows "18 min · 14 km" (or the live value).
5. Tapping a row highlights its pin and draws the hop; on a phone the sheet drops to 25%.
6. Tapping a pin shows the card; "Show in the plan" opens the right day and scrolls to the row.
7. "Day in Google Maps" and drive lines open Google Maps directions.
8. Editing `stops.csv`, pushing and reloading on the phone shows the change.
9. With airplane mode on, the list and the last loaded data still show.
10. `bookings.csv` is not in the git history.

## 11. Milestones

- M1, Mon 7 Dec: repo and GitHub Pages live; map with pins, day sections, rows, go lines and drive lines from the CSV; Google Maps links. Parity with the reference page.
- M2, Wed 9 Dec: routes on the roads, live times, map sync, details drawer, bookings drawer.
- M3, Sat 12 Dec: PWA and offline, tested on both phones.
- P2, only if time allows: checklists, Table, Add stop, Settings extras, My Maps export.
- Trip, 16 to 22 Dec: fixes only.

## 12. Open questions

1. Map: Google Maps (recommended, see 8) or OpenStreetMap?
2. Repo: which GitHub repo and user name? Does one exist yet?
3. Should Amit be able to edit, or view only?

## Appendix A. Google Maps API key setup

1. Go to console.cloud.google.com and create a project, for example `italy-xmas-2026`.
2. Billing: link a billing account (required even for free use). Since March 2025, each Core Services SKU has a free monthly cap instead of the old $200 credit: 10,000 for Essentials SKUs (for example Dynamic Maps and Routes Compute Routes Essentials), 5,000 for Pro, 1,000 for Enterprise. A 2-person trip app stays inside these caps. Add a budget alert at $1.
3. APIs & Services > Library. Enable: **Maps JavaScript API**, **Routes API**, **Places API (New)**. The old Directions API and Places API are "Legacy" and cannot be enabled on new projects since 1 March 2025.
4. APIs & Services > Credentials > Create credentials > API key.
5. Restrict the key:
   - Application restrictions: Websites. Add `https://<github-user>.github.io/*` and `http://localhost:5173/*`.
   - API restrictions: the 3 APIs above only.
6. Optional: Google Maps Platform > Map Management > Create Map ID (JavaScript, Vector). Pick a light grey style.
7. Quotas: for each API, set requests per day to about 1,000.
8. Put the key and Map ID in `src/config.ts` (or a GitHub Actions secret injected at build). A referrer-restricted key in public client code is the normal pattern.

## Appendix B. Repo layout

```
/index.html
/src/main.ts            map, sheet, list
/src/routes.ts          Routes API calls, cache, straight-line fallback
/src/data.ts            CSV load, bookings from localStorage
/src/config.ts          API key, Map ID
/data/places.csv        places in trip order
/data/stops.csv         rows (edit this on desktop)
/data/days.csv          day titles and summaries
/data/legs.csv          drives between places
/data/options.csv       hotel candidates
/data/drive-times.csv   drive checks, reference only
/data/bookings.csv      NOT committed (.gitignore), loaded on the phone
/reference/spots-page.html   the approved static version
/tools/export_my_maps.py     data/*.csv to google-my-maps.csv
/PRD.md
/NOTES.md
```
