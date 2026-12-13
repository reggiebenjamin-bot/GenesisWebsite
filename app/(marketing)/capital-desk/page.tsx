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

export const metadata: Metadata = pageMetadata("/capital-desk");

const capabilities = [
  "Guided intake for inquiries",
  "Document follow up",
  "File status in one view",
  "Inquiries get an owner and a next step",
];

/**
 * Capital Desk is the capital desk side of the Lending Edition, not a separate
 * product and not a price. It describes the back office work and points to the
 * Lending Edition and the free business check.
 */
export default function CapitalDeskPage() {
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema("/capital-desk"))} />

      <section className="border-b border-line-dark bg-ink pt-[calc(var(--header-height)+56px)] pb-16 text-center text-ivory md:pb-20">
        <div className="shell max-w-[920px]">
          <Eyebrow className="mt-2">Capital Desk</Eyebrow>
          <h1 className="mx-auto mt-5 max-w-[20ch] font-light text-[clamp(2.4rem,8vw,4.4rem)] leading-[1.04] tracking-[-0.045em] text-balance">
            The capital desk inside the Lending Edition.
          </h1>
          <p className="mx-auto mt-6 max-w-[48ch] text-[1.02rem] leading-relaxed text-ivory/74">
            Capital Desk organizes funding inquiries so files keep moving. Intake is guided,
            documents are followed up, and files get one owner and a clear next step.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button href="/check">Get your free business check</Button>
            <Button href="/lending" variant="secondary">
              See the Lending Edition
            </Button>
          </div>
        </div>
      </section>

      <DemoSection
        scenarioId="capital-desk"
        eyebrow="Try the demo"
        title="A funding inquiry, from intake to the next owner."
      />

      <Sheet surface="paper" rise className="site-section">
        <div className="mx-auto max-w-[46rem]">
          <Card>
            <p className="text-[1.3rem] font-light tracking-[-0.02em]">What the capital desk covers</p>
            <Points items={capabilities} className="mt-5" />
            <p className="mt-6 text-[0.95rem] leading-relaxed text-muted-dark">
              It is part of the{" "}
              <Link href="/lending" className="border-b border-ink/30">
                Lending Edition
              </Link>
              . To see where inquiries are stalling today, start with the{" "}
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
