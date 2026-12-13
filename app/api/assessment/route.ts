import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assessmentAnswerLines, assessmentQuestions } from "@/lib/assessment";
import { NEEDS_GHL_TAG, crmAnswer, crmChoice, needsGhl } from "@/lib/crm";
import { mirrorToGenesis } from "@/lib/genesis-lead";
import { sendLeadBackupAlert } from "@/lib/leadAlert";

/*
 * The assessment's answers, forwarded only to its dedicated lead destination.
 * Every answer is sent as its own field so the operation
 * behind it can be queried later — which problems show up together, and for
 * whom — rather than arriving as one block of text nobody can group by.
 */

const WEBHOOK_URL = process.env.GENESIS_ASSESSMENT_WEBHOOK_URL;
/* The shared secret the intake endpoint checks, sent as a header. */
const INTAKE_SECRET = process.env.GENESIS_INTAKE_SECRET;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What each question will accept, so a forged payload cannot invent answers. */
const allowed = new Map(
  assessmentQuestions
    .filter((question) => question.kind !== "text")
    .map((question) => [
      question.id,
      new Set((question as { options: readonly { value: string }[] }).options.map((o) => o.value)),
    ]),
);

const asString = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export async function POST(request: Request) {
  try {
    const data = (await request.json()) as Record<string, unknown>;

    if (data.website) return NextResponse.json({ ok: true });

    const email = asString(data.email);
    const firstName = asString(data.first_name);
    const lastName = asString(data.last_name);

    if (!firstName || !lastName || !emailPattern.test(email)) {
      return NextResponse.json({ error: "Invalid form submission" }, { status: 400 });
    }

    /* Answers are flattened to strings for the webhook, and anything that is
       not one of the offered choices is dropped rather than forwarded. */
    const answers: Record<string, string> = {};
    for (const question of assessmentQuestions) {
      const raw = data[question.id];
      if (raw === undefined || raw === null) continue;

      if (question.kind === "text") {
        const text = asString(raw).slice(0, 2000);
        if (text) answers[question.id] = text;
        continue;
      }

      /* The CRM answer arrives as a label from the form, or as a key (ghl,
         other, none) from another client. Both normalise to the label. */
      if (question.id === "crm") {
        const label = crmAnswer(Array.isArray(raw) ? raw[0] : raw);
        if (label) answers.crm = label;
        continue;
      }

      const permitted = allowed.get(question.id);
      const values = (Array.isArray(raw) ? raw : [raw])
        .map(asString)
        .filter((value) => permitted?.has(value));
      if (values.length) answers[question.id] = values.join(", ");
    }

    /* The CRM answer, stored as a key too, and the Needs GHL tag for a lead
       who uses another CRM or none. */
    const crm = crmChoice(answers.crm);
    const tagged = needsGhl(crm);

    /* Local review should exercise the complete form without sending a real
       lead. When no dedicated intake destination is configured, production
       does not fail closed: the Genesis lead mirror is the delivery path, with
       a Teams backup if that does not confirm. */
    if (!WEBHOOK_URL && process.env.NODE_ENV !== "production") {
      return NextResponse.json({ ok: true, preview: true, crm, needsGhl: tagged });
    }

    /* Obvious test identities (example.com) are stored and alerted by the
       intake endpoint but are not mirrored as a Genesis lead. */
    let mirrored = true;
    if (!/@example\.(com|org|net)$/i.test(email)) {
      mirrored = await mirrorToGenesis(
        {
          name: `${firstName} ${lastName}`,
          phone: asString(data.phone),
          email,
          company: asString(data.company),
          message: [
            "Assessment completed.",
            asString(data.assessment_result_categories)
              ? `Results: ${asString(data.assessment_result_categories)}`
              : "",
            data.consultation_requested ? "Asked for a consultation." : "",
            ...assessmentAnswerLines(answers),
          ]
            .filter(Boolean)
            .join("\n"),
          want: "other",
        },
        "geai.us:assessment",
      );
    }

    /* The dedicated intake endpoint, when it is configured. Without it, the
       Genesis mirror above is the only primary delivery. */
    let delivered = false;
    if (WEBHOOK_URL) {
      const outbound: Record<string, string> = {};
      Object.entries({
        assessment_id: randomUUID(),
        ...answers,
        first_name: firstName,
        last_name: lastName,
        name: `${firstName} ${lastName}`,
        email,
        phone: asString(data.phone),
        company: asString(data.company),
        assessment_result_categories: asString(data.assessment_result_categories),
        crm_choice: crm,
        needs_ghl: tagged ? "true" : "",
        tags: tagged ? NEEDS_GHL_TAG : "",
        assessment_completed: "true",
        consultation_requested: data.consultation_requested ? "true" : "false",
        source: "Genesis Infrastructure Assessment",
        source_page: asString(data.source_page),
        referring_page: asString(data.referring_page),
        utm_source: asString(data.utm_source),
        utm_medium: asString(data.utm_medium),
        utm_campaign: asString(data.utm_campaign),
        utm_term: asString(data.utm_term),
        utm_content: asString(data.utm_content),
        gclid: asString(data.gclid),
        fbclid: asString(data.fbclid),
        submitted_at: new Date().toISOString(),
      }).forEach(([key, value]) => {
        if (value) outbound[key] = value;
      });

      try {
        const webhookResponse = await fetch(WEBHOOK_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(INTAKE_SECRET ? { "X-Genesis-Intake-Secret": INTAKE_SECRET } : {}),
          },
          body: JSON.stringify(outbound),
          cache: "no-store",
        });
        delivered = webhookResponse.ok;
        if (!delivered) console.error("assessment intake failed", webhookResponse.status);
      } catch {
        console.error("assessment intake failed");
      }
    }

    // The visitor never sees a delivery error. If neither the intake nor the
    // Genesis lead mirror took the lead, post a backup card to Teams.
    if (!delivered && !mirrored) {
      const backup = await sendLeadBackupAlert({
        source: "geai.us:check",
        name: firstName + " " + lastName,
        email,
        phone: asString(data.phone),
        company: asString(data.company),
        context: asString(data.assessment_result_categories),
      });
      if (!backup) {
        console.error("Business check lead not delivered: intake, Genesis mirror and Teams backup all failed");
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
