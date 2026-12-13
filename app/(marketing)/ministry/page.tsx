import type { Metadata } from "next";
import {
  MinistryCheckAndFaq,
  MinistryClose,
  MinistryDemo,
  MinistryHero,
  MinistryLevelsSection,
  MinistryLooks,
  MinistryPackage,
  MinistryPlatform,
  MinistryProcess,
  MinistryProtection,
} from "@/components/ministry/MinistrySections";
import { JsonLd } from "@/components/seo/JsonLd";
import { ministryFaq } from "@/lib/ministryPage";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbSchema, faqPageSchema, graph, ministryServiceSchema } from "@/lib/schema";

export const metadata: Metadata = pageMetadata("/ministry");

/**
 * Edition 05, Genesis Ministry: software for churches. The hero and its film,
 * what a church gets, the four website looks, the platform (front office,
 * back office, member app), the rules that protect people, the three plans
 * with their prices, how it runs, the free Church Website Check, questions,
 * and the close.
 */
export default function MinistryPage() {
  return (
    <>
      <JsonLd
        data={graph(
          ministryServiceSchema(),
          breadcrumbSchema("/ministry"),
          faqPageSchema(ministryFaq.items, "/ministry"),
        )}
      />

      <MinistryHero />
      {/* Hands-on proof comes first: the visitor works the Hope demo before the
          four looks, the platform tour and the plans, so a phone reaches
          something interactive without a long scroll. */}
      <MinistryDemo />
      <MinistryPackage />
      <MinistryLooks />
      <MinistryPlatform />
      <MinistryProtection />
      <MinistryLevelsSection />
      <MinistryProcess />
      <MinistryCheckAndFaq />
      <MinistryClose />
    </>
  );
}
