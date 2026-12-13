import { NextResponse } from "next/server";
import { gateCheckoutLink } from "@/lib/checkoutLink";
import {
  MANAGED_CHECKOUT_INTEGRATION_ID,
  managedCheckoutFields,
  managedCheckoutLineItems,
} from "@/lib/managedCheckout";
import { isEditionKey } from "@/lib/editionPlans";
import { isManagedPlanId } from "@/lib/offers";
import { stripeServer } from "@/lib/stripeServer";
import { checkoutOwnerId } from "@/lib/workspaceOwner";

/**
 * Back to the pricing page with the outcome, and the selected Level and edition
 * preserved so the page can offer a retry that re-posts the same choice rather
 * than dropping the buyer back at a blank price table.
 */
export function back(request: Request, checkout: string, plan?: string, edition?: string) {
  const url = new URL("/pricing", request.url);
  url.searchParams.set("checkout", checkout);
  if (plan) url.searchParams.set("plan", plan);
  if (edition) url.searchParams.set("edition", edition);
  url.hash = "custom-infrastructure";
  return NextResponse.redirect(url, 303);
}

/** Opens the same Checkout Session for POST forms and GET links. */
export async function startManagedCheckout(request: Request, plan: string, rawEdition?: string | null) {
  if (!isManagedPlanId(plan)) return back(request, "error");

  const edition = isEditionKey(rawEdition) ? rawEdition : "";

  const stripe = stripeServer();
  if (!stripe) return back(request, "unavailable", plan, edition);

  const origin = new URL(request.url).origin;
  const metadata = { plan, kind: "managed", ...(edition ? { edition } : {}) };

  const cancelUrl = new URL("/pricing", origin);
  cancelUrl.searchParams.set("checkout", "closed");
  cancelUrl.searchParams.set("plan", plan);
  if (edition) cancelUrl.searchParams.set("edition", edition);
  cancelUrl.hash = "custom-infrastructure";

  try {
    const ownerId = await checkoutOwnerId();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: managedCheckoutLineItems(plan),
      custom_fields: managedCheckoutFields(),
      metadata,
      subscription_data: { metadata },
      ...(ownerId ? { client_reference_id: ownerId } : {}),
      success_url: `${origin}/welcome?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl.toString(),
      integration_identifier: MANAGED_CHECKOUT_INTEGRATION_ID,
    });

    if (!session.url) return back(request, "error", plan, edition);
    return NextResponse.redirect(session.url, 303);
  } catch (error) {
    console.error(
      "Managed checkout failed",
      error instanceof Error ? error.message : "unknown",
    );
    return back(request, "error", plan, edition);
  }
}

export function toPricing(request: Request) {
  return NextResponse.redirect(new URL("/pricing#custom-infrastructure", request.url), 303);
}

/**
 * Direct link entry. Unknown plans, router and browser prefetches, and link
 * previews go to the pricing page without creating a Checkout Session.
 */
export async function startManagedCheckoutFromLink(request: Request, rawPlan: string | null) {
  const response = await gateCheckoutLink(request, rawPlan, (plan, edition) =>
    startManagedCheckout(request, plan, edition),
  );
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

