"use client";

/*
 * Client side durability for a public lead submission. A submission is kept in
 * localStorage until the server confirms it captured the lead, so a closed tab,
 * a refresh, a dropped connection or a server that is briefly down never loses
 * what the visitor typed. Retries run automatically on page load and when the
 * browser comes back online, with backoff, and the form shows an honest pending
 * state until the server confirms. Success is never shown before the server
 * confirms capture.
 *
 * The server returns 200 {ok:true} only once the lead is durably captured, and
 * 202 {status:"pending"} when it is not yet captured; this module treats only a
 * 200 as confirmation.
 */

const KEY = "genesis-pending-leads";
/** Fired on window when a saved submission is confirmed; detail is its id. */
export const LEAD_CONFIRMED_EVENT = "genesis-lead-confirmed";

export type PendingLead = {
  id: string;
  endpoint: string;
  payload: Record<string, unknown>;
  savedAt: number;
  lastTryAt: number;
  attempts: number;
};

export type SubmitState = "confirmed" | "pending";

/** The result of a submit: the server state, and whether the copy durably
    persisted to localStorage. When `persisted` is false the submission is held
    only in memory for this session, so the visitor is told so honestly. */
export type SubmitResult = { state: SubmitState; persisted: boolean };

const hasWindow = () => typeof window !== "undefined";

/* In-memory fallback for this session. It always holds every unconfirmed
   submission, so automatic retries keep running even when localStorage is
   blocked or full and nothing could be written to disk. */
const memory = new Map<string, PendingLead>();

/** The entries localStorage currently holds, or an empty list when unavailable. */
function readStorage(): PendingLead[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as PendingLead[]) : [];
  } catch {
    return [];
  }
}

/** Writes the entries to localStorage. Returns whether they actually persisted
    (survive a reload); a full or blocked store returns false rather than
    pretending the write succeeded. */
function writeStorage(entries: PendingLead[]): boolean {
  if (!hasWindow()) return false;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

/** Every pending submission, from localStorage and the in-memory fallback,
    deduped by id with the freshest copy winning. */
function read(): PendingLead[] {
  const byId = new Map<string, PendingLead>();
  for (const entry of readStorage()) byId.set(entry.id, entry);
  for (const entry of memory.values()) byId.set(entry.id, entry);
  return [...byId.values()];
}

export function listPendingLeads(): PendingLead[] {
  return read();
}

export function removePendingLead(id: string): void {
  memory.delete(id);
  writeStorage(readStorage().filter((entry) => entry.id !== id));
}

/** Saves an entry. Returns whether it persisted to localStorage; when it did
    not, the entry stays in the in-memory fallback so retries still run. */
function upsert(entry: PendingLead): boolean {
  memory.set(entry.id, entry);
  const entries = readStorage().filter((existing) => existing.id !== entry.id);
  entries.push(entry);
  const persisted = writeStorage(entries);
  /* Persisted copies live in localStorage; drop the memory duplicate so the two
     stores do not diverge. A copy that could not persist stays in memory. */
  if (persisted) memory.delete(entry.id);
  return persisted;
}

/** Backoff between automatic retries, bounded so it keeps trying without spinning. */
function retryDue(entry: PendingLead, now: number): boolean {
  const delay = Math.min(60_000 * 2 ** Math.max(0, entry.attempts - 1), 30 * 60_000);
  return now - entry.lastTryAt >= delay;
}

/** How long a single attempt may hang before it is aborted and treated as pending. */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * True only when the server confirmed capture (200, not 202). The request is
 * bounded by a timeout: a connection that hangs without ever rejecting is
 * aborted, so the caller reaches the pending state and retries rather than
 * leaving the form submitting indefinitely.
 */
async function postOnce(entry: PendingLead, doFetch: typeof fetch): Promise<SubmitState> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;
  try {
    const response = await doFetch(entry.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry.payload),
      signal: controller?.signal,
    });
    if (response.status === 202) return "pending";
    if (response.ok) return "confirmed";
    return "pending";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Saves the submission, then posts it. Returns "confirmed" once the server
 * confirms capture (and the saved copy is cleared), or "pending" otherwise
 * (the saved copy stays for automatic retry). Never throws.
 */
export async function submitLead(
  endpoint: string,
  payload: Record<string, unknown>,
  doFetch: typeof fetch = fetch,
): Promise<SubmitResult> {
  const id = typeof payload.submission_id === "string" ? payload.submission_id : "";
  const now = Date.now();
  const entry: PendingLead = { id, endpoint, payload, savedAt: now, lastTryAt: now, attempts: 1 };
  /* Report whether the copy durably persisted. Without a stable id it can only
     be held for this attempt, so persistence is reported false. */
  const persisted = id ? upsert(entry) : false;
  try {
    const state = await postOnce(entry, doFetch);
    if (state === "confirmed" && id) removePendingLead(id);
    return { state, persisted };
  } catch {
    return { state: "pending", persisted };
  }
}

/** Retries saved submissions whose backoff has elapsed. Confirmed ones clear. */
export async function retryPendingLeads(doFetch: typeof fetch = fetch): Promise<void> {
  const now = Date.now();
  const entries = read();
  for (const entry of entries) {
    if (!retryDue(entry, now)) continue;
    const next: PendingLead = { ...entry, attempts: entry.attempts + 1, lastTryAt: Date.now() };
    upsert(next);
    try {
      const state = await postOnce(next, doFetch);
      if (state === "confirmed") {
        removePendingLead(entry.id);
        if (hasWindow()) {
          window.dispatchEvent(new CustomEvent(LEAD_CONFIRMED_EVENT, { detail: entry.id }));
        }
      }
    } catch {
      /* Keep it saved; the next online event or page load tries again. */
    }
  }
}

/** How often, while the tab stays open, a due submission is retried. */
const RETRY_INTERVAL_MS = 60_000;

/**
 * Installs the automatic retry: once now, again whenever the browser comes back
 * online, and on a steady interval while the page stays open, so a server that
 * recovers while the visitor is still here gets another attempt without a
 * reload or an online event. Returns a cleanup function. Safe to call in a
 * client effect.
 */
export function installLeadRetry(doFetch: typeof fetch = fetch): () => void {
  if (!hasWindow()) return () => {};
  const run = () => {
    void retryPendingLeads(doFetch);
  };
  run();
  window.addEventListener("online", run);
  const interval = window.setInterval(run, RETRY_INTERVAL_MS);
  return () => {
    window.removeEventListener("online", run);
    window.clearInterval(interval);
  };
}
