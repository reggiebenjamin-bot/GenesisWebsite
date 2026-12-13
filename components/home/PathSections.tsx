import { Sheet } from "@/components/ui/Blocks";
import { HomeFaq } from "./HomeFaq";
import { ManagedBento } from "./ManagedBento";
import { PlanCards } from "./PlanCards";

/**
 * The homepage after the story: what Managed AI does and the levels with
 * checkout, then the questions. The operating thesis is carried by ManagedBento
 * (and by the hero and the story), so the standalone thesis section is not
 * repeated here; that shortens the route from the demo to the decision. How an
 * engagement runs and the closing consultation already appear in the story
 * (StoryHowItWorks, StoryClose), so they are not repeated here either.
 */
export function CustomInfrastructureSections() {
  return (
    <>
      <Sheet surface="paper" rise aria-labelledby="managed-title" className="site-section">
        <ManagedBento />
        <div className="mt-[clamp(80px,10vw,128px)]">
          <PlanCards />
        </div>
      </Sheet>

      <HomeFaq path="custom-infrastructure" rise />
    </>
  );
}
