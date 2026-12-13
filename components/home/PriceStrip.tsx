import Link from "next/link";
import { Sheet } from "@/components/ui/Blocks";
import { Eyebrow } from "@/components/ui/Section";
import { managedPlans } from "@/lib/offers";

/**
 * What each level covers, in a few words: the first pricing encounter should
 * make the tier choice, not only the cost, legible. Operator, then the whole
 * team, then across teams, matching the user limits below.
 */
const coverage = ["For the operator", "For your whole team", "Across your teams"] as const;

/**
 * A compact price strip for the homepage, placed right after the first demo so
 * the commercial decision sits beside the hands-on proof rather than after the
 * whole story. It prints the three Genesis Managed AI levels with their monthly
 * price, setup line, user limit and who the level covers, and each card is an
 * action in its own right, so the first pricing encounter is a direct tier
 * decision. Enterprise is named for larger teams. The full plan cards with
 * checkout still appear later on the page.
 */
export function PriceStrip() {
  return (
    <Sheet surface="paper" rise aria-labelledby="price-strip-title" className="site-section">
      <div className="mx-auto max-w-[64rem]">
        <div className="text-center">
          <Eyebrow>Plans and pricing</Eyebrow>
          <h2
            id="price-strip-title"
            className="mt-3 text-[clamp(1.7rem,3vw,2.6rem)] leading-[1.05] tracking-[-0.03em] text-balance"
          >
            Three levels. Clear prices.
          </h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-[0.98rem] leading-relaxed text-muted-dark">
            Each level is a flat monthly price with a one time setup fee. More than 25 people is Genesis
            Enterprise, scoped on a call.
          </p>
        </div>

        <ol className="mt-9 grid gap-4 sm:grid-cols-3">
          {managedPlans.map((plan, index) => (
            <li
              key={plan.id}
              className="flex flex-col rounded-[8px] border border-line-light bg-white p-5 text-center"
            >
              <p className="font-display text-[0.78rem] font-semibold tracking-[0.16em] text-gold-dark uppercase">
                Level {plan.step}
              </p>
              {/* Who the level covers, so the first look names the tier choice, not
                  only the price. */}
              <p className="mt-1.5 text-[0.92rem] font-semibold tracking-[0.02em] text-ink/70">
                {coverage[index]}
              </p>
              <p className="mt-3 text-[clamp(2rem,3.2vw,2.6rem)] leading-none tracking-[-0.04em] tabular-nums">
                {plan.priceDisplay}
                <span className="ml-1 align-middle text-[0.85rem] tracking-normal text-muted-dark">a month</span>
              </p>
              <p className="mt-2 text-[0.95rem] text-ink/75">{plan.setupLine}</p>
              <p className="mt-2 text-[0.95rem] font-semibold text-gold-dark">{plan.userLimit}</p>
              {/* What each level actually does, so the comparison shows value, not
                  only cost and head count. */}
              <ul className="mt-4 grid gap-1.5 border-t border-line-light pt-4 text-left text-[0.95rem] leading-snug text-ink/80">
                {plan.points.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <span aria-hidden="true" className="mt-[0.5em] size-1 shrink-0 rounded-full bg-gold-dark" />
                    {point}
                  </li>
                ))}
              </ul>
              {/* Each card is a direct tier decision, not only a price: it opens
                  that Level's checkout. A plain anchor, not next/link, because
                  /start/* opens a live checkout and must never be prefetched;
                  the Business edition is the default, and every edition reuses
                  the same price. */}
              <a
                href={`/start/${plan.monthlyPriceUsd}?edition=business`}
                rel="nofollow"
                aria-label={`Start Level ${plan.step}, ${plan.priceDisplay} a month, ${plan.setupLine}`}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-[6px] border border-ink bg-ink px-4 text-[0.82rem] font-bold tracking-[0.02em] text-ivory transition-colors duration-200 hover:bg-ink/85"
              >
                Start Level {plan.step}
              </a>
            </li>
          ))}
        </ol>

        {/* The immediate commitment, stated next to the Start buttons: checkout
            charges the first month and the one time setup fee together. */}
        <p className="mt-4 text-center text-[0.9rem] leading-snug text-muted-dark">
          Choosing Start opens secure checkout and charges your first month and the one time setup fee together.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/check"
            className="inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-ink bg-ink px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ivory transition-colors duration-200 hover:bg-ink/85"
          >
            Get your free business check
          </Link>
          <Link
            href="/pricing"
            className="inline-flex min-h-[52px] items-center justify-center rounded-[6px] border border-ink/30 px-6 text-[0.84rem] font-bold tracking-[0.025em] text-ink transition-colors duration-200 hover:bg-ink hover:text-ivory"
          >
            See full pricing
          </Link>
        </div>
      </div>
    </Sheet>
  );
}
