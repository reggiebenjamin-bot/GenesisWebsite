import { GenesisDemo } from "@/components/demo/GenesisDemo";
import { SectionIntro, Sheet } from "@/components/ui/Blocks";
import { demoScenario } from "@/lib/demoScenarios";
import type { Surface } from "@/components/ui/Blocks";

/**
 * Mounts the interactive Genesis demo as a titled band. Pages drop it in high
 * on the page, before the pricing or tier cards, so a visitor sees the four
 * AI employees work the page's own use case before they read a number. The
 * demo frame itself carries the "Sample data shown." label and the end call to
 * action to the free business check.
 *
 * With `bare`, it renders without the outer Sheet, for pages that already sit
 * inside one (the edition landing pages).
 */
export function DemoSection({
  scenarioId,
  surface = "paper",
  bare = false,
  eyebrow = "Interactive demo",
  title = "See the team handle it, step by step.",
}: {
  scenarioId: string;
  surface?: Surface;
  bare?: boolean;
  eyebrow?: string;
  title?: string;
}) {
  const scenario = demoScenario(scenarioId);
  const titleId = `demo-${scenarioId}-title`;

  const inner = (
    <>
      <SectionIntro
        layout="center"
        eyebrow={eyebrow}
        title={title}
        titleId={titleId}
        aside={
          <p className="mx-auto max-w-[54ch] text-[0.98rem] leading-relaxed text-muted-dark">
            {scenario.hook} {scenario.outcome} Tap through it yourself, or let it play.
          </p>
        }
      />
      <GenesisDemo scenarioId={scenarioId} />
    </>
  );

  if (bare) {
    return (
      <section aria-labelledby={titleId} className="mb-16">
        {inner}
      </section>
    );
  }

  return (
    <Sheet surface={surface} rise aria-labelledby={titleId} className="site-section">
      {inner}
    </Sheet>
  );
}
