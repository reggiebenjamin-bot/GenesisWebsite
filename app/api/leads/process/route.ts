import { NextResponse } from "next/server";
import { drainDue } from "@/lib/leadDelivery";
import { authorizeBearer, resolveLeadQueue } from "@/lib/leadQueue";

/*
 * The retry processor for the durable lead queue. Vercel Cron calls it on a
 * schedule (see vercel.json) with Authorization: Bearer CRON_SECRET; any
 * request without that bearer is rejected. It drains due records within a time
 * budget, so one run always finishes well inside the function's limit. Faster
 * retries do not depend on this run: after() and the per request drain work the
 * backlog between cron ticks, which is why a once daily schedule is enough to
 * work on any Vercel plan.
 */

export const dynamic = "force-dynamic";
// Give the drain room on platforms that allow it; the budget below stays under this.
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!authorizeBearer(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resolved = resolveLeadQueue();
  if (!resolved) {
    console.error("lead queue process: no durable backend configured");
    return NextResponse.json({ ok: true, backend: null, processed: 0 });
  }

  const processed = await drainDue(resolved.queue, { limit: 100, budgetMs: 50_000 });
  const stats = await resolved.queue.stats();
  return NextResponse.json({ ok: true, processed, ...stats });
}
