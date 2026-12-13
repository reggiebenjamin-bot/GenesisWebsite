import { Sheet } from "@/components/ui/Blocks";
import { Button } from "@/components/ui/Button";
import { HomeFaq } from "./HomeFaq";
import { ManagedBento } from "./ManagedBento";

/**
 * The homepage after the story: what Managed AI does, then a compact link to
 * the full pricing, then the questions. The complete three level comparison and
 * checkout sit higher on the page, right after the first demo, so this section
 * does not repeat the three cards; it points to the pricing page instead. The
 * operating thesis is carried by ManagedBento (and by the hero and the story),
 * and how an engagement runs and the closing consultation already appear in the
 * story (StoryClose), so none of those are repeated here.
 */
export function CustomInfrastructureSections() {
  return (
    <>
      <Sheet surface="paper" rise aria-labelledby="managed-title" className="site-section">
        <ManagedBento />
        {/* A compact pricing link, not a second set of plan cards: the full
            comparison and checkout already appeared after the demo. */}
        <div className="mt-[clamp(56px,7vw,88px)] flex flex-col items-center gap-5 rounded-[10px] border border-line-light bg-white/60 p-8 text-center sm:flex-row sm:justify-between sm:p-9 sm:text-left">
          <div>
            <p className="font-display text-[0.8rem] font-semibold tracking-[0.16em] text-gold-dark uppercase">
              Plans and pricing
            </p>
            <p className="mt-2 max-w-[50ch] text-[1.05rem] leading-snug tracking-[-0.01em]">
              Three levels, each a flat monthly price with a one time setup fee. Compare them all and start checkout on the pricing page.
            </p>
          </div>
          <Button href="/pricing" className="shrink-0">
            See full pricing
          </Button>
        </div>
      </Sheet>

      <HomeFaq path="custom-infrastructure" rise />
    </>
  );
}
