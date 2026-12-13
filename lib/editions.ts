/*
 * The Genesis OS editions: the homepage chapter three cards and the four
 * edition landing pages read from here, so the card copy and the landing copy
 * cannot drift. Genesis sells software; this file carries no funding, buying,
 * selling or listing language.
 *
 * Lending keeps its own page (app/(marketing)/lending) and its own CTAs in
 * lib/lendingPage.ts. The other three editions build their pages from the
 * landing fields below. CTA URLs are internal routes only: every edition
 * points to the assessment, then to its pricing page.
 *
 * No path aliases in this file: tests import it directly under Node.
 */

import { FUNDING_LINE } from "./legal.ts";
import { editionPricing } from "./editionPlans.ts";

export type EditionCta = {
  label: string;
  /** An internal route or an existing external destination. */
  href: string;
};

export type Edition = {
  no: string;
  /** The homepage card destination and, for the three built here, the page path. */
  href: string;
  name: string;
  /** The landing page eyebrow and the homepage card label. */
  eyebrow: string;
  /** The landing page headline. */
  headline: string;
  /** The homepage card body and the landing page lede. */
  body: string;
  points: readonly [string, string, string];
  /** The landing page calls to action. */
  ctas: readonly EditionCta[];
  disclaimer: string;
};

export const editions: readonly Edition[] = [
  {
    no: "01",
    href: "/business",
    name: "Genesis Business",
    eyebrow: "Genesis Business",
    headline: "Software that answers the call and follows up for your business.",
    body: "For Texas service businesses like contractors, clinics, law offices, home services and agencies. Calls answered, quotes followed up, appointments confirmed.",
    points: ["Calls answered", "Quotes followed up", "Appointments confirmed"],
    ctas: [
      { label: "Get your free business check", href: "/check" },
      { label: "See pricing", href: "/pricing#custom-infrastructure" },
      { label: "Contact", href: "/contact" },
    ],
    disclaimer: FUNDING_LINE,
  },
  {
    no: "02",
    href: "/real-estate",
    name: "Genesis Real Estate Pros",
    eyebrow: "Genesis Real Estate Pros",
    headline: "Software that keeps your buyer and seller leads moving.",
    body: "For agents, investors and teams. Buyer and seller leads get captured and routed, with guided follow up ready for your approval. Showings and a live deal board come with Level 03.",
    points: ["Leads captured and routed", "Buyer and seller lanes", "Guided follow up drafted for approval"],
    ctas: [
      { label: "Get your free business check", href: "/check" },
      { label: "See Real Estate Edition pricing", href: editionPricing.real_estate.pricingPath },
    ],
    disclaimer: FUNDING_LINE,
  },
  {
    no: "03",
    href: "/lending",
    name: "Genesis Lending",
    eyebrow: "Genesis Lending",
    headline: "Software that helps lending teams move faster on borrower inquiries.",
    body: "For loan officers and capital desks. Borrower inquiries get a fast first reply, document requests are tracked, and files do not stall quietly.",
    points: ["Fast first reply", "Document follow up", "File status in one view"],
    ctas: [
      { label: "Get your free business check", href: "/check" },
      { label: "See Lending Edition pricing", href: editionPricing.lending.pricingPath },
    ],
    disclaimer: FUNDING_LINE,
  },
  {
    no: "04",
    href: "/enterprise",
    name: "Genesis Enterprise",
    eyebrow: "Genesis Enterprise",
    headline: "Software that connects a multi location operation.",
    body: "For operations that run in more than one location. Your systems connected, custom workflows, access controls and a managed build that keeps running.",
    points: ["Custom workflows", "Systems connected", "Managed every month"],
    ctas: [
      { label: "Get your free business check", href: "/check" },
      { label: "See pricing", href: "/pricing" },
      { label: "Contact", href: "/contact" },
    ],
    disclaimer: FUNDING_LINE,
  },
] as const;

/*
 * Edition 05, Genesis Ministry, for churches of roughly 100 to 1,000 people.
 *
 * Exported on its own rather than added to `editions`, so the homepage keeps
 * its four edition cards and the footer and the /ministry page link to it
 * directly. The owner can add it to the `editions` list later to give it a
 * homepage card; nothing else needs to change.
 *
 * Software for churches, not funding: it carries its own disclaimer instead
 * of FUNDING_LINE. The rest of the page copy lives in lib/ministryPage.ts.
 */
export const ministryEdition: Edition = {
  no: "05",
  href: "/ministry",
  name: "Genesis Ministry",
  eyebrow: "Genesis Ministry",
  headline: "Welcome your guests and care for your people.",
  body: "Software for churches of about 100 to 1,000 people: a website in your own look, Hope, the assistant that answers guests on it, and a platform where your team records and follows up with guests.",
  points: ["Guests recorded and followed up", "Prayer kept with your pastors", "A person approves every draft"],
  ctas: [
    { label: "Book a Consultation", href: "/contact?topic=ministry" },
    { label: "Get your free church check", href: "/contact?topic=church-website-check" },
  ],
  disclaimer: "Genesis is software. It supports your pastors and care teams and never replaces them.",
};

export function editionByPath(path: string): Edition | undefined {
  return editions.find((edition) => edition.href === path);
}
