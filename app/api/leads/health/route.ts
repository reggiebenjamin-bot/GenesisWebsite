import { NextResponse } from "next/server";
import { authorizeBearer, resolveLeadQueue } from "@/lib/leadQueue";

/*
 * Monitoring for the durable lead queue: the configured backend, the pending
 * count, the oldest pending age, and the dead letter count. Authorized by the
 * same Authorization: Bearer CRON_SECRET as the processor, so stats are not
 * public. In production, a missing durable backend is logged here as an error
 * so monitoring surfaces it.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!authorizeBearer(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resolved = resolveLeadQueue();
  if (!resolved) {
    if (process.env.NODE_ENV === "production") {
      console.error("lead queue health: no durable backend configured in production");
    }
    return NextResponse.json({
      configured: false,
      backend: null,
      pending: 0,
      oldestPendingAgeMs: 0,
      deadLetters: 0,
    });
  }

  const stats = await resolved.queue.stats();
  return NextResponse.json({ configured: true, ...stats });
}
