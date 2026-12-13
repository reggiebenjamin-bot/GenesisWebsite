import { SectionIntro } from "@/components/ui/Blocks";
import { FaqList } from "@/components/ui/FaqList";
import { funnelFaqs, type FaqItem } from "@/lib/funnelFaqs";

/**
 * The short objection FAQ that closes a buyer path: setup, users, third party
 * costs, who approves what goes out, and whether Genesis replaces the phone or
 * CRM. A vertical specific opening question leads the list. Rendered bare, so
 * it sits inside the edition landing Sheet without a nested surface.
 */
export function EditionFaq({ opening }: { opening?: FaqItem }) {
  return (
    <section aria-labelledby="edition-faq-title" className="mt-16">
      <SectionIntro
        eyebrow="Questions"
        title="Before you start."
        titleId="edition-faq-title"
        className="mb-8"
      />
      <FaqList items={funnelFaqs(opening)} className="mx-auto max-w-[64rem]" />
    </section>
  );
}
