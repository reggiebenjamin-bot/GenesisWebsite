"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SubmitButton } from "@/components/ui/Button";
import { checkoutMessages, type CheckoutMessage } from "@/lib/aiEmployees";
import { isEditionKey } from "@/lib/editionPlans";
import { isManagedPlanId, managedPlanById } from "@/lib/offers";

const SHOWN = new Set<CheckoutMessage>(["error", "unavailable", "closed", "success"]);

const isCheckoutMessage = (value: string | null): value is CheckoutMessage =>
  value !== null && (SHOWN as Set<string>).has(value);

/**
 * Explains a returning checkout to the buyer and keeps the selected Level and
 * edition in hand. When Stripe cancels, fails, or is not open yet, the buyer
 * lands back here with checkout, plan and edition in the URL. This reads them
 * and offers a retry that re-posts the same choice, plus the free business
 * check as a fallback, so a failed checkout never dead ends on a blank table.
 *
 * It runs on the client so the pricing page stays statically rendered for
 * search engines; there is nothing to show until a real checkout returns.
 */
export function CheckoutStatus() {
  const [state, setState] = useState<{
    message: CheckoutMessage;
    plan: string;
    edition: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const message = params.get("checkout");
    if (!isCheckoutMessage(message)) return;
    const plan = params.get("plan") ?? "";
    const edition = params.get("edition") ?? "";
    setState({
      message,
      plan: isManagedPlanId(plan) ? plan : "",
      edition: isEditionKey(edition) ? edition : "",
    });
  }, []);

  if (!state) return null;

  const { message, plan, edition } = state;
  const resolved = plan ? managedPlanById(plan) : undefined;
  const settled = message === "success";
  const tone = settled
    ? "border-signal/50 bg-signal/10"
    : "border-gold-dark/40 bg-gold-light/12";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-10 rounded-[6px] border ${tone} p-5 text-[0.95rem] text-ink`}
    >
      <p className="font-medium">{checkoutMessages[message]}</p>
      {!settled ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {resolved ? (
            <form action="/api/managed/checkout" method="POST" className="contents">
              <input type="hidden" name="plan" value={resolved.id} />
              {edition ? <input type="hidden" name="edition" value={edition} /> : null}
              <SubmitButton variant="outline" className="shrink-0">
                Try {resolved.name} again
              </SubmitButton>
            </form>
          ) : null}
          <Link
            href="/check"
            className="inline-flex min-h-11 items-center text-[0.9rem] font-bold text-ink underline decoration-gold-dark/60 underline-offset-4 transition-colors duration-200 hover:text-gold-dark"
          >
            Get your free business check instead
          </Link>
        </div>
      ) : null}
    </div>
  );
}
