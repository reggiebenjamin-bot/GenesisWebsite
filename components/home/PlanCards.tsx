"use client";

import { useState } from "react";
import { UserLimitNote } from "@/components/offers/UserLimitNote";
import { SectionIntro } from "@/components/ui/Blocks";
import { TextLink } from "@/components/ui/Button";
import { chooserProducts, type ChooserProduct } from "@/lib/productChooser";
import { managedOverview, managedPlans } from "@/lib/offers";
import { cn } from "@/lib/utils";
import styles from "./PlanCards.module.css";

/* Same card, three strengths of the same finish: the higher the level, the
   more gold and depth it carries. Sizes stay equal — the ladder is in the
   material. Level 01 is the card's own styling, so it needs no class. */
const TIERS = ["", styles.tierTwo, styles.tierThree];

/**
 * The three Genesis Managed AI plans as three equal cards in the site's
 * earlier pricing look — dark surface, faint grid, a gold edge travelling
 * round — carrying the level, the price, what Genesis does there, two points,
 * and checkout on the existing /start routes.
 *
 * The edition is chosen once, above the cards, defaulting to Business, instead
 * of three edition links inside every tier: the visitor picks the edition, then
 * starts a level. The chosen edition is carried through to checkout on the
 * /start route, so the two choices are not solved at once.
 */
export function PlanCards() {
  const products = chooserProducts();
  const [editionKey, setEditionKey] = useState<ChooserProduct["key"]>(products[0]?.key ?? "business");
  const edition = products.find((product) => product.key === editionKey) ?? products[0];

  return (
    <div>
      <SectionIntro
        layout="split"
        eyebrow={managedOverview.plans.eyebrow}
        title={managedOverview.plans.headline}
        titleId="plans-title"
        aside={
          <p className="max-w-[46ch] text-[0.95rem] leading-relaxed text-muted-dark">
            {managedOverview.plans.body}
          </p>
        }
      />

      {/* One edition choice for all three levels, defaulting to Business, so a
          Start button below is a single decision. */}
      <div role="group" aria-label="Choose your edition" className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-[0.85rem] font-semibold text-muted-dark">Checkout for</span>
        <div className="inline-flex flex-wrap gap-1 rounded-[8px] border border-line-light bg-white/60 p-1">
          {products.map((product) => (
            <button
              key={product.key}
              type="button"
              aria-pressed={product.key === editionKey}
              onClick={() => setEditionKey(product.key)}
              className={cn(
                "min-h-11 rounded-[6px] px-4 text-[0.85rem] font-bold tracking-[0.02em] transition-colors duration-200",
                product.key === editionKey ? "bg-ink text-ivory" : "text-ink hover:bg-ink/5",
              )}
            >
              {product.label}
            </button>
          ))}
        </div>
      </div>

      <ol className={styles.plans}>
        {managedPlans.map((plan, index) => {
          const level = edition?.levels.find((item) => item.id === plan.id);
          return (
            <li key={plan.id} className={`${styles.plan} ${TIERS[index] ?? ""}`}>
              <span aria-hidden="true" className={styles.orbit} />

              <article className={styles.card}>
                <span aria-hidden="true" className={styles.ghostNumber}>
                  {plan.step}
                </span>

                <p className={styles.level}>Level {plan.step}</p>

                <p className={styles.price}>
                  <span className={styles.currency}>{plan.priceDisplay.slice(0, 1)}</span>
                  {plan.priceDisplay.slice(1)}
                  <span className={styles.cadence}>per month</span>
                  <span className={styles.setup}>{plan.setupLine}</span>
                </p>

                <span aria-hidden="true" className={styles.divider} />

                <p className={styles.ladder}>{plan.ladder}</p>
                <p className={styles.users}>{plan.userLimit}</p>
                <UserLimitNote plan={plan} className="text-ivory/70" />
                <p className={styles.summary}>{plan.summary}</p>

                <ul className={styles.points}>
                  {plan.points.map((point) => (
                    <li key={point}>
                      <span aria-hidden="true" className={styles.check}>
                        <svg viewBox="0 0 12 12">
                          <path d="m3 6.2 1.8 1.9L9.2 3.7" />
                        </svg>
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>

                <p className={styles.checkoutLabel}>Checkout, {edition?.label}</p>
                <div className={styles.choices}>
                  {level ? (
                    // Plain <a>, not <Link>: /start/* opens a live Stripe
                    // Checkout Session, so it must never be prefetched. The
                    // chosen edition rides along in the link's query.
                    <a
                      href={level.href}
                      rel="nofollow"
                      aria-label={`Start Level ${plan.step} for ${edition?.label}, ${plan.priceDisplay} a month, ${plan.setupLine}`}
                      className={styles.cta}
                    >
                      Start Level {plan.step}
                    </a>
                  ) : null}
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
        <p className="max-w-[58ch] text-[0.875rem] text-muted-dark">
          {managedOverview.thirdPartyShort}
        </p>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <TextLink href="/business">Business</TextLink>
          <TextLink href="/real-estate">Real Estate</TextLink>
          <TextLink href="/lending">Lending</TextLink>
          <TextLink href="/pricing#custom-infrastructure">See Pricing Details</TextLink>
        </div>
      </div>
    </div>
  );
}
