import type { Metadata } from "next";
import Link from "next/link";
import { DemoSection } from "@/components/demo/DemoSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { Card, Points, Sheet } from "@/components/ui/Blocks";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Section";
import { FUNDING_LINE } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbSchema, graph } from "@/lib/schema";

export const metadata: Metadata = pageMetadata("/leadscout");

const capabilities = [
  "Hawk shows captured leads and their next steps",
  "Darius works the prospect list you provide",
  "Drafts prepared for a person to approve",
  "Contacted people stay in the pipeline",
];

/**
 * Leadscout is the lead finding and next step side of Genesis, not a separate
 * product and not a price. It points to the Editions and the free business
 * check. No lead scoring or data source claims.
 */
export default function LeadscoutPage() {
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema("/leadscout"))} />

      <section className="border-b border-line-dark bg-ink pt-[calc(var(--header-height)+56px)] pb-16 text-center text-ivory md:pb-20">
        <div className="shell max-w-[920px]">
          <Eyebrow className="mt-2">Leadscout</Eyebrow>
          <h1 className="mx-auto mt-5 max-w-[20ch] font-light text-[clamp(2.4rem,8vw,4.4rem)] leading-[1.04] tracking-[-0.045em] text-balance">
            The lead and next step side of Genesis.
          </h1>
          <p className="mx-auto mt-6 max-w-[48ch] text-[1.02rem] leading-relaxed text-ivory/74">
            Hawk shows captured leads and their next steps. Darius works the prospect list you
            provide, drafts first contact and follow up, and marks who is ready for a person to call.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button href="/check">Get your free business check</Button>
            <Button href="/pricing" variant="secondary">
              See the Editions
            </Button>
          </div>
        </div>
      </section>

      <DemoSection
        scenarioId="leadscout"
        eyebrow="Try the demo"
        title="A prospect list, worked and approved."
      />

      <Sheet surface="paper" rise className="site-section">
        <div className="mx-auto max-w-[46rem]">
          <Card>
            <p className="text-[1.3rem] font-light tracking-[-0.02em]">What Leadscout does</p>
            <Points items={capabilities} className="mt-5" />
            <p className="mt-6 text-[0.95rem] leading-relaxed text-muted-dark">
              It is part of Genesis, tuned by Edition for{" "}
              <Link href="/business" className="border-b border-ink/30">
                service businesses
              </Link>
              ,{" "}
              <Link href="/real-estate" className="border-b border-ink/30">
                real estate
              </Link>{" "}
              and{" "}
              <Link href="/lending" className="border-b border-ink/30">
                funding offices
              </Link>
              . Start with the{" "}
              <Link href="/check" className="border-b border-ink/30">
                free business check
              </Link>
              .
            </p>
          </Card>
          <p className="mx-auto mt-8 max-w-[56ch] text-center text-[0.875rem] text-muted-dark">{FUNDING_LINE}</p>
        </div>
      </Sheet>
    </>
  );
}
