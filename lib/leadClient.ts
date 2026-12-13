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

const hasWindow = () => typeof window !== "undefined";

function read(): PendingLead[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as PendingLead[]) : [];
  } catch {
    return [];
  }
}

function write(entries: PendingLead[]): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* A full or blocked store just means we lose cross reload durability. */
  }
}

export function listPendingLeads(): PendingLead[] {
  return read();
}

export function removePendingLead(id: string): void {
  write(read().filter((entry) => entry.id !== id));
}

function upsert(entry: PendingLead): void {
  const entries = read().filter((existing) => existing.id !== entry.id);
  entries.push(entry);
  write(entries);
}

/** Backoff between automatic retries, bounded so it keeps trying without spinning. */
function retryDue(entry: PendingLead, now: number): boolean {
  const delay = Math.min(60_000 * 2 ** Math.max(0, entry.attempts - 1), 30 * 60_000);
  return now - entry.lastTryAt >= delay;
}

/** True only when the server confirmed capture (200, not 202). */
async function postOnce(entry: PendingLead, doFetch: typeof fetch): Promise<SubmitState> {
  const response = await doFetch(entry.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry.payload),
  });
  if (response.status === 202) return "pending";
  if (response.ok) return "confirmed";
  return "pending";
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
): Promise<SubmitState> {
  const id = typeof payload.submission_id === "string" ? payload.submission_id : "";
  const now = Date.now();
  const entry: PendingLead = { id, endpoint, payload, savedAt: now, lastTryAt: now, attempts: 1 };
  if (id) upsert(entry);
  try {
    const state = await postOnce(entry, doFetch);
    if (state === "confirmed" && id) removePendingLead(id);
    return state;
  } catch {
    return "pending";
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

/**
 * Installs the automatic retry: once now, again whenever the browser comes back
 * online. Returns a cleanup function. Safe to call in a client effect.
 */
export function installLeadRetry(doFetch: typeof fetch = fetch): () => void {
  if (!hasWindow()) return () => {};
  const run = () => {
    void retryPendingLeads(doFetch);
  };
  run();
  window.addEventListener("online", run);
  return () => window.removeEventListener("online", run);
}
