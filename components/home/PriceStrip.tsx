import Link from "next/link";
import { Sheet } from "@/components/ui/Blocks";
import { Eyebrow } from "@/components/ui/Section";
import { managedPlans } from "@/lib/offers";

/**
 * A compact price strip for the homepage, placed right after the first demo so
 * the commercial decision sits beside the hands-on proof rather than after the
 * whole story. It prints the three Genesis Managed AI levels with their monthly
 * price, setup line and user limit, names Enterprise for larger teams, and
 * links to the full pricing page and the free business check. The full plan
 * cards with checkout still appear later on the page.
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
          {managedPlans.map((plan) => (
            <li
              key={plan.id}
              className="flex flex-col rounded-[8px] border border-line-light bg-white p-5 text-center"
            >
              <p className="font-display text-[0.78rem] font-semibold tracking-[0.16em] text-gold-dark uppercase">
                Level {plan.step}
              </p>
              <p className="mt-3 text-[clamp(2rem,3.2vw,2.6rem)] leading-none tracking-[-0.04em] tabular-nums">
                {plan.priceDisplay}
                <span className="ml-1 align-middle text-[0.8rem] tracking-normal text-muted-dark">a month</span>
              </p>
              <p className="mt-2 text-[0.88rem] text-ink/70">{plan.setupLine}</p>
              <p className="mt-2 text-[0.88rem] font-semibold text-gold-dark">{plan.userLimit}</p>
            </li>
          ))}
        </ol>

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
