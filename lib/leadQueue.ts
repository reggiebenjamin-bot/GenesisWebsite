/*
 * A durable, retrying queue for a validated public lead. It outlives a single
 * serverless invocation so a submission is never lost when a downstream lead
 * destination is briefly down, and it works on Vercel production (serverless,
 * a read only filesystem except /tmp, no long lived worker) through a Vercel
 * Blob backend, and on local, dev or self hosted hosts through a node:sqlite
 * file.
 *
 * This file holds only data, storage and backoff. The actual delivery to each
 * destination lives in lib/leadDelivery.ts, which the request path and the
 * cron processor wire in. That keeps this file free of Next and of network
 * calls, so node --test can import it directly.
 *
 * No path aliases in this file: the tests import it directly under Node.
 */

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** The destinations a lead can be delivered to, each tracked on its own. */
export type LeadDestinationId = "genesis" | "assessment" | "teams";

export const LEAD_DESTINATIONS: readonly LeadDestinationId[] = ["genesis", "assessment", "teams"];

/** Where a single destination stands for a record. */
export type DeliveryState = "pending" | "delivered" | "skipped" | "dead";

export type DestinationStatus = {
  state: DeliveryState;
  /** How many delivery attempts have been made for this destination. */
  attempts: number;
  /** Epoch ms the next attempt may run; 0 means "as soon as due". */
  nextAttemptAt: number;
  /** The class of the last error (never the PII behind it), for the logs. */
  lastErrorClass: string | null;
};

/**
 * The full lead payload, enough for every destination to deliver it without
 * reaching back for anything. Only known fields, so a honeypot never rides
 * along.
 */
export type QueuedLead = {
  id: string;
  /** The Genesis source tag, e.g. "geai.us:check". */
  source: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  /** The complete submission as readable lines, not just contact details. */
  details: string;
  want?: "borrow" | "buy" | "sell" | "other";
  /** A short context line for the Teams card. */
  context?: string;
  /** The assessment intake fields, present only for assessment leads. */
  webhook?: Record<string, string>;
};

export type LeadRecord = {
  id: string;
  source: string;
  payload: QueuedLead;
  destinations: Record<LeadDestinationId, DestinationStatus>;
  /** Set once a dead letter Teams alert has fired, so it fires at most once. */
  deadLetterAlertSent: boolean;
  createdAt: number;
  updatedAt: number;
};

export type QueueStats = {
  backend: string;
  /** Records with at least one destination still pending. */
  pending: number;
  /** Age in ms of the oldest still pending record, or 0 when none. */
  oldestPendingAgeMs: number;
  /** Records with at least one destination in the dead letter state. */
  deadLetters: number;
};

export type EnqueueInput = {
  payload: QueuedLead;
  /** The destinations that apply to this lead; all others are skipped. */
  active: readonly LeadDestinationId[];
};

export interface LeadQueue {
  readonly backend: string;
  /** Idempotent on the submission id: a second enqueue returns the first record. */
  enqueue(input: EnqueueInput): LeadRecord;
  get(id: string): LeadRecord | null;
  /** Records with a pending destination due at or before `now`, oldest first. */
  listDue(now: number, limit: number): LeadRecord[];
  markDelivered(id: string, destination: LeadDestinationId): void;
  /** Records a failed attempt, applying backoff and the dead letter rule. */
  markAttempt(
    id: string,
    destination: LeadDestinationId,
    errorClass: string,
    now?: number,
    rand?: () => number,
  ): { dead: boolean };
  /** Turns a skipped destination (the Teams backup) on. Returns true if it changed. */
  activate(id: string, destination: LeadDestinationId, now?: number): boolean;
  markDeadLetterAlertSent(id: string): void;
  stats(now?: number): QueueStats;
  close(): void;
}

/* ── backoff ──────────────────────────────────────────────────────────── */

export const MAX_ATTEMPTS = 6;
const BASE_DELAY_MS = 60_000;
const MAX_DELAY_MS = 6 * 60 * 60 * 1000;

/** Exponential backoff with up to 20 percent jitter, bounded by MAX_DELAY_MS. */
export function backoffDelayMs(attempts: number, rand: () => number = Math.random): number {
  const safe = Math.max(1, attempts);
  const base = Math.min(BASE_DELAY_MS * 2 ** (safe - 1), MAX_DELAY_MS);
  return Math.round(base + base * 0.2 * rand());
}

/* ── pure record helpers, shared by every backend ────────────────────── */

function freshStatus(active: boolean, now: number): DestinationStatus {
  return {
    state: active ? "pending" : "skipped",
    attempts: 0,
    nextAttemptAt: active ? now : 0,
    lastErrorClass: null,
  };
}

export function newLeadRecord(input: EnqueueInput, now: number): LeadRecord {
  const active = new Set(input.active);
  const destinations = {} as Record<LeadDestinationId, DestinationStatus>;
  for (const id of LEAD_DESTINATIONS) destinations[id] = freshStatus(active.has(id), now);
  return {
    id: input.payload.id,
    source: input.payload.source,
    payload: input.payload,
    destinations,
    deadLetterAlertSent: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function recordHasPending(record: LeadRecord): boolean {
  return LEAD_DESTINATIONS.some((id) => record.destinations[id].state === "pending");
}

export function recordHasDead(record: LeadRecord): boolean {
  return LEAD_DESTINATIONS.some((id) => record.destinations[id].state === "dead");
}

/** The soonest a pending destination is due, or Infinity when none are pending. */
export function recordMinNextAttempt(record: LeadRecord): number {
  let min = Infinity;
  for (const id of LEAD_DESTINATIONS) {
    const status = record.destinations[id];
    if (status.state === "pending") min = Math.min(min, status.nextAttemptAt);
  }
  return min;
}

function applyDelivered(record: LeadRecord, destination: LeadDestinationId, now: number): void {
  const status = record.destinations[destination];
  status.state = "delivered";
  status.lastErrorClass = null;
  record.updatedAt = now;
}

function applyAttempt(
  record: LeadRecord,
  destination: LeadDestinationId,
  errorClass: string,
  now: number,
  rand: () => number,
): { dead: boolean } {
  const status = record.destinations[destination];
  status.attempts += 1;
  status.lastErrorClass = errorClass;
  if (status.attempts >= MAX_ATTEMPTS) {
    status.state = "dead";
    status.nextAttemptAt = 0;
  } else {
    status.state = "pending";
    status.nextAttemptAt = now + backoffDelayMs(status.attempts, rand);
  }
  record.updatedAt = now;
  return { dead: status.state === "dead" };
}

function applyActivate(record: LeadRecord, destination: LeadDestinationId, now: number): boolean {
  const status = record.destinations[destination];
  if (status.state !== "skipped") return false;
  status.state = "pending";
  status.attempts = 0;
  status.nextAttemptAt = now;
  record.updatedAt = now;
  return true;
}

/* ── node:sqlite backend (local, dev, self hosted) ───────────────────── */

const schema = `
CREATE TABLE IF NOT EXISTS lead_queue (
  id TEXT PRIMARY KEY,
  record TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  has_pending INTEGER NOT NULL,
  has_dead INTEGER NOT NULL,
  min_next_attempt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS lead_queue_due ON lead_queue (has_pending, min_next_attempt);
`;

function derivedColumns(record: LeadRecord): {
  hasPending: number;
  hasDead: number;
  minNextAttempt: number;
} {
  const min = recordMinNextAttempt(record);
  return {
    hasPending: recordHasPending(record) ? 1 : 0,
    hasDead: recordHasDead(record) ? 1 : 0,
    minNextAttempt: Number.isFinite(min) ? min : Number.MAX_SAFE_INTEGER,
  };
}

export function sqliteLeadQueuePath(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const value = env.GENESIS_LEAD_QUEUE_PATH?.trim() ?? "";
  if (!value || value === ":memory:") return null;
  return value;
}

export function openSqliteLeadQueue(path: string, now: () => number = Date.now): LeadQueue {
  if (!path || path === ":memory:") throw new Error("Lead queue requires a file path");
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 3000;");
  db.exec(schema);

  const insert = db.prepare(
    `INSERT OR IGNORE INTO lead_queue
       (id, record, created_at, updated_at, has_pending, has_dead, min_next_attempt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const read = db.prepare("SELECT record FROM lead_queue WHERE id = ?");
  const update = db.prepare(
    `UPDATE lead_queue
        SET record = ?, updated_at = ?, has_pending = ?, has_dead = ?, min_next_attempt = ?
      WHERE id = ?`,
  );
  const due = db.prepare(
    `SELECT record FROM lead_queue
      WHERE has_pending = 1 AND min_next_attempt <= ?
      ORDER BY created_at ASC
      LIMIT ?`,
  );
  const pendingStats = db.prepare(
    "SELECT COUNT(*) AS n, MIN(created_at) AS oldest FROM lead_queue WHERE has_pending = 1",
  );
  const deadStats = db.prepare("SELECT COUNT(*) AS n FROM lead_queue WHERE has_dead = 1");

  const load = (id: string): LeadRecord | null => {
    const row = read.get(id) as { record?: string } | undefined;
    return row?.record ? (JSON.parse(row.record) as LeadRecord) : null;
  };
  const save = (record: LeadRecord): void => {
    const derived = derivedColumns(record);
    update.run(
      JSON.stringify(record),
      record.updatedAt,
      derived.hasPending,
      derived.hasDead,
      derived.minNextAttempt,
      record.id,
    );
  };

  return {
    backend: "sqlite",
    enqueue(input) {
      const existing = load(input.payload.id);
      if (existing) return existing;
      const record = newLeadRecord(input, now());
      const derived = derivedColumns(record);
      insert.run(
        record.id,
        JSON.stringify(record),
        record.createdAt,
        record.updatedAt,
        derived.hasPending,
        derived.hasDead,
        derived.minNextAttempt,
      );
      // A concurrent writer may have won the insert; return whatever is stored.
      return load(record.id) ?? record;
    },
    get: load,
    listDue(nowMs, limit) {
      const rows = due.all(nowMs, Math.max(1, limit)) as { record: string }[];
      return rows.map((row) => JSON.parse(row.record) as LeadRecord);
    },
    markDelivered(id, destination) {
      const record = load(id);
      if (!record) return;
      applyDelivered(record, destination, now());
      save(record);
    },
    markAttempt(id, destination, errorClass, at = now(), rand = Math.random) {
      const record = load(id);
      if (!record) return { dead: false };
      const result = applyAttempt(record, destination, errorClass, at, rand);
      save(record);
      return result;
    },
    activate(id, destination, at = now()) {
      const record = load(id);
      if (!record) return false;
      const changed = applyActivate(record, destination, at);
      if (changed) save(record);
      return changed;
    },
    markDeadLetterAlertSent(id) {
      const record = load(id);
      if (!record || record.deadLetterAlertSent) return;
      record.deadLetterAlertSent = true;
      record.updatedAt = now();
      save(record);
    },
    stats(at = now()) {
      const pending = pendingStats.get() as { n: number; oldest: number | null };
      const dead = deadStats.get() as { n: number };
      return {
        backend: "sqlite",
        pending: pending.n,
        oldestPendingAgeMs: pending.oldest ? Math.max(0, at - pending.oldest) : 0,
        deadLetters: dead.n,
      };
    },
    close() {
      db.close();
    },
  };
}

/* ── Vercel Blob backend (production) ─────────────────────────────────── */

const BLOB_PREFIX = "lead-queue/";
const blobKey = (id: string) => `${BLOB_PREFIX}${id}.json`;

/**
 * A durable queue backed by Vercel Blob: one JSON object per lead under a
 * deterministic, random suffix free key, written with allowOverwrite so the id
 * makes it idempotent. Reads and the small aggregate queries list the prefix;
 * lead volume here is low enough that this stays cheap. Every method is async
 * because Blob is a network store, so this is a BlobLeadQueue, not the
 * synchronous LeadQueue the sqlite backend implements.
 */
export type BlobLeadQueue = {
  readonly backend: string;
  enqueue(input: EnqueueInput): Promise<LeadRecord>;
  get(id: string): Promise<LeadRecord | null>;
  listDue(now: number, limit: number): Promise<LeadRecord[]>;
  markDelivered(id: string, destination: LeadDestinationId): Promise<void>;
  markAttempt(
    id: string,
    destination: LeadDestinationId,
    errorClass: string,
    now?: number,
    rand?: () => number,
  ): Promise<{ dead: boolean }>;
  activate(id: string, destination: LeadDestinationId, now?: number): Promise<boolean>;
  markDeadLetterAlertSent(id: string): Promise<void>;
  stats(now?: number): Promise<QueueStats>;
};

export function createBlobLeadQueue(token: string, now: () => number = Date.now): BlobLeadQueue {
  type BlobApi = typeof import("@vercel/blob");
  const api = (): Promise<BlobApi> => import("@vercel/blob");

  const write = async (record: LeadRecord): Promise<void> => {
    const { put } = await api();
    await put(blobKey(record.id), JSON.stringify(record), {
      // Leads carry customer contact details: private store only, never a
      // publicly readable URL. Reads go through the authenticated get().
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      token,
    });
  };

  const readPrivate = async (pathname: string): Promise<LeadRecord | null> => {
    const { get } = await api();
    const result = await get(pathname, { access: "private", token, useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return (await new Response(result.stream).json()) as LeadRecord;
  };

  const load = async (id: string): Promise<LeadRecord | null> => {
    try {
      return await readPrivate(blobKey(id));
    } catch {
      return null;
    }
  };

  const loadAll = async (): Promise<LeadRecord[]> => {
    const { list } = await api();
    const records: LeadRecord[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: BLOB_PREFIX, token, cursor, limit: 1000 });
      const fetched = await Promise.all(
        page.blobs.map(async (blob) => {
          try {
            return await readPrivate(blob.pathname);
          } catch {
            return null;
          }
        }),
      );
      for (const record of fetched) if (record) records.push(record);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return records;
  };

  const mutate = async (
    id: string,
    change: (record: LeadRecord) => void,
  ): Promise<LeadRecord | null> => {
    const record = await load(id);
    if (!record) return null;
    change(record);
    await write(record);
    return record;
  };

  return {
    backend: "blob",
    async enqueue(input) {
      const existing = await load(input.payload.id);
      if (existing) return existing;
      const record = newLeadRecord(input, now());
      await write(record);
      return record;
    },
    get: load,
    async listDue(nowMs, limit) {
      const all = await loadAll();
      return all
        .filter((record) => recordHasPending(record) && recordMinNextAttempt(record) <= nowMs)
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, Math.max(1, limit));
    },
    async markDelivered(id, destination) {
      await mutate(id, (record) => applyDelivered(record, destination, now()));
    },
    async markAttempt(id, destination, errorClass, at = now(), rand = Math.random) {
      let result = { dead: false };
      await mutate(id, (record) => {
        result = applyAttempt(record, destination, errorClass, at, rand);
      });
      return result;
    },
    async activate(id, destination, at = now()) {
      let changed = false;
      await mutate(id, (record) => {
        changed = applyActivate(record, destination, at);
      });
      return changed;
    },
    async markDeadLetterAlertSent(id) {
      await mutate(id, (record) => {
        if (!record.deadLetterAlertSent) {
          record.deadLetterAlertSent = true;
          record.updatedAt = now();
        }
      });
    },
    async stats(at = now()) {
      const all = await loadAll();
      const pending = all.filter(recordHasPending);
      const oldest = pending.reduce((min, record) => Math.min(min, record.createdAt), Infinity);
      return {
        backend: "blob",
        pending: pending.length,
        oldestPendingAgeMs: Number.isFinite(oldest) ? Math.max(0, at - oldest) : 0,
        deadLetters: all.filter(recordHasDead).length,
      };
    },
  };
}

/* ── backend selection ────────────────────────────────────────────────── */

export type ResolvedQueue =
  | { kind: "blob"; queue: BlobLeadQueue }
  | { kind: "sqlite"; queue: LeadQueue }
  | null;

/**
 * Picks the durable backend from the environment: Vercel Blob when its token is
 * set (production), otherwise a node:sqlite file when a path is set (local, dev
 * and self hosted). Returns null when neither is configured, so the caller can
 * log an error and fall back to direct delivery rather than pretend to capture.
 */
export function resolveLeadQueue(
  env: Record<string, string | undefined> = process.env,
): ResolvedQueue {
  const blobToken = env.BLOB_READ_WRITE_TOKEN?.trim();
  if (blobToken) return { kind: "blob", queue: createBlobLeadQueue(blobToken) };
  const path = sqliteLeadQueuePath(env);
  if (path) return { kind: "sqlite", queue: openSqliteLeadQueue(path) };
  return null;
}

export function leadQueueConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN?.trim() || sqliteLeadQueuePath(env));
}

/**
 * True only when the request carries `Authorization: Bearer <CRON_SECRET>` and
 * CRON_SECRET is set. Used by the cron processor and the health endpoint, so an
 * unauthenticated caller can neither drain the queue nor read its stats. The
 * comparison length pads to avoid leaking the secret length by timing.
 */
export function authorizeBearer(header: string | null, secret: string | undefined): boolean {
  const expected = secret?.trim();
  if (!expected) return false;
  const prefix = "Bearer ";
  if (!header || !header.startsWith(prefix)) return false;
  const provided = header.slice(prefix.length).trim();
  if (provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}
