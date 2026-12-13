import type { Metadata } from "next";
import { DemoSection } from "@/components/demo/DemoSection";
import { HawkHero } from "@/components/home/HawkHero";
import { HawkInAction } from "@/components/home/HawkInAction";
import { CustomInfrastructureSections } from "@/components/home/PathSections";
import { PriceStrip } from "@/components/home/PriceStrip";
import {
  StoryClose,
  StoryOpening,
  StoryTeamDay,
} from "@/components/home/story/StorySections";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqs } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { faqPageSchema, genesisSoftwareSchema, graph, organizationSchema, websiteSchema } from "@/lib/schema";

const homeFaqs = [
  ...new Map(
    faqs
      .filter((faq) => faq.paths.includes("agent") || faq.paths.includes("custom-infrastructure"))
      .map((faq) => [faq.question, faq] as const),
  ).values(),
];

export const metadata: Metadata = pageMetadata("/");

/**
 * The homepage tells the Genesis story beneath the Hawk hero: the demo and an
 * actionable price strip, the film and the approval policy, then the problem,
 * why Genesis exists, Genesis OS and its editions, the team, Managed AI with
 * the plans and checkout, the questions, and the close. The process section is
 * not repeated here (it lives on /how-it-works and the demo shows the flow), so
 * the page is a shorter, clearer progression on a phone.
 */
export default function Home() {
  return (
    <>
      <JsonLd
        data={graph(
          organizationSchema(),
          websiteSchema(),
          genesisSoftwareSchema(),
          faqPageSchema(homeFaqs, "/"),
        )}
      />

      <HawkHero />

      {/* The strongest hands-on evidence comes first: the visitor works a real
          missed call before the film or the approval explanation. */}
      <DemoSection
        scenarioId="home"
        eyebrow="Try the demo"
        title="A missed call at 7 PM, worked by the morning."
      />

      {/* Pricing sits right after the first demo, so the commercial decision is
          next to the hands-on proof. The full plan cards still appear below. */}
      <PriceStrip />

      <HawkInAction />

      <StoryOpening />
      <StoryTeamDay />

      <CustomInfrastructureSections />
      <StoryClose />
    </>
  );
}
