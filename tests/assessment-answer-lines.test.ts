import assert from "node:assert/strict";
import { test } from "node:test";
import { assessmentAnswerLines, assessmentQuestions } from "../lib/assessment.ts";

test("assessment answers become labelled lines in form order", () => {
  const first = assessmentQuestions[0];
  const lines = assessmentAnswerLines({ [first.id]: "Brokerage", unknown_id: "x" });
  assert.deepEqual(lines, [`${first.label.replace(/[:?\s]+$/, "")}: Brokerage`]);
});

test("unanswered questions are left out", () => {
  assert.deepEqual(assessmentAnswerLines({}), []);
});
