import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  authorizeBearer,
  backoffDelayMs,
  MAX_ATTEMPTS,
  openSqliteLeadQueue,
  resolveLeadQueue,
} from "../lib/leadQueue.ts";
import { captureLead, processRecord } from "../lib/leadDelivery.ts";

/* Every temp file lives under os.tmpdir(), never in the repo or a read-only
   filesystem, and is removed when the test ends. */
function tempQueuePath(): string {
  return join(tmpdir(), `lead-queue-${randomUUID()}.sqlite`);
}

function clock(start = 1_000_000) {
  let value = start;
  return {
    now: () => value,
    advance: (ms: number) => {
      value += ms;
    },
  };
}

const samplePayload = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  source: "geai.us:check",
  name: "Sample Person",
  email: "sample@business.test",
  phone: "5125551234",
  company: "Sample Co",
  details: "Assessment completed.",
  ...extra,
});

test("enqueue is idempotent on the submission id", () => {
  const path = tempQueuePath();
  const time = clock();
  const queue = openSqliteLeadQueue(path, time.now);
  try {
    const first = queue.enqueue({ payload: samplePayload("id-1"), active: ["genesis"] });
    time.advance(5000);
    const second = queue.enqueue({ payload: samplePayload("id-1"), active: ["genesis"] });
    assert.equal(second.createdAt, first.createdAt, "a second enqueue must not re-create");
    assert.equal(queue.stats().pending, 1, "still one record, not two");
  } finally {
    queue.close();
    rmSync(path, { force: true });
  }
});

test("backoff grows and stays bounded, with jitter in range", () => {
  assert.equal(backoffDelayMs(1, () => 0), 60_000);
  assert.ok(backoffDelayMs(2, () => 0) > backoffDelayMs(1, () => 0));
  // Jitter never drops below the base or above base + 20 percent.
  const base = 60_000 * 2 ** 2;
  const withJitter = backoffDelayMs(3, () => 1);
  assert.ok(withJitter >= base && withJitter <= base * 1.2);
  // Bounded at six hours even for a large attempt count.
  assert.ok(backoffDelayMs(40, () => 1) <= 6 * 60 * 60 * 1000 * 1.2);
});

test("per-destination partial success keeps the failed destination pending", async () => {
  const path = tempQueuePath();
  const time = clock();
  const queue = openSqliteLeadQueue(path, time.now);
  const env = { GENESIS_ASSESSMENT_WEBHOOK_URL: "https://intake.test/hook" };
  // Genesis accepts (an example.com identity short circuits to delivered with
  // no network), the assessment intake rejects.
  const doFetch = (async (url: string) =>
    String(url).includes("intake.test") ? { ok: false, status: 500 } : { ok: true, status: 200 }) as unknown as typeof fetch;
  try {
    const record = queue.enqueue({
      payload: samplePayload("id-2", {
        email: "sample@example.com",
        webhook: { assessment_id: "id-2", email: "sample@example.com" },
      }),
      active: ["genesis", "assessment"],
    });
    await processRecord(queue, record, { env, doFetch, now: time.now });

    const after = queue.get("id-2")!;
    assert.equal(after.destinations.genesis.state, "delivered");
    assert.equal(after.destinations.assessment.state, "pending");
    assert.equal(after.destinations.assessment.attempts, 1);
    assert.equal(queue.stats().pending, 1, "the record is still pending on the assessment intake");

    // The intake recovers; after the backoff the assessment is delivered too.
    const recovered = (async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    // Advance past the largest possible attempt-1 backoff (base plus full jitter).
    time.advance(backoffDelayMs(1, () => 1) + 1);
    await processRecord(queue, queue.get("id-2")!, { env, doFetch: recovered, now: time.now });
    assert.equal(queue.get("id-2")!.destinations.assessment.state, "delivered");
    assert.equal(queue.stats().pending, 0);
  } finally {
    queue.close();
    rmSync(path, { force: true });
  }
});

test("a destination that keeps failing reaches the dead letter state", () => {
  const path = tempQueuePath();
  const time = clock();
  const queue = openSqliteLeadQueue(path, time.now);
  try {
    queue.enqueue({ payload: samplePayload("id-3"), active: ["genesis"] });
    let dead = false;
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      time.advance(1000);
      dead = queue.markAttempt("id-3", "genesis", "network", time.now()).dead;
    }
    assert.equal(dead, true, "the destination is dead after MAX_ATTEMPTS");
    assert.equal(queue.get("id-3")!.destinations.genesis.state, "dead");
    assert.equal(queue.stats().deadLetters, 1);
    assert.equal(queue.stats().pending, 0, "a dead destination is no longer pending");
  } finally {
    queue.close();
    rmSync(path, { force: true });
  }
});

test("dead letter fires a single Teams alert", async () => {
  const path = tempQueuePath();
  const time = clock();
  const queue = openSqliteLeadQueue(path, time.now);
  const env = { TEAMS_ALERT_WEBHOOK_URL: "https://teams.test/webhook" };
  let teamsPosts = 0;
  const doFetch = (async (url: string) => {
    if (String(url).includes("teams.test")) teamsPosts += 1;
    return { ok: true, status: 200 };
  }) as unknown as typeof fetch;
  try {
    const record = queue.enqueue({ payload: samplePayload("id-4"), active: ["genesis"] });
    // Drive Genesis to dead directly, then process so the dead letter runs.
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) queue.markAttempt("id-4", "genesis", "network", time.now());
    await processRecord(queue, queue.get("id-4")!, { env, doFetch, now: time.now });
    // A second pass must not alert again.
    await processRecord(queue, queue.get("id-4")!, { env, doFetch, now: time.now });

    assert.equal(teamsPosts, 1, "exactly one dead letter alert");
    assert.equal(queue.get("id-4")!.destinations.teams.state, "delivered");
    assert.equal(queue.get("id-4")!.deadLetterAlertSent, true);
  } finally {
    queue.close();
    rmSync(path, { force: true });
  }
});

test("cron and health auth rejects anything but the exact bearer secret", () => {
  assert.equal(authorizeBearer("Bearer s3cret", "s3cret"), true);
  assert.equal(authorizeBearer("Bearer wrong", "s3cret"), false);
  assert.equal(authorizeBearer("s3cret", "s3cret"), false, "needs the Bearer prefix");
  assert.equal(authorizeBearer(null, "s3cret"), false);
  assert.equal(authorizeBearer("Bearer s3cret", undefined), false, "no secret set rejects");
  assert.equal(authorizeBearer("Bearer s3cret", ""), false);
});

test("with no backend and every delivery failing, capture is pending, never an error", async () => {
  const failing = (async () => {
    throw new Error("offline");
  }) as unknown as typeof fetch;
  const outcome = await captureLead(samplePayload("id-5", { email: "nobody@real.test" }), {}, failing);
  assert.equal(outcome.kind, "pending", "nothing captured it, so the route returns 202 pending");
});

test("with no backend but a reachable destination, capture is acknowledged", async () => {
  const ok = (async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
  const outcome = await captureLead(samplePayload("id-6", { email: "nobody@real.test" }), {}, ok);
  assert.equal(outcome.kind, "captured");
});

test("resolveLeadQueue prefers Blob, then sqlite, else null", () => {
  assert.equal(resolveLeadQueue({}), null);
  const path = tempQueuePath();
  const sqlite = resolveLeadQueue({ GENESIS_LEAD_QUEUE_PATH: path });
  assert.equal(sqlite?.kind, "sqlite");
  sqlite?.queue.close?.();
  rmSync(path, { force: true });
  const blob = resolveLeadQueue({ BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_token" });
  assert.equal(blob?.kind, "blob");
});

test("neither lead route returns a 503 or any 5xx; pending is 202", () => {
  for (const route of ["consultation", "assessment"]) {
    const source = readFileSync(
      new URL(`../app/api/${route}/route.ts`, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(source, /status:\s*5\d\d/, `${route} must never return a 5xx (including 503)`);
    assert.match(source, /status:\s*202/, `${route} returns 202 for a pending lead`);
  }
});
