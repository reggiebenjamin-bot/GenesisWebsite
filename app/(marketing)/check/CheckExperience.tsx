"use client";

import { useSearchParams } from "next/navigation";
import { Sheet } from "@/components/ui/Blocks";
import { Eyebrow, PageIntro } from "@/components/ui/Section";
import { assessmentCopy } from "@/lib/assessment";
import { ministryContact } from "@/lib/ministryPage";
import { ConsultationForm } from "../contact/ConsultationForm";
import { AssessmentForm } from "./AssessmentForm";

/**
 * The free business check: the assessment that names where calls and leads
 * look like they slip. This is the default, and the statically prerendered
 * content, so search engines and the SEO gate see the business page.
 */
export function BusinessCheck() {
  return (
    <>
      <PageIntro
        compact
        eyebrow={assessmentCopy.eyebrow}
        title={assessmentCopy.headline}
        description={assessmentCopy.summary}
      />
      {/* A tighter top than a normal section so the first question is not pushed
          far down the mobile screen, which the review flagged. */}
      <Sheet surface="paper" rise className="site-section pt-[clamp(36px,7vw,72px)]!">
        <AssessmentForm />
      </Sheet>
    </>
  );
}

/**
 * The free church check, reached with ?for=church. It is the same uniform /check
 * entry, in the church's words: send your website, get a short written review.
 * The church website check form lives in the shared ConsultationForm.
 */
function ChurchCheck() {
  const copy = ministryContact.websiteCheck;
  return (
    <>
      <PageIntro
        compact
        eyebrow={copy.intro.eyebrow}
        title={copy.intro.title}
        description={copy.intro.description}
      />
      <Sheet surface="paper" rise className="site-section">
        <div className="grid gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24">
          {/* A short form: on phones it comes first, and what we look at follows it. */}
          <aside className="max-lg:order-last">
            <Eyebrow>{copy.aside.eyebrow}</Eyebrow>
            <h2 className="mt-5 text-[clamp(1.9rem,3.2vw,2.8rem)] leading-[1.06] tracking-[-0.04em]">
              {copy.aside.title}
            </h2>
            <p className="mt-5 text-[0.98rem] leading-relaxed text-muted-dark">{copy.aside.body}</p>
            <p className="mt-7 text-[0.9rem] text-muted-dark">{copy.aside.areasLead}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {copy.aside.areas.map((area) => (
                <li
                  key={area}
                  className="rounded-[6px] border border-line-light bg-white/55 px-3 py-1 text-[0.82rem]"
                >
                  {area}
                </li>
              ))}
            </ul>
            <p className="mt-7 text-[0.95rem] leading-relaxed text-muted-dark">
              <span className="text-ink">{copy.aside.closingLead}</span> {copy.aside.closing}
            </p>
          </aside>

          <ConsultationForm audience="church" websiteCheck />
        </div>
      </Sheet>
    </>
  );
}

/**
 * Picks the check to show from the query. Church context (?for=church, or the
 * legacy church-website-check topic) shows the church website check; everything
 * else shows the business check. Wrapped in Suspense by the page so /check stays
 * statically prerendered as the business check.
 */
export function CheckExperience() {
  const params = useSearchParams();
  const church = params.get("for") === "church" || params.get("topic") === "church-website-check";
  return church ? <ChurchCheck /> : <BusinessCheck />;
}
