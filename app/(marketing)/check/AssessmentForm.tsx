"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Blocks";
import { SubmitButton } from "@/components/ui/Button";
import { ConsultationButton } from "@/components/ui/ConsultationButton";
import { Eyebrow } from "@/components/ui/Section";
import { track } from "@/lib/analytics";
import {
  assessmentCopy,
  assessmentFindings,
  assessmentSteps,
  recommendLevel,
  type Answers,
  type AssessmentRecommendation,
  type Question,
  type Step,
} from "@/lib/assessment";
import { contact } from "@/lib/content";
import { pricingPathForPersona } from "@/lib/editionPlans";
import {
  LEAD_CONFIRMED_EVENT,
  installLeadRetry,
  retryPendingLeads,
  submitLead,
} from "@/lib/leadClient";
import { cn } from "@/lib/utils";

type Status = "idle" | "submitting" | "done";

const CONTACT_STEP = assessmentSteps.length;
const TOTAL = CONTACT_STEP + 1;

/* Progress is kept on the device so a refresh, a closed tab, or a back button
   does not wipe what the visitor has answered. It is cleared when they finish
   or choose to start over. */
const PROGRESS_KEY = "genesis-business-check-progress";

const field =
  "grid gap-2 text-[0.72rem] tracking-[0.1em] text-muted-dark uppercase";
const control =
  "min-h-12 w-full border border-line-light bg-paper px-4 text-[0.95rem] tracking-normal text-ink normal-case transition-colors duration-200 focus-visible:border-gold-dark focus-visible:ring-2 focus-visible:ring-gold-dark/30";

/** A choice, as a chip that fills when it is chosen. */
function Chip({
  name,
  value,
  kind,
  checked,
  onChange,
}: {
  name: string;
  value: string;
  kind: "single" | "multi";
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[6px] border px-4 py-2 text-[0.92rem] transition-colors duration-200",
        "focus-within:border-gold-dark focus-within:ring-2 focus-within:ring-gold-dark/30",
        checked
          ? "border-ink bg-ink text-ivory"
          : "border-line-light bg-white/60 text-ink hover:border-gold-dark",
      )}
    >
      <input
        type={kind === "single" ? "radio" : "checkbox"}
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "size-2 shrink-0 rounded-full border",
          checked ? "border-gold-light bg-gold-light" : "border-line-light bg-transparent",
        )}
      />
      {value}
    </label>
  );
}

function QuestionBlock({
  question,
  answers,
  onAnswer,
}: {
  question: Question;
  answers: Answers;
  onAnswer: (id: string, value: string | string[]) => void;
}) {
  const current = answers[question.id];

  if (question.kind === "text") {
    return (
      <div className="grid gap-3">
        <label className={field} htmlFor={question.id}>
          {question.label}
          <textarea
            id={question.id}
            name={question.id}
            rows={3}
            placeholder={question.placeholder}
            value={typeof current === "string" ? current : ""}
            onChange={(event) => onAnswer(question.id, event.target.value)}
            className={`${control} py-3.5`}
          />
        </label>
      </div>
    );
  }

  const selected = Array.isArray(current) ? current : current ? [current] : [];

  return (
    <fieldset className="grid gap-3.5">
      <legend className="text-[1.02rem] leading-snug tracking-[-0.01em]">
        {question.label}
        {question.kind === "multi" ? (
          <span className="ml-2 text-[0.82rem] text-muted-dark">Choose all that apply</span>
        ) : null}
      </legend>
      {question.help ? (
        <p className="-mt-1.5 text-[0.82rem] leading-snug text-muted-dark">{question.help}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {question.options.map((option) => (
          <Chip
            key={option.value}
            name={question.id}
            value={option.value}
            kind={question.kind}
            checked={selected.includes(option.value)}
            onChange={() => {
              if (question.kind === "single") {
                onAnswer(question.id, option.value);
                return;
              }
              onAnswer(
                question.id,
                selected.includes(option.value)
                  ? selected.filter((item) => item !== option.value)
                  : [...selected, option.value],
              );
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Required single-choice questions must be answered before the step can advance. */
const stepAnswered = (step: Step, answers: Answers) =>
  step.questions.every(
    (question) => question.kind !== "single" || question.optional || answers[question.id],
  );

export function AssessmentForm() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [status, setStatus] = useState<Status>("idle");
  const [showRequired, setShowRequired] = useState(false);
  /* True once the device's saved progress (if any) has been read, so the save
     effect below never overwrites it with the empty initial state. */
  const [hydrated, setHydrated] = useState(false);
  const [fallbackHref, setFallbackHref] = useState(`mailto:${contact.email}`);
  /* The snapshot is computed on the device, so it is shown even when the
     submission could not be sent. This flag drives a non-blocking notice and a
     safe retry; it never turns a failed send into a false success. */
  const [deliveryFailed, setDeliveryFailed] = useState(false);
  /* Whether the pending submission durably saved to this device, so the notice
     can tell the visitor the truth when localStorage is unavailable. */
  const [persisted, setPersisted] = useState(true);
  const [retrying, setRetrying] = useState(false);
  /* The consultation link carries the contact details and the flagged areas, so
     booking a call from the results does not mean filling in a blank form again. */
  const [consultHref, setConsultHref] = useState("/contact");
  /* One stable id for this submission, reused on retry so the server cannot
     double create. */
  const [submissionId] = useState(() => crypto.randomUUID());
  const payloadRef = useRef<Record<string, unknown> | null>(null);
  const startedRef = useRef(false);
  /* Focus follows the visitor; it does not steal the page on load. The first
     render leaves focus where it is so the skip link and hero stay reachable. */
  const firstRenderRef = useRef(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const context = useRef<Record<string, string>>({});

  const step = assessmentSteps[index];
  const findings = useMemo(() => assessmentFindings(answers), [answers]);
  const recommendation = useMemo(() => recommendLevel(answers), [answers]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tracked: Record<string, string> = {
      source_page: window.location.href,
      referring_page: document.referrer,
    };
    for (const [key, value] of params.entries()) {
      if (key.startsWith("utm_") || ["gclid", "fbclid"].includes(key)) tracked[key] = value;
    }
    context.current = tracked;
  }, []);

  /* Read any progress saved on this device so a refresh resumes where the
     visitor left off. Runs once, before the save effect is allowed to write. */
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PROGRESS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { index?: number; answers?: Answers };
        if (parsed.answers && typeof parsed.answers === "object") setAnswers(parsed.answers);
        if (typeof parsed.index === "number") {
          setIndex(Math.min(Math.max(0, parsed.index), CONTACT_STEP));
        }
      }
    } catch {
      /* A corrupt or blocked store just means we start fresh. */
    }
    setHydrated(true);
  }, []);

  /* Persist progress as it changes, but only after hydration and only while the
     check is still in progress, so the device always holds the latest answers. */
  useEffect(() => {
    if (!hydrated || status === "done") return;
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ index, answers }));
    } catch {
      /* Ignore a full or blocked store; the form still works in memory. */
    }
  }, [hydrated, index, answers, status]);

  /* Keep retrying any submission saved on this device, on load and when the
     browser comes back online. If this one is confirmed in the background, drop
     the pending notice on the results. */
  useEffect(() => {
    const cleanup = installLeadRetry();
    const onConfirmed = (event: Event) => {
      if ((event as CustomEvent<string>).detail === submissionId) setDeliveryFailed(false);
    };
    window.addEventListener(LEAD_CONFIRMED_EVENT, onConfirmed);
    return () => {
      cleanup();
      window.removeEventListener(LEAD_CONFIRMED_EVENT, onConfirmed);
    };
  }, [submissionId]);

  /* After the visitor advances a step, move focus to the new heading so a
     screen reader lands on it, and scroll it clear of the sticky header. On the
     first render this is skipped, so focus stays with the page intro. */
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (status === "done") return;
    const heading = headingRef.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [index, status]);

  useEffect(() => {
    if (status !== "done") return;
    const result = resultRef.current;
    result?.focus({ preventScroll: true });
    result?.scrollIntoView({ block: "start", behavior: "smooth" });
    track("assessment_result_viewed", { findings: findings.length });
  }, [status, findings.length]);

  function answer(id: string, value: string | string[]) {
    if (!startedRef.current) {
      startedRef.current = true;
      track("assessment_started");
    }
    setShowRequired(false);
    setAnswers((previous) => ({ ...previous, [id]: value }));
  }

  function next() {
    if (step && !stepAnswered(step, answers)) {
      setShowRequired(true);
      return;
    }
    track("assessment_step_completed", { step: index + 1, id: step?.id ?? "contact" });
    setIndex((value) => Math.min(value + 1, CONTACT_STEP));
  }

  /* Most questions are optional, so the visitor can jump ahead. Any step that
     still has an unanswered required question is not skipped: the jump lands on
     the next one that needs an answer, or on the contact step when none remain. */
  function skipOptional() {
    if (step && !stepAnswered(step, answers)) {
      setShowRequired(true);
      return;
    }
    const nextRequired = assessmentSteps.findIndex(
      (candidate, position) => position > index && !stepAnswered(candidate, answers),
    );
    track("assessment_skipped_optional", { from: index + 1 });
    setShowRequired(false);
    setIndex(nextRequired >= 0 ? nextRequired : CONTACT_STEP);
  }

  /* A clear way to start over: wipe the answers, the step, and the saved
     progress on this device, and return to the first question. */
  function startOver() {
    try {
      window.localStorage.removeItem(PROGRESS_KEY);
    } catch {
      /* Nothing to clear if the store is blocked. */
    }
    setAnswers({});
    setShowRequired(false);
    setIndex(0);
    track("assessment_restarted");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;

    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const entries = Object.fromEntries(new FormData(form).entries());
    const payload = {
      ...answers,
      ...entries,
      consultation_requested: Boolean(entries.consultation_requested),
      assessment_result_categories: findings.map((finding) => finding.title).join(", "),
      ...context.current,
      submission_id: submissionId,
    };
    payloadRef.current = payload;

    /* Carry the contact details and the flagged areas into the consultation
       link, so a visitor who books a call from the results is not sent to
       another blank contact form. */
    const consultParams = new URLSearchParams();
    const fullName = `${entries.first_name ?? ""} ${entries.last_name ?? ""}`.trim();
    if (fullName) consultParams.set("name", fullName);
    if (typeof entries.email === "string" && entries.email) consultParams.set("email", entries.email);
    if (typeof entries.phone === "string" && entries.phone) consultParams.set("phone", entries.phone);
    if (typeof entries.company === "string" && entries.company) consultParams.set("company", entries.company);
    consultParams.set("interest", "Free business check");
    const categories = findings.map((finding) => finding.title).join(", ");
    consultParams.set(
      "note",
      categories
        ? `From the free business check. Areas flagged: ${categories}.`
        : "From the free business check.",
    );
    setConsultHref(`/contact?${consultParams.toString()}`);

    /* Composed first, so a network failure still leaves them a way to reach
       us that carries everything they just typed. */
    const lines = assessmentSteps.flatMap((group) =>
      group.questions.map((question) => {
        const value = answers[question.id];
        return `${question.label} ${Array.isArray(value) ? value.join(", ") : (value ?? "")}`;
      }),
    );
    setFallbackHref(
      `mailto:${contact.email}?subject=${encodeURIComponent(
        "Free Business Check",
      )}&body=${encodeURIComponent(
        [`${entries.first_name} ${entries.last_name}`, String(entries.email), "", ...lines].join(
          "\n",
        ),
      )}`,
    );

    setStatus("submitting");
    /* The submission is saved on this device first, then sent. The snapshot is
       shown either way, but it is marked captured only when the server confirms
       capture; otherwise the honest pending state and automatic retries run. */
    const { state, persisted: saved } = await submitLead("/api/assessment", payload as Record<string, unknown>);
    const confirmed = state === "confirmed";
    track("assessment_completed", { findings: findings.length });
    if (confirmed) track("assessment_lead_captured");
    setPersisted(saved);
    setDeliveryFailed(!confirmed);
    setStatus("done");
    /* The check is complete, so the in-progress snapshot on the device is no
       longer needed. The submission retry keeps its own copy in payloadRef. */
    try {
      window.localStorage.removeItem(PROGRESS_KEY);
    } catch {
      /* Ignore a blocked store. */
    }
  }

  /** A safe retry of the same submission; the stable id keeps it from double creating. */
  async function retrySend() {
    if (!payloadRef.current || retrying) return;
    setRetrying(true);
    const { state, persisted: saved } = await submitLead("/api/assessment", payloadRef.current as Record<string, unknown>);
    if (state === "confirmed") {
      track("assessment_lead_captured");
      setDeliveryFailed(false);
    } else {
      setPersisted(saved);
      /* Still not confirmed: nudge any other saved submissions along too. */
      await retryPendingLeads();
    }
    setRetrying(false);
  }

  if (status === "done") {
    const persona = typeof answers.persona === "string" ? answers.persona : undefined;
    return (
      <Results
        findings={findings}
        recommendation={recommendation}
        resultRef={resultRef}
        pricingHref={pricingPathForPersona(persona)}
        consultHref={consultHref}
        deliveryFailed={deliveryFailed}
        persisted={persisted}
        retrying={retrying}
        onRetry={retrySend}
        fallbackHref={fallbackHref}
      />
    );
  }

  return (
    <Card className="mx-auto max-w-[56rem]">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line-light pb-4">
        <Eyebrow>{assessmentCopy.eyebrow}</Eyebrow>
        <p className="text-[0.82rem] text-muted-dark">
          Step {index + 1} of {TOTAL}
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuenow={index + 1}
        aria-valuemin={1}
        aria-valuemax={TOTAL}
        aria-label="Business check progress"
        className="mt-4 h-0.5 w-full bg-line-light"
      >
        <span
          className="block h-full bg-gold-dark transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${((index + 1) / TOTAL) * 100}%` }}
        />
      </div>

      {/* The fast path, stated up front by the progress bar: only two answers are
          required, and the rest can be skipped straight to the results. */}
      {step ? (
        <p className="mt-3 text-[0.85rem] leading-snug text-muted-dark">{assessmentCopy.shortRoute}</p>
      ) : null}

      {step ? (
        <div className="mt-8">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-[clamp(1.5rem,2.6vw,2.1rem)] leading-[1.1] tracking-[-0.03em] text-balance"
          >
            {step.heading}
          </h2>

          <div className="mt-8 grid gap-9">
            {step.questions.map((question) => (
              <QuestionBlock
                key={question.id}
                question={question}
                answers={answers}
                onAnswer={answer}
              />
            ))}
          </div>

          {showRequired ? (
            <p role="alert" className="mt-6 text-[0.9rem] text-gold-dark">
              Please answer every question on this step to continue.
            </p>
          ) : null}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line-light pt-6">
            <div className="flex flex-wrap items-center gap-4">
              {index > 0 ? (
                <button
                  type="button"
                  onClick={() => setIndex((value) => Math.max(value - 1, 0))}
                  className="inline-flex min-h-11 items-center gap-2 text-[0.9rem] font-bold transition-colors duration-200 hover:text-gold-dark"
                >
                  <span aria-hidden="true">←</span> Back
                </button>
              ) : null}
              {index > 0 ? (
                <button
                  type="button"
                  onClick={startOver}
                  className="inline-flex min-h-11 items-center text-[0.85rem] font-semibold text-muted-dark underline decoration-line-light underline-offset-4 transition-colors duration-200 hover:text-ink"
                >
                  Start over
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={skipOptional}
                className="inline-flex min-h-11 items-center text-[0.85rem] font-semibold text-muted-dark underline decoration-gold/60 underline-offset-4 transition-colors duration-200 hover:text-gold-dark"
              >
                Skip optional questions
              </button>
              <SubmitButton type="button" onClick={next} variant="secondary" className="shrink-0">
                Continue
              </SubmitButton>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 grid gap-6">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-[clamp(1.5rem,2.6vw,2.1rem)] leading-[1.1] tracking-[-0.03em] text-balance"
          >
            {assessmentCopy.contact.heading}
          </h2>

          <div className="grid gap-5 md:grid-cols-2">
            <label className={field}>
              First Name <span aria-hidden="true">*</span>
              <input name="first_name" autoComplete="given-name" required className={control} />
            </label>
            <label className={field}>
              Last Name <span aria-hidden="true">*</span>
              <input name="last_name" autoComplete="family-name" required className={control} />
            </label>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <label className={field}>
              Work Email <span aria-hidden="true">*</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
                className={control}
              />
            </label>
            <label className={field}>
              Phone <span className="normal-case">(optional)</span>
              <input name="phone" type="tel" autoComplete="tel" className={control} />
            </label>
          </div>

          <label className={field}>
            Company / Team Name
            <input name="company" autoComplete="organization" className={control} />
          </label>

          <label className="flex items-start gap-3 text-[0.92rem] leading-snug">
            <input
              type="checkbox"
              name="consultation_requested"
              className="mt-1 size-4 accent-[var(--color-gold-dark)]"
            />
            {assessmentCopy.contact.consent}
          </label>

          {/* Honeypot — hidden from people, irresistible to bots. */}
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute left-[-9999px] h-px w-px opacity-0"
          />

          {/* A failed send no longer blocks the result: the snapshot is shown
              either way, with a retry and an email fallback in the Results view. */}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-light pt-6">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setIndex(CONTACT_STEP - 1)}
                className="inline-flex min-h-11 items-center gap-2 text-[0.9rem] font-bold transition-colors duration-200 hover:text-gold-dark"
              >
                <span aria-hidden="true">←</span> Back
              </button>
              <button
                type="button"
                onClick={startOver}
                className="inline-flex min-h-11 items-center text-[0.85rem] font-semibold text-muted-dark underline decoration-line-light underline-offset-4 transition-colors duration-200 hover:text-ink"
              >
                Start over
              </button>
            </div>
            <SubmitButton type="submit" variant="secondary" disabled={status === "submitting"}>
              {status === "submitting" ? "Preparing…" : assessmentCopy.contact.submit}
            </SubmitButton>
          </div>

          <p className="text-[0.875rem] leading-relaxed text-muted-dark">
            Genesis uses these details to send your assessment and follow up about it. Completing
            the assessment does not create an account or commit either party to an engagement.
          </p>
        </form>
      )}
    </Card>
  );
}

function Results({
  findings,
  recommendation,
  resultRef,
  pricingHref,
  consultHref,
  deliveryFailed,
  persisted,
  retrying,
  onRetry,
  fallbackHref,
}: {
  findings: readonly { id: string; title: string; body: string }[];
  recommendation: AssessmentRecommendation;
  resultRef: React.RefObject<HTMLDivElement | null>;
  pricingHref: string;
  consultHref: string;
  deliveryFailed: boolean;
  persisted: boolean;
  retrying: boolean;
  onRetry: () => void;
  fallbackHref: string;
}) {
  const { results } = assessmentCopy;

  return (
    <div ref={resultRef} tabIndex={-1} role="status" className="mx-auto max-w-[56rem]">
      {deliveryFailed ? (
        <div role="status" className="mb-4 border border-gold-dark/40 bg-gold-light/12 p-5 text-[0.92rem]">
          <p>
            {persisted
              ? "Here is your snapshot. Your answers are saved on this device, and we are still sending them to Genesis and will keep trying, including when you come back online. You do not need to redo the check."
              : "Here is your snapshot. We have your answers on this screen and are still sending them to Genesis, and will keep trying while this page is open. Saving to this device is unavailable, so please keep this page open, or send them yourself below."}{" "}
            If you would rather not wait, you can try now, or email {contact.email} or call{" "}
            {contact.phoneDisplay}.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className="inline-flex min-h-11 items-center gap-2 border-b border-ink/40 font-bold transition-colors duration-200 hover:text-gold-dark disabled:opacity-60"
            >
              {retrying ? "Sending…" : "Try sending now"}
            </button>
            <a href={fallbackHref} className="inline-flex min-h-11 items-center border-b border-ink/30">
              Email it to us instead
            </a>
          </div>
        </div>
      ) : null}
      <Card>
        <Eyebrow>{results.eyebrow}</Eyebrow>
        <p className="mt-4 max-w-[60ch] text-[1.05rem] leading-relaxed">
          {findings.length ? results.intro : results.clear}
        </p>

        {findings.length ? (
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {findings.map((finding, position) => (
              <li key={finding.id} className="border-t border-line-light pt-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-[0.7rem] tracking-[0.14em] text-gold-dark">
                    {String(position + 1).padStart(2, "0")}
                  </span>
                  <p className="text-[1.08rem] leading-snug tracking-[-0.015em]">{finding.title}</p>
                </div>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-dark">{finding.body}</p>
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-7 border-t border-line-light pt-5 text-[0.84rem] leading-relaxed text-muted-dark">
          {results.caveat}
        </p>
      </Card>

      {/* The Level that fits: the free check promises it, so the result names a
          provisional Level with its reason, its approved price, and a direct
          action, or routes to Enterprise, Ministry, or a call when that is the
          honest answer. */}
      <Card className="mt-4">
        <Eyebrow>{results.fit.eyebrow}</Eyebrow>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="text-[1.3rem] leading-snug tracking-[-0.02em]">{recommendation.title}</p>
          {recommendation.priceLine ? (
            <p className="text-[0.95rem] font-semibold text-gold-dark">{recommendation.priceLine}</p>
          ) : null}
        </div>
        <p className="mt-3 max-w-[60ch] text-[0.98rem] leading-relaxed text-muted-dark">
          {recommendation.rationale}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {recommendation.action.checkout ? (
            // Plain anchor: /start/* opens a live checkout, so it must never be prefetched.
            <a
              href={recommendation.action.href}
              rel="nofollow"
              onClick={() => track("assessment_recommendation_action", { kind: recommendation.kind })}
              className="inline-flex min-h-12 items-center justify-center rounded-[6px] border border-ink bg-ink px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:bg-ink/85"
            >
              {recommendation.action.label}
            </a>
          ) : (
            <Link
              href={recommendation.action.href}
              onClick={() => track("assessment_recommendation_action", { kind: recommendation.kind })}
              className="inline-flex min-h-12 items-center justify-center rounded-[6px] border border-ink bg-ink px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:bg-ink/85"
            >
              {recommendation.action.label}
            </Link>
          )}
          <Link href={pricingHref} className="inline-flex min-h-12 items-center border-b border-ink/40 text-[0.9rem] font-bold transition-colors duration-200 hover:text-gold-dark">
            Compare all Levels
          </Link>
        </div>
        <p className="mt-5 border-t border-line-light pt-4 text-[0.82rem] leading-relaxed text-muted-dark">
          {results.fit.note}
        </p>
      </Card>

      <Card tone="inverse" className="mt-4 text-center">
        <h2 className="mx-auto max-w-[22ch] text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.06] tracking-[-0.035em] text-balance">
          {results.ctaHeadline}
        </h2>
        <p className="mx-auto mt-4 max-w-[52ch] text-[0.98rem] leading-relaxed text-ivory/70">
          {results.ctaBody}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <ConsultationButton
            href={consultHref}
            onClick={() => track("infrastructure_review_cta_clicked", { from: "assessment_results" })}
          >
            {results.ctaPrimary}
          </ConsultationButton>
          <Link
            href={pricingHref}
            className="inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-ivory/40 px-6 text-[0.84rem] leading-[1.1] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:border-ivory"
          >
            See pricing
          </Link>
        </div>
      </Card>
    </div>
  );
}
