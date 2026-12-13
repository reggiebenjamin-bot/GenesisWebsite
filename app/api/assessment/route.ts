import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assessmentAnswerLines, assessmentQuestions } from "@/lib/assessment";
import { mirrorToGenesis } from "@/lib/genesis-lead";
import { sendLeadBackupAlert } from "@/lib/leadAlert";
import { persistLeadDurably } from "@/lib/leadStore";

/*
 * The assessment's answers, forwarded to its dedicated lead destination and
 * mirrored to the Genesis speed to lead alert. Every answer is sent as its own
 * field so the operation behind it can be queried later (which problems show
 * up together, and for whom) rather than arriving as one block of text nobody
 * can group by.
 *
 * A valid submission is never dropped silently: if the intake and the Genesis
 * mirror both fail, the complete assessment is persisted to the durable lead
 * store, then a Teams backup is posted. Only if none of those capture the lead
 * does the visitor see an error, so they can retry or email instead of losing
 * what they typed behind an {ok:true}.
 */

const WEBHOOK_URL = process.env.GENESIS_ASSESSMENT_WEBHOOK_URL;
/* The shared secret the intake endpoint checks, sent as a header. */
const INTAKE_SECRET = process.env.GENESIS_INTAKE_SECRET;
/* The intake webhook is a backup path; the Genesis mirror already succeeded by
   the time we reach it, so it must never hold the visitor open indefinitely. */
const WEBHOOK_TIMEOUT_MS = 4000;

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

      const permitted = allowed.get(question.id);
      const values = (Array.isArray(raw) ? raw : [raw])
        .map(asString)
        .filter((value) => permitted?.has(value));
      if (values.length) answers[question.id] = values.join(", ");
    }

    /* One idempotency key for the whole submission, reused by the intake
       webhook and the durable store so a client retry cannot double create. */
    const assessmentId = randomUUID();
    const name = `${firstName} ${lastName}`;
    /* The complete assessment as readable lines, not just contact details, so
       the durable copy is the whole thing. */
    const detailLines = [
      "Assessment completed.",
      asString(data.assessment_result_categories)
        ? `Results: ${asString(data.assessment_result_categories)}`
        : "",
      data.consultation_requested ? "Asked for a consultation." : "",
      ...assessmentAnswerLines(answers),
    ].filter(Boolean);
    const details = detailLines.join("\n");

    /* Local review should exercise the complete form without sending a real
       lead. When no dedicated intake destination is configured, production
       does not fail closed: the Genesis lead mirror is the delivery path, with
       a durable store and a Teams backup if that does not confirm. */
    if (!WEBHOOK_URL && process.env.NODE_ENV !== "production") {
      return NextResponse.json({ ok: true, preview: true });
    }

    /* Obvious test identities (example.com) are stored and alerted by the
       intake endpoint but are not mirrored as a Genesis lead. */
    let mirrored = true;
    if (!/@example\.(com|org|net)$/i.test(email)) {
      mirrored = await mirrorToGenesis(
        {
          name,
          phone: asString(data.phone),
          email,
          company: asString(data.company),
          message: details,
          want: "other",
        },
        "geai.us:assessment",
      );
    }

    /* The dedicated intake endpoint, when it is configured. Its fetch is
       bounded so a stalled webhook never holds the visitor open. */
    let delivered = false;
    if (WEBHOOK_URL) {
      const outbound: Record<string, string> = {};
      Object.entries({
        assessment_id: assessmentId,
        ...answers,
        first_name: firstName,
        last_name: lastName,
        name,
        email,
        phone: asString(data.phone),
        company: asString(data.company),
        assessment_result_categories: asString(data.assessment_result_categories),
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
          signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
        });
        delivered = webhookResponse.ok;
        if (!delivered) console.error("assessment intake failed", webhookResponse.status);
      } catch {
        console.error("assessment intake failed");
      }
    }

    /* If neither the intake nor the Genesis mirror took the lead, persist the
       complete assessment durably, then post a Teams backup. The visitor is
       only told it worked once something has actually captured the lead. */
    let captured = delivered || mirrored;
    if (!captured) {
      captured = await persistLeadDurably({
        id: assessmentId,
        source: "geai.us:check",
        name,
        email,
        phone: asString(data.phone),
        company: asString(data.company),
        details,
      });
    }
    if (!captured) {
      captured = await sendLeadBackupAlert({
        source: "geai.us:check",
        name,
        email,
        phone: asString(data.phone),
        company: asString(data.company),
        context: asString(data.assessment_result_categories),
      });
    }

    if (!captured) {
      console.error("Business check lead not delivered: intake, Genesis mirror, durable store and Teams backup all failed");
      return NextResponse.json({ error: "Unable to capture submission" }, { status: 503 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
