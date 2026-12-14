# 🚗 Hitch a Hike

**Free peer-to-peer lifts between Rolleston, Canterbury and Christchurch.**

Hitch a Hike connects people who already drive the same way. A driver publishes a
route. A rider asks for a seat along that route. Nobody pays a fare. A small fuel
contribution is optional and stays between the two people.

> Status: working prototype. It runs, it reads and writes real data, but it is not
> ready for public launch. See [Before a public launch](#-before-a-public-launch).

![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=fff)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38bdf8?logo=tailwindcss&logoColor=000)
![Supabase](https://img.shields.io/badge/Supabase-auth%20%2B%20database-3ecf8e?logo=supabase&logoColor=000)
![Leaflet](https://img.shields.io/badge/Leaflet-OpenStreetMap-199900?logo=leaflet&logoColor=fff)

---

## ✨ What the app does

| Tab | What you can do |
| --- | --- |
| **Map** | See drivers near you, filter by gender and age, open a driver card, ask for a lift. Plan a route from your location to a destination and see the road route in blue. |
| **Drive** | Register a vehicle (plate, model, seats). Publish the route you are driving. Start driving, see turn-by-turn steps and an ETA, then go offline. |
| **Requests** | As a driver: accept or decline requests, drop riders off. As a rider: see your requests and cancel them. After a drop-off you can rate the driver and see a suggested fuel contribution. |
| **Trips** | Your trip history. An admin can export all trips as JSON. |
| **Safety** | Emergency button that calls 111, safety tips, and the draft terms. |

Other behaviour:

- Sign up and log in with email and password (Supabase Auth).
- 18+ check from the date of birth. The date itself is not stored, only the age.
- Optional ID photo for riders, and licence, vehicle photo and selfie for drivers.
  Files go to a **private** Supabase Storage bucket named `verification`.
- Live updates through Supabase Realtime, plus a refresh every 12 seconds.
- The map uses Leaflet with OpenStreetMap tiles and OSRM for driving routes.

---

## 🧰 What you need

- **Node.js 20.19+ or 22.12+** (needed by Vite 7). Check with `node -v`.
- **npm** (comes with Node).
- **A Supabase project** (free plan is enough). The app has no backend of its own.

---

## 🚀 Run it on your computer

### 1. Install the packages

```bash
npm install
```

### 2. Create your Supabase project

1. Go to <https://supabase.com/dashboard> and create a project (or open one you
   already have).
2. Open **SQL Editor**, then paste and run the two files in order:
   1. `supabase/migrations/20261117024617_hitch_a_hike_schema.sql`
   2. `supabase/migrations/20261117024637_verification_storage_policies.sql`

   The first file creates the tables `profiles`, `drivers`, `offers`, `requests`,
   `trips`, `ratings`, turns on row level security and creates the private
   `verification` storage bucket. The second file adds the storage rules.
3. In **Authentication → Providers**, keep **Email** on. For quick local testing
   you can turn off "Confirm email", so you can log in right after sign up.

### 3. Add your keys

The app reads two variables. Copy the example file:

```bash
cp .env.example .env
```

Then open `.env` and fill in the two values. You find both in your Supabase
project under **Settings → API**:

| Variable | Where to get it |
| --- | --- |
| `VITE_SUPABASE_URL` | "Project URL", looks like `https://abcd1234.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | The **anon** / **publishable** key |

⚠️ **Never put the `service_role` key in this file.** It ignores all database
rules. It belongs on a server only. `.env` is in `.gitignore`, so it is never
committed.

### 4. Start the app

```bash
npm run dev
```

Open the address Vite prints, usually <http://localhost:5173>.

If the page loads but no drivers appear, the keys are missing or wrong. Open the
browser console: the app prints a warning when `VITE_SUPABASE_URL` or
`VITE_SUPABASE_ANON_KEY` is empty.

### 5. Try it with two accounts

1. Sign up as **driver A** in one browser window, register a vehicle and publish
   a route (for example Rolleston → Christchurch Centre).
2. Sign up as **rider B** in a private window. Open **Map**, pick driver A and
   request a seat.
3. Back in window A, open **Requests** and accept. Then **Drive → Start driving**
   and **Drop off**. The trip is saved in **Trips**.

---

## 📜 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload. |
| `npm run build` | Build the production files into `dist/`. |
| `npm run preview` | Serve the built files locally. |
| `npm run typecheck` | Run TypeScript only, no output. |
| `npm run lint` | Run ESLint. |

To publish the built app, upload the `dist/` folder to any static host (Netlify,
Vercel, Cloudflare Pages, GitHub Pages). Add the same two `VITE_…` variables in
that host's build settings.

---

## 🗺️ How the places and routes work

The app does not use GPS for the route graph. It uses a fixed network of ten
places around Rolleston and Christchurch. They live in `src/lib/graph.ts`:

| Code | Place | Code | Place |
| --- | --- | --- | --- |
| `RO` | Rolleston | `WI` | Wigram |
| `LI` | Lincoln | `HA` | Halswell |
| `PR` | Prebbleton | `AD` | Addington |
| `TE` | Templeton | `CB` | Christchurch Centre |
| `HO` | Hornby | `AP` | Airport |

- A route is a list of these codes, for example `['RO', 'TE', 'HO', 'WI', 'AD', 'CB']`.
- Shortest paths come from a small Dijkstra search over the edges in `EDGES`.
- Distances use the haversine formula with a 1.25 road factor.
- The real road line and turn-by-turn text come from the public OSRM server
  (`router.project-osrm.org`). If that service does not answer, the map falls back
  to straight lines between the places.
- "Use my location" asks the browser for your position. The position stays in the
  page and is not saved to the database.

To serve another area, change `NODES` and `EDGES` in `src/lib/graph.ts`. Nothing
else hard-codes the place names.

---

## 📁 Project structure

```text
index.html                 page shell and meta tags
public/favicon.svg         app icon
src/
  main.tsx                 React entry point
  App.tsx                  header, tabs and routing between tabs
  index.css                Tailwind layers, Leaflet and marker styles
  types.ts                 data types shared with the database tables
  components/
    Button.tsx  Card.tsx  Field.tsx    small UI pieces (input, select, tag)
    MapView.tsx                        Leaflet map, driver markers, route lines
  hooks/
    useAppData.ts          session, load all tables, live refresh
    useToast.ts            short pop-up messages
  lib/
    supabase.ts            Supabase client from the env variables
    graph.ts               places, edges, shortest path, distances
    routing.ts             OSRM road route cache and turn text
  views/
    AuthView.tsx           sign up, log in, finish profile
    MapTab.tsx             driver list, filters, route planner
    DriveTab.tsx           vehicle sign up, publish route, driving screen
    RequestsTab.tsx        accept, decline, drop off, rate
    TripsTab.tsx           trip history and JSON export
    SafetyTab.tsx          emergency call, tips, draft terms
supabase/migrations/       SQL you run once in the Supabase SQL editor
.env.example               copy to .env and add your keys
```

---

## 🗄️ Data model

| Table | Holds |
| --- | --- |
| `profiles` | Name, age, gender, ID status, admin flag. One row per user. |
| `drivers` | Vehicle, plate, seats, social link, rating total and count. |
| `offers` | A published route (`path`), current position (`idx`), status, seats taken. |
| `requests` | A rider asking for a seat on an offer, with pick-up and drop-off. |
| `trips` | One finished ride, kept for safety and history. |
| `ratings` | One to five stars from a rider to a driver. |

All tables use row level security. A user can only change their own rows, and a
trip can be read only by the driver, the rider or an admin. The SQL comments in
the migration files describe every rule.

---

## ⚠️ Before a public launch

This is a prototype built in one session. Treat it as a demo, not a product.

- **Security:** a driver can still mark their own `id_status`, and a user can
  change their own `is_admin` through the API. Add a server-side check or a
  database trigger before real users join.
- **Seat booking:** two riders can accept at the same moment and overfill a car.
  A database function that reserves a seat atomically fixes this.
- **Money:** the fuel suggestion is only text. The app never takes a payment.
- **Terms:** the text in the Safety tab is a draft and needs a lawyer.
- **Privacy:** trip records are kept for safety. Decide a retention period and a
  way to delete data when a user asks.
- **Map limits:** the free OSRM and OpenStreetMap services have usage limits and
  no guarantee. Use your own routing server or a paid provider for real traffic.
- **No tests yet.** The code passes `npm run typecheck` and `npm run build`, but
  it has no automated tests.

---

## 🩺 Troubleshooting

| Problem | Fix |
| --- | --- |
| `Missing script: dev` | Run the commands inside this folder, not the parent folder. |
| Blank page, console warning about Supabase | Create `.env` from `.env.example` and restart `npm run dev`. Vite reads env files only at start. |
| `Invalid API key` on sign up | You copied the wrong key. Use the anon / publishable key, not the service role key. |
| Login works, no data | The SQL migration was not run, or row level security blocked the read. Run both migration files. |
| Map is grey | The browser blocked `tile.openstreetmap.org`, or you are offline. |
| Blue route never appears | The public OSRM server did not answer. Press "Show blue route" again after a few seconds. |
| `EBADENGINE` while installing | Your Node version is too old for Vite 7. Install Node 20.19+ or 22.12+. |

---

Built for the Rolleston–Christchurch community. Open an issue if you find a bug.
