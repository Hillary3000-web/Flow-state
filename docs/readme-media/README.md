# README media

`capture.mjs` creates the screenshots and GIF in [`docs/images`](../images) that the main README
shows. It seeds a demo account ("Alex Morgan") with 90 days of tasks, habits and focus sessions in a
**local** database, then drives the app in a headless browser with [Playwright](https://playwright.dev).

It deletes and recreates the demo account every run, and refuses to run against anything but
`localhost`. Never point it at production.

## Run it

You need Docker, Go and Node. From the repository root:

```bash
# 1. A throwaway Postgres on port 5433, with the schema
docker run -d --name flowstate-demo-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=flowstate \
  -p 127.0.0.1:5433:5432 postgres:16-alpine
cd backend-go
go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations \
  postgres "postgres://postgres:postgres@127.0.0.1:5433/flowstate?sslmode=disable" up

# 2. The API (terminal 1) and the web app (terminal 2)
DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5433/flowstate?sslmode=disable" go run ./cmd/api
cd frontend && npm run dev

# 3. Capture (terminal 3)
cd docs/readme-media
npm install
npx playwright install chromium   # first time only
npm run capture
```

When you're done: `docker rm -f flowstate-demo-db`.

`WEB_URL`, `API_URL` and `DB_CONTAINER` override the defaults (`http://localhost:5173`,
`http://localhost:8080`, `flowstate-demo-db`).
