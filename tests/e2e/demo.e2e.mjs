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
