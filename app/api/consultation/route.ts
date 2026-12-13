import { NextResponse, after } from "next/server";
import { captureLead, finishEnqueued } from "@/lib/leadDelivery";
import { submissionId } from "@/lib/leadStore";
import { MINISTRY_OPERATION_TYPE, ministryContact } from "@/lib/ministryPage";
import { managedPlans } from "@/lib/offers";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedPlans = new Set<string>([
  "",
  "done-for-you",
  ...managedPlans.map((plan) => plan.id),
  // Legacy infrastructure slugs still accepted if an old link sends them.
  "foundation",
  "growth",
  "custom-infrastructure",
]);
const allowedRoles = new Set([
  "Owner",
  "Principal",
  "Loan officer",
  "Founder",
  // Old values still accepted so existing links keep validating.
  "Broker-Owner",
  // The church roles the form offers on a Genesis Ministry link.
  ...ministryContact.form.roles,
  "Other",
]);
const allowedTeamSizes = new Set([
  "Just me",
  "2 to 4",
  "5 to 50",
  "50+",
  // The church staff sizes the form offers on a Genesis Ministry link.
  ...ministryContact.form.staffSizes,
]);
const allowedOperationTypes = new Set([
  "Service business / trades",
  "Real estate office",
  "Private Lending",
  "Acquisitions / Builder",
  "Other Property-Driven",
  // Old values still accepted so existing links keep validating.
  "Brokerage",
  // Sent by the church version of the form.
  MINISTRY_OPERATION_TYPE,
  "Other",
]);

export async function POST(request: Request) {
  try {
    const data = (await request.json()) as Record<string, unknown>;

    if (data.website) return NextResponse.json({ ok: true });

    const required = ["name", "email", "phone", "company", "vertical", "monthly_leads", "operation_type"];
    const missing = required.some(
      (field) => typeof data[field] !== "string" || !String(data[field]).trim(),
    );
    const email = String(data.email ?? "").trim();
    const role = String(data.vertical ?? "").trim();
    const plan = String(data.plan ?? "").trim();
    const teamSize = String(data.monthly_leads ?? "").trim();
    const operationType = String(data.operation_type ?? "").trim();

    if (
      missing ||
      !emailPattern.test(email) ||
      !allowedRoles.has(role) ||
      !allowedTeamSizes.has(teamSize) ||
      !allowedOperationTypes.has(operationType) ||
      !allowedPlans.has(plan)
    ) {
      return NextResponse.json({ error: "Invalid form submission" }, { status: 400 });
    }

    const notes = typeof data.notes === "string" ? data.notes.trim() : "";
    const interest = typeof data.interest === "string" ? data.interest.trim() : "";
    const context = `Role: ${role}. Team: ${teamSize}. Type: ${operationType}.`;
    const src =
      operationType === MINISTRY_OPERATION_TYPE ? "geai.us:ministry" : "geai.us:consultation";

    const contextLine = [
      interest ? `Interest: ${interest}` : "",
      plan ? `Plan: ${plan}` : "",
      context,
      notes ? `Notes: ${notes.slice(0, 500)}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    // One idempotency key for the whole submission, taken from the client when
    // it sends one, so a retry after a transport failure reuses the same key
    // and cannot double create the lead.
    const id = submissionId(data.submission_id);
    const payload = {
      id,
      source: src,
      name: String(data.name),
      email,
      phone: String(data.phone),
      company: String(data.company),
      details: [notes, interest ? `Interest: ${interest}` : "", plan ? `Plan: ${plan}` : "", context]
        .filter(Boolean)
        .join("\n"),
      want: "other" as const,
      context: contextLine,
    };

    // Capture the validated submission in the durable queue first, awaited
    // before the visitor is acknowledged, then deliver it with after() so a
    // stalled downstream never holds the visitor open. If no durable backend is
    // configured, deliver directly instead. The submission id is the
    // idempotency key, so a retry cannot double create.
    const outcome = await captureLead(payload);

    if (outcome.kind === "enqueued") {
      after(() => finishEnqueued(outcome));
      return NextResponse.json({ ok: true, id });
    }
    if (outcome.kind === "captured") {
      return NextResponse.json({ ok: true, id });
    }
    // Nothing captured it yet: the client keeps the submission and retries. The
    // visitor never sees a delivery error, so this is 202 pending, not 503.
    return NextResponse.json({ status: "pending", id }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
