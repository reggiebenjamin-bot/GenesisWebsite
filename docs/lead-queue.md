# Durable lead queue

Public lead submissions (the consultation form and the free business check) are
captured into a durable, retrying queue before the visitor is acknowledged, so
a submission is never lost when a downstream lead destination is briefly down.
The visitor is never shown a delivery error: the worst case is a pending
acknowledgement that the client keeps retrying.

## How it works

1. The route validates the submission, then **awaits** a durable `enqueue`
   (idempotent on the submission id).
2. It acknowledges the visitor, and processes that lead with `after()` from
   `next/server` (Vercel keeps the function alive via `waitUntil`). Each request
   also opportunistically drains a few other due records.
3. A Vercel Cron (`GET /api/leads/process`) drains anything still due as a
   backstop. Delivery to each destination uses the submission id as the
   `Idempotency-Key`, so retries cannot double create.

Destinations are tracked per lead: the Genesis intake at `GENESIS_LEAD_URL`, the
assessment intake webhook (when configured), and a Teams alert. A destination
that keeps failing reaches a dead-letter state after a bounded number of
attempts (exponential backoff with jitter), which fires a single Teams alert.

## Backends

- **Vercel Blob** (production): used when `BLOB_READ_WRITE_TOKEN` is set. One
  JSON object per lead under `lead-queue/<id>.json`, written with
  `allowOverwrite` and no random suffix, so the id makes it idempotent.
- **node:sqlite file** (local, dev, self-hosted): used when
  `GENESIS_LEAD_QUEUE_PATH` is set. Same pattern as `lib/workspaceStore.ts`.
- **HTTP sink** (optional extra copy): `GENESIS_LEAD_STORE_URL` still receives a
  best-effort copy of each lead alongside the durable backend.

If no durable backend is configured in production, the route logs an error and
sends at most one Teams alert per cold start, and still captures the lead via
direct delivery attempts.

## Monitoring

`GET /api/leads/health` (same bearer auth) returns the configured backend, the
pending count, the oldest pending age, and the dead-letter count.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Enables the Vercel Blob backend (production). |
| `GENESIS_LEAD_QUEUE_PATH` | Path to the node:sqlite queue file (local/dev/self-hosted). |
| `CRON_SECRET` | Bearer token required by `/api/leads/process` and `/api/leads/health`. |
| `GENESIS_LEAD_STORE_URL` | Optional HTTP sink for an extra durable copy. |
| `GENESIS_LEAD_URL` | The Genesis intake the lead mirror posts to. |
| `GENESIS_ASSESSMENT_WEBHOOK_URL` | The dedicated assessment intake, if configured. |
| `GENESIS_INTAKE_SECRET` | Shared secret header sent to the assessment intake. |
| `TEAMS_ALERT_WEBHOOK_URL` | Teams channel for backup and dead-letter alerts. |

## Cron schedule

`vercel.json` runs `/api/leads/process` once daily (`0 12 * * *`) so the deploy
works on any Vercel plan (the Hobby plan allows daily crons only). Faster
retries already come from `after()` and the per-request drain, so the daily run
is only a backstop. On a Pro plan, raise it for a tighter backstop, e.g. every
10 minutes:

```json
{ "crons": [{ "path": "/api/leads/process", "schedule": "*/10 * * * *" }] }
```
