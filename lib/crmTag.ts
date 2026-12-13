import type Stripe from "stripe";
import { systemsFromSession } from "./crm.ts";

/**
 * Records the buyer's optional current-systems answer onto the Stripe
 * subscription metadata once the checkout completes (systems=crm|spreadsheets|
 * none). Session metadata is fixed when the session is created, before the
 * buyer answers, so the subscription is where it lands. It makes no
 * provisioning assumption and never throws: a failure here must not fail the
 * webhook.
 */
export async function recordSubscriptionSystems(
  stripe: Pick<Stripe, "subscriptions"> | null,
  session: Record<string, unknown>,
): Promise<boolean> {
  const systems = systemsFromSession(session);
  const subscription = typeof session.subscription === "string" ? session.subscription : "";
  if (!stripe || !systems || !subscription.startsWith("sub_")) return false;
  const metadata = (session.metadata ?? {}) as Record<string, unknown>;
  if (metadata.kind !== "managed") return false;
  try {
    await stripe.subscriptions.update(subscription, { metadata: { systems } });
    return true;
  } catch (error) {
    console.error("systems record failed", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
