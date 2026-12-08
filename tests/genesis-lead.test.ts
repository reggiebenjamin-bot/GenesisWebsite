import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGenesisPayload } from "../lib/genesis-lead.ts";

test("company leads the message so the speed-to-lead alert can show it", () => {
  const payload = buildGenesisPayload(
    { name: " Jane Roe ", email: "j@acme.com", phone: "210", company: " Acme ", message: "Call me", want: "other" },
    "geai.us:consultation",
  );
  assert.equal(payload.message, "Company: Acme\nCall me");
  assert.equal(payload.name, "Jane Roe");
  assert.equal(payload.src, "geai.us:consultation");
});

test("message is capped and unknown keys never ride along", () => {
  const lead = { name: "A", message: "x".repeat(4500), website: "bot" } as never;
  const payload = buildGenesisPayload(lead, "geai.us:assessment") as Record<string, unknown>;
  assert.equal((payload.message as string).length, 4000);
  assert.equal("website" in payload, false);
  assert.deepEqual(Object.keys(payload).sort(), ["email", "message", "name", "phone", "property", "src", "want"]);
});

test("no company means the message is untouched", () => {
  assert.equal(buildGenesisPayload({ name: "A", message: "hi" }, "s").message, "hi");
});
