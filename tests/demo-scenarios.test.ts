import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_PRIMARY_CTA,
  demoPersonas,
  demoScenario,
  demoScenarios,
  scenarioPersonas,
} from "../lib/demoScenarios.ts";

/* The verticals every page mounts a demo for. */
const REQUIRED_IDS = [
  "home",
  "business",
  "real-estate",
  "lending",
  "capital-desk",
  "leadscout",
  "how-it-works",
];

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

test("every scenario runs all four AI employees and ends at the free business check", () => {
  for (const scenario of demoScenarios) {
    const present = scenarioPersonas(scenario);
    assert.deepEqual(
      [...present].sort(),
      [...ALL_PERSONAS].sort(),
      `${scenario.id} is missing an AI employee`,
    );
    assert.equal(scenario.primaryCta.href, DEMO_PRIMARY_CTA.href, `${scenario.id} primary CTA`);
    assert.equal(scenario.primaryCta.href, "/check", `${scenario.id} must end at /check`);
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

test("demoScenario throws for an unknown id", () => {
  assert.throws(() => demoScenario("not-a-scenario"));
});
