import test from "node:test";
import assert from "node:assert/strict";
import { parseRules } from "../src/rules.ts";
import { evaluate, formatReport, parseSamples } from "../src/evaluate.ts";
import { parseArgs, UsageError } from "../src/cli.ts";

const RULES = [
  "# bundle guardrails",
  "[greeting]",
  "pattern=^Hello",
  "severity=error",
  "",
  "[short-answer]",
  "min_length=8",
  "max_length=40",
  "severity=warn",
].join("\n");

test("parses rule blocks with checks and severity", () => {
  const set = parseRules(RULES, "inline");
  assert.equal(set.rules.length, 2);
  assert.equal(set.rules[0].name, "greeting");
  assert.equal(set.rules[0].pattern, "^Hello");
  assert.equal(set.rules[1].severity, "warn");
  assert.equal(set.rules[1].maxLength, 40);
});

test("rejects unknown keys and duplicate names", () => {
  assert.throws(() => parseRules("[a]\nlength=4\n"), /unknown key/);
  assert.throws(() => parseRules("[a]\nmin_length=1\n[a]\nmin_length=2\n"), /duplicate rule/);
});

test("rejects rules without checks and bad bounds", () => {
  assert.throws(() => parseRules("[empty]\nseverity=error\n"), /no checks/);
  assert.throws(() => parseRules("[bad]\nmin_length=9\nmax_length=3\n"), /min_length/);
});

test("parses jsonl samples", () => {
  const text = '{"id":"s1","output":"Hello there"}\n{"id":"s2","output":"nope"}';
  const samples = parseSamples(text);
  assert.equal(samples.length, 2);
  assert.equal(samples[1].id, "s2");
  assert.throws(() => parseSamples('{"id":"s1"}'), /output/);
});

test("fails samples only on error severity", () => {
  const set = parseRules(RULES, "inline");
  const samples = parseSamples(
    [
      '{"id":"ok","output":"Hello everyone"}',
      '{"id":"warned","output":"Hello"}',
      '{"id":"bad","output":"Goodbye"}',
    ].join("\n"),
  );
  const report = evaluate(samples, set);
  assert.equal(report.samples, 3);
  assert.deepEqual(report.failedSamples, ["bad"]);
  assert.equal(report.violations.length, 3);
});

test("hides warnings unless verbose", () => {
  const set = parseRules(RULES, "inline");
  const samples = parseSamples('{"id":"warned","output":"Hello"}');
  const report = evaluate(samples, set);
  assert.ok(!formatReport(report, false).includes("short-answer"));
  assert.ok(formatReport(report, true).includes("short-answer"));
});

test("parses cli flags", () => {
  const options = parseArgs(["samples.jsonl", "--rules", "rules.ini", "--max-failures", "3", "--json"]);
  assert.equal(options.samplesPath, "samples.jsonl");
  assert.equal(options.rulesPath, "rules.ini");
  assert.equal(options.maxFailures, 3);
  assert.equal(options.json, true);
});

test("rejects unknown flags", () => {
  assert.throws(() => parseArgs(["samples.jsonl", "--rules", "rules.ini", "--nope"]), UsageError);
});
