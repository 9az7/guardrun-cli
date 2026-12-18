import test from "node:test";
import assert from "node:assert/strict";
import { parseRules } from "../src/rules.ts";
import { evaluate, formatReport, parseSamples } from "../src/evaluate.ts";

const RULES = ["[lenient]", "max_length=6", "severity=warn", "", "[strict]", "pattern=^ok", "severity=error"].join("\n");

test("text report lists failing ids", () => {
  const set = parseRules(RULES, "inline");
  const samples = parseSamples('{"id":"a","output":"ok fine"}\n{"id":"b","output":"nope"}');
  const report = evaluate(samples, set);
  const text = formatReport(report, false);
  assert.ok(text.includes("failing ids: b"));
  assert.ok(text.includes("failed: 1"));
});

test("verbose report keeps warnings", () => {
  const set = parseRules(RULES, "inline");
  const samples = parseSamples('{"id":"a","output":"ok fine"}');
  const report = evaluate(samples, set);
  assert.ok(!formatReport(report, false).includes("lenient"));
  assert.ok(formatReport(report, true).includes("lenient"));
});
