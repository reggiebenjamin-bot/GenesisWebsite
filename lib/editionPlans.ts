/*
 * The editions of the three Genesis Levels: Business, Real Estate, and
 * Lending. Every price, setup fee and user limit comes from managedPlans in
 * offers.ts, so an edition can never show a number the Levels do not. Only
 * the edition bullets live here, drawn from the existing Business, Real
 * Estate Pros, and Lending copy. Every buy button posts to the managed
 * checkout for that Level with the edition passed along. The same three
 * Stripe prices are reused. No new products or prices.
 *
 * No path aliases in this file: tests import it directly under Node.
 */

import { FUNDING_LINE } from "./legal.ts";
import { managedPlans, type ManagedPlan, type ManagedPlanId } from "./offers.ts";

export type EditionKey = "business" | "real_estate" | "lending";

export const editionKeys: readonly EditionKey[] = ["business", "real_estate", "lending"];

export function isEditionKey(value: unknown): value is EditionKey {
  return typeof value === "string" && (editionKeys as readonly string[]).includes(value);
}

export type EditionPricing = {
  key: EditionKey;
  /** The edition name as it reads on a button and a card. */
  name: string;
  /** The edition landing page. */
  landingPath: string;
  /** The edition pricing page. */
  pricingPath: string;
  eyebrow: string;
  headline: string;
  lede: string;
  /** The line under the cards. */
  footer: string;
  /** Edition bullets for each Level. */
  bullets: Record<ManagedPlanId, readonly string[]>;
};

export const editionPricing: Record<EditionKey, EditionPricing> = {
  business: {
    key: "business",
    name: "Business Edition",
    landingPath: "/business",
    pricingPath: "/pricing",
    eyebrow: "Business Edition pricing",
    headline: "Software that answers the call and follows up for your business.",
    lede:
      "For any service business: contractors, clinics, law offices, home services and agencies. Each Level adds more of the work Genesis carries. Pick the Level that fits your team.",
    footer: FUNDING_LINE,
    bullets: {
      "managed-750": [
        "Calls answered from approved info",
        "Missed call text back",
        "Quotes followed up",
        "Lead capture and routing",
      ],
      "managed-1750": [
        "Everything in Level 01",
        "Appointments confirmed",
        "Google review requests",
      ],
      "managed-4500": [
        "Everything in Level 02",
        "Guided follow up drafted for approval",
        "Team roles and routing",
      ],
    },
  },
  real_estate: {
    key: "real_estate",
    name: "Real Estate Edition",
    landingPath: "/real-estate",
    pricingPath: "/packs/real_estate/pricing",
    eyebrow: "Real Estate Edition pricing",
    headline: "Software that keeps your buyer and seller leads moving.",
    lede:
      "You run the deals. Genesis captures and routes buyer and seller leads as they come in, so speed to lead is on your side. Pick the Level that fits your team.",
    footer: "Genesis is software. We do not buy, sell or list property.",
    bullets: {
      "managed-750": [
        "Leads captured and routed",
        "Buyer and seller lanes",
        "Guided follow up drafted for approval",
      ],
      "managed-1750": [
        "Everything in Level 01",
        "Call scripts",
        "Team roles and routing",
      ],
      "managed-4500": [
        "Everything in Level 02",
        "Showings booked",
        "Live deal board",
      ],
    },
  },
  lending: {
    key: "lending",
    name: "Lending Edition",
    landingPath: "/lending",
    pricingPath: "/packs/lending/pricing",
    eyebrow: "Lending Edition pricing",
    headline: "Software that helps lending teams move faster on borrower inquiries.",
    lede:
      "Funding offices and loan officers use Genesis to capture, qualify and follow up with borrower inquiries faster. Pick the Level that fits your desk.",
    footer: "Genesis is software. We do not lend, place or arrange funding.",
    bullets: {
      "managed-750": [
        "Fast first reply",
        "Guided intake for borrower inquiries",
      ],
      "managed-1750": [
        "Everything in Level 01",
        "Document follow up",
        "Borrower inquiries get a clear owner and a clear next step",
      ],
      "managed-4500": [
        "Everything in Level 02",
        "File status in one view",
        "AI follow up that keeps borrower conversations moving",
      ],
    },
  },
};

export type EditionLevel = {
  plan: ManagedPlan;
  bullets: readonly string[];
};

/** The three Levels of one edition, in order. */
export function editionLevels(key: EditionKey): readonly EditionLevel[] {
  return managedPlans.map((plan) => ({ plan, bullets: editionPricing[key].bullets[plan.id] }));
}

/**
 * The edition a business persona belongs to, so a recommendation can build the
 * right checkout link. Churches are not a business edition and are handled
 * separately; everything unmatched falls to Business.
 */
export function editionKeyForPersona(persona: string | undefined): EditionKey {
  switch (persona) {
    case "Funding office":
    case "Lender":
      return "lending";
    case "Agent / Solo Operator":
    case "Real Estate Team":
    case "Real estate office":
    case "Brokerage":
    case "Investor / Acquisitions":
      return "real_estate";
    default:
      return "business";
  }
}

/** The edition pricing page that matches an assessment persona. */
export function pricingPathForPersona(persona: string | undefined): string {
  switch (persona) {
    case "Funding office":
    /* Old values stay accepted so existing links and stored answers still route. */
    case "Lender":
      return editionPricing.lending.pricingPath;
    case "Agent / Solo Operator":
    case "Real Estate Team":
    case "Real estate office":
    case "Brokerage":
    case "Investor / Acquisitions":
      return editionPricing.real_estate.pricingPath;
    case "Church / ministry":
      /* A church sees the Genesis Ministry plans, not the business levels. */
      return "/ministry#levels";
    default:
      return "/pricing";
  }
}
