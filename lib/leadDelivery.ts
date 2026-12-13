/*
 * Delivery for the durable lead queue (lib/leadQueue.ts). Each destination is
 * attempted on its own and marked on its own, so a partial success does not
 * re-send to a destination that already took the lead, and the submission id is
 * the idempotency key end to end. Nothing here throws to the caller: a failed
 * attempt is recorded with an error class (never PII) and retried later.
 *
 * The request path awaits a durable enqueue, then processes the lead with
 * after() so the visitor is not held open; the cron processor and the per
 * request drain work the backlog. When no durable backend is configured, the
 * request path delivers directly instead and returns a pending status rather
 * than a visitor facing error.
 *
 * No path aliases in this file: it is importable directly under Node, so the
 * lib it uses is imported by relative path with the .ts extension.
 */

import { mirrorToGenesis } from "./genesis-lead.ts";
import { sendLeadBackupAlert } from "./leadAlert.ts";
import { persistLeadDurably } from "./leadStore.ts";
import {
  resolveLeadQueue,
  type BlobLeadQueue,
  type EnqueueInput,
  type LeadDestinationId,
  type LeadQueue,
  type LeadRecord,
  type QueuedLead,
} from "./leadQueue.ts";

/** Either backend; its methods are awaited so sync sqlite and async Blob both work. */
export type AnyLeadQueue = LeadQueue | BlobLeadQueue;

export type DeliveryResult = { ok: boolean; errorClass: string | null };

const WEBHOOK_TIMEOUT_MS = 4000;
const exampleEmail = /@example\.(com|org|net)$/i;

/** The lead destinations that apply to a payload, before the Teams dead letter. */
export function activeDestinations(
  payload: QueuedLead,
  env: Record<string, string | undefined> = process.env,
): LeadDestinationId[] {
  const active: LeadDestinationId[] = ["genesis"];
  if (payload.webhook && env.GENESIS_ASSESSMENT_WEBHOOK_URL) active.push("assessment");
  return active;
}

export function enqueueInput(
  payload: QueuedLead,
  env: Record<string, string | undefined> = process.env,
): EnqueueInput {
  return { payload, active: activeDestinations(payload, env) };
}

/* ── per destination delivery ─────────────────────────────────────────── */

async function deliverGenesis(payload: QueuedLead, doFetch: typeof fetch): Promise<DeliveryResult> {
  // An obvious test identity is treated as delivered without a real mirror.
  if (exampleEmail.test(payload.email)) return { ok: true, errorClass: null };
  const ok = await mirrorToGenesis(
    {
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      company: payload.company,
      message: payload.details,
      want: payload.want ?? "other",
    },
    payload.source,
    doFetch,
  );
  return { ok, errorClass: ok ? null : "genesis_rejected" };
}

async function deliverAssessment(
  payload: QueuedLead,
  env: Record<string, string | undefined>,
  doFetch: typeof fetch,
): Promise<DeliveryResult> {
  const url = env.GENESIS_ASSESSMENT_WEBHOOK_URL;
  if (!url || !payload.webhook) return { ok: true, errorClass: null };
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.GENESIS_INTAKE_SECRET ? { "X-Genesis-Intake-Secret": env.GENESIS_INTAKE_SECRET } : {}),
      },
      body: JSON.stringify(payload.webhook),
      cache: "no-store",
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("assessment intake failed", response.status);
      return { ok: false, errorClass: `http_${response.status}` };
    }
    return { ok: true, errorClass: null };
  } catch (error) {
    console.error("assessment intake failed");
    return { ok: false, errorClass: error instanceof Error ? error.name : "network" };
  }
}

async function deliverTeams(
  payload: QueuedLead,
  env: Record<string, string | undefined>,
  doFetch: typeof fetch,
): Promise<DeliveryResult> {
  const ok = await sendLeadBackupAlert(
    {
      source: payload.source,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      company: payload.company,
      context: payload.context ?? payload.details.slice(0, 500),
    },
    env.TEAMS_ALERT_WEBHOOK_URL,
    doFetch,
  );
  return { ok, errorClass: ok ? null : "teams_rejected" };
}

export async function deliverDestination(
  payload: QueuedLead,
  destination: LeadDestinationId,
  env: Record<string, string | undefined>,
  doFetch: typeof fetch = fetch,
): Promise<DeliveryResult> {
  switch (destination) {
    case "genesis":
      return deliverGenesis(payload, doFetch);
    case "assessment":
      return deliverAssessment(payload, env, doFetch);
    case "teams":
      return deliverTeams(payload, env, doFetch);
  }
}

/* ── processing a record from the queue ───────────────────────────────── */

export type ProcessOptions = {
  env?: Record<string, string | undefined>;
  doFetch?: typeof fetch;
  now?: () => number;
};

/**
 * Attempts every due, pending destination on a record and marks each result.
 * When a lead destination reaches the dead letter state, the Teams backup is
 * turned on and attempted, and a single dead letter alert is recorded. Safe to
 * call repeatedly: a destination already delivered is skipped.
 */
export async function processRecord(
  queue: AnyLeadQueue,
  record: LeadRecord,
  options: ProcessOptions = {},
): Promise<void> {
  const env = options.env ?? process.env;
  const doFetch = options.doFetch ?? fetch;
  const now = options.now ?? Date.now;
  const payload = record.payload;

  const leadDestinations: LeadDestinationId[] = ["genesis", "assessment"];
  let anyDead = false;

  for (const destination of leadDestinations) {
    const status = record.destinations[destination];
    if (status.state !== "pending" || status.nextAttemptAt > now()) continue;
    const result = await deliverDestination(payload, destination, env, doFetch);
    if (result.ok) {
      await queue.markDelivered(record.id, destination);
    } else {
      const attempt = await queue.markAttempt(record.id, destination, result.errorClass ?? "error", now());
      if (attempt.dead) anyDead = true;
    }
  }

  // Also pick up a destination that was already dead on a previous pass.
  if (!anyDead) {
    anyDead = leadDestinations.some((destination) => record.destinations[destination].state === "dead");
  }

  if (anyDead && env.TEAMS_ALERT_WEBHOOK_URL && !record.deadLetterAlertSent) {
    // Turn the Teams backup on once and send a single dead letter alert.
    const activated = await queue.activate(record.id, "teams", now());
    const teams = await deliverTeams(payload, env, doFetch);
    if (teams.ok) {
      await queue.markDelivered(record.id, "teams");
      await queue.markDeadLetterAlertSent(record.id);
    } else if (activated) {
      await queue.markAttempt(record.id, "teams", teams.errorClass ?? "error", now());
    }
  }
}

/**
 * Drains due records with a time budget, so the cron run and the per request
 * drain both stop well inside the function's limit. Returns how many records
 * were touched.
 */
export async function drainDue(
  queue: AnyLeadQueue,
  options: ProcessOptions & { limit?: number; budgetMs?: number } = {},
): Promise<number> {
  const now = options.now ?? Date.now;
  const limit = options.limit ?? 25;
  const budgetMs = options.budgetMs ?? 8000;
  const start = now();
  const due = await queue.listDue(now(), limit);
  let processed = 0;
  for (const record of due) {
    if (now() - start > budgetMs) break;
    await processRecord(queue, record, options);
    processed += 1;
  }
  return processed;
}

/* ── the no durable backend fallback ──────────────────────────────────── */

/**
 * Direct, inline delivery for when no durable backend is configured: every
 * applicable lead destination is tried, and if all of them fail the Teams
 * backup is tried, plus the optional HTTP sink as an extra durable copy.
 * Returns true if anything captured the lead, so the caller can decide between
 * an acknowledged and a pending response, never a visitor facing error.
 */
export async function directDeliverAll(
  payload: QueuedLead,
  env: Record<string, string | undefined> = process.env,
  doFetch: typeof fetch = fetch,
): Promise<boolean> {
  // The extra HTTP sink copy, if one is configured, runs alongside.
  const sink = persistLeadDurably(
    { id: payload.id, source: payload.source, name: payload.name, email: payload.email, phone: payload.phone, company: payload.company, details: payload.details },
    env.GENESIS_LEAD_STORE_URL,
    doFetch,
  );

  const destinations = activeDestinations(payload, env);
  const results = await Promise.all(
    destinations.map((destination) => deliverDestination(payload, destination, env, doFetch)),
  );
  let captured = results.some((result) => result.ok);

  if (!captured) {
    const teams = await deliverTeams(payload, env, doFetch);
    captured = teams.ok;
  }

  const sunk = await sink;
  return captured || sunk;
}

/* ── the extra HTTP sink copy, alongside a durable enqueue ────────────── */

/** Best effort extra durable copy to the configured HTTP sink; never throws. */
export async function mirrorToHttpSink(
  payload: QueuedLead,
  env: Record<string, string | undefined> = process.env,
  doFetch: typeof fetch = fetch,
): Promise<void> {
  if (!env.GENESIS_LEAD_STORE_URL) return;
  await persistLeadDurably(
    { id: payload.id, source: payload.source, name: payload.name, email: payload.email, phone: payload.phone, company: payload.company, details: payload.details },
    env.GENESIS_LEAD_STORE_URL,
    doFetch,
  ).catch(() => {});
}

/* ── the request path entry point ─────────────────────────────────────── */

export type CaptureOutcome =
  /** Durably queued; the route schedules processing with after(). */
  | { kind: "enqueued"; record: LeadRecord; queue: AnyLeadQueue }
  /** No durable backend, but direct delivery took the lead. */
  | { kind: "captured" }
  /** Nothing took the lead; the route returns 202 pending, never a 5xx. */
  | { kind: "pending" };

/**
 * Captures a validated lead: await a durable enqueue when a backend is
 * configured, and otherwise deliver directly. Never throws and never reports a
 * delivery failure to the visitor; the worst case is a pending outcome the
 * route turns into 202. The route is responsible for scheduling processRecord
 * and the per request drain with after() for the enqueued outcome.
 */
export async function captureLead(
  payload: QueuedLead,
  env: Record<string, string | undefined> = process.env,
  doFetch: typeof fetch = fetch,
): Promise<CaptureOutcome> {
  const resolved = resolveLeadQueue(env);
  if (resolved) {
    try {
      const record = await resolved.queue.enqueue(enqueueInput(payload, env));
      return { kind: "enqueued", record, queue: resolved.queue };
    } catch (error) {
      console.error("lead enqueue failed", error instanceof Error ? error.name : "unknown");
      // Fall through to direct delivery so the lead is not lost.
    }
  } else if (env.NODE_ENV === "production") {
    await warnNoDurableBackendOnce(env, doFetch);
  }

  const captured = await directDeliverAll(payload, env, doFetch);
  return captured ? { kind: "captured" } : { kind: "pending" };
}

/** The after() work for an enqueued lead: the extra sink copy, then delivery. */
export async function finishEnqueued(
  outcome: Extract<CaptureOutcome, { kind: "enqueued" }>,
  env: Record<string, string | undefined> = process.env,
  doFetch: typeof fetch = fetch,
): Promise<void> {
  await mirrorToHttpSink(outcome.record.payload, env, doFetch);
  await processRecord(outcome.queue, outcome.record, { env, doFetch });
  // Opportunistically drain a few other due records on each request.
  await drainDue(outcome.queue, { env, doFetch, limit: 5, budgetMs: 5000 });
}

/* ── one Teams alert per cold start when production has no backend ────── */

let coldStartAlertSent = false;

/**
 * In production, if no durable backend is configured, logs an error and sends
 * at most one Teams alert per cold start, so the gap is loud without spamming.
 * Direct delivery still captures the lead; this only raises the alarm.
 */
export async function warnNoDurableBackendOnce(
  env: Record<string, string | undefined> = process.env,
  doFetch: typeof fetch = fetch,
): Promise<void> {
  console.error("Lead queue has no durable backend configured; falling back to direct delivery");
  if (coldStartAlertSent || !env.TEAMS_ALERT_WEBHOOK_URL) return;
  coldStartAlertSent = true;
  await sendLeadBackupAlert(
    {
      source: "geai.us:ops",
      name: "Lead queue",
      email: "",
      phone: "",
      company: "",
      context:
        "No durable lead backend is configured in production (set BLOB_READ_WRITE_TOKEN). Leads are being delivered directly for now.",
    },
    env.TEAMS_ALERT_WEBHOOK_URL,
    doFetch,
  ).catch(() => {});
}
