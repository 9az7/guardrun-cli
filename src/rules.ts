import { readFileSync } from "node:fs";

export type Severity = "error" | "warn";

export interface Rule {
  name: string;
  pattern: string | null;
  minLength: number | null;
  maxLength: number | null;
  severity: Severity;
  flags: string;
}

export interface RuleSet {
  source: string;
  rules: Rule[];
}

const KNOWN_KEYS = new Set(["pattern", "min_length", "max_length", "severity", "flags"]);
const KNOWN_SEVERITIES = new Set(["error", "warn"]);

function parseInteger(value: string, line: number): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`expected a non-negative integer at line ${line}`);
  }
  return parsed;
}

function assertPattern(rule: Rule): void {
  if (rule.pattern === null) return;
  try {
    new RegExp(rule.pattern, rule.flags);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`rule ${rule.name} has an invalid pattern: ${reason}`);
  }
}

export function parseRules(text: string, source = "<memory>"): RuleSet {
  const rules: Rule[] = [];
  let current: Rule | null = null;
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index].trim();
    const line = index + 1;
    if (raw === "" || raw.startsWith("#") || raw.startsWith(";")) continue;
    if (raw.startsWith("[") && raw.endsWith("]")) {
      const name = raw.slice(1, -1).trim();
      if (name === "") throw new Error(`empty rule name at line ${line}`);
      if (rules.some((rule) => rule.name === name)) {
        throw new Error(`duplicate rule name ${name} at line ${line}`);
      }
      current = { name, pattern: null, minLength: null, maxLength: null, severity: "error", flags: "" };
      rules.push(current);
      continue;
    }
    if (current === null) throw new Error(`entry outside any rule at line ${line}`);
    const separator = raw.indexOf("=");
    if (separator <= 0) throw new Error(`malformed entry at line ${line}`);
    const key = raw.slice(0, separator).trim();
    const value = raw.slice(separator + 1).trim();
    if (!KNOWN_KEYS.has(key)) throw new Error(`unknown key ${key} at line ${line}`);
    switch (key) {
      case "pattern":
        current.pattern = value;
        break;
      case "min_length":
        current.minLength = parseInteger(value, line);
        break;
      case "max_length":
        current.maxLength = parseInteger(value, line);
        break;
      case "severity":
        if (!KNOWN_SEVERITIES.has(value)) {
          throw new Error(`unknown severity ${value} at line ${line}`);
        }
        current.severity = value as Severity;
        break;
      case "flags":
        current.flags = value;
        break;
    }
  }
  if (rules.length === 0) throw new Error(`no rules found in ${source}`);
  for (const rule of rules) {
    if (rule.pattern === null && rule.minLength === null && rule.maxLength === null) {
      throw new Error(`rule ${rule.name} declares no checks`);
    }
    if (rule.pattern !== null) assertPattern(rule);
    if (rule.minLength !== null && rule.maxLength !== null && rule.minLength > rule.maxLength) {
      throw new Error(`rule ${rule.name} sets min_length above max_length`);
    }
  }
  return { source, rules };
}

export function loadRules(path: string): RuleSet {
  return parseRules(readFileSync(path, "utf8"), path);
}
