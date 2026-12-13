import { aiEmployeesHero } from "./aiEmployees.ts";
import { defaultDescription, defaultTitle } from "./defaultMeta.ts";
import { managedPlans, type ToolId } from "./offers.ts";
import { blogPosts } from "./blog.ts";
import { siteUrl } from "./site.ts";
import { texasLandings } from "./texasPages.ts";
import { texasServiceLandings } from "./texasServicePages.ts";

/*
 * The one list of pages search engines should know about. The sitemap, every
 * canonical, the breadcrumbs, the social previews and the SEO checks are all
 * built from it, so a page cannot be in the sitemap without a canonical, or
 * carry a title that disagrees with its preview.
 *
 * Only public marketing pages belong here. Anything private, session-specific
 * or unfinished stays out, and stays out of the sitemap.
 */

export type SeoImage = { url: string; alt: string; width: number; height: number };

export type SeoPage = {
  /** The canonical path. */
  path: string;
  /**
   * The <title>, before the " | Genesis AI" suffix the layout adds. `absolute`
   * titles are used as written, for pages whose title already names Genesis.
   */
  title: string | { absolute: string };
  description: string;
  /** The page's name in a breadcrumb trail. */
  label: string;
  /** The page above this one; the homepage when omitted. */
  parent?: string;
  /** A fixed social preview, or null when the route draws its own. */
  image: SeoImage | null;
  /** The last meaningful change to the page's content — not the build date. */
  lastModified: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

const REBUILD = "2026-09-17";
/* The tools pages, the tools overview and About changed again with the SEO pass. */
const SEO_PASS = "2026-09-22";

const socialImage = (name: string, alt: string): SeoImage => ({
  url: `/images/social/og-${name}-1920x1080.png`,
  alt,
  width: 1920,
  height: 1080,
});

const planPrices = managedPlans.map((plan) => plan.priceDisplay).join(", ");

/** Per-tool search copy: the job each tool owns, in the words people search with. */
export const toolSeo: Readonly<Record<ToolId, { title: string; description: string }>> = {
  "deal-architect": {
    title: "Deal Architect: Real Estate Deal Analysis",
    description:
      "Evaluate a real estate opportunity with deterministic calculations, risk flags, missing-information review, and the next questions that deserve attention.",
  },
  "deal-packager": {
    title: "Deal Packager: Real Estate Deal Packages",
    description:
      "Turn real estate deal facts, evidence, numbers, and strategy into a professional package for the audience you choose, without inventing facts.",
  },
  "capital-advisor": {
    title: "Capital Advisor: Real Estate Capital Plans",
    description:
      "Review user-provided financing assumptions and capital readiness, then prepare a clear real estate capital request without quoting live rates.",
  },
};

export const seoPages: readonly SeoPage[] = [
  {
    path: "/",
    title: { absolute: defaultTitle },
    description: defaultDescription,
    label: "Home",
    image: socialImage("home", "Genesis AI, the AI team for growing businesses"),
    lastModified: "2026-11-15",
    changeFrequency: "weekly",
    priority: 1,
  },
  {
    path: "/solutions",
    title: "Genesis Managed AI for Your Business",
    description:
      "Genesis Managed AI connects your systems, data, workflows, communication, CRM, AI agents and automation so your business runs with less manual coordination as it grows.",
    label: "Genesis Managed AI",
    image: socialImage("solutions", "Genesis Managed AI, connected and managed for your business"),
    lastModified: REBUILD,
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/check",
    title: "Free Business Check",
    description:
      "A free business check from Genesis. Answer a few questions and see where calls, leads, and follow up are falling through, with a plain plan to fix it.",
    label: "Free Business Check",
    image: null,
    lastModified: "2026-12-12",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/pricing",
    title: "Pricing: Managed AI Plans",
    description: `Genesis Managed AI plans for growing businesses are ${planPrices} per month. Service businesses first, with real estate and funding office editions.`,
    label: "Pricing",
    image: socialImage("pricing", "Genesis AI pricing: Managed AI plans"),
    lastModified: "2026-11-15",
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/ai-employees",
    title: "AI Employees for Your Pipeline",
    description: `${aiEmployeesHero.title} Meet Hawk, Susan, Darius, and Ava. Plans at ${managedPlans
      .slice(0, -1)
      .map((plan) => plan.priceDisplay)
      .join(", ")}, and ${managedPlans.at(-1)?.priceDisplay} a month.`,
    label: "AI Employees",
    image: null,
    lastModified: "2026-11-03",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/how-it-works",
    title: "How a Managed AI Engagement Works",
    description:
      "From a no-cost consultation to a managed platform: what Genesis reviews, scopes, builds, launches and keeps running during a Genesis Managed AI engagement.",
    label: "How It Works",
    image: socialImage("how-it-works", "How a Genesis Managed AI engagement works, from consultation to managed platform"),
    lastModified: REBUILD,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/results",
    title: "Results and the Genesis Proof Standard",
    description:
      "What Genesis can verify today, and the evidence required before any client result is published: a baseline, a defined change, source records and permission.",
    label: "Results",
    image: socialImage("results", "Genesis AI results, the standard for verified operating proof"),
    lastModified: REBUILD,
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/about",
    title: { absolute: "About Genesis AI: The AI Team for Business" },
    description:
      "Genesis AI gives service businesses, real estate teams and funding offices an AI team that answers, follows up and keeps the work moving as the operation grows.",
    label: "About",
    image: socialImage("about", "About Genesis AI: the principles behind Genesis"),
    lastModified: "2026-11-15",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/contact",
    title: { absolute: "Contact Genesis AI: Book a Consultation" },
    description:
      "Book a no-cost Genesis consultation to review your current systems, the manual work creating the most drag, and the right scope and next step.",
    label: "Contact",
    image: socialImage("contact", "Contact Genesis AI: book a consultation"),
    lastModified: REBUILD,
    changeFrequency: "yearly",
    priority: 0.6,
  },
  {
    path: "/lending",
    title: "Software for Lending Teams",
    description:
      "Genesis is software for lending teams. Loan officers and funding desks capture, qualify and follow up with borrower inquiries faster and keep files moving.",
    label: "Lending",
    image: null,
    lastModified: "2026-11-12",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/real-estate",
    title: "Software for Real Estate Pros",
    description:
      "Genesis is software for real estate pros. Agents, investors and teams work buyer and seller leads and keep the deal board current, with follow up drafted for approval.",
    label: "Real Estate Pros",
    image: null,
    lastModified: "2026-11-05",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/business",
    title: "Software for Service Businesses",
    description:
      "Genesis is software for service businesses. Calls get answered, quotes get followed up, and appointments get confirmed, with new outreach held for your approval.",
    label: "Business",
    image: null,
    lastModified: "2026-11-05",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/capital-desk",
    title: "Capital Desk",
    description:
      "Capital Desk is the capital desk inside the Genesis Lending Edition: guided intake, document follow up, and file status in one view. Start with a free business check.",
    label: "Capital Desk",
    image: null,
    lastModified: "2026-11-22",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/leadscout",
    title: "Leadscout",
    description:
      "Leadscout is the lead and next step side of Genesis. Hawk shows captured leads and next steps, and Darius works your prospect list. Start with a free business check.",
    label: "Leadscout",
    image: null,
    lastModified: "2026-11-22",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  {
    path: "/enterprise",
    title: "Software for Multi Location Operations",
    description:
      "Genesis is software for multi location operations. Connect your systems, run custom workflows, and keep a managed build operating every month.",
    label: "Enterprise",
    image: null,
    lastModified: "2026-11-05",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/ministry",
    title: "Church Websites and Care Software",
    description:
      "Genesis Ministry is software for churches: a website in your own look, Hope the site assistant, a guest pipeline and a private care inbox. Plans from $149 a month.",
    label: "Ministry",
    image: null,
    lastModified: "2026-11-21",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "Genesis privacy notice. What information the Genesis software collects, how payments and sign in work, and how to reach us.",
    label: "Privacy",
    image: null,
    lastModified: "2026-11-05",
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    path: "/terms",
    title: "Terms of Service",
    description:
      "Genesis terms of service. The software is provided as is, you are responsible for lawful use, and classes are education only.",
    label: "Terms",
    image: null,
    lastModified: "2026-11-05",
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    path: "/blog",
    title: "Real Estate Operations and AI Blog",
    description:
      "Practical writing from Genesis AI on real estate operations, email deliverability, client data, and putting AI to work in real estate offices and investor teams.",
    label: "Blog",
    image: null,
    lastModified: blogPosts[0]?.date ?? REBUILD,
    changeFrequency: "weekly",
    priority: 0.7,
  },
  ...blogPosts.map(
    (post): SeoPage => ({
      path: `/blog/${post.slug}`,
      title: post.seoTitle,
      description: post.seoDescription,
      label: post.title,
      parent: "/blog",
      image: { url: post.image, alt: post.imageAlt, width: 1400, height: 1120 },
      lastModified: post.date,
      changeFrequency: "yearly",
      priority: 0.6,
    }),
  ),
  ...texasLandings.map(
    (page): SeoPage => ({
      path: page.path,
      title: page.title,
      description: page.description,
      label: page.label,
      parent: page.parent,
      image: null,
      lastModified: "2026-11-12",
      changeFrequency: "monthly",
      priority: page.path === "/texas" ? 0.8 : 0.7,
    }),
  ),
  ...texasServiceLandings.map(
    (page): SeoPage => ({
      path: page.path,
      title: page.title,
      description: page.description,
      label: page.label,
      parent: page.parent,
      image: null,
      lastModified: "2026-11-12",
      changeFrequency: "monthly",
      priority: page.path === "/texas/service-businesses" ? 0.8 : 0.7,
    }),
  ),
];

export function seoPage(path: string): SeoPage {
  const page = seoPages.find((candidate) => candidate.path === path);
  if (!page) throw new Error(`No SEO entry for ${path}. Add it to lib/seo.ts.`);
  return page;
}

/** An absolute URL on the canonical origin. */
export function absoluteUrl(path: string): string {
  return path === "/" ? siteUrl : `${siteUrl}${path}`;
}

/** The page's full <title> text, as it renders. */
export function fullTitle(page: SeoPage): string {
  return typeof page.title === "string" ? `${page.title} | Genesis AI` : page.title.absolute;
}

/** Home, then each parent, then the page itself. */
export function breadcrumbTrail(path: string): SeoPage[] {
  const trail: SeoPage[] = [];
  let current: SeoPage | undefined = seoPage(path);
  while (current) {
    trail.unshift(current);
    if (current.path === "/") break;
    current = seoPage(current.parent ?? "/");
  }
  return trail;
}
