"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  Check,
  LockSimple,
  Pause,
  Play,
} from "@phosphor-icons/react";
import { useInViewOnce, useReducedMotion } from "@/components/hooks/useMotionPreference";
import {
  demoPersonas,
  demoScenario,
  scenarioDefaultTime,
  type DemoActor,
  type DemoArtifact,
} from "@/lib/demoScenarios";
import { cn } from "@/lib/utils";

/* How long each step holds before autoplay moves on, in milliseconds. Kept long
   enough to read a short card without rushing a visitor. */
const STEP_MS = 7000;

/** The placeholder the scenario data uses for the time the visitor picks. */
const TIME_TOKEN = "%TIME%";

const actorName: Record<DemoActor, string> = {
  ava: "Ava",
  hawk: "Hawk",
  darius: "Darius",
  susan: "Susan",
  you: "You",
};

const actorRole: Record<DemoActor, string> = {
  ava: demoPersonas.find((p) => p.id === "ava")!.role,
  hawk: demoPersonas.find((p) => p.id === "hawk")!.role,
  darius: demoPersonas.find((p) => p.id === "darius")!.role,
  susan: demoPersonas.find((p) => p.id === "susan")!.role,
  you: "Approves",
};

/** Replaces the time token with the visitor's pick, everywhere in a string. */
function fillTime(text: string, time: string): string {
  if (!text.includes(TIME_TOKEN)) return text;
  return text.split(TIME_TOKEN).join(time || "the time you pick");
}

/** A deep copy of an artifact with the time token filled in every string. */
function resolveArtifact(artifact: DemoArtifact, time: string): DemoArtifact {
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return fillTime(value, time);
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, walk(inner)]));
    }
    return value;
  };
  return walk(artifact) as DemoArtifact;
}

/**
 * The reusable interactive Genesis demo. A visitor taps or plays through one
 * scenario while the four AI employees work it and a person approves what goes
 * out. It autoplays once in view, pauses the moment the visitor takes control,
 * on hover, and on keyboard focus; is fully keyboard operable; and respects
 * reduced motion by standing still. The visitor can pick an offered time, which
 * flows into the later cards, and can edit the draft before approving. Every
 * value shown is sample data; nothing is sent anywhere.
 */
export function GenesisDemo({ scenarioId, className }: { scenarioId: string; className?: string }) {
  const scenario = demoScenario(scenarioId);
  const steps = scenario.steps;
  const lastIndex = steps.length - 1;
  /* The time the scenario opens at, restored on restart and replay. */
  const defaultTime = scenarioDefaultTime(scenario) ?? "";

  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const inView = useInViewOnce(rootRef, 0.4);
  const reduced = useReducedMotion();

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  /* True while the demo is on screen. Autoplay only advances while it is, so a
     demo scrolled out of view does not keep progressing unseen. */
  const [visible, setVisible] = useState(true);
  const [interacted, setInteracted] = useState(false);
  const [approved, setApproved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pickedTime, setPickedTime] = useState(defaultTime);
  const [draftText, setDraftText] = useState<string | null>(null);
  /* Edits to any editable draft that is not the approval draft (Susan's prepared
     follow up), kept per step index so they never collide with the approval
     draft or with each other. */
  const [extraDrafts, setExtraDrafts] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");
  /* The exact draft text and time that were approved. Approval binds to this
     version: editing the draft or changing the time clears it, relocks the
     later steps, and asks for approval again. */
  const [approvedSnapshot, setApprovedSnapshot] = useState<{ draft: string; time: string } | null>(null);
  /* True when the persona rail is not scrolled to its end, so a scroll cue
     shows that more employees sit off screen on a narrow phone. */
  const [railAtEnd, setRailAtEnd] = useState(true);
  /* Set when the visitor approves, so focus moves off the removed button. */
  const restoreFocus = useRef(false);

  const step = steps[index];
  const atApproveGate = Boolean(step.approve) && !approved;
  const finished = index >= lastIndex;

  /* The one human approval is a hard gate: until it is approved, no control,
     rail tap, or arrow key may move past it. Once approved, the whole scenario
     opens up. */
  const approvalIndex = steps.findIndex((candidate) => candidate.approve);
  const maxReachable = approvalIndex >= 0 && !approved ? approvalIndex : lastIndex;
  /* The draft the approval is for, used to label the simulated send receipt. */
  const approvalStep = approvalIndex >= 0 ? steps[approvalIndex] : undefined;
  const approvalDraft =
    approvalStep && approvalStep.artifact.kind === "draft" ? approvalStep.artifact : undefined;
  /* The editable draft that feeds the approval: the draft step just before the
     gate. Its edits and the approval step share draftText, so an edit flows into
     the approval. Any other editable draft (Susan's prepared follow up) is
     isolated in extraDrafts, keyed by its own step index. */
  const editableApprovalIndex =
    approvalIndex >= 1 && steps[approvalIndex - 1]?.artifact.kind === "draft" ? approvalIndex - 1 : -1;
  const approvalBoundDraft = index === editableApprovalIndex || index === approvalIndex;

  const resolved = useMemo(() => resolveArtifact(step.artifact, pickedTime), [step.artifact, pickedTime]);

  /* Autoplay begins only once, when the demo scrolls into view, motion is
     allowed, and the visitor has not already taken control. */
  useEffect(() => {
    if (inView && !reduced && !interacted) setPlaying(true);
  }, [inView, reduced, interacted]);

  /* Track whether the demo is on screen, so autoplay pauses when it scrolls
     out of view and resumes when it comes back, rather than progressing
     unseen. useInViewOnce only ever fires once, so this is its own observer. */
  useEffect(() => {
    const element = rootRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.3 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /* The autoplay timer. It never advances past the approval, stops at the end,
     holds while the visitor hovers or keeps focus inside the demo, and pauses
     whenever the demo is off screen. */
  useEffect(() => {
    if (!playing || reduced || atApproveGate || finished || paused || !visible) return;
    const timer = window.setTimeout(() => setIndex((current) => Math.min(current + 1, lastIndex)), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, reduced, atApproveGate, finished, paused, visible, index, lastIndex]);

  useEffect(() => {
    if (finished) setPlaying(false);
  }, [finished]);

  /* Keep the active employee in view as the steps change, scrolling the rail
     itself rather than the page, so later employees do not sit off screen on a
     narrow phone. */
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.children[index] as HTMLElement | undefined;
    if (!rail || !active) return;
    const railRect = rail.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const delta = activeRect.left - railRect.left - (rail.clientWidth - active.clientWidth) / 2;
    rail.scrollBy({ left: delta, behavior: reduced ? "auto" : "smooth" });
  }, [index, reduced]);

  /* Announce the new step, and move focus to the stage when approval removes
     its button so a keyboard visitor is not stranded on nothing. */
  useEffect(() => {
    setAnnouncement(`${actorName[step.actor]}, ${step.action}. ${fillTime(step.caption, pickedTime)}`);
    if (restoreFocus.current) {
      restoreFocus.current = false;
      stageRef.current?.focus({ preventScroll: true });
    }
  }, [index, approved, step.actor, step.action, step.caption, pickedTime]);

  /* Any manual control counts as taking over: autoplay will not restart on its own. */
  const takeControl = useCallback(() => setInteracted(true), []);

  /* Whether the rail is scrolled to its end, so the mobile scroll cue can hide
     once there is nothing more to reveal. */
  const updateRailEdge = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setRailAtEnd(rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateRailEdge();
    window.addEventListener("resize", updateRailEdge);
    return () => window.removeEventListener("resize", updateRailEdge);
  }, [updateRailEdge, steps.length]);

  const goTo = useCallback(
    (next: number) => {
      takeControl();
      setPlaying(false);
      setIndex(Math.max(0, Math.min(next, maxReachable)));
    },
    [maxReachable, takeControl],
  );

  /* Clears an approval when the approved draft or time changes: later steps
     relock and the visitor is sent back to approve the new version. */
  const invalidateApproval = useCallback(() => {
    setApproved(false);
    setApprovedSnapshot(null);
    restoreFocus.current = false;
    if (approvalIndex >= 0) setIndex((current) => Math.min(current, approvalIndex));
    setAnnouncement("The message changed, so it needs your approval again.");
  }, [approvalIndex]);

  const approve = useCallback(() => {
    takeControl();
    const base = approvalDraft ? approvalDraft.body : "";
    // The exact text approved, with the chosen time filled and any edit applied.
    const draft = draftText ?? fillTime(base, pickedTime);
    setApprovedSnapshot({ draft, time: pickedTime });
    setApproved(true);
    setPlaying(false);
    restoreFocus.current = true;
    setIndex((current) => Math.min(current + 1, lastIndex));
  }, [lastIndex, takeControl, approvalDraft, draftText, pickedTime]);

  const pickTime = useCallback(
    (time: string) => {
      takeControl();
      setPlaying(false);
      /* Reselecting the already-chosen time changes nothing: keep any draft edit
         and the existing approval so the shown draft and the receipt stay in
         agreement. Only a real change clears the edit and asks for re-approval. */
      if (time === pickedTime) return;
      setDraftText(null);
      setPickedTime(time);
      setAnnouncement(`Time set to ${time}. The later cards now use it.`);
      if (approved) invalidateApproval();
    },
    [takeControl, pickedTime, approved, invalidateApproval],
  );

  const editDraft = useCallback(
    (value: string) => {
      takeControl();
      setPlaying(false);
      setDraftText(value);
      if (approved) invalidateApproval();
    },
    [takeControl, approved, invalidateApproval],
  );

  /* Editing a non-approval draft (Susan's prepared follow up) is isolated to its
     own step and never touches the approval. */
  const editExtraDraft = useCallback(
    (stepIndex: number, value: string) => {
      takeControl();
      setPlaying(false);
      setExtraDrafts((current) => ({ ...current, [stepIndex]: value }));
    },
    [takeControl],
  );

  const toggleChecklist = useCallback(
    (item: string) => {
      takeControl();
      setPlaying(false);
      const key = `${index}::${item}`;
      setChecked((current) => {
        const next = new Set(current);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
    [index, takeControl],
  );

  const togglePlay = useCallback(() => {
    takeControl();
    if (finished) {
      /* Replay presents a restarted scenario, so the chosen time returns to the
         scenario default rather than carrying a previous pick. */
      setIndex(0);
      setApproved(false);
      setApprovedSnapshot(null);
      setDraftText(null);
      setExtraDrafts({});
      setPickedTime(defaultTime);
      setChecked(new Set());
      /* Under reduced motion the timer never advances, so do not pretend to
         play; the visitor steps through with the arrows or the rail. */
      setPlaying(!reduced);
      return;
    }
    /* Reduced motion: playback is manual, so the control does not toggle a
       timer that will not run. */
    if (reduced) return;
    setPlaying((current) => !current);
  }, [finished, takeControl, reduced, defaultTime]);

  const restart = useCallback(() => {
    takeControl();
    setIndex(0);
    setApproved(false);
    setApprovedSnapshot(null);
    setDraftText(null);
    setExtraDrafts({});
    setPickedTime(defaultTime);
    setChecked(new Set());
    setPlaying(false);
  }, [takeControl, defaultTime]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    /* Arrow keys inside the draft textarea, or any input, move the cursor; they
       must not bubble up and change the demo step. */
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "TEXTAREA" ||
        target.tagName === "INPUT" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(index - 1);
    }
  };

  const status = reduced
    ? "Step through the demo"
    : finished
      ? "Complete"
      : atApproveGate
        ? "Waiting for your approval"
        : playing && !visible
          ? "Paused, off screen"
          : paused
            ? "Paused, pointer here"
            : playing
              ? "Playing"
              : "Paused";

  return (
    <section
      ref={rootRef}
      aria-label={`Interactive Genesis demo: ${scenario.label}`}
      className={cn("mx-auto w-full max-w-[52rem]", className)}
      onKeyDown={onKeyDown}
    >
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>
      <div className="rounded-[12px] border border-line-dark bg-ink-soft/70 p-1 shadow-[0_40px_100px_rgb(0_0_0/0.4)] sm:p-2">
        <div className="overflow-hidden rounded-[8px] bg-paper text-ink">
          {/* top bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-light bg-white/70 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-gold" />
              <span className="font-display text-[0.8rem] font-semibold tracking-[0.16em] text-gold-dark uppercase">
                Genesis workspace
              </span>
            </div>
            <span className="rounded-full border border-line-light bg-paper px-2.5 py-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted-dark uppercase">
              Sample data shown
            </span>
          </div>

          {/* A compact, always visible summary of the four AI employees, so the
              whole team is understandable on a phone before scrolling the rail
              or reaching the employee past the approval gate. Shown only on
              phones; from sm up the rail carries the team. */}
          <ul
            aria-label="The four AI employees in this demo"
            className="grid grid-cols-2 gap-px border-b border-line-light bg-line-light sm:hidden"
          >
            {demoPersonas.map((persona) => (
              <li key={persona.id} className="bg-paper px-3.5 py-2.5">
                <p className="text-[0.95rem] font-semibold tracking-[-0.01em]">{persona.name}</p>
                <p className="text-[0.82rem] text-muted-dark">{persona.role}</p>
              </li>
            ))}
          </ul>

          {/* The reading area pauses on hover and on keyboard focus so a visitor
              is never read over mid read. The playback controls below sit
              outside it, so focusing or clicking Play is an explicit act that
              starts playback rather than being held paused by its own focus. */}
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
            }}
          >
          {/* persona rail: each step keeps a readable width and the row scrolls
              sideways on a narrow phone rather than squeezing the labels. A
              right edge fade and arrow cue the scroll until it reaches the end,
              so later employees are discoverable on a phone. */}
          <div className="relative border-b border-line-light">
          <ol
            ref={railRef}
            onScroll={updateRailEdge}
            className="flex gap-1.5 overflow-x-auto px-3 py-3"
            aria-label="Demo steps"
          >
            {steps.map((railStep, railIndex) => {
              const done = railIndex < index || (railStep.approve ? approved && railIndex <= index : false);
              const current = railIndex === index;
              const locked = railIndex > maxReachable;
              return (
                <li key={railIndex} className="min-w-[8.5rem] shrink-0">
                  <button
                    type="button"
                    onClick={() => goTo(railIndex)}
                    disabled={locked}
                    aria-current={current ? "step" : undefined}
                    title={locked ? "Approve the message to continue" : undefined}
                    className={cn(
                      "flex w-full min-h-11 flex-col items-start gap-0.5 rounded-[6px] border px-3 py-2 text-left transition-colors duration-200",
                      current
                        ? "border-gold bg-ink text-ivory"
                        : done
                          ? "border-line-light bg-white text-ink"
                          : "border-line-light bg-transparent text-muted-dark hover:border-ink/30",
                      /* A locked step shows a lock glyph rather than fading the
                         whole card, so a prospect can still read the full team
                         before unlocking it. */
                      locked && "cursor-not-allowed hover:border-line-light",
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      {done && !current ? (
                        <Check aria-hidden="true" size={15} weight="bold" className="text-signal" />
                      ) : locked ? (
                        <LockSimple aria-hidden="true" size={14} weight="fill" className="text-muted-dark/70" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "font-display text-[0.8rem] font-semibold tabular-nums",
                            current ? "text-gold-light" : "text-muted-dark",
                          )}
                        >
                          {String(railIndex + 1).padStart(2, "0")}
                        </span>
                      )}
                      <span className="text-[0.9rem] font-semibold tracking-[-0.01em]">
                        {actorName[railStep.actor]}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "text-[0.82rem] tracking-[0.04em] uppercase",
                        current ? "text-ivory/75" : "text-muted-dark",
                      )}
                    >
                      {actorRole[railStep.actor]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {!railAtEnd ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 flex items-center bg-gradient-to-l from-paper via-paper/90 to-transparent pr-2 pl-10"
            >
              <span className="grid size-6 place-items-center rounded-full border border-line-light bg-white text-muted-dark shadow-[0_1px_4px_rgb(8_9_14/0.12)]">
                <ArrowRight aria-hidden="true" size={13} weight="bold" />
              </span>
            </div>
          ) : null}
          <span className="sr-only">Scroll sideways to see every employee in this scenario.</span>
          </div>

          {/* stage */}
          <div ref={stageRef} tabIndex={-1} className="px-3 py-4 outline-none sm:px-6 sm:py-6">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full font-display text-[0.8rem] font-semibold",
                  step.actor === "you" ? "bg-ink text-gold-light" : "bg-ink text-ivory",
                )}
              >
                {actorName[step.actor].slice(0, 2)}
              </span>
              <div className="min-w-0">
                <p className="text-[0.95rem] font-semibold tracking-[-0.01em]">
                  {actorName[step.actor]}
                  <span className="ml-2 font-display text-[0.8rem] font-semibold tracking-[0.12em] text-gold-dark uppercase">
                    {step.action}
                  </span>
                </p>
                <p className="mt-1 max-w-[52ch] text-[0.9rem] leading-snug text-muted-dark">
                  {fillTime(step.caption, pickedTime)}
                </p>
              </div>
            </div>

            <div className="mt-5 min-h-[260px]">
              <Artifact
                artifact={resolved}
                approveStep={Boolean(step.approve)}
                approved={approved}
                onApprove={approve}
                pickedTime={pickedTime}
                onPickTime={pickTime}
                draftValue={approvalBoundDraft ? draftText : (extraDrafts[index] ?? null)}
                onEditDraft={approvalBoundDraft ? editDraft : (value) => editExtraDraft(index, value)}
                isChecked={(item) => checked.has(`${index}::${item}`)}
                onToggleChecklist={toggleChecklist}
              />
            </div>
          </div>

          {/* A visible simulated send receipt once the draft is approved: what
              went out, to whom (sample) and when. Nothing is actually sent, and
              it shows the exact version the visitor approved. */}
          {approved && approvalDraft && approvedSnapshot ? (
            <div
              className="border-t border-line-light bg-white/70 px-3 py-4 sm:px-6"
              role="group"
              aria-label="Simulated send receipt"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-[0.78rem] font-semibold tracking-[0.14em] text-gold-dark uppercase">
                  Simulated send receipt
                </p>
                <span className="rounded-full border border-line-light bg-paper px-2.5 py-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted-dark uppercase">
                  Sample, nothing sent
                </span>
              </div>
              <dl className="mt-3 grid gap-1.5 text-[0.84rem]">
                <div className="flex gap-2">
                  <dt className="text-muted-dark">To</dt>
                  <dd className="font-medium">{approvalDraft.to} (sample)</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-muted-dark">Channel</dt>
                  <dd className="font-medium">{approvalDraft.channel}</dd>
                </div>
                {approvalDraft.subject ? (
                  <div className="flex gap-2">
                    <dt className="text-muted-dark">Subject</dt>
                    <dd className="font-medium">{fillTime(approvalDraft.subject, approvedSnapshot.time)}</dd>
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <dt className="text-muted-dark">Sent</dt>
                  <dd className="font-medium">
                    {approvedSnapshot.time
                      ? `At your chosen time, ${approvedSnapshot.time} (sample)`
                      : "Just now (sample)"}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 rounded-[6px] border border-signal/40 bg-signal/5 px-3.5 py-3 text-base leading-relaxed text-ink">
                {approvedSnapshot.draft}
              </p>
              <p className="mt-2 text-[0.76rem] text-muted-dark">
                This is a sample. Nothing was actually sent. It is the exact version you approved.
              </p>
            </div>
          ) : null}
          </div>

          {/* controls */}
          <div className="flex flex-wrap items-center gap-2 border-t border-line-light bg-white/70 px-4 py-3">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="Previous step"
              className="grid size-11 place-items-center rounded-[6px] border border-line-light text-ink transition-colors duration-200 hover:bg-ink hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft aria-hidden="true" size={17} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={reduced && !finished}
              aria-label={finished ? "Replay the demo" : playing ? "Pause the demo" : "Play the demo"}
              title={
                reduced && !finished
                  ? "Reduced motion is on. Step through with the arrows or the steps above."
                  : undefined
              }
              className="grid size-11 place-items-center rounded-[6px] border border-line-light text-ink transition-colors duration-200 hover:bg-ink hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink"
            >
              {finished ? (
                <ArrowClockwise aria-hidden="true" size={17} />
              ) : playing && !paused ? (
                <Pause aria-hidden="true" size={16} weight="fill" />
              ) : (
                <Play aria-hidden="true" size={16} weight="fill" />
              )}
            </button>
            {atApproveGate ? (
              <button
                type="button"
                onClick={approve}
                className="inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-gold-light bg-gold-light px-4 text-[0.8rem] font-bold tracking-[0.02em] text-ink transition-colors duration-200 hover:bg-ivory"
              >
                <Check aria-hidden="true" size={15} weight="bold" />
                Approve this message
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(index + 1)}
                disabled={finished}
                aria-label="Next step"
                className="grid size-11 place-items-center rounded-[6px] border border-line-light text-ink transition-colors duration-200 hover:bg-ink hover:text-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowRight aria-hidden="true" size={17} />
              </button>
            )}
            {index > 0 && !atApproveGate ? (
              <button
                type="button"
                onClick={restart}
                className="ml-1 inline-flex min-h-11 items-center text-[0.78rem] font-semibold text-muted-dark underline decoration-gold/60 underline-offset-4 transition-colors duration-200 hover:text-ink"
              >
                Restart
              </button>
            ) : null}
            <span className="ml-auto flex items-center gap-2 text-[0.72rem] text-muted-dark">
              <span className="tabular-nums">
                {index + 1} / {steps.length}
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-line-light" />
              <span>{status}</span>
            </span>
          </div>
        </div>
      </div>

      {/* end call to action */}
      <div
        className={cn(
          "mt-5 rounded-[8px] border p-5 text-center transition-colors duration-300 sm:p-6",
          finished ? "border-gold/60 bg-ink text-ivory" : "border-line-dark bg-ink/90 text-ivory",
        )}
      >
        <p className="text-[1.05rem] font-light tracking-[-0.02em]">
          {finished ? "That is the whole loop. Four AI employees, one human approval." : fillTime(scenario.outcome, pickedTime)}
        </p>
        <div className="mt-4 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Link
            href={scenario.primaryCta.href}
            className="inline-flex min-h-[48px] items-center justify-center rounded-[6px] border border-gold-light bg-gold-light px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ink transition-colors duration-200 hover:bg-ivory"
          >
            {scenario.primaryCta.label}
          </Link>
          <Link
            href={scenario.secondaryCta.href}
            className="inline-flex min-h-[48px] items-center justify-center rounded-[6px] border border-ivory/35 px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:border-gold-light hover:text-gold-light"
          >
            {scenario.secondaryCta.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── artifact renderers ───────────────────────────────────────────────── */

type ArtifactProps = {
  artifact: DemoArtifact;
  approveStep: boolean;
  approved: boolean;
  onApprove: () => void;
  pickedTime: string;
  onPickTime: (time: string) => void;
  draftValue: string | null;
  onEditDraft: (value: string) => void;
  isChecked: (item: string) => boolean;
  onToggleChecklist: (item: string) => void;
};

function Artifact(props: ArtifactProps) {
  const { artifact } = props;
  switch (artifact.kind) {
    case "thread":
      return <ThreadArtifact artifact={artifact} pickedTime={props.pickedTime} onPickTime={props.onPickTime} />;
    case "task":
      return <TaskArtifact artifact={artifact} isChecked={props.isChecked} onToggle={props.onToggleChecklist} />;
    case "draft":
      return (
        <DraftArtifact
          artifact={artifact}
          approveStep={props.approveStep}
          approved={props.approved}
          onApprove={props.onApprove}
          draftValue={props.draftValue}
          onEditDraft={props.onEditDraft}
        />
      );
    case "pipeline":
      return <PipelineArtifact artifact={artifact} />;
    case "board":
      return <BoardArtifact artifact={artifact} />;
    case "file":
      return <FileArtifact artifact={artifact} />;
  }
}

type ArtifactOf<K extends DemoArtifact["kind"]> = DemoArtifact & { kind: K };

function ThreadArtifact({
  artifact,
  pickedTime,
  onPickTime,
}: {
  artifact: ArtifactOf<"thread">;
  pickedTime: string;
  onPickTime: (time: string) => void;
}) {
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
        {artifact.channel}
      </p>
      <div className="mt-3 grid gap-2.5">
        {artifact.messages.map((message, messageIndex) => (
          <div
            key={messageIndex}
            className={cn("flex flex-col", message.from === "ava" ? "items-end" : "items-start")}
          >
            <div
              className={cn(
                "max-w-[92%] rounded-[10px] px-3.5 py-2.5 text-base leading-snug sm:max-w-[85%]",
                message.from === "ava"
                  ? "rounded-br-[3px] bg-ink text-ivory"
                  : "rounded-bl-[3px] border border-line-light bg-paper text-ink",
              )}
            >
              {message.text}
            </div>
            <span className="mt-1 text-[0.72rem] text-muted-dark">
              {message.name}
              {message.time ? ` · ${message.time}` : ""}
            </span>
          </div>
        ))}
      </div>
      {artifact.offer ? (
        <div className="mt-4 border-t border-line-light pt-3">
          <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-gold-dark uppercase">
            {artifact.offer.label}
          </p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={artifact.offer.label}>
            {artifact.offer.times.map((time) => {
              const active = time === pickedTime;
              return (
                <button
                  key={time}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onPickTime(time)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[0.82rem] font-semibold transition-colors duration-200",
                    active
                      ? "border-gold bg-ink text-ivory"
                      : "border-gold/60 bg-gold/10 text-ink hover:border-gold",
                  )}
                >
                  {active ? <Check aria-hidden="true" size={13} weight="bold" className="text-gold-light" /> : null}
                  {time}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[0.82rem] text-muted-dark">You pick the time. It flows into the next cards.</p>
        </div>
      ) : null}
    </div>
  );
}

function TaskArtifact({
  artifact,
  isChecked,
  onToggle,
}: {
  artifact: ArtifactOf<"task">;
  isChecked: (item: string) => boolean;
  onToggle: (item: string) => void;
}) {
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
          Task card
        </p>
        <span className="rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-gold-dark">
          {artifact.status}
        </span>
      </div>
      <p className="mt-2.5 text-[0.98rem] leading-snug font-medium tracking-[-0.01em]">{artifact.title}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-[0.82rem]">
        <div className="rounded-[6px] border border-line-light bg-paper px-3 py-2">
          <dt className="text-[0.78rem] tracking-[0.1em] text-muted-dark uppercase">Owner</dt>
          <dd className="mt-0.5 font-medium">{artifact.owner}</dd>
        </div>
        <div className="rounded-[6px] border border-line-light bg-paper px-3 py-2">
          <dt className="text-[0.78rem] tracking-[0.1em] text-muted-dark uppercase">Due</dt>
          <dd className="mt-0.5 font-medium">{artifact.due}</dd>
        </div>
      </dl>
      {artifact.checklist ? (
        <ul className="mt-3 grid gap-1.5">
          {artifact.checklist.map((item) => {
            const done = isChecked(item);
            return (
              <li key={item}>
                <button
                  type="button"
                  aria-pressed={done}
                  onClick={() => onToggle(item)}
                  className="flex w-full min-h-9 items-center gap-2 rounded-[4px] px-1 text-left text-[0.84rem] text-ink transition-colors duration-200 hover:bg-paper"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-[4px] border",
                      done ? "border-signal bg-signal text-white" : "border-line-light bg-paper",
                    )}
                  >
                    {done ? <Check size={11} weight="bold" /> : null}
                  </span>
                  <span className={cn(done && "text-muted-dark line-through")}>{item}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function DraftArtifact({
  artifact,
  approveStep,
  approved,
  onApprove,
  draftValue,
  onEditDraft,
}: {
  artifact: ArtifactOf<"draft">;
  approveStep: boolean;
  approved: boolean;
  onApprove: () => void;
  draftValue: string | null;
  onEditDraft: (value: string) => void;
}) {
  const body = draftValue ?? artifact.body;
  /* The draft is editable before it is approved; the approve step shows the
     text as it will send, including any edits the visitor made. */
  const editable = !approveStep;
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
          Draft · {artifact.channel}
        </p>
        {approveStep && approved ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-signal/50 bg-signal/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-ink">
            <Check aria-hidden="true" size={12} weight="bold" className="text-signal" />
            Approved by you
          </span>
        ) : (
          <span className="rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-gold-dark">
            Awaiting approval
          </span>
        )}
      </div>
      <div className="mt-3 grid gap-2 text-[0.84rem]">
        <p>
          <span className="text-muted-dark">To: </span>
          <span className="font-medium">{artifact.to}</span>
        </p>
        {artifact.subject ? (
          <p>
            <span className="text-muted-dark">Subject: </span>
            <span className="font-medium">{artifact.subject}</span>
          </p>
        ) : null}
      </div>
      {editable ? (
        <label className="mt-3 block">
          <span className="font-display text-[0.8rem] font-semibold tracking-[0.12em] text-gold-dark uppercase">
            Edit the draft
          </span>
          <textarea
            value={body}
            onChange={(event) => onEditDraft(event.target.value)}
            rows={4}
            aria-label="Edit the draft message"
            className="mt-1.5 w-full rounded-[6px] border border-line-light bg-paper px-3.5 py-3 text-base leading-relaxed text-ink transition-colors duration-200 focus-visible:border-gold-dark focus-visible:ring-2 focus-visible:ring-gold-dark/30"
          />
        </label>
      ) : (
        <p className="mt-3 rounded-[6px] border border-line-light bg-paper px-3.5 py-3 text-base leading-relaxed text-ink">
          {body}
        </p>
      )}
      {artifact.note ? <p className="mt-2.5 text-[0.76rem] leading-snug text-muted-dark">{artifact.note}</p> : null}
      {approveStep && !approved ? (
        <button
          type="button"
          onClick={onApprove}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-gold-light bg-gold-light px-4 text-[0.8rem] font-bold tracking-[0.02em] text-ink transition-colors duration-200 hover:bg-ivory"
        >
          <Check aria-hidden="true" size={15} weight="bold" />
          Approve this message
        </button>
      ) : null}
    </div>
  );
}

const stageDot: Record<"done" | "current" | "todo", string> = {
  done: "bg-signal border-signal",
  current: "bg-gold border-gold",
  todo: "bg-transparent border-line-light",
};

function PipelineArtifact({ artifact }: { artifact: ArtifactOf<"pipeline"> }) {
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
        Pipeline card
      </p>
      <div className="mt-2.5 rounded-[6px] border border-line-light bg-paper px-3.5 py-3">
        <p className="text-[0.95rem] font-medium tracking-[-0.01em]">{artifact.card.title}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[0.78rem] text-muted-dark">
          {artifact.card.meta.map((meta) => (
            <span key={meta}>{meta}</span>
          ))}
        </p>
      </div>
      <ol className="mt-4 grid gap-0">
        {artifact.stages.map((stage, stageIndex) => (
          <li key={stage.label} className="flex items-center gap-3">
            <span className="flex flex-col items-center self-stretch">
              <span aria-hidden="true" className={cn("size-3 rounded-full border-2", stageDot[stage.state])} />
              {stageIndex < artifact.stages.length - 1 ? (
                <span aria-hidden="true" className="w-px flex-1 bg-line-light" />
              ) : null}
            </span>
            <span
              className={cn(
                "py-1 text-[0.84rem]",
                stage.state === "todo" ? "text-muted-dark" : "font-medium text-ink",
              )}
            >
              {stage.label}
              {stage.state === "current" ? (
                <span className="ml-2 font-display text-[0.7rem] font-semibold tracking-[0.12em] text-gold-dark uppercase">
                  now
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
      {artifact.next ? (
        <p className="mt-3 border-t border-line-light pt-3 text-[0.78rem] leading-snug text-muted-dark">
          {artifact.next}
        </p>
      ) : null}
    </div>
  );
}

function BoardArtifact({ artifact }: { artifact: ArtifactOf<"board"> }) {
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
        Live deal board
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {artifact.lanes.map((lane) => (
          <div key={lane.name} className="rounded-[6px] border border-line-light bg-paper p-3">
            <p className="font-display text-[0.8rem] font-semibold tracking-[0.12em] text-gold-dark uppercase">
              {lane.name}
            </p>
            <ul className="mt-2 grid gap-2">
              {lane.cards.map((card) => (
                <li key={card.title} className="rounded-[6px] border border-line-light bg-white px-3 py-2">
                  <p className="text-[0.84rem] font-medium leading-snug">{card.title}</p>
                  {card.tag ? <p className="mt-0.5 text-[0.72rem] text-muted-dark">{card.tag}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {artifact.note ? <p className="mt-3 text-[0.76rem] leading-snug text-muted-dark">{artifact.note}</p> : null}
    </div>
  );
}

const docState: Record<"received" | "requested", { label: string; className: string }> = {
  received: { label: "Received", className: "border-signal/50 bg-signal/10 text-ink" },
  requested: { label: "Still needed", className: "border-gold/50 bg-gold/10 text-gold-dark" },
};

function FileArtifact({ artifact }: { artifact: ArtifactOf<"file"> }) {
  return (
    <div className="rounded-[8px] border border-line-light bg-white p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-[0.8rem] font-semibold tracking-[0.14em] text-muted-dark uppercase">
          File status
        </p>
        <span className="rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-gold-dark">
          {artifact.status}
        </span>
      </div>
      <p className="mt-2.5 text-[0.98rem] leading-snug font-medium tracking-[-0.01em]">{artifact.name}</p>
      <ul className="mt-3 grid gap-2">
        {artifact.documents.map((document) => {
          const state = docState[document.state];
          return (
            <li
              key={document.label}
              className="flex items-center justify-between gap-3 rounded-[6px] border border-line-light bg-paper px-3 py-2"
            >
              <span className="text-[0.86rem] leading-snug">{document.label}</span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold",
                  state.className,
                )}
              >
                {document.state === "received" ? (
                  <Check aria-hidden="true" size={11} weight="bold" className="text-signal" />
                ) : null}
                {state.label}
              </span>
            </li>
          );
        })}
      </ul>
      {artifact.note ? <p className="mt-3 text-[0.76rem] leading-snug text-muted-dark">{artifact.note}</p> : null}
    </div>
  );
}
