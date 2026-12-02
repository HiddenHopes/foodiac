# 🐦 Foodiac — food delivery, pelican-fast

A food delivery platform themed around **Pelly the pelican** (big beak, bigger pouch full of food).
One Expo codebase ships the **Android & iOS apps** and the **web app**, backed by a Node.js API with
**real-time order and rider tracking on a live map**. Every service it uses has a **$0 tier with no credit card**.

| Customer | Live tracking | Address picker | Rider | Restaurant partner |
|---|---|---|---|---|
| Browse, search, cuisines, cart, cash on delivery | Rider marker moves on real roads, route line shrinks, live ETA | Search, GPS, or drag the map under the pin | Online toggle streams GPS, job board, pick-up/deliver flow, hand-off to phone navigation | Kitchen board: accept → preparing → ready, open/close toggle |

## Architecture

```
apps/
  app/   Expo SDK 58 · React Native 0.88 · Expo Router · TanStack Query · Zustand · Socket.IO client
  api/   Node 22+ · Express 5 · Socket.IO · Prisma 7 + PostgreSQL · Zod · JWT
```

```
 ┌───────────── Expo app (Android / iOS / Web) ─────────────┐
 │  REST (TanStack Query)        WebSocket (Socket.IO)      │
 │  MapLibre GL in WebView/iframe ← OpenFreeMap vector tiles│
 └──────────────┬───────────────────────────┬───────────────┘
                │                           │ order:updated · rider:location
        ┌───────▼───────────────────────────▼───────┐
        │  API: auth · catalogue · orders state     │──► PostgreSQL (Prisma)
        │  machine · rider GPS fan-out · autopilot  │
        │  /geo proxy (cache + rate limit) ─────────┼──► OSRM (routes) · Photon (search)
        └───────────────────────────────────────────┘    · Nominatim (reverse geocode)
```

### The free map stack (no API keys anywhere)

| Need | Service | Notes |
|---|---|---|
| Map rendering | **MapLibre GL JS** | Open-source. One map page runs inside `react-native-webview` on phones (works in Expo Go, no Google/Apple SDK keys) and inside an iframe on web. |
| Map tiles | **OpenFreeMap** | Free vector tiles with no key and no usage limits. Change `EXPO_PUBLIC_MAP_STYLE_URL` to switch style. |
| Road routing + ETA | **OSRM** public server | Proxied and cached by the API. Falls back to a straight line plus a heuristic ETA if OSRM is down. |
| Address search | **Photon** (komoot) | Proxied and cached. |
| Reverse geocoding | **Nominatim** | Throttled to 1 request per second per its usage policy, with Photon as fallback. |
| Turn-by-turn for riders | The phone's own maps app | Opened through a deep link. |

All geo calls go through the API (`/geo/*`). That gives you caching and rate limiting, the identifying `User-Agent` that OSM policies require, and a single place to swap in self-hosted OSRM/Photon when you outgrow the public servers.

### Real-time tracking flow
1. A rider goes **online** and the app streams `expo-location` fixes over the socket (`rider:location`).
2. The API finds that rider's active orders and broadcasts each fix to the `order:<id>` room. It writes to the DB at most every 4 s, so a page refresh still shows the latest position.
3. The customer's tracking screen moves the rider marker smoothly, trims the route behind it, and shows the ETA.
4. Status changes (`PLACED → ACCEPTED → PREPARING → READY_FOR_PICKUP → PICKED_UP → DELIVERED`) are validated by a role-aware state machine with optimistic concurrency. They're pushed to the customer, the restaurant, and the rider.

### 🐦 Demo autopilot
With `SIMULATE_DELIVERY=true`, a step nobody acts on gets advanced automatically. If no human rider claims the order within 6 s, **Pelly the bot rider** is dispatched and drives the **real OSRM road route**. You can watch a full delivery alone. Human partners and riders always take precedence. Set it to `false` in production.

## Quick start (local)

Prerequisites: Node 20.19+ and Docker. Or use any Postgres, e.g. `npx prisma dev` / a free Neon database.

```bash
npm run setup                     # install api + app deps
npm run db:up                     # Postgres in Docker (or set DATABASE_URL to Neon/Supabase)
cp apps/api/.env.example apps/api/.env
npm run db:migrate && npm run db:seed
npm run dev:api                   # http://localhost:4000
npm run dev:app                   # Expo: press w for web, scan the QR with Expo Go on your phone
```

On a phone, Expo Go reaches the API automatically using your computer's LAN IP. Keep the phone on the same Wi-Fi, and allow port 4000 through the Windows firewall if needed.

### Demo accounts (password `pelican123`)
| Role | Email |
|---|---|
| Customer | `customer@foodiac.app` |
| Rider | `rider@foodiac.app` |
| Restaurant partner (owns Pelican Pizza Co. & Burger Beak) | `partner@foodiac.app` |

The login screen has one-tap demo buttons. A good demo: open the **customer** on your phone and the **partner** board on a laptop. Place an order, accept it on the board, and watch everything sync live.

## Deploying for $0

| Piece | Free option |
|---|---|
| PostgreSQL | **Neon** free tier (or Supabase) |
| API (HTTP + WebSockets) | **Render** free web service via `render.yaml` (Docker), or Koyeb / Fly.io. Render's free instances sleep after ~15 min idle; the first request then takes ~30-60 s. |
| Web app | `npm run build:web` → deploy `apps/app/dist` to **Cloudflare Pages / Netlify / Vercel**. `public/_redirects` handles SPA routes. |
| Android/iOS builds | **EAS Build** free tier: `npx eas-cli@latest build -p android --profile preview` produces an installable **APK**. |
| Over-the-air updates | **EAS Update** free tier |

Steps:
1. Create a Neon database and copy its connection string.
2. Render → *New Blueprint* → this repo. Set `DATABASE_URL` and `GEO_USER_AGENT` (e.g. `Foodiac/1.0 (+mailto:you@example.com)`). Migrations run on boot. Seed once from your machine: `DATABASE_URL=… npm run db:seed`.
3. Put the API URL into `apps/app/eas.json` (`EXPO_PUBLIC_API_URL`) and into your web host's build env, then build.

## Production notes and next steps
- **Payments**: cash on delivery only, to stay free. Stripe or SSLCommerz can plug into `POST /orders`.
- **Background rider tracking**: foreground GPS works in Expo Go. For screen-off tracking, add `expo-task-manager` + `Location.startLocationUpdatesAsync` in a development build.
- **Push notifications**: Expo Push is free. Register tokens and notify on `order:updated`.
- **Scaling**: the autopilot timers and geo caches are in-memory. With several API instances, add `@socket.io/redis-adapter` and a job queue (BullMQ) on free Upstash Redis.
- **Public OSM servers** are best-effort and meant for light use. At real traffic, self-host OSRM and Photon (both open source) and point `OSRM_URL` / `PHOTON_URL` at them.

## Scripts
| Command | What |
|---|---|
| `npm run typecheck` | TypeScript for api + app |
| `npm run lint` | Expo ESLint |
| `npm --prefix apps/api run db:studio` | Prisma Studio data browser |
| `npx expo-doctor` (in `apps/app`) | Expo dependency health |

Map data © OpenStreetMap contributors · Tiles © OpenFreeMap / OpenMapTiles.
