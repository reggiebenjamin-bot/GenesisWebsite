/*
 * The free Genesis Infrastructure Assessment.
 *
 * It asks how work actually moves through an operation, then names where that
 * operation appears to be carrying manual coordination. It is deliberately
 * not a Genesis architecture: the assessment says where the friction seems to
 * be, the Infrastructure Review says what should change, and the engagement
 * builds it. Every finding here is qualitative and hedged, because there is
 * no measurement behind a questionnaire that would justify a number.
 */

import { SYSTEMS_QUESTION, systemsOptions } from "./crm.ts";
import { editionKeyForPersona } from "./editionPlans.ts";
import { managedPlanById, managedPlans, type ManagedPlan, type ManagedPlanId } from "./offers.ts";

export type Choice = { value: string; label: string };

export type Question =
  /* A single-choice question blocks the step until it is answered, unless it
     is marked optional: nonessential discovery should never be a wall. */
  | { id: string; kind: "single"; label: string; help?: string; optional?: boolean; options: readonly Choice[] }
  | { id: string; kind: "multi"; label: string; help?: string; options: readonly Choice[] }
  | { id: string; kind: "text"; label: string; help?: string; placeholder?: string };

export type Step = {
  id: string;
  heading: string;
  questions: readonly Question[];
};

const choices = (...labels: string[]): readonly Choice[] =>
  labels.map((label) => ({ value: label, label }));

/** Steps 1 to 7. The eighth step asks who to send it to, and is its own form. */
export const assessmentSteps: readonly Step[] = [
  {
    id: "business",
    heading: "First, tell us what you're operating.",
    questions: [
      {
        id: "persona",
        kind: "single",
        label: "Which best describes your business?",
        options: [
          ...choices(
            "Service business / trades (HVAC and more)",
            "Agent / Solo Operator",
            "Real Estate Team",
            "Real estate office",
            "Funding office",
            "Investor / Acquisitions",
            "Developer",
            "Church / ministry",
            "Other",
          ),
        ],
      },
      {
        id: "team_size",
        kind: "single",
        label: "How many people actively work inside the operation?",
        /* Split at 25 so the recommendation can route a team past Level 03's
           25 user cap to Genesis Enterprise. */
        options: choices("Just me", "2 to 5", "6 to 15", "16 to 25", "26 to 50", "50+"),
      },
    ],
  },
  {
    id: "leads",
    heading: "How does new business enter the operation?",
    questions: [
      {
        id: "lead_sources",
        kind: "multi",
        label: "Where do new leads or opportunities come from?",
        options: choices(
          "Website",
          "Paid advertising",
          "Referrals",
          "Portal / marketplace leads",
          "Email",
          "Phone",
          "Social media",
          "Networking",
          "Internal sourcing",
          "Other",
        ),
      },
      {
        id: "lead_response",
        kind: "single",
        optional: true,
        label:
          "When a new lead or opportunity arrives, how consistently does the next action happen automatically or through a defined process?",
        options: choices(
          "Almost always",
          "Usually",
          "Sometimes",
          "Rarely",
          "It depends on someone noticing it",
        ),
      },
    ],
  },
  {
    id: "systems",
    heading: "Where does the work live?",
    questions: [
      {
        id: "systems_used",
        kind: "multi",
        label: "Which systems are part of your current operation?",
        options: choices(
          "CRM",
          "Email",
          "Calendar",
          "Text / SMS",
          "Phone / telephony",
          "Cloud storage",
          "Microsoft 365",
          "Google Workspace",
          "Transaction management software",
          "Loan / lending software",
          "Spreadsheets",
          "Project management",
          "Other",
        ),
      },
      {
        id: "systems",
        kind: "single",
        optional: true,
        label: SYSTEMS_QUESTION,
        help: "Optional. Genesis reviews your current setup on the call and keeps what works.",
        options: choices(...systemsOptions.map((option) => option.label)),
      },
      {
        id: "manual_transfer_frequency",
        kind: "single",
        optional: true,
        label: "How often does someone manually move information between these systems?",
        options: choices("Rarely", "Occasionally", "Every day", "Constantly"),
      },
    ],
  },
  {
    id: "follow-up",
    heading: "What still depends on someone remembering?",
    questions: [
      {
        id: "follow_up_process",
        kind: "single",
        label: "How is follow-up handled today?",
        options: choices(
          "Mostly automated",
          "Defined process with manual steps",
          "CRM reminders",
          "Individual team members manage it",
          "Mostly from memory / inbox",
          "It varies depending on the deal or lead",
        ),
      },
      {
        id: "communication_channels",
        kind: "multi",
        label: "Where does important communication happen?",
        options: choices(
          "Email",
          "Text",
          "Phone",
          "CRM",
          "Teams / Slack",
          "Personal inboxes",
          "Multiple places depending on the person",
        ),
      },
    ],
  },
  {
    id: "deals",
    heading: "How does information move once work becomes active?",
    questions: [
      {
        id: "document_storage",
        kind: "single",
        optional: true,
        label: "Where are deal or client documents primarily stored?",
        options: choices(
          "One organized system",
          "CRM",
          "Cloud drive",
          "Email",
          "Shared folders",
          "Multiple locations",
          "Depends on the employee",
        ),
      },
      {
        id: "handoff_quality",
        kind: "single",
        optional: true,
        label: "When a deal changes hands, does the next person usually have the context they need?",
        options: choices(
          "Yes, consistently",
          "Usually",
          "Sometimes",
          "Rarely",
          "They normally have to ask someone",
        ),
      },
    ],
  },
  {
    id: "pressure",
    heading: "What gets harder as the business grows?",
    questions: [
      {
        id: "operational_pain_points",
        kind: "multi",
        label: "Which problems are you experiencing?",
        options: choices(
          "Leads slipping through",
          "Inconsistent follow-up",
          "Too many systems",
          "Re-entering information",
          "Documents difficult to find",
          "Poor pipeline visibility",
          "Team handoffs",
          "Too much owner involvement",
          "Repetitive administrative work",
          "Communication scattered across systems",
          "Processes living in people's heads",
          "Difficulty knowing what needs attention next",
          "Other",
        ),
      },
      {
        id: "growth_breakpoint",
        kind: "text",
        label: "If volume increased significantly next month, what would break first?",
        placeholder: "The part of the operation you would worry about…",
      },
      {
        id: "desired_outcomes",
        kind: "multi",
        label: "What would you most like the operation to do better?",
        options: choices(
          "Respond to leads consistently",
          "Automate follow-up",
          "Connect existing systems",
          "Improve CRM workflows",
          "Organize deal information",
          "Improve team handoffs",
          "Automate document workflows",
          "Make operational information easier to find",
          "Reduce repetitive admin",
          "Improve pipeline visibility",
          "Use AI across the business",
          "Not sure yet",
        ),
      },
    ],
  },
];

/** Every question a step asks, flattened, in order. */
export const assessmentQuestions: readonly Question[] = assessmentSteps.flatMap(
  (step) => step.questions,
);

/** A single answer is one choice; a multi answer is a list of them. */
export type Answers = Record<string, string | string[] | undefined>;

const one = (answers: Answers, id: string) =>
  typeof answers[id] === "string" ? (answers[id] as string) : "";
const many = (answers: Answers, id: string) =>
  Array.isArray(answers[id]) ? (answers[id] as string[]) : [];

/** How many of these signals the answers carry. */
const signals = (...tests: boolean[]) => tests.filter(Boolean).length;

export type ResultCategory = {
  id: string;
  title: string;
  body: string;
  /** The areas this points at, for the summary's review list. */
  review: string;
};

type Finding = ResultCategory & { weight: number };

/*
 * Each category and the answers that point at it. A category only appears
 * when the answers actually carry a signal for it. Nothing is shown to fill
 * a quota, and nothing is scored into a percentage it could not support.
 */
const categories: readonly (ResultCategory & { weight: (answers: Answers) => number })[] = [
  {
    id: "follow-up-dependency",
    title: "Follow-Up Dependency",
    body: "Important next actions still appear to depend on people noticing, remembering, or manually initiating them.",
    review: "Lead intake → follow-up",
    weight: (a) =>
      signals(
        ["Mostly from memory / inbox", "Individual team members manage it"].includes(
          one(a, "follow_up_process"),
        ),
        one(a, "follow_up_process") === "It varies depending on the deal or lead",
        ["Sometimes", "Rarely", "It depends on someone noticing it"].includes(
          one(a, "lead_response"),
        ),
        many(a, "operational_pain_points").includes("Inconsistent follow-up"),
        many(a, "operational_pain_points").includes("Leads slipping through"),
      ),
  },
  {
    id: "system-fragmentation",
    title: "System Fragmentation",
    body: "Important business information is spread across systems that require people to move or reconcile context manually.",
    review: "CRM → communication",
    weight: (a) =>
      signals(
        many(a, "systems_used").length >= 5,
        many(a, "systems_used").length >= 8,
        ["Every day", "Constantly"].includes(one(a, "manual_transfer_frequency")),
        many(a, "operational_pain_points").includes("Too many systems"),
        many(a, "operational_pain_points").includes("Communication scattered across systems"),
      ),
  },
  {
    id: "handoff-friction",
    title: "Handoff Friction",
    body: "Deals or clients can change hands without all of the relevant information moving with them.",
    review: "Team handoffs",
    weight: (a) =>
      signals(
        ["Sometimes", "Rarely"].includes(one(a, "handoff_quality")),
        one(a, "handoff_quality") === "They normally have to ask someone",
        many(a, "operational_pain_points").includes("Team handoffs"),
      ),
  },
  {
    id: "document-friction",
    title: "Document Friction",
    body: "Documents and transaction information may require unnecessary searching, requesting, or manual organization.",
    review: "Deal context → documents",
    weight: (a) =>
      signals(
        ["Multiple locations", "Depends on the employee"].includes(one(a, "document_storage")),
        ["Email", "Shared folders"].includes(one(a, "document_storage")),
        many(a, "operational_pain_points").includes("Documents difficult to find"),
      ),
  },
  {
    id: "owner-dependency",
    title: "Owner Dependency",
    body: "The operation appears to depend heavily on the owner, or on a small number of people, to remember how work moves.",
    review: "Operational visibility",
    weight: (a) =>
      signals(
        many(a, "operational_pain_points").includes("Too much owner involvement"),
        many(a, "operational_pain_points").includes("Processes living in people's heads"),
        one(a, "follow_up_process") === "Mostly from memory / inbox",
      ),
  },
  {
    id: "visibility-gaps",
    title: "Visibility Gaps",
    body: "Important pipeline or workflow information may not be easy to see without checking several systems.",
    review: "Operational visibility",
    weight: (a) =>
      signals(
        many(a, "operational_pain_points").includes("Poor pipeline visibility"),
        many(a, "operational_pain_points").includes("Difficulty knowing what needs attention next"),
        many(a, "communication_channels").includes("Multiple places depending on the person"),
        many(a, "communication_channels").length >= 4,
      ),
  },
  {
    id: "repetitive-manual-work",
    title: "Repetitive Manual Work",
    body: "Repeatable operating tasks still require significant manual coordination.",
    review: "Repeatable operating work",
    weight: (a) =>
      signals(
        many(a, "operational_pain_points").includes("Repetitive administrative work"),
        many(a, "operational_pain_points").includes("Re-entering information"),
        one(a, "manual_transfer_frequency") === "Constantly",
      ),
  },
];

/**
 * The areas the answers actually point at, strongest first, capped at three.
 * An operation that reports little friction gets a short list, not a padded
 * one: naming a problem the answers do not describe would be a worse result
 * than naming none.
 */
export function assessmentFindings(answers: Answers): readonly ResultCategory[] {
  const found: Finding[] = categories
    .map(({ weight, ...category }) => ({ ...category, weight: weight(answers) }))
    .filter((category) => category.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  return found.slice(0, 3).map((finding) => ({
    id: finding.id,
    title: finding.title,
    body: finding.body,
    review: finding.review,
  }));
}

/** The distinct areas a review would look at, in the order they were found. */
export function reviewAreas(findings: readonly ResultCategory[]): readonly string[] {
  return [...new Set(findings.map((finding) => finding.review))];
}

/* ── the Level that fits ─────────────────────────────────────────────────
 *
 * The free check promises "the Level that fits", so the result names a
 * provisional Level with its reason, its approved price, setup and user limit,
 * and a direct action. It is deliberately provisional: a short review call
 * confirms it. Team size drives it, because the Levels are priced by user
 * count; persona only decides which edition the checkout opens in. A team past
 * the 25 user cap on Level 03 is routed to Enterprise, a church to Genesis
 * Ministry, and a missing team size says so plainly rather than guessing. */

export type AssessmentAction = {
  label: string;
  href: string;
  /** True when the link opens a live checkout, so the UI renders it as a plain
      anchor that is never prefetched. */
  checkout?: boolean;
};

export type AssessmentRecommendation = {
  kind: "level" | "enterprise" | "ministry" | "insufficient";
  /** The heading, e.g. "Level 02, Grow" or "Genesis Enterprise". */
  title: string;
  /** Why this fits, in plain words tied to the team size and the user limit. */
  rationale: string;
  /** The approved price line, when a Level fits. */
  priceLine?: string;
  action: AssessmentAction;
};

/** The team size to the Level it points at, or Enterprise past the 25 user cap. */
const sizeToPlan: Readonly<Record<string, ManagedPlanId | "enterprise">> = {
  "Just me": "managed-750",
  "2 to 5": "managed-1750",
  "6 to 15": "managed-4500",
  "16 to 25": "managed-4500",
  "26 to 50": "enterprise",
  "50+": "enterprise",
};

function levelRationale(size: string, plan: ManagedPlan): string {
  switch (plan.id) {
    case "managed-750":
      return "You run the operation on your own, so Level 01 fits: one user, with answering, missed call text back, and quote follow up in one place.";
    case "managed-1750":
      return "With a team of up to 5, Level 02 tracks follow up and handoffs across your people and the tools they use, not left to memory.";
    default:
      return `With ${size.toLowerCase()} people, Level 03 covers up to 25 users, with answering, follow up, scheduling, and reporting across teams.`;
  }
}

/**
 * The provisional Level recommendation for a set of answers. Pure and
 * synchronous, so the device can show it without a round trip.
 */
export function recommendLevel(answers: Answers): AssessmentRecommendation {
  const persona = one(answers, "persona");
  const size = one(answers, "team_size");

  if (persona === "Church / ministry") {
    return {
      kind: "ministry",
      title: "Genesis Ministry",
      rationale:
        "You run a church, so Genesis Ministry fits better than the business Levels. It starts at $149 a month, with no setup fee.",
      action: { label: "See the Ministry plans", href: "/ministry#levels" },
    };
  }

  if (!size) {
    return {
      kind: "insufficient",
      title: "A short call will settle the Level",
      rationale:
        "You did not say how many people work inside the operation, so we are not pointing at one Level yet. A short review call settles which Level fits and what it costs.",
      action: { label: "Book a time to review it", href: "/contact?interest=Free+business+check" },
    };
  }

  const target = sizeToPlan[size] ?? "managed-1750";

  if (target === "enterprise") {
    return {
      kind: "enterprise",
      title: "Genesis Enterprise",
      rationale: `With ${size.toLowerCase()} people you are past the 25 user cap on Level 03, so Genesis Enterprise is scoped with you on a call.`,
      action: { label: "Talk about Enterprise", href: "/enterprise" },
    };
  }

  const plan = managedPlanById(target) ?? managedPlans[1];
  const editionKey = editionKeyForPersona(persona);
  return {
    kind: "level",
    title: `Level ${plan.step}, ${plan.name}`,
    rationale: levelRationale(size, plan),
    priceLine: `${plan.priceDisplay} a month, ${plan.setupLine}. ${plan.userLimit}.`,
    action: {
      label: `Start Level ${plan.step}`,
      href: `/start/${plan.monthlyPriceUsd}?edition=${editionKey}`,
      checkout: true,
    },
  };
}

/* ── the words on the page ───────────────────────────────────────────── */

export const assessmentCopy = {
  eyebrow: "Free Business Check",
  headline: "See where your calls and leads are falling through.",
  summary: [
    "Answer a few quick questions, most of them optional, and get a plain written snapshot of where calls and leads look like they slip, plus the Level that fits.",
  ],
  cta: "Get your free business check",
  note: "No purchase required.",
  /** Shown by the progress indicator so the fast path is clear before starting:
      only two answers are required and the rest can be skipped. */
  shortRoute:
    "Only your business type and team size are required. You can skip the rest and jump straight to your results.",
  /** The eighth step. */
  contact: {
    heading: "Where should we send your business check?",
    submit: "Show My Business Check",
    consent: "I'd like Genesis to review my results with me.",
  },
  results: {
    eyebrow: "Business Check Snapshot",
    intro:
      "Based on your answers, these are the places where calls, replies, bookings, and handoffs look most likely to slip.",
    /** Shown when the answers describe an operation that is already connected. */
    clear:
      "Your answers do not point strongly at any one area. That usually means the operation is holding together well today, and the useful conversation is about what happens as volume grows.",
    caveat:
      "This is a directional snapshot, not a finalized plan.",
    /** The provisional Level recommendation block. */
    fit: {
      eyebrow: "The Level that fits",
      note: "A provisional fit from your answers. A short review call confirms it.",
    },
    ctaHeadline: "Want us to map what should change?",
    ctaBody:
      "A Genesis review looks at your business check with you, sees how calls, replies, follow up, and handoffs move today, and shows where Genesis would take the most work off your team.",
    ctaPrimary: "Book a time to review it",
  },
} as const;

/**
 * The person's assessment answers as readable lines, in form order:
 * "<question label>: <answer>". Unanswered questions are left out.
 */
export function assessmentAnswerLines(answers: Record<string, string | undefined>): string[] {
  const lines: string[] = [];
  for (const question of assessmentQuestions) {
    const answer = (answers[question.id] ?? "").trim();
    if (!answer) continue;
    lines.push(`${question.label.replace(/[:?\s]+$/, "")}: ${answer}`);
  }
  return lines;
}
