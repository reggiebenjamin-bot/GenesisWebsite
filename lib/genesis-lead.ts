/**
 * Mirrors a public lead form submission to the Genesis lead endpoint so
 * Reginald gets an instant speed-to-lead alert. Server only, additive, and
 * best-effort: it never throws and never blocks the caller's own handling, and
 * it never logs PII — only a short failure line carrying the HTTP status.
 */

export type GenesisLead = {
  name?: string;
  phone?: string;
  email?: string;
  message?: string;
  property?: string;
  want?: "borrow" | "buy" | "sell" | "other";
  /** Shown to Reginald in the speed-to-lead alert. Sent as the message's first line. */
  company?: string;
};

const LEAD_URL =
  process.env.GENESIS_LEAD_URL || "https://genesisaisolutions.cloud/api/web_lead";

/** Every field is trimmed; the free-text message is capped before it is sent. */
const TIMEOUT_MS = 4000;
// Raised from 600 so assessment answers reach the Genesis speed-to-lead alert and Larry feed.
const MESSAGE_CAP = 4000;

const clean = (value: string | undefined, max?: number) => {
  const trimmed = (value ?? "").trim();
  return max ? trimmed.slice(0, max) : trimmed;
};

/** The exact JSON posted to the Genesis intake. Known fields only, so a honeypot never rides along. */
export function buildGenesisPayload(lead: GenesisLead, src: string) {
  const company = clean(lead.company, 160);
  const text = clean(lead.message);
  const message = [company ? `Company: ${company}` : "", text].filter(Boolean).join("\n");
  return {
    name: clean(lead.name),
    phone: clean(lead.phone),
    email: clean(lead.email),
    message: message.slice(0, MESSAGE_CAP),
    property: clean(lead.property),
    want: lead.want,
    src,
  };
}

/** True only when the Genesis intake accepted the lead. Never throws. */
export async function mirrorToGenesis(
  lead: GenesisLead,
  src: string,
  doFetch: typeof fetch = fetch,
): Promise<boolean> {
  const payload = buildGenesisPayload(lead, src);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await doFetch(LEAD_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("genesis mirror failed", response.status);
      return false;
    }
    return true;
  } catch {
    // Timeout or network error — swallow so the visitor's request is unaffected.
    console.error("genesis mirror failed");
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
