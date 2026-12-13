import assert from "node:assert/strict";
import test from "node:test";
import {
  SYSTEMS_QUESTION,
  systemsAnswer,
  systemsCheckoutField,
  systemsChoice,
  systemsFromSession,
  systemsLabel,
  systemsOptions,
} from "../lib/crm.ts";
import { recordSubscriptionSystems } from "../lib/crmTag.ts";
import { assessmentQuestions } from "../lib/assessment.ts";

test("systemsChoice reads keys and labels", () => {
  assert.equal(systemsChoice("crm"), "crm");
  assert.equal(systemsChoice("A CRM"), "crm");
  assert.equal(systemsChoice("Spreadsheets or email"), "spreadsheets");
  assert.equal(systemsChoice("Nothing formal yet"), "none");
  assert.equal(systemsChoice("Salesforce"), "");
  assert.equal(systemsChoice(undefined), "");
});

test("the current systems options name no single vendor", () => {
  const blob = JSON.stringify(systemsOptions);
  assert.doesNotMatch(blob, /gohighlevel|ghl/i);
  assert.deepEqual(
    systemsOptions.map((option) => option.value),
    ["crm", "spreadsheets", "none"],
  );
});

test("the assessment asks an optional, vendor neutral current systems question", () => {
  const question = assessmentQuestions.find((item) => item.id === "systems");
  assert.ok(question && question.kind === "single");
  assert.equal(question.optional, true);
  assert.equal(question.label, SYSTEMS_QUESTION);
  assert.doesNotMatch(JSON.stringify(question.options), /gohighlevel|ghl/i);
});

test("systemsFromSession reads the dropdown custom field", () => {
  assert.equal(
    systemsFromSession({ custom_fields: [{ key: "systems", type: "dropdown", dropdown: { value: "none" } }] }),
    "none",
  );
  assert.equal(systemsFromSession({ custom_fields: [] }), "");
  assert.equal(systemsFromSession({}), "");
});

test("the checkout systems field is optional and names no vendor", () => {
  const field = systemsCheckoutField();
  assert.equal(field.key, "systems");
  assert.equal(field.type, "dropdown");
  assert.equal(field.optional, true);
  assert.equal(field.label.custom, SYSTEMS_QUESTION);
  assert.doesNotMatch(JSON.stringify(field), /gohighlevel|ghl/i);
});

function fakeStripe() {
  const calls: unknown[][] = [];
  return {
    calls,
    client: { subscriptions: { update: async (...args: unknown[]) => { calls.push(args); return {}; } } },
  };
}

const sale = (value: string) => ({
  subscription: "sub_123",
  metadata: { plan: "managed-750", kind: "managed" },
  custom_fields: [{ key: "systems", type: "dropdown", dropdown: { value } }],
});

test("subscription metadata records the systems answer and no provisioning tag", async () => {
  const stripe = fakeStripe();
  assert.equal(await recordSubscriptionSystems(stripe.client as never, sale("spreadsheets")), true);
  assert.deepEqual(stripe.calls[0], ["sub_123", { metadata: { systems: "spreadsheets" } }]);
  assert.doesNotMatch(JSON.stringify(stripe.calls), /needs_ghl|Needs GHL/i);
});

test("the record skips tools, missing answers and Stripe errors", async () => {
  const stripe = fakeStripe();
  assert.equal(
    await recordSubscriptionSystems(stripe.client as never, { ...sale("none"), metadata: { plan: "deal-architect", kind: "tool" } }),
    false,
  );
  assert.equal(await recordSubscriptionSystems(stripe.client as never, { subscription: "sub_1", metadata: { kind: "managed" } }), false);
  assert.equal(stripe.calls.length, 0);
  const broken = { subscriptions: { update: async () => { throw new Error("denied"); } } };
  assert.equal(await recordSubscriptionSystems(broken as never, sale("none")), false);
});

test("systemsAnswer turns a key or a label into the label the form offers", () => {
  assert.equal(systemsAnswer("none"), "Nothing formal yet");
  assert.equal(systemsAnswer("A CRM"), "A CRM");
  assert.equal(systemsAnswer("crm"), "A CRM");
  assert.equal(systemsAnswer("Salesforce"), "");
  assert.equal(systemsAnswer(undefined), "");
  assert.equal(systemsLabel(""), "");
});
