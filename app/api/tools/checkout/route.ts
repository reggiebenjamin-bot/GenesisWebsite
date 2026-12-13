import { NextResponse } from "next/server";

/*
 * Retired. The one-time Genesis Tools no longer open a Stripe Checkout, and
 * their legacy per-use prices have been removed from code. Any old form or
 * link that still posts here is sent to the Genesis Managed AI levels on the
 * pricing page, where checkout happens.
 */
function toPricing(request: Request) {
  return NextResponse.redirect(new URL("/pricing", request.url), 303);
}

export async function POST(request: Request) {
  return toPricing(request);
}

export async function GET(request: Request) {
  return toPricing(request);
}
