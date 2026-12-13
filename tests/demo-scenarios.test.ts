import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEMO_PRIMARY_CTA,
  demoPersonas,
  demoScenario,
  demoScenarios,
  scenarioDefaultTime,
  scenarioPersonas,
} from "../lib/demoScenarios.ts";

/* The verticals every page mounts a demo for, including the church edition. */
const REQUIRED_IDS = [
  "home",
  "business",
  "real-estate",
  "lending",
  "capital-desk",
  "leadscout",
  "how-it-works",
  "ministry",
];

/** Where each scenario's primary call to action leads. Ministry ends at the
    free church check, routed into the uniform /check entry with church context;
    every other scenario ends at the free business check. */
const PRIMARY_CTA_BY_ID: Record<string, string> = {
  ministry: "/check?for=church",
};

const ALL_PERSONAS = demoPersonas.map((persona) => persona.id);

/** Every visitor string on a scenario, so the dash check can walk them all. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

test("there is a demo scenario for every page that mounts one", () => {
  for (const id of REQUIRED_IDS) {
    assert.ok(
      demoScenarios.some((scenario) => scenario.id === id),
      `missing demo scenario "${id}"`,
    );
  }
});

test("every scenario runs all four AI employees", () => {
  for (const scenario of demoScenarios) {
    const present = scenarioPersonas(scenario);
    assert.deepEqual(
      [...present].sort(),
      [...ALL_PERSONAS].sort(),
      `${scenario.id} is missing an AI employee`,
    );
  }
});

test("each scenario ends at its free check: business at /check, Ministry at the church check", () => {
  for (const scenario of demoScenarios) {
    const expected = PRIMARY_CTA_BY_ID[scenario.id] ?? DEMO_PRIMARY_CTA.href;
    assert.equal(scenario.primaryCta.href, expected, `${scenario.id} primary CTA`);
    assert.ok(scenario.primaryCta.label.length > 0, `${scenario.id} primary CTA label`);
    assert.ok(scenario.secondaryCta.href.startsWith("/"), `${scenario.id} secondary CTA is internal`);
  }
});

test("every scenario has exactly one human approval gate", () => {
  for (const scenario of demoScenarios) {
    const approvals = scenario.steps.filter((step) => step.approve);
    assert.equal(approvals.length, 1, `${scenario.id} should have one approval step`);
    assert.equal(approvals[0].actor, "you", `${scenario.id} approval is the human`);
  }
});

test("every scenario carries a concrete hook, outcome and at least four steps", () => {
  for (const scenario of demoScenarios) {
    assert.ok(scenario.label.length > 0, `${scenario.id} label`);
    assert.ok(scenario.hook.length > 20, `${scenario.id} hook`);
    assert.ok(scenario.outcome.length > 20, `${scenario.id} outcome`);
    assert.ok(scenario.steps.length >= 4, `${scenario.id} steps`);
  }
});

test("scenario copy avoids em and en dashes", () => {
  for (const scenario of demoScenarios) {
    for (const text of strings(scenario)) {
      if (text.startsWith("/")) continue;
      assert.equal(text.includes("—"), false, `em dash in ${scenario.id}: ${text}`);
      assert.equal(text.includes("–"), false, `en dash in ${scenario.id}: ${text}`);
    }
  }
});

test("a scenario that uses the time token also offers a time to fill it", () => {
  for (const scenario of demoScenarios) {
    const usesToken = strings(scenario).some((text) => text.includes("%TIME%"));
    if (!usesToken) continue;
    assert.ok(
      scenarioDefaultTime(scenario),
      `${scenario.id} uses %TIME% but offers no time to pick`,
    );
  }
  /* The token never leaks into a label, hook or outcome the visitor reads directly. */
  for (const scenario of demoScenarios) {
    assert.ok(!scenario.label.includes("%TIME%"));
    assert.ok(!scenario.hook.includes("%TIME%"));
    assert.ok(!scenario.outcome.includes("%TIME%"));
  }
});

test("the meta instruction to the reader is gone from every scenario", () => {
  for (const scenario of demoScenarios) {
    for (const text of strings(scenario)) {
      assert.doesNotMatch(text, /one click the visitor makes/i, `${scenario.id}: ${text}`);
    }
  }
});

test("demoScenario throws for an unknown id", () => {
  assert.throws(() => demoScenario("not-a-scenario"));
});

/*
 * The demo's accessible interaction cannot be driven by a browser under
 * node --test, so this asserts the component ships the affordances the review
 * asked for: a readable, scrollable persona rail; selectable times; an editable
 * draft; keyboard progression; pause on hover and focus; reduced motion; a live
 * region; and a reading dwell longer than the old 3.6 seconds.
 */
test("the demo component ships the accessible interactive affordances", () => {
  const source = readFileSync(new URL("../components/demo/GenesisDemo.tsx", import.meta.url), "utf8");

  const dwell = source.match(/STEP_MS\s*=\s*(\d+)/);
  assert.ok(dwell, "STEP_MS is defined");
  assert.ok(Number(dwell![1]) > 3600, "autoplay allows more reading time than 3.6 seconds");

  /* Persona rail: readable minimum width and horizontal scroll, not shrinking columns. */
  assert.match(source, /overflow-x-auto/);
  assert.match(source, /min-w-\[8\.5rem\]/);

  /* Selectable time that flows into later cards. */
  assert.match(source, /onPickTime/);
  assert.match(source, /aria-pressed/);

  /* Editable draft. */
  assert.match(source, /textarea/);
  assert.match(source, /onEditDraft/);

  /* Keyboard progression and pause on hover and focus. */
  assert.match(source, /ArrowRight/);
  assert.match(source, /ArrowLeft/);
  assert.match(source, /onMouseEnter/);
  assert.match(source, /onFocusCapture/);

  /* Reduced motion, a live region, and focus restored when approval removes its button. */
  assert.match(source, /useReducedMotion/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /restoreFocus/);

  /* Arrow keys inside the draft textarea or any input move the cursor and do
     not bubble up to change the step. */
  assert.match(source, /tagName === "TEXTAREA"/);
  assert.match(source, /isContentEditable/);

  /* The active employee is scrolled into view, scrolling the rail itself (not
     the page) as the steps change, so later employees are reachable on a phone. */
  assert.match(source, /railRef/);
  assert.match(source, /scrollBy/);
});
