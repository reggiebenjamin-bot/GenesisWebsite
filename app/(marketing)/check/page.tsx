import { Suspense } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { BusinessCheck, CheckExperience } from "./CheckExperience";

export const metadata: Metadata = pageMetadata("/check");

/**
 * The lower-friction way into Custom Infrastructure: answer how the work
 * moves, see where the operation appears to be carrying manual coordination,
 * and decide from there whether a review is worth booking.
 *
 * /check is the one free check for the whole site. With ?for=church it shows
 * the church website check instead, so the Ministry funnel lands here too. The
 * business check is the statically prerendered default (the Suspense fallback),
 * so search engines and the SEO gate see it.
 */
export default function AssessmentPage() {
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema("/check"))} />

      <Suspense fallback={<BusinessCheck />}>
        <CheckExperience />
      </Suspense>
    </>
  );
}
