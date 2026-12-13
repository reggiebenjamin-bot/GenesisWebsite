
/** Dedicated phone line shown beside Reginald Benjamin. */
export const expertPhone = {
  display: "(469) 210 8466",
  href: "+14692108466",
} as const;

export const softwareDisclaimer =
  "Genesis is software. We do not lend, place or arrange funding.";

export const aiEmployeesHero = {
  eyebrow: "Genesis AI Employees",
  title: "AI employees that work your pipeline every day.",
  accent: "every day.",
  summary:
    "Hawk leads operations. Susan runs marketing. Darius works sales and prospecting. Ava covers the front desk and scheduling.",
  teamAction: "Meet the team",
  pricingAction: "See pricing",
  /** The free business check is the primary hero action, ahead of the in-page jumps. */
  checkAction: "Get your free business check",
} as const;

export const aiEmployeesTeam = {
  eyebrow: "The team",
  title: "Meet the team.",
  summary:
    "Each employee has daily work on the pipeline and the outcomes that work is there to produce.",
  dailyWorkLabel: "Daily work",
  outcomesLabel: "Outcomes",
} as const;

export type AiEmployeePersona = {
  id: "hawk" | "susan" | "darius" | "ava";
  name: string;
  role: string;
  dailyWork: string;
  outcomes: string;
};

export const aiEmployeePersonas: readonly AiEmployeePersona[] = [
  {
    id: "hawk",
    name: "Hawk",
    role: "Lead and ops AI employee",
    dailyWork:
      "Hawk watches the pipeline each day. New leads get a next step, stalled work comes back into view, and handoffs between marketing, sales, and the front desk stay visible.",
    outcomes:
      "Each lead is given an owner and a next action, and work that has gone quiet is surfaced for the team to pick up, so less of it drops out of view.",
  },
  {
    id: "susan",
    name: "Susan",
    role: "AI marketing employee",
    dailyWork:
      "Susan prepares the marketing work for the day. She drafts messages from facts you approve, lines up follow up, and keeps a record of what was sent and who replied.",
    outcomes:
      "Marketing work is prepared on a steady rhythm. Messages stay tied to the facts you supply, and the team can see which ones drew a reply.",
  },
  {
    id: "darius",
    name: "Darius",
    role: "AI sales and prospecting employee",
    dailyWork:
      "Darius works the prospect list you provide. He drafts first contact and follow up, logs replies, and marks the people who are ready for a person to call.",
    outcomes:
      "Prospecting work is prepared each day. First contact and follow up are drafted for a person to approve, and contacted people are kept in the pipeline for a later touch.",
  },
  {
    id: "ava",
    name: "Ava",
    role: "Front desk and scheduling",
    dailyWork:
      "Ava covers the front desk. She answers common questions from approved information, offers open times, confirms appointments, and routes anything that needs a person.",
    outcomes:
      "Common questions are answered from the information you approve, open times are offered for appointments, and anything that needs a person is routed to the right place on your team.",
  },
];

export const aiEmployeesPricing = {
  eyebrow: "Pricing",
  title: "Choose your level.",
  summary:
    "Genesis plans are Level 01, Level 02, and Level 03 on the pricing page, where you check out. Done For You is scoped on a call under Enterprise.",
  planAction: "Choose this level",
} as const;

export type CheckoutPlanId = "single" | "duo" | "fleet";

/*
 * Retired Nov 9 2026: the Single, Duo, and Full Fleet plans are no longer sold
 * or shown. The data stays so existing subscribers still resolve by plan id on
 * the welcome page, purchase alerts, and the Stripe webhook. New buyers check
 * out at the Genesis Managed AI levels on /pricing.
 */

export type AiEmployeePlan = {
  id: CheckoutPlanId;
  name: string;
  summary: string;
  detail: string;
  action: string;
};

/*
 * Retired plans. The legacy monthly and setup prices have been removed; only
 * the id and name stay so the Stripe webhook, purchase alerts and the welcome
 * page can still resolve an existing subscriber's plan by id. New buyers check
 * out at the Genesis Managed AI levels on /pricing.
 */
export const aiEmployeePlans: readonly AiEmployeePlan[] = [
  {
    id: "single",
    name: "Single",
    summary: "One AI employee of your choice, working your pipeline every day.",
    detail: "Choose Hawk, Susan, Darius, or Ava.",
    action: "Choose Single",
  },
  {
    id: "duo",
    name: "Duo",
    summary: "Two AI employees of your choice, working your pipeline every day.",
    detail: "Pair any two, including Ava.",
    action: "Choose Duo",
  },
  {
    id: "fleet",
    name: "Full Fleet",
    summary: "Hawk, Susan, and Darius, working the pipeline together every day.",
    detail: "The lead, the marketing employee, and the sales employee.",
    action: "Choose Full Fleet",
  },
];

/*
 * Done For You is offered on /enterprise with no price: "Done For You, scoped
 * on a call". The legacy setup and monthly amounts have been removed from code.
 */
export const aiEmployeesEnterprise = {
  eyebrow: "Enterprise",
  name: "Done For You",
  /** Public title. No price. */
  publicTitle: "Done For You, scoped on a call",
  summary: "Genesis sets the employees up inside the operation and keeps them running.",
  formTitle: "Tell us about the operation.",
  nameLabel: "Name",
  emailLabel: "Email",
  phoneLabel: "Phone",
  companyLabel: "Company",
  messageLabel: "What should the employees cover",
  submit: "Send the inquiry",
  sending: "Sending",
} as const;

export const aiEmployeesExpert = {
  eyebrow: "The expert",
  name: "Reginald Benjamin",
  role: "Founder of Genesis",
  jobTitle: "Founder",
  body: "Reginald Benjamin founded Genesis. He works with real estate teams that want AI employees on the daily work of the pipeline, from the first lead through follow up, scheduling, and the handoff to a person.",
  phoneLabel: "Phone",
} as const;

export const aiEmployeesCta = {
  eyebrow: "Next step",
  title: "Put an AI employee on the pipeline.",
  line: "Choose a level on the pricing page, or ask about Done For You on the Enterprise page.",
  plansAction: "See the plans",
  enterpriseAction: "Done For You",
} as const;

export const aiEmployeesHome = {
  eyebrow: "AI Employees",
  title: "AI employees that work your pipeline every day.",
  accent: "every day.",
  summary:
    "Hawk, Susan, Darius, and Ava take the daily work of the pipeline: operations, marketing, sales, and the front desk.",
  action: "Meet the team",
} as const;

export const checkoutMessages = {
  success: "Checkout brought you back. Genesis confirms the plan after Stripe reports the payment.",
  closed: "Checkout closed before payment.",
  unavailable: "Checkout for this plan is not open yet.",
  error: "Checkout could not be opened. Email info@geai.us and we will help.",
} as const;

export const inquiryMessages = {
  sent: "Your inquiry is in. We will reply at the email you gave us.",
  invalid: "Check your name, email, and phone, then send the inquiry again.",
  unconfigured: "This inquiry form is not open yet. Email info@geai.us or call the number on this page.",
} as const;

export type CheckoutMessage = keyof typeof checkoutMessages;
export type InquiryMessage = keyof typeof inquiryMessages;

const copyRoots = [
  softwareDisclaimer,
  aiEmployeesHero,
  aiEmployeesTeam,
  aiEmployeePersonas,
  aiEmployeesPricing,
  aiEmployeesEnterprise,
  aiEmployeesExpert,
  aiEmployeesCta,
  aiEmployeesHome,
  checkoutMessages,
  inquiryMessages,
  expertPhone.display,
];

/** Visitor facing sentences. Paths, env names, and phone hrefs stay out. */
export function aiEmployeePublicCopy(): string[] {
  const sentences: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") {
      sentences.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) {
        if (key === "id" || key === "href") continue;
        walk(inner);
      }
    }
  };
  copyRoots.forEach(walk);
  return sentences;
}
