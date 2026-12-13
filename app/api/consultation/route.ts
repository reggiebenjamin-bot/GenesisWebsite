import { NextResponse } from "next/server";
import { mirrorToGenesis } from "@/lib/genesis-lead";
import { sendLeadBackupAlert } from "@/lib/leadAlert";
import { leadStoreConfigured, persistLeadDurably, submissionId } from "@/lib/leadStore";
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
    const stored = {
      id,
      source: src,
      name: String(data.name),
      email,
      phone: String(data.phone),
      company: String(data.company),
      details: contextLine,
    };

    // The Genesis mirror feeds Reginald's speed to lead alert. The GoHighLevel
    // webhook has been removed.
    const mirror = () =>
      mirrorToGenesis(
        {
          name: String(data.name),
          phone: String(data.phone),
          email,
          company: String(data.company),
          message: [notes, interest ? `Interest: ${interest}` : "", plan ? `Plan: ${plan}` : "", context]
            .filter(Boolean)
            .join("\n"),
          want: "other",
        },
        src,
      );

    // Capture the validated submission in the durable queue first, before any
    // downstream call that could stall or fail. Once it is captured, the
    // visitor is acknowledged and the speed to lead alert runs without holding
    // them open; it reuses the submission id, so it cannot double create.
    let captured = false;
    if (leadStoreConfigured()) captured = await persistLeadDurably(stored);

    if (captured) {
      void mirror();
    } else {
      // No durable store took it: deliver to the Genesis mirror synchronously,
      // then fall back to a Teams backup. The visitor is told it worked only
      // once something has actually captured the lead, never behind a false
      // {ok:true}.
      captured = await mirror();
      if (!captured) {
        captured = await sendLeadBackupAlert({
          source: src,
          name: String(data.name),
          email,
          phone: String(data.phone),
          company: String(data.company),
          context: contextLine,
        });
      }
    }

    if (!captured) {
      console.error("Consultation lead not delivered: durable store, Genesis mirror and Teams backup all failed");
      return NextResponse.json({ error: "Unable to capture submission" }, { status: 503 });
    }

    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
