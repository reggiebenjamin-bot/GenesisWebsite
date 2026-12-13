import type { Metadata } from "next";
import { DemoSection } from "@/components/demo/DemoSection";
import { EditionLevels } from "@/components/offers/EditionLevels";
import { EditionFaq } from "@/components/offers/EditionFaq";
import { EditionLanding } from "@/components/sections/EditionLanding";
import { editionByPath } from "@/lib/editions";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata("/real-estate");

const edition = editionByPath("/real-estate")!;

export default function RealEstatePage() {
  return (
    <EditionLanding edition={edition}>
      <DemoSection
        scenarioId="real-estate"
        bare
        eyebrow="Try the demo"
        title="A seller lead, guided to the deal board."
      />
      <EditionLevels edition="real_estate" />
      <EditionFaq
        opening={{
          question: "Does the live deal board come with every Level?",
          answer:
            "Showings booked and the live deal board come with Level 03. Level 01 captures and routes buyer and seller leads with guided follow up drafted for your approval, and Level 02 adds call scripts and team routing.",
        }}
      />
    </EditionLanding>
  );
}
