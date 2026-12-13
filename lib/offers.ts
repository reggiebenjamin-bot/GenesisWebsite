/**
 * The two ways to use Genesis — the one source the website reads for offer
 * wording and prices.
 *
 * The live three-product catalog and its approved one-time launch prices are
 * the source of truth for Genesis Tools. Where
 * the mandate requires an entitlement to exist in data but has not defined it
 * yet (included users, connected accounts, integrations, implementation,
 * support), the field is `null`, and the site renders nothing for it.
 *
 * This is deliberately separate from lib/products.ts. That file holds the
 * earlier custom-build implementation catalog, which the consultation form and
 * API still validate against and which its contract tests pin.
 *
 * No path aliases in this file: tests import it directly under Node.
 */

export type OfferPathId = "agent" | "custom-infrastructure";

export type OfferPath = {
  id: OfferPathId;
  /** The selector label a visitor chooses. */
  label: string;
  /** The page dedicated to this path. */
  href: "/tools" | "/solutions";
  /** The Genesis offer that path presents. */
  product: string;
  /** How the visitor would describe the need. */
  intent: string;
  /** TOOLS = help me do this task. MANAGED = help my business operate this way. */
  distinction: string;
  /** The relationship in one line. */
  relationship: string;
};

export const DEFAULT_OFFER_PATH: OfferPathId = "agent";

export const offerPaths: readonly OfferPath[] = [
  {
    id: "agent",
    label: "Agent",
    href: "/tools",
    product: "Genesis Tools",
    intent: "I want to solve a specific task myself.",
    distinction: "Help me do this task.",
    relationship: "I use Genesis.",
  },
  {
    id: "custom-infrastructure",
    label: "Custom Infrastructure",
    href: "/solutions",
    product: "Genesis Managed AI",
    intent: "I want AI operating across my business.",
    distinction: "Help my business operate this way.",
    relationship: "Genesis works inside my business.",
  },
];

export function isOfferPathId(value: string): value is OfferPathId {
  return offerPaths.some((path) => path.id === value);
}

/* ── the site-wide path choice ───────────────────────────────────────────
   The chosen path lives on <html data-offer-path>. An inline script sets it
   before first paint (from the URL hash, the page, or the session), and CSS
   shows the matching content, so a returning visitor never sees the other
   path flash first. */

export const OFFER_PATH_ATTRIBUTE = "data-offer-path";
export const OFFER_PATH_STORAGE_KEY = "genesis-offer-path";

/** Hashes from the previous pricing page that still select a path. */
export const offerPathHashAliases: Readonly<Record<string, OfferPathId>> = {
  mini: "agent",
  infrastructure: "custom-infrastructure",
};

/** Pages that belong to one path, and so always show it as chosen: the
    tools and each tool's own page, and the managed page. */
export const offerPathByPage: Readonly<Record<string, OfferPathId>> = {
  "/tools": "agent",
  "/tools/deal-architect": "agent",
  "/tools/deal-packager": "agent",
  "/tools/capital-advisor": "agent",
  "/workspace/deal-architect": "agent",
  "/workspace/deal-packager": "agent",
  "/workspace/capital-advisor": "agent",
  "/solutions": "custom-infrastructure",
};

/** Pages that show both paths and switch between them in place. The pricing page
    shows the Levels first and the tools below, so it has no switch. */
export const offerPathSwitchPages: readonly string[] = ["/"];

export type OfferPathPageKind =
  | { kind: "switch" }
  | { kind: "page"; path: OfferPathId }
  | { kind: "neutral" };

/** How the navigation toggle behaves on a given page. */
export function offerPathPageKind(pathname: string): OfferPathPageKind {
  if (offerPathSwitchPages.includes(pathname)) return { kind: "switch" };
  const path = offerPathByPage[pathname];
  return path ? { kind: "page", path } : { kind: "neutral" };
}

/** A path named by a URL hash, including the previous page's hashes. */
export function offerPathFromHash(hash: string): OfferPathId | null {
  const value = hash.replace(/^#/, "");
  if (isOfferPathId(value)) return value;
  return offerPathHashAliases[value] ?? null;
}

/**
 * A path's homepage: the homepage with that path chosen. Where the toggle
 * links instead of switching in place, this is where it leads.
 */
export function offerPathHomeHref(path: OfferPathId): `/#${OfferPathId}` {
  return `/#${path}`;
}

export const genesisPositioning = {
  category: "AI for growing businesses",
  /** The core belief, and the Custom Infrastructure hero's headline. */
  belief: "Texas service businesses lose work in the gap between the call and the follow up.",
  summary:
    "Genesis is your AI team. It answers the phone, follows up on leads, books the work, and keeps the office moving for service businesses, real estate teams and funding offices.",
  /** The brand in one sentence: the footer, and the organization record. */
  brandDescription:
    "Genesis is your AI team. It answers the phone, follows up on leads, books the work, and keeps the office moving for service businesses, real estate teams and funding offices.",
  domains: [
    "Communication",
    "Sales",
    "Deal flow",
    "Knowledge",
    "Workflow",
    "Execution",
  ],
} as const;

/** The Genesis thesis section: the six domains' reason for being. */
export const genesisThesis = {
  eyebrow: "The Genesis thesis",
  headline: "Growth should create leverage, not more operational drag.",
  body: [
    "Most service businesses do not have a shortage of software. They have work scattered between calls, texts, inboxes, CRMs, documents, spreadsheets, follow-up systems, employees, and processes that still depend on someone remembering what happens next.",
    "Genesis is built around a different idea: as the business grows, the operation should become more connected, more informed, and more capable of carrying repeatable work.",
    "That means turning communication, sales activity, deal flow, business knowledge, workflows, and execution into a connected system the business can keep using and improving.",
  ],
  closing: "The goal is not more AI inside the business. The goal is a better-operating business.",
} as const;

/**
 * The homepage opens with a title for each path, over the same hawk. The
 * accent is the closing phrase, set in gold.
 */
export const pathHeroes: Readonly<
  Record<OfferPathId, { eyebrow: string; title: string; accent: string; summary: string }>
> = {
  agent: {
    eyebrow: "Genesis Tools",
    title: "Solve a specific business problem",
    accent: "with Genesis.",
    summary:
      "Get clear answers to big business decisions in minutes. Simple tools to size up an opportunity, pitch it and plan the money behind it.",
  },
  "custom-infrastructure": {
    eyebrow: genesisPositioning.category,
    title: "Texas service businesses lose work in the gap",
    accent: "between the call and the follow up.",
    summary:
      "Genesis is a team of AI employees that answers the phone, follows up on quotes, confirms the visit, and keeps the job moving. New outreach waits for your approval, and routine replies follow the rules you set.",
  },
};

/* ── Genesis Tools ─────────────────────────────────────────────────────── */

export type ToolId = "deal-architect" | "deal-packager" | "capital-advisor";
export type ToolJob = "Evaluate" | "Present" | "Finance";

/*
 * The one-time Genesis Tools are retired: /tools and /tools/* redirect to
 * /pricing. Their legacy per-use prices have been removed from code; only the
 * unit descriptor stays for the copy that still reads "per analysis".
 */
export type ToolPrice = {
  /** What one run produces, e.g. "analysis". No price. */
  unit: "analysis" | "package" | "capital plan";
};

export type GenesisTool = {
  id: ToolId;
  number: string;
  /** The independent job this product owns in the catalog. */
  job: ToolJob;
  name: string;
  marketingHref: `/tools/${ToolId}`;
  workspaceHref: `/workspace/${ToolId}`;
  promise: string;
  purpose: string;
  /** Who brings it work, where the copy names them. */
  primaryUsers: string | null;
  price: ToolPrice;
  /** The tool in one short line: its headline on the homepage card. */
  tagline: string;
  /** What the homepage card says under the headline. */
  body: string;
  /** Three things it does, a few words each, for its homepage card. */
  keyPoints: readonly [string, string, string];
  /** How the tools page presents it: its own headline and body. */
  hub: { headline: string; body: readonly string[] };
  /** How the pricing page presents it. */
  pricing: { for: string; get: readonly [string, string, string] };
  /** A short, representative subset of what the tool produces or supports. */
  highlights: readonly string[];
  /** Everything it can produce, where the copy lists it. */
  outputs?: readonly string[];
  /** The structured steps or intake areas the tool works through. */
  structure: { label: string; steps: readonly string[] };
};

export const toolsOverview = {
  product: "Genesis Tools",
  headline: "Choose the real estate job you need to complete.",
  summary: "Three focused, self serve products, each with its own page.",
  examples: [
    "Evaluate this opportunity.",
    "Present this deal.",
    "Review this capital plan.",
  ],
  invitation: {
    title: "Want to experience Genesis first?",
    description: "Try focused AI tools built around real estate workflows.",
  },
  /** The Genesis Tools section on the homepage. */
  home: {
    headline: "Three jobs. Three focused products.",
    summary:
      "Evaluate, present, or finance the deal with the product built for that job. View an example and prepare a brief for free, then pay once for your finished result.",
  },
  /** The tools page. */
  page: {
    headline: "Three jobs. Three focused products.",
    summary:
      "Choose the product for the job in front of you. Each has a read-only example, a free brief, and a one-time price for the finished result.",
    cta: "View the Products",
    introEyebrow: "Evaluate · Present · Finance",
    introHeadline: "Start with the outcome you need.",
    introBody:
      "The products are equally important and independent. Use one on its own, or move between them when the same deal creates another job.",
  },
  /** The Genesis Tools half of the pricing page. */
  pricing: {
    headline: "I want to solve a specific problem myself.",
    body: "Focused products for individual real estate workflows.",
    cta: "See Genesis Tools",
  },
} as const;

export const genesisTools: readonly GenesisTool[] = [
  {
    id: "deal-architect",
    number: "01",
    job: "Evaluate",
    name: "Deal Architect",
    marketingHref: "/tools/deal-architect",
    workspaceHref: "/workspace/deal-architect",
    promise: "Bring us the opportunity. Deal Architect helps you understand the deal.",
    purpose:
      "Help a real estate professional understand an opportunity before deciding how to pursue it.",
    primaryUsers:
      "Investors, wholesalers, agents, acquisition professionals, and operators evaluating a transaction.",
    price: { unit: "analysis" },
    tagline: "Understand the deal before you pursue it.",
    body: "Bring the opportunity and your assumptions. Deal Architect organizes the transaction, calculates the financial metrics that can be calculated, identifies missing information, and helps you understand what deserves attention next.",
    keyPoints: [
      "Project cost and cash required",
      "Risks, assumptions, and missing information",
      "Questions and suggested next actions",
    ],
    hub: {
      headline: "Understand the opportunity before deciding how to pursue it.",
      body: [
        "Deal Architect structures the transaction around the information that matters, performs deterministic calculations from your inputs, identifies missing information and risk flags, and helps frame the questions and next actions that deserve attention.",
      ],
    },
    pricing: {
      for: "Understand the deal before you pursue it.",
      get: [
        "Transaction calculations from supplied inputs",
        "Risks, assumptions, and missing information",
        "Suggested questions and next actions",
      ],
    },
    highlights: [
      "Total project cost and estimated cash requirement",
      "Missing information and risk flags",
      "Plausible transaction structures and financing categories",
      "Suggested next actions",
    ],
    structure: {
      label: "Structured workflow",
      steps: [
        "Property",
        "Acquisition",
        "Rehab / Development",
        "ARV / Value / Rent",
        "Financing",
        "Borrower / Sponsor, where relevant",
        "Exit assumptions",
        "Analysis",
      ],
    },
  },
  {
    id: "deal-packager",
    number: "02",
    job: "Present",
    name: "Deal Packager",
    marketingHref: "/tools/deal-packager",
    workspaceHref: "/workspace/deal-packager",
    promise: "Turn scattered deal details into a clear, professional package.",
    purpose:
      "Help a real estate professional organize deal facts, evidence, and supporting documents into a presentation-ready package.",
    primaryUsers: null,
    price: { unit: "package" },
    tagline: "Present the deal with clarity.",
    body: "Organize the property, project, numbers, strategy, and evidence into a polished package for the audience you choose without inventing facts or implying approval.",
    keyPoints: ["Structured deal narrative", "Evidence and assumptions", "Professional shareable package"],
    hub: {
      headline: "Turn scattered deal information into a package people can review.",
      body: [
        "Deal Packager organizes the property, project, financial story, strategy, and evidence into a clear package for funding offices, partners, investors, or buyers.",
        "It presents the information you provide. It does not invent evidence, promise approval, or make a recipient's decision.",
      ],
    },
    pricing: {
      for: "Turn your deal into a professional, review-ready package.",
      get: [
        "Audience-ready deal narrative",
        "Key numbers, evidence, and assumptions",
        "Shareable package and missing-information review",
      ],
    },
    highlights: [
      "Executive deal summary",
      "Property, project, and strategy narrative",
      "Key numbers, evidence, and assumptions",
      "Professional shareable package",
    ],
    outputs: [
      "Executive deal summary",
      "Borrower / sponsor profile",
      "Property and project summary",
      "Sources and uses",
      "Deal strategy and request",
      "Exit strategy",
      "Risks and missing information",
      "Document checklist",
      "Professional review-ready package",
    ],
    structure: {
      label: "Package builder",
      steps: ["Audience", "Property", "Project", "Numbers", "Strategy", "Evidence"],
    },
  },
  {
    id: "capital-advisor",
    number: "03",
    job: "Finance",
    name: "Capital Advisor",
    marketingHref: "/tools/capital-advisor",
    workspaceHref: "/workspace/capital-advisor",
    promise: "Review your capital plan before you make the request.",
    purpose:
      "Help a real estate professional review user-provided financing assumptions, understand capital readiness, and prepare a clear capital request.",
    primaryUsers: null,
    price: { unit: "capital plan" },
    tagline: "Review the capital before you request it.",
    body: "Bring the deal facts and your financing assumptions. Capital Advisor structures sources and uses, surfaces readiness gaps, and prepares a clear request without fabricating rates, terms, or funding interest.",
    keyPoints: [
      "Your capital assumptions in context",
      "Readiness gaps and questions",
      "Clear capital request",
    ],
    hub: {
      headline: "Review your capital plan and prepare a stronger request.",
      body: [
        "Capital Advisor reviews the financing assumptions you provide, organizes sources and uses, surfaces readiness gaps, and prepares a clear capital request.",
        "It does not quote live rates, promise terms, approve financing, or replace a licensed financial professional.",
      ],
    },
    pricing: {
      for: "Review financing assumptions and prepare one capital plan.",
      get: [
        "Capital assumptions and cash requirement",
        "Sources, uses, and readiness review",
        "Professional capital request summary",
      ],
    },
    highlights: [
      "Financing assumptions from your inputs",
      "Sources and uses",
      "Capital readiness review",
      "Capital request summary",
    ],
    outputs: [
      "Financing assumption review",
      "Sources and uses",
      "Estimated cash requirement from supplied inputs",
      "Capital readiness gaps",
      "Questions to resolve",
      "Professional capital request summary",
    ],
    structure: {
      label: "Capital plan",
      steps: [
        "Deal facts",
        "Borrower / Sponsor",
        "Sources and uses",
        "Scenario assumptions",
        "Readiness",
        "Request summary",
      ],
    },
  },
];

/**
 * The three independent jobs available from the catalog. Their array
 * order is a catalog order, not a required sequence for the customer.
 */
export const toolFlow = {
  eyebrow: "Three equal products",
  headline: "Choose the job you need now.",
} as const;

export const toolJourney: readonly {
  tool: ToolId;
  task: string;
  /** When this tool applies, in a few words, for the flow card's label. */
  cue: string;
  description: string;
}[] = [
  {
    tool: "deal-architect",
    task: "Evaluate this opportunity.",
    cue: "Evaluate",
    description:
      "Understand the opportunity, the assumptions behind it, and what is still unknown.",
  },
  {
    tool: "deal-packager",
    task: "Present this deal.",
    cue: "Present",
    description:
      "Turn the facts, story, and evidence into a professional package for the audience you choose.",
  },
  {
    tool: "capital-advisor",
    task: "Finance this plan.",
    cue: "Finance",
    description:
      "Review supplied financing assumptions, find readiness gaps, and prepare a clear capital request.",
  },
];

export const toolsToManaged = {
  headline: "The problem is bigger than one deal?",
  body: "If the same operational problems keep showing up across your CRM, communication, follow-up, documents, team, and workflows, that is where Genesis Managed AI begins.",
  action: "Explore Genesis Managed AI",
} as const;

/** How Deal Architect labels every figure, so nothing speculative reads as fact. */
export const dataProvenance = [
  "Known",
  "User provided",
  "Calculated",
  "Estimated",
  "Missing",
] as const;

export type DataProvenance = (typeof dataProvenance)[number];

/** What each provenance label means, in the reader's terms. */
export const dataProvenanceMeaning: Readonly<Record<DataProvenance, string>> = {
  Known: "Established facts about the property or transaction.",
  "User provided": "Information and figures supplied by you.",
  Calculated: "Derived from supplied inputs using deterministic formulas.",
  Estimated: "An estimate, clearly labeled so it is not mistaken for fact.",
  Missing: "Information that has not been supplied and is reported as missing rather than guessed.",
};

/** How Deal Architect handles numbers, in short points. */
export const numbersHandled = {
  title: "Formulas calculate. Genesis interprets.",
  points: ["Deterministic math first", "Every figure labeled by source", "Missing stays missing"],
} as const;

/** Never produced by inference. When it is not supplied, it is reported missing. */
export const neverFabricated = [
  "Comps",
  "Property values",
  "Rates",
  "Loan terms",
  "Borrower information",
  "Title information",
  "Liens",
  "Zoning",
  "Taxes",
  "Insurance",
  "Approvals",
] as const;

/** The same list as one sentence: "Genesis does not fabricate …, or approvals." */
export const neverFabricatedSentence = `Genesis does not fabricate ${neverFabricated
  .slice(0, -1)
  .map((item) => item.toLowerCase())
  .join(", ")}, or ${neverFabricated.at(-1)?.toLowerCase()}.`;

export const TOOLS_INTEREST_SUBJECT = "Genesis Tools interest";

/* ── Genesis Managed AI ────────────────────────────────────────────────── */

export const managedOverview = {
  product: "Genesis Managed AI",
  eyebrow: "Custom Infrastructure · Genesis Managed AI",
  headline: "Genesis works across the operation, not just inside one task.",
  summary:
    "Genesis answers calls and messages, follows up on leads, books the work, keeps the CRM current, and prepares documents, fitted around how the business actually runs.",
  capabilities: [
    "Calls",
    "Texts",
    "Email",
    "Follow up",
    "Scheduling",
    "CRM",
    "Documents",
    "Reporting",
  ],
  /** What it does: a short title each, with the sentence behind it. */
  does: [
    {
      title: "Answer and follow up",
      body: "Answer common questions from information you approve, reply to new leads, and keep following up on quotes and documents so work does not go quiet.",
    },
    {
      title: "Draft, book, and schedule",
      body: "Draft replies for a person to approve, offer open times, confirm appointments, and keep the CRM and calendar current without re entering the same details.",
    },
    {
      title: "Keep it running",
      body: "When ongoing management is included, Genesis maintains and adjusts the setup as the business changes, so what you rely on keeps working.",
    },
  ],
  /** The plans section on the homepage. */
  plans: {
    eyebrow: "Genesis Managed AI",
    headline: "Three levels. Pick how much Genesis runs.",
    body: "Each level covers more of the work: more people, more of your systems connected, and more of the answering, follow up, and scheduling Genesis runs for you.",
  },
  /** The Managed AI half of the pricing page. */
  pricing: {
    headline: "I want Genesis operating across my business.",
    body: "Each level covers more people, more connected systems, and more of the answering, follow up, scheduling, and reporting Genesis runs for you.",
    closing: "A consultation confirms the level that fits the operation.",
  },
  thirdPartyNote:
    "Plan prices cover Genesis. Third-party licenses and usage, including external software and infrastructure charges, are separate unless explicitly stated.",
  thirdPartyShort: "Plan prices cover Genesis. Third-party licenses and usage are extra unless stated.",
} as const;

export type ManagedPlanId = "managed-750" | "managed-1750" | "managed-4500";

export type ManagedPlan = {
  id: ManagedPlanId;
  step: string;
  /** The plan's own name, matching its Stripe product. */
  name: string;
  monthlyPriceUsd: number;
  priceDisplay: string;
  /** One-time setup fee, charged once at checkout with the first month. */
  setupUsd: number;
  setupDisplay: string;
  setupLine: string;
  /** What the deployment is. */
  scope: string;
  /** Who Genesis serves at this level. */
  ladder: string;
  /** How much automation the level carries. */
  automationLevel: string;
  /** The scope and the automation in a few words each, for its card. */
  points: readonly [string, string];
  /** Who the level is for, on the homepage card. */
  summary: string;
  /** Who the level is for, in the pricing comparison. */
  fit: string;
  /*
   * Required in data by the mandate, not yet defined by it or by the
   * repository. Left null rather than guessed; the site renders nothing for a
   * null field.
   */
  includedUsers: number | null;
  /** The user limit as it reads on the site: 1 user, up to 5 users, up to 25 users. */
  userLimit: string;
  /** Where larger teams go, shown under the user limit. Null when the Level has no cap note. */
  enterpriseNote: string | null;
  additionalUserPriceUsd: number | null;
  includedAiAgents: readonly string[] | null;
  connectedAccounts: readonly string[] | null;
  integrations: readonly string[] | null;
  includedUsage: string | null;
  implementationLevel: string | null;
  supportLevel: string | null;
};

const undefinedEntitlements = {
  additionalUserPriceUsd: null,
  includedAiAgents: null,
  connectedAccounts: null,
  integrations: null,
  includedUsage: null,
  implementationLevel: null,
  supportLevel: null,
} as const;

export const managedPlans: readonly ManagedPlan[] = [
  {
    id: "managed-750",
    includedUsers: 1,
    userLimit: "1 user",
    enterpriseNote: null,
    step: "01",
    name: "Recover",
    monthlyPriceUsd: 750,
    priceDisplay: "$750",
    setupUsd: 500,
    setupDisplay: "$500",
    setupLine: "plus $500 setup",
    scope: "Calls answered from approved info, missed calls texted back, and quotes followed up for one owner.",
    ladder: "Genesis assists the operator.",
    automationLevel: "New leads answered and quotes followed up for one inbox.",
    points: ["Answering and follow up", "One owner per step"],
    summary:
      "For one owner putting the daily answering, missed call text back, and quote follow up on a steady footing.",
    fit: "For one owner who wants answering, missed call text back, and follow up in one place.",
    ...undefinedEntitlements,
  },
  {
    id: "managed-1750",
    includedUsers: 5,
    userLimit: "Up to 5 users",
    enterpriseNote: null,
    step: "02",
    name: "Grow",
    monthlyPriceUsd: 1750,
    priceDisplay: "$1,750",
    setupUsd: 1500,
    setupDisplay: "$1,500",
    setupLine: "plus $1,500 setup",
    scope: "Adds appointment confirmations and review requests, with follow up and handoffs tracked for up to 5 people.",
    ladder: "Genesis connects and assists the team.",
    automationLevel: "Follow up and handoffs tracked across up to 5 people and the tools they use.",
    points: ["Follow up across the team", "A clear owner per step"],
    summary:
      "For a team of up to 5 whose follow up and handoffs cross several people and the tools they already use.",
    fit: "For a team of up to 5 that wants follow up and handoffs tracked, not left to memory.",
    ...undefinedEntitlements,
  },
  {
    id: "managed-4500",
    includedUsers: 25,
    userLimit: "Up to 25 users",
    enterpriseNote: "More than 25 users? Genesis Enterprise",
    step: "03",
    name: "Operate",
    monthlyPriceUsd: 4500,
    priceDisplay: "$4,500",
    setupUsd: 10000,
    setupDisplay: "$10,000",
    setupLine: "plus $10,000 setup",
    scope: "Adds scheduling and reporting across teams, with deeper connections into your systems, for up to 25 people.",
    ladder: "Genesis answers, follows up, schedules, and reports across teams.",
    automationLevel:
      "Answering, follow up, and scheduling across teams of up to 25, with deeper system connections.",
    points: ["Work across your teams", "Deeper system connections"],
    summary:
      "For a business of up to 25 that wants Genesis answering, following up, and scheduling across teams and connected systems.",
    fit: "For a business running answering, follow up, and scheduling across teams of up to 25.",
    ...undefinedEntitlements,
  },
];

export function isManagedPlanId(value: string): value is ManagedPlanId {
  return managedPlans.some((plan) => plan.id === value);
}

export function managedPlanById(id: string): ManagedPlan | undefined {
  return managedPlans.find((plan) => plan.id === id);
}
