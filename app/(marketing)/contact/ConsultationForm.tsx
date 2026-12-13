"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SubmitButton } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Section";
import { contact } from "@/lib/content";
import {
  LEAD_CONFIRMED_EVENT,
  installLeadRetry,
  retryPendingLeads,
  submitLead,
} from "@/lib/leadClient";
import { MINISTRY_OPERATION_TYPE, ministryContact } from "@/lib/ministryPage";
import { managedPlans } from "@/lib/offers";

/* "pending" means the submission is saved on this device and still being sent;
   it is never shown as success until the server confirms capture. */
type FormStatus = "idle" | "submitting" | "success" | "pending";

/** Who the form is speaking to: a business (the default) or a church, from a Ministry link. */
export type ConsultationAudience = "business" | "church";

const churchForm = ministryContact.form;
const checkForm = ministryContact.websiteCheck.form;

const field =
  "flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[0.85rem] tracking-[0.08em] text-muted-dark uppercase";
const control =
  "min-h-12 w-full border border-line-light bg-paper px-4 text-base tracking-normal text-ink normal-case transition-colors duration-200 focus:border-gold-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark/60";

export function ConsultationForm({
  initialPlan = "",
  initialNote = "",
  initialName = "",
  initialEmail = "",
  initialPhone = "",
  initialCompany = "",
  audience = "business",
  websiteCheck = false,
  interest = "",
}: {
  initialPlan?: string;
  /** A starting note for the notes field, from a known topic link. */
  initialNote?: string;
  /** Contact details carried in from another step (e.g. the business check), so
      the visitor does not retype what they just gave. */
  initialName?: string;
  initialEmail?: string;
  initialPhone?: string;
  initialCompany?: string;
  /**
   * "church" when the visitor came from a Genesis Ministry link: church
   * labels and roles, the operation type sent as Church, and no plan select,
   * because that select lists the business plans and their prices. A church
   * plan (Care, Shepherd or Plus) arrives in the starting note instead.
   */
  audience?: ConsultationAudience;
  /**
   * The free Church Website Check (church audience only): the form asks for
   * the church's website first, and its title, button and notes say so.
   */
  websiteCheck?: boolean;
  /** Which consult this request came from, forwarded with the existing form. */
  interest?: string;
}) {
  const church = audience === "church";
  const check = church && websiteCheck;
  const allowedPlanValues = useMemo(
    () => new Set(["", "done-for-you", ...managedPlans.map((plan) => plan.id)]),
    [],
  );
  const normalizedPlan = useMemo(
    () => (allowedPlanValues.has(initialPlan) ? initialPlan : ""),
    [allowedPlanValues, initialPlan],
  );

  const [status, setStatus] = useState<FormStatus>("idle");
  /* Whether the pending submission durably saved to this device. When false it
     is held only in memory for this session, so the pending copy says so. */
  const [persisted, setPersisted] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [fallbackHref, setFallbackHref] = useState(`mailto:${contact.email}`);
  const context = useRef<Record<string, string>>({});
  const submittedRef = useRef(false);
  const successRef = useRef<HTMLDivElement>(null);
  /* The last submitted payload, kept in memory so a manual retry can resend it
     immediately, even when localStorage is unavailable and nothing was saved. */
  const payloadRef = useRef<Record<string, unknown> | null>(null);
  /* One stable id for this submission, so a safe retry after a transport
     failure carries the same key and the server cannot double create. */
  const [submissionId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tracked: Record<string, string> = {
      page: window.location.href,
      referring_page: document.referrer,
    };
    for (const [key, value] of params.entries()) {
      if (key.startsWith("utm_") || ["gclid", "fbclid"].includes(key)) {
        tracked[key] = value;
      }
    }
    context.current = tracked;
  }, []);

  useEffect(() => {
    if (status === "success" || status === "pending") successRef.current?.focus();
  }, [status]);

  /* Keep retrying any submission saved on this device, on load and whenever the
     browser comes back online. If this submission is confirmed in the
     background, flip the honest pending state to success. */
  useEffect(() => {
    const cleanup = installLeadRetry();
    const onConfirmed = (event: Event) => {
      if ((event as CustomEvent<string>).detail === submissionId) setStatus("success");
    };
    window.addEventListener(LEAD_CONFIRMED_EVENT, onConfirmed);
    return () => {
      cleanup();
      window.removeEventListener(LEAD_CONFIRMED_EVENT, onConfirmed);
    };
  }, [submissionId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittedRef.current || status === "submitting") return;

    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const payload: Record<string, FormDataEntryValue> = {
      ...Object.fromEntries(new FormData(form).entries()),
      ...context.current,
      submission_id: submissionId,
    };
    /* The Website Check's address also leads the notes, so whoever reads the
       request sees it first, whatever the receiving system does with extra fields. */
    const site = typeof payload.church_website === "string" ? payload.church_website.trim() : "";
    if (site) payload.notes = `Church website: ${site}\n${payload.notes ?? ""}`.trim();
    payloadRef.current = payload as Record<string, unknown>;

    /* Composed before the request so a network failure still leaves the
       visitor with a way to reach us that carries their answers. */
    const subject = check
      ? "Church Website Check"
      : church
        ? "Genesis Ministry consultation"
        : "Genesis Infrastructure consultation";
    const fallbackBody = [
      `${subject} request`,
      "",
      ...(site ? [`Church Website: ${site}`] : []),
      `Name: ${payload.name ?? ""}`,
      `Email: ${payload.email ?? ""}`,
      `Phone: ${payload.phone ?? ""}`,
      `${church ? "Church" : "Company / Operation"}: ${payload.company ?? ""}`,
      `Role: ${payload.vertical ?? ""}`,
      `Team Size: ${payload.monthly_leads ?? ""}`,
      `Operation Type: ${payload.operation_type ?? ""}`,
      `Plan: ${payload.plan ?? ""}`,
      `Interest: ${payload.interest ?? ""}`,
      `Current Setup: ${payload.notes ?? ""}`,
      `Page: ${payload.page ?? ""}`,
    ].join("\n");
    setFallbackHref(
      `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fallbackBody)}`,
    );

    submittedRef.current = true;
    setStatus("submitting");

    /* The submission is saved on this device first, then sent. Success is shown
       only when the server confirms capture; otherwise the visitor sees an
       honest pending state and automatic retries keep going. */
    const { state, persisted: saved } = await submitLead("/api/consultation", payload as Record<string, unknown>);
    if (state === "confirmed") {
      form.reset();
      setStatus("success");
    } else {
      setPersisted(saved);
      setStatus("pending");
    }
  }

  /* A manual retry from the pending state. It forces an immediate attempt with
     the retained payload rather than waiting on the backoff-filtered queue, so
     "Try sending now" always sends, even in the first minute or when
     localStorage never saved the submission. The stable id keeps it from double
     creating, and a confirmation flips this to success. */
  async function retryNow() {
    if (retrying) return;
    setRetrying(true);
    if (payloadRef.current) {
      const { state, persisted: saved } = await submitLead("/api/consultation", payloadRef.current);
      if (state === "confirmed") {
        setStatus("success");
        setRetrying(false);
        return;
      }
      setPersisted(saved);
    }
    /* Still not confirmed: nudge any other saved submissions along too. */
    await retryPendingLeads();
    setRetrying(false);
  }

  if (status === "success") {
    return (
      <div
        ref={successRef}
        role="status"
        tabIndex={-1}
        className="border border-line-light bg-paper p-[clamp(32px,4vw,56px)]"
      >
        <Eyebrow>Request received</Eyebrow>
        <h2 className="mt-4 text-[clamp(1.7rem,3vw,2.6rem)]">
          Thanks, we have it. Here is what happens next.
        </h2>
        <p className="mt-5 text-muted-dark">
          {check
            ? checkForm.success
            : church
            ? churchForm.success
            : "Genesis will reach out to confirm a time. The call is a working conversation about the operation, priorities, and existing tools. If it looks like a fit, we will recommend a specific starting point before anything is proposed in writing."}{" "}
          For immediate assistance, email{" "}
          <a
            href={`mailto:${contact.email}`}
            className="border-b border-ink/30 text-ink"
          >
            {contact.email}
          </a>
          .
        </p>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div
        ref={successRef}
        role="status"
        tabIndex={-1}
        className="border border-line-light bg-paper p-[clamp(32px,4vw,56px)]"
      >
        <Eyebrow>{persisted ? "Saved on this device" : "Held on this screen"}</Eyebrow>
        <h2 className="mt-4 text-[clamp(1.7rem,3vw,2.6rem)]">We have your request and are still sending it.</h2>
        <p className="mt-5 text-muted-dark">
          {persisted
            ? "Your request is saved on this device, and we are still sending it to Genesis and will keep trying, including when you come back online. You do not need to fill it in again."
            : "We have your request on this screen and are still sending it to Genesis, and will keep trying while this page is open. Saving to this device is unavailable, so please keep this page open, or send it yourself below."}{" "}
          If you would rather not
          wait, email{" "}
          <a href={`mailto:${contact.email}`} className="border-b border-ink/30 text-ink">
            {contact.email}
          </a>{" "}
          or call {contact.phoneDisplay}.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={retryNow}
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
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-5 border border-line-light bg-paper p-[clamp(22px,2.6vw,34px)]"
    >
      <div className="border-b border-line-light pb-5">
        <Eyebrow>{check ? checkForm.eyebrow : "Consultation request"}</Eyebrow>
        <h2 className="mt-3 text-[clamp(1.45rem,2.4vw,2rem)]">
          {check ? checkForm.title : church ? churchForm.title : "Tell us about the operation."}
        </h2>
        <p className="mt-3 text-[0.9rem] text-muted-dark">
          {check
            ? checkForm.lede
            : church
            ? churchForm.lede
            : "Give us enough context to understand the business and the workflow you want to improve. Detailed technical documentation is not required for the first conversation."}
        </p>
      </div>

      {check ? (
        /* Not named "website": that name is the honeypot below. */
        <label className={field}>
          {checkForm.website} <span aria-hidden="true">*</span>
          <input
            name="church_website"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={checkForm.websitePlaceholder}
            required
            className={control}
          />
        </label>
      ) : null}

      <label className={field}>
        Full Name <span aria-hidden="true">*</span>
        <input name="name" autoComplete="name" defaultValue={initialName} required className={control} />
      </label>

      <div className="grid gap-5 md:grid-cols-2">
        <label className={field}>
          {church ? "Email" : "Work Email"} <span aria-hidden="true">*</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={initialEmail}
            required
            className={control}
          />
        </label>
        <label className={field}>
          Phone <span aria-hidden="true">*</span>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={initialPhone}
            required
            className={control}
          />
        </label>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <label className={field}>
          {church ? churchForm.company : "Company / Operation"} <span aria-hidden="true">*</span>
          <input
            name="company"
            autoComplete="organization"
            defaultValue={initialCompany}
            required
            className={control}
          />
        </label>
        <label className={field}>
          Your Role <span aria-hidden="true">*</span>
          <select name="vertical" defaultValue="" required className={control}>
            <option value="" disabled>
              Select
            </option>
            {church ? (
              churchForm.roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))
            ) : (
              <>
                <option value="Owner">Owner</option>
                <option value="Principal">Principal</option>
                <option value="Loan officer">Loan officer</option>
                <option value="Founder">Founder</option>
              </>
            )}
            <option value="Other">Other</option>
          </select>
        </label>
      </div>

      <div className={church ? "grid gap-5" : "grid gap-5 md:grid-cols-2"}>
        <label className={field}>
          {church ? churchForm.teamSize : "Team Size"} <span aria-hidden="true">*</span>
          <select name="monthly_leads" defaultValue="" required className={control}>
            <option value="" disabled>Select</option>
            {church ? (
              churchForm.staffSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))
            ) : (
              <>
                <option value="Just me">Just me</option>
                <option value="2 to 4">2 to 4</option>
                <option value="5 to 50">5 to 50</option>
                <option value="50+">50+</option>
              </>
            )}
          </select>
        </label>
        {church ? (
          /* A church is a church: no business categories to choose from. */
          <input type="hidden" name="operation_type" value={MINISTRY_OPERATION_TYPE} />
        ) : (
          <label className={field}>
            Operation Type <span aria-hidden="true">*</span>
            <select name="operation_type" defaultValue="" required className={control}>
              <option value="" disabled>Select</option>
              <option value="Service business / trades">Service business / trades</option>
              <option value="Real estate office">Real estate office</option>
              <option value="Private Lending">Funding office</option>
              <option value="Acquisitions / Builder">Acquisitions / builder</option>
              <option value="Other Property-Driven">Other property-driven</option>
              <option value="Other">Other</option>
            </select>
          </label>
        )}
      </div>

      {church ? (
        /* The select lists the business plans; a church plan is named in the starting note. */
        <input type="hidden" name="plan" value="" />
      ) : (
        <label className={field}>
          Where are you starting?
          <select name="plan" defaultValue={normalizedPlan} className={control}>
            <option value="">Not sure yet</option>
            {managedPlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {`Level ${plan.step} ${plan.name}, ${plan.userLimit}, ${plan.priceDisplay} a month ${plan.setupLine}`}
              </option>
            ))}
            <option value="done-for-you">Done For You, scoped on a call</option>
          </select>
        </label>
      )}

      <label className={field}>
        {church ? churchForm.notes : "Where does work slow down today?"}
        <textarea
          name="notes"
          rows={4}
          defaultValue={initialNote}
          placeholder={
            church
              ? churchForm.notesPlaceholder
              : "Describe the current email, Microsoft 365, CRM, document, follow-up, or administrative setup, and the manual handoff creating the most drag…"
          }
          className={`${control} py-4`}
        />
      </label>

      {interest ? <input type="hidden" name="interest" value={interest} /> : null}

      {/* Honeypot. Hidden from people, irresistible to bots. */}
      <input
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-px w-px opacity-0"
      />

      <SubmitButton
        type="submit"
        variant="secondary"
        disabled={status === "submitting"}
      >
        {status === "submitting"
          ? "Sending request…"
          : check
            ? checkForm.submit
            : church
              ? churchForm.submit
              : "Book a Consultation"}
      </SubmitButton>

      <div className="grid gap-2 text-[0.875rem] text-muted-dark">
        {church ? (
          (check ? checkForm.footnotes : churchForm.footnotes).map((line) => <p key={line}>{line}</p>)
        ) : (
          <>
            <p>
              Your inquiry starts a fit conversation. It does not create a managed
              account, finalize implementation scope, or commit either party to a
              deployment.
            </p>
            <p>
              Genesis uses these details only to evaluate fit, prepare for the call,
              and follow up about the request.
            </p>
          </>
        )}
      </div>
    </form>
  );
}
