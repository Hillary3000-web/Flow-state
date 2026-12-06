# FlowState

Tasks, daily habits and focus sessions in one calm, simple app.

**Live:** https://flow-state-liart.vercel.app

| | |
|---|---|
| **Today** | What's overdue and due next, today's habits and focus time, all on one screen. |
| **Tasks** | Add tasks with a priority and due date; press `Ctrl K` / `⌘K` anywhere to capture one. |
| **Habits** | Check off daily habits, track streaks and see the last 7 days. |
| **Focus** | Timed focus sessions (15–60 min) with daily, weekly and streak totals. |
| **Analytics** | Tasks completed and minutes focused per day over 7, 30 or 90 days. |

Light and dark themes (or follow the system), and a layout that works on phones.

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
├── db/migrations/           # schema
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
├── components/   # ui/ primitives, layout/, tasks/, habits/
├── lib/          # pure helpers
├── pages/        # one file per route
└── stores/       # auth and UI state
```

## Running locally

**Requirements:** Go 1.27+, Node 18+, PostgreSQL 15+.

### API

```bash
cd backend-go
# apply the migrations in order (or: goose -dir db/migrations postgres "$DATABASE_URL" up)
psql "$DATABASE_URL" -f db/migrations/00001_initial_schema.sql
psql "$DATABASE_URL" -f db/migrations/00002_drop_unused_tables_and_system_theme.sql
psql "$DATABASE_URL" -f db/migrations/00003_google_sign_in.sql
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

## Credits

Animated emoji (🔥 🎉) from [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/)
by Google, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

---

Designed and built by Hillary Chukwuma Prince.
