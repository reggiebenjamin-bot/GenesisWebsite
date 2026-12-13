/*
 * A durable sink for a validated public lead, tried before the request is
 * acknowledged so a submission is captured even when the primary lead
 * destinations are down. It posts the complete lead to a configured store with
 * an idempotency key, so a client retry after a transport failure cannot
 * double create it. Never throws; logs carry no PII, only an HTTP status or an
 * error class.
 *
 * When no store is configured this returns false rather than pretending to
 * capture: the caller then falls back to the Teams backup, and only
 * acknowledges the visitor once something has actually taken the lead.
 *
 * No path aliases in this file: tests import it directly under Node.
 */

import { randomUUID } from "node:crypto";

/**
 * A stable idempotency key for a submission: reuse the one the client sent, so
 * a retry of the same submission carries the same key and cannot double create
 * downstream. Mint a fresh one only when the client did not send a usable id.
 */
export function submissionId(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value.trim())
    ? value.trim()
    : randomUUID();
}

export type StoredLead = {
  /** Idempotency key, stable across a client retry of the same submission. */
  id: string;
  /** Where the lead came from, e.g. "geai.us:check". */
  source: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  /** The complete submission as readable lines, not just contact details. */
  details: string;
};

const STORE_URL = process.env.GENESIS_LEAD_STORE_URL;
const TIMEOUT_MS = 4000;

/** True only when a durable store is configured and reachable over https. */
export function leadStoreConfigured(url: string | undefined = STORE_URL): boolean {
  return Boolean(url && url.startsWith("https://"));
}

/** True only when the configured store accepted the lead. Never throws. */
export async function persistLeadDurably(
  lead: StoredLead,
  url: string | undefined = STORE_URL,
  doFetch: typeof fetch = fetch,
): Promise<boolean> {
  if (!leadStoreConfigured(url)) return false;
  try {
    const response = await doFetch(url as string, {
      method: "POST",
      headers: { "content-type": "application/json", "Idempotency-Key": lead.id },
      body: JSON.stringify(lead),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("lead store failed", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error("lead store failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
