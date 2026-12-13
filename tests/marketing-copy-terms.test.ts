import assert from "node:assert/strict";
import test from "node:test";
import { aiEmployeePublicCopy } from "../lib/aiEmployees.ts";
import { assessmentCopy } from "../lib/assessment.ts";
import {
  agents,
  audiences,
  faqs,
  pricingFaqs,
  productPillars,
  processSteps,
  systemLayers,
  toolFaqs,
} from "../lib/content.ts";
import { editionPricing } from "../lib/editionPlans.ts";
import { editions, ministryEdition } from "../lib/editions.ts";
import { funnelFaqs } from "../lib/funnelFaqs.ts";
import { lendingPage } from "../lib/lendingPage.ts";
import * as ministryPage from "../lib/ministryPage.ts";
import { demoScenarios } from "../lib/demoScenarios.ts";
import { genesisPositioning, managedOverview, managedPlans, pathHeroes } from "../lib/offers.ts";

/*
 * A rendered-copy guard over the marketing surfaces and the demo scenarios.
 * Approved prices and the funding disclaimer are fine; what must never reach a
 * visitor is an em or en dash, the funding words the owner banned, or the AI
 * jargon the review flagged (orchestrate, cross-workflow, managed deployment).
 */

const BANNED: { label: string; re: RegExp }[] = [
  { label: "em dash", re: /—/ },
  { label: "en dash", re: /–/ },
  { label: "broker", re: /\bbroker(age)?s?\b/i },
  { label: "lender", re: /\blenders?\b/i },
  { label: "orchestrate", re: /orchestrat/i },
  { label: "cross-workflow", re: /cross[\s-]workflow/i },
  { label: "managed deployment", re: /managed deployment/i },
];

/** Every string reachable from a copy object, with the key path that found it. */
function strings(value: unknown, path = "copy"): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${path}[${index}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${path}.${key}`));
  }
  return [];
}

/* Every non-function export of the Ministry page: the whole rendered church
   route, not a hand-picked subset. */
const ministrySurface = Object.fromEntries(
  Object.entries(ministryPage).filter(([, value]) => typeof value !== "function"),
);

const surfaces: Record<string, unknown> = {
  managedOverview,
  managedPlans,
  pathHeroes,
  genesisPositioning,
  editionPricing,
  editions,
  ministryEdition,
  lendingPage,
  funnelFaqs: funnelFaqs({ question: "Lead in?", answer: "Lead in." }),
  demoScenarios,
  /* Shared marketing content: homepage and pricing FAQs, tool FAQs, the
     product pillars, the audience copy, the system layers, the process steps,
     and the Applied AI mechanisms. */
  faqs,
  pricingFaqs,
  toolFaqs,
  productPillars,
  audiences,
  systemLayers,
  processSteps,
  agents,
  /* The free business check copy and its rendered result snapshot text. */
  assessmentCopy,
  /* The AI employees' public copy. */
  aiEmployees: aiEmployeePublicCopy(),
  /* The whole Genesis Ministry route copy. */
  ministry: ministrySurface,
};

test("no marketing or demo copy carries a banned term or an em or en dash", () => {
  for (const [name, root] of Object.entries(surfaces)) {
    for (const { path, text } of strings(root, name)) {
      /* URLs are not visitor copy. */
      if (/^(https?:)?\//.test(text)) continue;
      for (const { label, re } of BANNED) {
        assert.equal(re.test(text), false, `${label} in ${path}: ${text}`);
      }
    }
  }
});
