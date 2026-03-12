# Problem Statement Preference Submission Backend

Production-oriented Node.js backend using Supabase PostgreSQL.

## Features

- `POST /submit-preferences` with strict validation and duplicate prevention.
- `GET /submissions` for all records.
- `GET /submission/:teamId` for one team record.
- Concurrency-safe duplicate protection via DB-level unique key on `team_id`.
- DB-level `CHECK` constraint to guarantee all 3 preferences are different.
- Automatic timestamp via `created_at DEFAULT NOW()`.
- PostgreSQL connection pooling (`pg.Pool`) for high submission volume.

## API Contract

### POST `/submit-preferences`

Request body:

```json
{
  "team_id": "TEAM-101",
  "submitted_by": "Alice",
  "first_preference": "PS-5",
  "second_preference": "PS-1",
  "third_preference": "PS-9"
}
```

Validation rules:

- All fields mandatory.
- All three preferences must be different.
- One submission per `team_id`.

Responses:

- `201` Created: successful submission.
- `400` Bad Request: missing/incomplete fields or repeated preferences.
- `409` Conflict: duplicate `team_id`.

### GET `/submissions`

- Returns all submissions, newest first.

### GET `/submission/:teamId`

- Returns one team submission.
- `404` if not found.

## Supabase Setup

1. Open Supabase SQL editor.
2. Run `sql/schema.sql`.
3. Copy your Supabase Postgres pooler connection string.
4. Create `.env` from `.env.example` and set `DATABASE_URL`.

Use the **Supabase Transaction Pooler** URI (`port 6543`) for high-concurrency traffic.

## Run

```bash
npm install
npm run dev
```

Server default: `http://localhost:4000`

Health endpoint: `GET /health`

## Performance Notes (1000+ submissions/min)

- Connection pooling enabled (`pg.Pool`) with configurable pool size.
- Single-statement insert + returning minimizes round-trips.
- Unique key on `team_id` eliminates race-condition duplicates under concurrent requests.
- Lightweight validation before DB call for fast rejection of bad payloads.
- Indexing on `team_id` and `created_at` for fast lookups and listing.

## Deploy (Cloud)

### Option A: Render

This repo now includes `render.yaml` for one-click infrastructure setup.

1. Push code to GitHub.
2. In Render, create a new Blueprint from the repo.
3. Set `DATABASE_URL` in Render environment variables.
4. Deploy and verify `GET /health`.

Notes:

- `render.yaml` uses `region: singapore` as a low-latency APAC default.
- Keep app region close to your Supabase region.

### Option B: Railway

1. Create a new Railway service from this `backend` directory.
2. Set `DATABASE_URL` env variable.
3. Start command: `npm start`.
4. Verify `GET /health`.

`Procfile` is included for platforms that support process-based startup.

## PM2 (Multi-core)

For VM/VPS deployments, run cluster mode:

```bash
npm install -g pm2
npm run prod
```

Useful commands:

```bash
npm run logs
npm run stop
pm2 list
```

## Latency Reduction Checklist

- Deploy app in the same or nearest region to Supabase.
- Use Supabase Transaction Pooler URI (`pooler.supabase.com:6543`).
- Keep `DB_MAX_POOL_SIZE` conservative (start at `10`, then tune).
- Avoid duplicate retry storms from clients; only retry idempotent failures.
- Monitor p95/p99 latency after deployment and tune connection count accordingly.
