import type { Metadata } from "next";
import { DemoSection } from "@/components/demo/DemoSection";
import { EditionLevels } from "@/components/offers/EditionLevels";
import { EditionFaq } from "@/components/offers/EditionFaq";
import { EditionLanding } from "@/components/sections/EditionLanding";
import { editionByPath } from "@/lib/editions";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata("/business");

const edition = editionByPath("/business")!;

export default function BusinessPage() {
  return (
    <EditionLanding edition={edition}>
      <DemoSection
        scenarioId="business"
        bare
        eyebrow="Try the demo"
        title="A quote that follows itself up."
      />
      <EditionLevels edition="business" />
      <EditionFaq
        opening={{
          question: "Do you answer after hours and on weekends?",
          answer:
            "Yes. Ava can text a missed caller back from information you approve and offer a time, so a call that comes in while the crew is on a job still gets a fast reply.",
        }}
      />
    </EditionLanding>
  );
}
