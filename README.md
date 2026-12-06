<div align="center">

# FlowState

**Tasks, daily habits and focus sessions in one calm, simple app.**

[![CI](https://github.com/Hillary3000-web/Flow-state/actions/workflows/ci.yml/badge.svg)](https://github.com/Hillary3000-web/Flow-state/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live_demo-flow--state--liart.vercel.app-15803d?style=flat-square)](https://flow-state-liart.vercel.app)
![Go](https://img.shields.io/badge/Go-1.27-00ADD8?style=flat-square&logo=go&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

<img src="docs/images/demo.gif" alt="Adding a task with Ctrl K, completing a task, checking off a habit and opening analytics" width="860">

</div>

## Features

| | |
|---|---|
| **Today** | What's overdue and due next, today's habits and focus time, all on one screen. |
| **Tasks** | Add tasks with a priority and due date; press `Ctrl K` / `⌘K` anywhere to capture one. Ticked tasks stay on screen, so a mis-tap is easy to undo. |
| **Habits** | Check off daily habits, track streaks 🔥 and see the last 7 days. |
| **Focus** | Timed focus sessions (15–60 min) with daily, weekly and streak totals. The timer survives page changes and reloads. |
| **Analytics** | Tasks completed and minutes focused per day over 7, 30 or 90 days. |
| **Guided tour** | A short spotlight tour on first sign-in that points at the real controls; replay it from Settings. |
| **Installable** | A Progressive Web App: install it to your phone's home screen or your desktop, and it opens full screen like a native app. |

Sign in with email or Google. Light and dark themes (or follow the system), and a layout that works on phones.

**Install on your phone:** on Android, open the site in Chrome and tap **Install** (or ⋮ → *Install app*);
on iPhone, open it in Safari and tap **Share → Add to Home Screen**.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/today.png" alt="Today: tasks due, habits and focus time"><br><sub><b>Today</b>: everything due, at a glance</sub></td>
    <td width="50%"><img src="docs/images/today-dark.png" alt="Today in dark mode"><br><sub><b>Dark mode</b>, saved to the account</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/habits.png" alt="Habits with streaks and the last 7 days"><br><sub><b>Habits</b>: streaks and the last 7 days</sub></td>
    <td><img src="docs/images/analytics.png" alt="Analytics charts of tasks and focus time"><br><sub><b>Analytics</b>: progress over 7, 30 or 90 days</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/focus.png" alt="A focus session in progress"><br><sub><b>Focus</b>: a session in progress</sub></td>
    <td><img src="docs/images/tour.png" alt="The guided tour highlighting the Add task button"><br><sub><b>Guided tour</b> for new users</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/mobile.png" alt="FlowState on a phone" width="280"><br>
  <sub>On a phone</sub>
</p>

## Architecture

```
React SPA (Vercel) ──HTTPS + JWT──► Go API (Render) ──► PostgreSQL (Supabase)
```

| Part | Stack |
|---|---|
| `frontend/` | React 19, Vite 7, Tailwind CSS 4, TanStack Query, Zustand, Recharts |
| `backend-go/` | Go, Gin, pgx, sqlc, JWT auth; clean-architecture layers |

### Backend layout

```
backend-go/
├── cmd/api/main.go          # config, wiring, routes
├── db/migrations/           # schema (goose)
├── db/queries/              # SQL; sqlc generates internal/repository/db
└── internal/
    ├── domain/              # entities and repository interfaces
    ├── usecase/             # business logic (+ tests)
    ├── repository/          # persistence on top of the sqlc code
    └── controller/          # HTTP handlers and middleware (+ tests)
```

### Frontend layout

```
frontend/src/
├── api/          # axios client, endpoint functions, React Query hooks
├── components/   # ui/ primitives, layout/, tasks/, habits/, auth/
├── hooks/        # shared React hooks
├── lib/          # pure helpers (+ tests)
├── pages/        # one file per route
└── stores/       # auth, UI and focus-timer state
```

## Engineering highlights

- **Timezone-correct days.** The browser sends its IANA timezone with every request, and the API groups
  completions and focus time by the user's own calendar (`AT TIME ZONE` in SQL), so "today", streaks
  and daily charts match where the user is, not the server.
- **Type-safe data layer.** SQL lives in `db/queries/` and [sqlc](https://sqlc.dev) generates the Go
  code, behind repository interfaces that keep business logic testable with mocks.
- **Token refresh without stampedes.** When several requests fail with an expired access token at once,
  the client makes one shared refresh call and retries them all.
- **Google sign-in done safely.** ID tokens are verified on the server. A Google account is linked to an
  existing account only when Google vouches for the email, and afterwards by its stable account ID.
- **Works with Supabase's transaction pooler.** The API uses pgx's simple protocol, which the pooler
  requires, and sends JSON columns as text so Postgres accepts them.
- **Continuous integration.** Every change is formatted, vetted, tested, built and audited in CI, and
  the database migrations are applied, rolled back and re-applied against a real PostgreSQL, so a
  broken migration is caught before it reaches production.
- **Fails loudly when misconfigured.** `GET /health` reports an unreachable database or a schema that
  missed a migration; release mode refuses to start without a strong `JWT_SECRET`.
- **Made for a free-tier host.** The UI tells people when the server is waking up instead of looking
  broken, and heavier pieces (charts, animations, the tour) load only when they're needed.
- **Installable, and updates without interrupting.** A service worker caches the app itself (never API
  data), so it opens instantly, even offline. A new version is applied the next time the app goes to
  the background, so an update never reloads the page under someone's fingers.

## Running locally

**Requirements:** Go 1.27+, Node 20.19+ (or 22.12+), PostgreSQL 15+.

### API

```bash
cd backend-go
# create the schema (goose runs each migration's "Up" section)
go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "$DATABASE_URL" up
go run ./cmd/api            # http://localhost:8080 (or ./start-api.ps1 on Windows)
```

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/flowstate?sslmode=disable` | |
| `JWT_SECRET` | dev-only fallback | **Required** (≥ 32 chars) when `GIN_MODE=release` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,…` | Comma-separated |
| `GOOGLE_CLIENT_ID` | unset | OAuth client ID; enables `POST /auth/google` (503 when unset) |
| `PORT` | `8080` | |

After changing anything in `db/queries/`, regenerate the data layer with `sqlc generate`.

### Web app

```bash
cd frontend
npm ci
npm run dev                 # http://localhost:5173
```

`VITE_API_URL` points the app at the API (default `http://localhost:8080`).
`VITE_GOOGLE_CLIENT_ID` (in `frontend/.env.local`) shows the "Sign in with Google" button; leave it
empty to hide it.

### Sign in with Google

1. In Google Cloud Console → APIs & Services → Credentials, open your **OAuth 2.0 Client ID**
   (type: Web application).
2. Under **Authorized JavaScript origins** add `http://localhost:5173` and
   `https://flow-state-liart.vercel.app`. No redirect URIs are needed (ID-token flow).
3. Use the same client ID for `VITE_GOOGLE_CLIENT_ID` (web) and `GOOGLE_CLIENT_ID` (API).

Google accounts are linked to existing accounts by **verified** email, and afterwards by
Google's stable account ID. Accounts created with Google have no password.

### Checks

```bash
cd backend-go && go vet ./... && go test ./...
cd frontend   && npm run lint && npm test && npm run build
```

[GitHub Actions](.github/workflows/ci.yml) runs these on every pull request and every push to `main`,
in three parallel jobs:

| Job | What it checks |
|---|---|
| **API (Go)** | `gofmt`, `go vet`, tests with the race detector, build |
| **Web app (React)** | lint, tests, production build, and `npm audit` of production dependencies |
| **Database migrations** | against a real PostgreSQL: every migration applies, rolls back completely, and applies again |

### README screenshots

The screenshots and GIF above are generated, not hand-made: [`docs/readme-media`](docs/readme-media)
seeds a demo account with 90 days of history in a local database and captures every image with
Playwright. Re-run it after UI changes.

## API

All routes are under `/api/v1` and return `{ "success": bool, "data": …, "error": "…" }`.
Everything except register, login and refresh requires `Authorization: Bearer <access token>`
(refresh tokens are only accepted by `/auth/refresh`). Clients send their IANA timezone in
`X-Timezone` (e.g. `Africa/Lagos`) so "today", streaks and per-day totals follow the user's
calendar; it defaults to UTC. `GET /health` returns 503 when the database is unreachable.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `POST /auth/login` · `POST /auth/google` · `POST /auth/refresh` · `GET/PATCH /auth/me` · `POST /auth/change-password` |
| Tasks | `GET/POST /tasks` (`limit` ≤ 200, `offset`) · `GET/PATCH/DELETE /tasks/:id` · `POST /tasks/:id/complete` · `POST /tasks/quick-capture` · `PATCH /tasks/reorder` |
| Habits | `GET/POST /habits` · `DELETE /habits/:id` · `POST /habits/:id/checkin` (toggles today) · `GET /habits/:id/streaks` · `GET /habits/progress` |
| Focus | `GET/POST /focus/sessions` · `GET/PATCH /focus/sessions/:id` · `GET /focus/stats` |
| Analytics | `GET /analytics/overview` · `GET /analytics/trends?days=N` (max 365) |

## Deployment

- **API → Render:** build `go build -o api ./cmd/api`, start `./api`. Set `GIN_MODE=release`, `JWT_SECRET`, `DATABASE_URL` (Supabase transaction pooler), `CORS_ALLOWED_ORIGINS` and `GOOGLE_CLIENT_ID`.
- **Web → Vercel:** root `frontend/`, build `npm run build`, output `dist/`, env `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID`.
- **Database migrations:** run the goose command above against the production `DATABASE_URL` before deploying an API that needs a new migration.

## Credits

Animated emoji (🔥 🎉) from [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/)
by Google, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Guided tour built with [driver.js](https://driverjs.com).

---

Designed and built by Hillary Chukwuma Prince.
