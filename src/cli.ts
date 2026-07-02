import { readFileSync } from "node:fs";
import { loadRules } from "./rules.ts";
import { evaluate, formatReport, parseSamples } from "./evaluate.ts";

export interface Options {
  samplesPath: string;
  rulesPath: string;
  verbose: boolean;
  json: boolean;
  maxFailures: number;
}

export class UsageError extends Error {}

const USAGE = `usage: guardrun <samples.jsonl> --rules <rules.ini> [options]

options:
  --rules <path>      rule file (required)
  --max-failures <n>  fail after n failing samples (default 1)
  --json              print the report as JSON
  --verbose           include warnings in the text report
  --help              show this message`;

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined || value.startsWith("-")) {
    throw new UsageError(`${flag} needs a value`);
  }
  return value;
}

export function parseArgs(argv: string[]): Options {
  const positional: string[] = [];
  let rulesPath = "";
  let verbose = false;
  let json = false;
  let maxFailures = 1;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      console.log(USAGE);
      process.exit(0);
    }
    if (arg === "--rules") {
      rulesPath = requireValue(argv, index + 1, "--rules");
      index += 1;
    } else if (arg === "--max-failures") {
      const raw = requireValue(argv, index + 1, "--max-failures");
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new UsageError("--max-failures must be a positive integer");
      }
      maxFailures = parsed;
      index += 1;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--verbose") {
      verbose = true;
    } else if (arg.startsWith("-")) {
      throw new UsageError(`unknown flag ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new UsageError("expected exactly one samples file");
  }
  if (rulesPath === "") {
    throw new UsageError("--rules is required");
  }
  return { samplesPath: positional[0], rulesPath, verbose, json, maxFailures };
}

export function run(options: Options): number {
  const ruleSet = loadRules(options.rulesPath);
  const samples = parseSamples(readFileSync(options.samplesPath, "utf8"));
  const report = evaluate(samples, ruleSet);
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatReport(report, options.verbose));
  }
  return report.failedSamples.length >= options.maxFailures ? 1 : 0;
}

function main(): void {
  let options: Options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(error.message);
      console.error(USAGE);
      process.exitCode = 2;
      return;
    }
    throw error;
  }
  try {
    process.exitCode = run(options);
  } catch (error) {
    console.error(`guardrun: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("cli.ts")) {
  main();
}
