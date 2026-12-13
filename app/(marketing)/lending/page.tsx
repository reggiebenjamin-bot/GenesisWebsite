import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { DemoSection } from "@/components/demo/DemoSection";
import { EditionLevels } from "@/components/offers/EditionLevels";
import { EditionFaq } from "@/components/offers/EditionFaq";
import { JsonLd } from "@/components/seo/JsonLd";
import { Sheet } from "@/components/ui/Blocks";
import { ConsultationButton } from "@/components/ui/ConsultationButton";
import { Eyebrow } from "@/components/ui/Section";
import { lendingPage } from "@/lib/lendingPage";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbSchema, graph } from "@/lib/schema";

/* An outline button on the ink hero, for the secondary (pricing) action. */
const heroSecondary =
  "inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-ivory/35 px-6 text-[0.84rem] leading-[1.1] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:border-gold-light hover:text-gold-light";

export const metadata: Metadata = pageMetadata("/lending");

/* Dark button with a gold outline, for the primary call to action. */
const primaryCta =
  "inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-gold bg-ink px-6 text-[0.84rem] leading-[1.1] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:bg-ink-soft";

/* Quiet outline on paper, for the secondary call to action. */
const secondaryCta =
  "inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-ink/25 bg-transparent px-6 text-[0.84rem] leading-[1.1] font-bold tracking-[0.025em] text-ink transition-colors duration-200 hover:border-ink";

export default function LendingPage() {
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema("/lending"))} />

      <section className="border-b border-line-dark bg-ink pt-[calc(var(--header-height)+72px)] pb-24 text-center text-ivory md:pb-32">
        <div className="shell max-w-[920px]">
          <Image
            src="/brand/genesis-logo-gradient.svg"
            alt=""
            width={84}
            height={84}
            priority
            className="mx-auto h-[84px] w-[84px]"
          />
          <div className="mx-auto mt-6 h-px w-16 bg-gold" />
          <Eyebrow className="mt-8">{lendingPage.eyebrow}</Eyebrow>
          <h1 className="mx-auto mt-5 max-w-[20ch] font-light text-[clamp(2.8rem,6vw,5.4rem)] leading-[1.02] tracking-[-0.045em] text-balance">
            {lendingPage.headline}
          </h1>
          <p className="mx-auto mt-6 max-w-[48ch] text-[1.08rem] leading-relaxed text-ivory/74">
            {lendingPage.lede}
          </p>

          {/* The free business check sits with the hero promise, on the first
              screen at 390px. Pricing stays secondary. */}
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <ConsultationButton href={lendingPage.ctas.primary.href} className="max-sm:w-full">
              {lendingPage.ctas.primary.label}
            </ConsultationButton>
            <Link href={lendingPage.ctas.secondary.href} className={heroSecondary}>
              {lendingPage.ctas.secondary.label}
            </Link>
          </div>
        </div>
      </section>

      <Sheet surface="paper" rise aria-labelledby="lending-title" className="site-section">
        <h2 id="lending-title" className="sr-only">
          What the Lending pack does
        </h2>
        <ul className="mx-auto grid max-w-[58rem] gap-6 sm:grid-cols-3">
          {lendingPage.benefits.map((benefit) => (
            <li
              key={benefit}
              className="grid grid-cols-[1rem_minmax(0,1fr)] gap-2.5 text-[0.95rem] leading-snug"
            >
              <span aria-hidden="true" className="text-gold-dark">
                +
              </span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>

        <div className="mx-auto mt-12 flex max-w-[34rem] flex-col gap-3 sm:flex-row sm:justify-center">
          <Link className={primaryCta} href={lendingPage.ctas.primary.href}>
            {lendingPage.ctas.primary.label}
          </Link>
          <Link className={secondaryCta} href={lendingPage.ctas.secondary.href}>
            {lendingPage.ctas.secondary.label}
          </Link>
        </div>

        <div className="mt-16">
          <DemoSection
            scenarioId="lending"
            bare
            eyebrow="Try the demo"
            title="A borrower inquiry, moving in one view."
          />
          <EditionLevels edition="lending" />
          <EditionFaq
            opening={{
              question: "Does a person stay in control of what goes to a borrower inquiry?",
              answer:
                "Yes. Genesis drafts the intake reply and the document request, and a person on your team approves each one before it goes out. Routine answers from information you approve can send under rules you set.",
            }}
          />
        </div>

        <p className="mx-auto mt-12 max-w-[56ch] text-center text-[0.875rem] text-muted-dark">
          {lendingPage.disclaimer}
        </p>
      </Sheet>
    </>
  );
}
