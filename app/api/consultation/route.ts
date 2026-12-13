import { NextResponse } from "next/server";
import { mirrorToGenesis } from "@/lib/genesis-lead";
import { sendLeadBackupAlert } from "@/lib/leadAlert";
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

    // Genesis is the primary destination and feeds Reginald's speed to lead
    // alert. The GoHighLevel webhook has been removed.
    const mirrored = await mirrorToGenesis(
      {
        name: String(data.name),
        phone: String(data.phone),
        email,
        company: String(data.company),
        message: [
          notes,
          interest ? `Interest: ${interest}` : "",
          plan ? `Plan: ${plan}` : "",
          context,
        ]
          .filter(Boolean)
          .join("\n"),
        want: "other",
      },
      src,
    );

    // If Genesis did not accept the lead, post a backup card to the Teams
    // channel so the lead is never lost. The visitor still gets ok either way.
    if (!mirrored) {
      const backup = await sendLeadBackupAlert({
        source: src,
        name: String(data.name),
        email,
        phone: String(data.phone),
        company: String(data.company),
        context: [
          interest ? `Interest: ${interest}` : "",
          plan ? `Plan: ${plan}` : "",
          context,
          notes ? `Notes: ${notes.slice(0, 500)}` : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
      if (!backup) {
        console.error("Consultation lead not delivered: Genesis mirror and Teams backup both failed");
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
