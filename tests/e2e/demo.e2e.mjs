/*
 * Real browser interaction tests for the interactive Genesis demo and the lead
 * form pending state. These drive a real Chrome through playwright-core, so
 * they are kept out of `npm test` (node --test) and run only via
 * `npm run test:e2e` against a running server.
 *
 * Usage: start the app (e.g. `npx next start -p 3917`), then `npm run test:e2e`.
 * Configure with E2E_BASE_URL (default http://localhost:3917). Exits non-zero
 * on the first failing assertion in any test.
 */

import { chromium } from "playwright-core";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3917";
const CHROME = process.env.E2E_CHROME ?? "/usr/bin/google-chrome";

/* Every page that mounts an interactive demo, for the 390px overflow check. */
const DEMO_PAGES = [
  "/",
  "/business",
  "/real-estate",
  "/lending",
  "/capital-desk",
  "/how-it-works",
  "/leadscout",
  "/ministry",
];

const DEMO = 'section[aria-label^="Interactive Genesis demo"]';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Reads the "N / M" step counter inside a demo. */
async function stepCounter(demo) {
  return (await demo.getByText(/^\d+ \/ \d+$/).first().textContent())?.trim();
}

async function firstDemo(page) {
  const demo = page.locator(DEMO).first();
  await demo.waitFor({ state: "visible", timeout: 15000 });
  return demo;
}

/** Walks to the approval step and approves, so later steps unlock. */
async function approve(demo) {
  const railButtons = demo.locator('ol[aria-label="Demo steps"] > li button');
  // Home scenario order: Ava, Hawk, Darius, You (approve), Susan.
  await railButtons.nth(3).click();
  await demo.getByRole("button", { name: "Approve this message" }).first().click();
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("editing the approved draft resets approval and relocks later steps", async (page) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);
  await approve(demo);

  const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
  await receipt.waitFor({ state: "visible", timeout: 10000 });

  // Go back to the Darius draft step and edit it.
  await demo.locator('ol[aria-label="Demo steps"] > li button').nth(2).click();
  const textarea = demo.getByLabel("Edit the draft message");
  await textarea.fill("A different message the visitor typed.");

  // Approval is invalidated: the receipt is gone and Susan (step 5) is locked.
  assert(!(await receipt.isVisible()), "receipt should disappear after editing the approved draft");
  const susan = demo.locator('ol[aria-label="Demo steps"] > li button').nth(4);
  assert(await susan.isDisabled(), "later step should relock after an edit resets approval");
});

test("changing the time after approving resets approval", async (page) => {
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);
  await approve(demo);

  const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
  await receipt.waitFor({ state: "visible", timeout: 10000 });

  // Back to the time offer and pick a different time.
  await demo.locator('ol[aria-label="Demo steps"] > li button').nth(0).click();
  await demo.getByRole("button", { name: "Tuesday 10:30 AM" }).click();

  assert(!(await receipt.isVisible()), "receipt should disappear after changing the time");
  const susan = demo.locator('ol[aria-label="Demo steps"] > li button').nth(4);
  assert(await susan.isDisabled(), "later step should relock after a time change resets approval");
});

test("replay resets the demo to the start", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);
  await approve(demo);
  // After approving we are on the last step, so the control becomes Replay.
  await demo.getByRole("button", { name: "Replay the demo" }).click();
  const counter = await stepCounter(demo);
  assert(counter === "1 / 5", `replay should return to step 1, saw ${counter}`);
  const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
  assert(!(await receipt.isVisible()), "receipt should be gone after replay");
});

test("reselecting the same time keeps an edited draft and its approval", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);

  // Edit the Darius draft, then approve it.
  await demo.locator('ol[aria-label="Demo steps"] > li button').nth(2).click();
  const edited = "Edited by the visitor before approval.";
  await demo.getByLabel("Edit the draft message").fill(edited);
  await demo.locator('ol[aria-label="Demo steps"] > li button').nth(3).click();
  await demo.getByRole("button", { name: "Approve this message" }).first().click();

  const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
  await receipt.waitFor({ state: "visible", timeout: 10000 });
  assert((await receipt.innerText()).includes(edited), "receipt should show the edited draft");

  // Back to the time offer and reselect the already-chosen default time.
  await demo.locator('ol[aria-label="Demo steps"] > li button').nth(0).click();
  await demo.getByRole("button", { name: "Tuesday 9:00 AM" }).click();

  // Nothing changed, so the approval and the edited draft still stand.
  assert(await receipt.isVisible(), "receipt should remain after reselecting the same time");
  const susan = demo.locator('ol[aria-label="Demo steps"] > li button').nth(4);
  assert(!(await susan.isDisabled()), "later step should stay unlocked after reselecting the same time");
  assert((await receipt.innerText()).includes(edited), "receipt should still show the edited draft");
});

test("replay restores the scenario default time", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);

  // Pick a non-default time, then approve so we reach the end.
  await demo.getByRole("button", { name: "Tuesday 10:30 AM" }).click();
  await approve(demo);
  const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
  await receipt.waitFor({ state: "visible", timeout: 10000 });

  await demo.getByRole("button", { name: "Replay the demo" }).click();
  assert((await stepCounter(demo)) === "1 / 5", "replay should return to step 1");

  const def = demo.getByRole("button", { name: "Tuesday 9:00 AM" });
  const other = demo.getByRole("button", { name: "Tuesday 10:30 AM" });
  assert((await def.getAttribute("aria-pressed")) === "true", "replay should restore the default time");
  assert((await other.getAttribute("aria-pressed")) === "false", "the previously picked time should be cleared");
});

test("reduced motion disables the play control but keeps manual stepping", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);

  const play = demo.getByRole("button", { name: "Play the demo" });
  await play.waitFor({ state: "visible", timeout: 10000 });

  // The reduced-motion preference is read on the client, so the disabled state
  // lands just after hydration; poll for it rather than reading a single frame.
  let disabled = false;
  for (let i = 0; i < 50; i += 1) {
    if (await play.isDisabled()) {
      disabled = true;
      break;
    }
    await page.waitForTimeout(100);
  }
  assert(disabled, "Play should be disabled under reduced motion");

  // Stepping still works via the arrows.
  await demo.getByRole("button", { name: "Next step" }).click();
  assert((await stepCounter(demo)) === "2 / 5", "Next should still advance under reduced motion");
});

test("arrow keys move through the steps", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  const demo = await firstDemo(page);
  const stage = demo.locator('div[tabindex="-1"]').first();
  await stage.evaluate((el) => el.focus());

  const start = await stepCounter(demo);
  assert(start === "1 / 5", `expected to start at 1 / 5, saw ${start}`);
  await page.keyboard.press("ArrowRight");
  assert((await stepCounter(demo)) === "2 / 5", "ArrowRight should advance a step");
  await page.keyboard.press("ArrowLeft");
  assert((await stepCounter(demo)) === "1 / 5", "ArrowLeft should go back a step");
});

test("no horizontal overflow at 390px on every demo page", async (page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of DEMO_PAGES) {
    await page.goto(`${BASE_URL}${path}`, { waitUntil: "domcontentloaded" });
    await firstDemo(page);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth - doc.clientWidth;
    });
    assert(overflow <= 1, `${path} overflows horizontally by ${overflow}px at 390px`);
  }
});

test("the consultation form shows a pending state, not an error, when the API is down", async (page) => {
  // Block the API so the submission cannot be confirmed.
  await page.route("**/api/consultation", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "down" }) }),
  );
  await page.goto(`${BASE_URL}/contact`, { waitUntil: "domcontentloaded" });

  await page.fill('input[name="name"]', "Sample Person");
  await page.fill('input[name="email"]', "sample@business.test");
  await page.fill('input[name="phone"]', "5125551234");
  await page.fill('input[name="company"]', "Sample Co");
  await page.selectOption('select[name="vertical"]', "Owner");
  await page.selectOption('select[name="monthly_leads"]', "Just me");
  await page.selectOption('select[name="operation_type"]', "Service business / trades");

  await page.getByRole("button", { name: "Book a Consultation" }).click();

  const pending = page.getByText(/still sending it|Saved on this device/i).first();
  await pending.waitFor({ state: "visible", timeout: 10000 });

  const body = (await page.locator("body").innerText()).toLowerCase();
  assert(!body.includes("we could not send the form"), "must not show the old delivery error");
  assert(!body.includes("we could not save"), "must not show the old save error");
});

/** Approves wherever the gate sits: the last unlocked step on the rail is the
    approval step (later steps are locked until approval), so jump there and
    approve. Works for every scenario. */
async function approveAnyGate(demo) {
  const railButtons = demo.locator('ol[aria-label="Demo steps"] > li button');
  const count = await railButtons.count();
  let lastEnabled = 0;
  for (let i = 0; i < count; i += 1) {
    if (!(await railButtons.nth(i).isDisabled())) lastEnabled = i;
  }
  await railButtons.nth(lastEnabled).click();
  await demo.getByRole("button", { name: "Approve this message" }).first().click();
}

test("every vertical's demo reaches the simulated send receipt after approval", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The home demo has its own detailed coverage above; cover the rest here.
  for (const path of DEMO_PAGES.filter((candidate) => candidate !== "/")) {
    await page.goto(`${BASE_URL}${path}`, { waitUntil: "domcontentloaded" });
    const demo = await firstDemo(page);
    await approveAnyGate(demo);
    const receipt = demo.getByRole("group", { name: "Simulated send receipt" });
    await receipt.waitFor({ state: "visible", timeout: 10000 });
    assert(
      (await receipt.innerText()).toLowerCase().includes("nothing"),
      `${path}: the receipt should say nothing was actually sent`,
    );
  }
});

/** Answers the required questions and lands on the contact step of the business
    check, exercising both Continue and Skip optional. */
async function fillAssessmentToContact(page) {
  await page.getByText("Service business / trades (HVAC and more)", { exact: true }).click();
  await page.getByText("Just me", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Skip from the leads step: jumps to the next step with a required question.
  await page.getByRole("button", { name: "Skip optional questions" }).click();
  await page.getByText("Mostly from memory / inbox", { exact: true }).click();
  // Skip again: no required questions remain, so this lands on the contact step.
  await page.getByRole("button", { name: "Skip optional questions" }).click();
  await page.fill('input[name="first_name"]', "Sample");
  await page.fill('input[name="last_name"]', "Person");
  await page.fill('input[name="email"]', "sample@business.test");
}

test("the business check completes and recovers when delivery was down", async (page) => {
  let apiDown = true;
  await page.route("**/api/assessment", (route) =>
    apiDown
      ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "down" }) })
      : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }),
  );
  await page.goto(`${BASE_URL}/check`, { waitUntil: "domcontentloaded" });

  await fillAssessmentToContact(page);
  await page.getByRole("button", { name: "Show My Business Check" }).click();

  // The snapshot shows with an honest pending notice, never a delivery error.
  const pending = page.getByText(/still sending them to Genesis/i).first();
  await pending.waitFor({ state: "visible", timeout: 10000 });
  const body = (await page.locator("body").innerText()).toLowerCase();
  assert(!body.includes("we could not send"), "must not show a delivery error");
  assert(!body.includes("we could not save"), "must not show a save error");

  // Delivery recovers: retrying confirms capture and the pending notice clears.
  apiDown = false;
  await page.getByRole("button", { name: "Try sending now" }).click();
  await page
    .getByText(/still sending them to Genesis/i)
    .first()
    .waitFor({ state: "detached", timeout: 10000 });
});

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  let failures = 0;
  for (const { name, fn } of tests) {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await fn(page);
      console.log(`  ok  ${name}`);
    } catch (error) {
      failures += 1;
      console.error(`FAIL  ${name}`);
      console.error(`      ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await context.close();
    }
  }
  await browser.close();
  console.log(`\n${tests.length - failures}/${tests.length} e2e tests passed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
