import { NextResponse, after } from "next/server";
import { assessmentAnswerLines, assessmentQuestions } from "@/lib/assessment";
import { captureLead, finishEnqueued } from "@/lib/leadDelivery";
import { submissionId } from "@/lib/leadStore";

/*
 * The assessment's answers, captured in the durable lead queue and then
 * delivered to its dedicated intake and mirrored to the Genesis speed to lead
 * alert. Every answer is sent as its own field so the operation behind it can
 * be queried later (which problems show up together, and for whom) rather than
 * arriving as one block of text nobody can group by.
 *
 * A valid submission is never dropped silently and the visitor never sees a
 * delivery error. The completed assessment is enqueued durably before the
 * visitor is acknowledged, and delivery (intake, Genesis mirror, Teams backup)
 * runs with after() so a stalled downstream never holds them open. If no
 * durable backend is configured, delivery runs directly and the worst case is
 * a pending acknowledgement, never a 5xx. The submission id is the idempotency
 * key, so a retry cannot double create.
 */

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

    /* One idempotency key for the whole submission, taken from the client when
       it sends one so a retry reuses it, and shared by the intake webhook and
       the durable store so a retry cannot double create. */
    const id = submissionId(data.submission_id);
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

    const webhookUrl = process.env.GENESIS_ASSESSMENT_WEBHOOK_URL;

    /* Local review should exercise the complete form without sending a real
       lead. When no dedicated intake destination is configured, production does
       not fail closed: the Genesis mirror and the durable queue still capture
       it. Only non production returns the preview shortcut. */
    if (!webhookUrl && process.env.NODE_ENV !== "production") {
      return NextResponse.json({ ok: true, preview: true });
    }

    /* The dedicated intake fields, one per answer, sent as the assessment
       destination's body. Empty values are dropped. */
    const webhook: Record<string, string> = {};
    Object.entries({
      assessment_id: id,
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
      if (value) webhook[key] = value;
    });

    const payload = {
      id,
      // The Genesis mirror source tag for an assessment lead.
      source: "geai.us:assessment",
      name,
      email,
      phone: asString(data.phone),
      company: asString(data.company),
      details,
      want: "other" as const,
      context: asString(data.assessment_result_categories),
      webhook,
    };

    /* Enqueue durably and acknowledge, delivering with after(); or deliver
       directly when there is no backend. The visitor never sees a delivery
       error, so a lead that is not yet captured is 202 pending, not 503. */
    const outcome = await captureLead(payload);

    if (outcome.kind === "enqueued") {
      after(() => finishEnqueued(outcome));
      return NextResponse.json({ ok: true, id });
    }
    if (outcome.kind === "captured") {
      return NextResponse.json({ ok: true, id });
    }
    return NextResponse.json({ status: "pending", id }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
