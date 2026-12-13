/**
 * A backup alert for a public lead, posted to the Genesis Sales Teams channel
 * when the primary Genesis lead endpoint (mirrorToGenesis) does not accept the
 * lead. It reuses the adaptive card pattern from lib/purchaseAlert.ts so
 * Reginald still sees the lead immediately. The card carries the lead so the
 * team can act; logs never carry PII, only an HTTP status or error class.
 */

export type LeadAlert = {
  /** Where the lead came from, e.g. "geai.us:consultation". */
  source: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  /** Short context line, e.g. "Role: Owner. Team: 2 to 4. Type: Service business / trades.". */
  context?: string;
};

export function leadAlertCard(alert: LeadAlert) {
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body: [
            { type: "TextBlock", size: "Large", weight: "Bolder", text: "New website lead (backup)" },
            {
              type: "FactSet",
              facts: [
                { title: "Source", value: alert.source },
                { title: "Name", value: alert.name || "unknown" },
                { title: "Email", value: alert.email || "unknown" },
                { title: "Phone", value: alert.phone || "unknown" },
                { title: "Company", value: alert.company || "unknown" },
                ...(alert.context ? [{ title: "Details", value: alert.context }] : []),
              ],
            },
            {
              type: "TextBlock",
              wrap: true,
              text: "The Genesis lead endpoint did not confirm this lead, so this is the backup copy. Follow up today.",
            },
          ],
        },
      },
    ],
  };
}

/** Posts the backup card. Never throws; failures are logged without PII. */
export async function sendLeadBackupAlert(
  alert: LeadAlert,
  url: string | undefined = process.env.TEAMS_ALERT_WEBHOOK_URL,
  doFetch: typeof fetch = fetch,
): Promise<boolean> {
  if (!url || !url.startsWith("https://")) {
    console.error("Lead backup alert skipped: TEAMS_ALERT_WEBHOOK_URL not set");
    return false;
  }
  try {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(leadAlertCard(alert)),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      console.error("Lead backup alert failed", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Lead backup alert failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
