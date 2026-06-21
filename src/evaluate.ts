import type { Rule, RuleSet, Severity } from "./rules.ts";

export interface Sample {
  id: string;
  output: string;
}

export interface Violation {
  sample: string;
  rule: string;
  severity: Severity;
  detail: string;
}

export interface Report {
  samples: number;
  checks: number;
  failedSamples: string[];
  violations: Violation[];
}

export function parseSamples(text: string): Sample[] {
  const samples: Sample[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index].trim();
    if (raw === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(`sample at line ${index + 1} is not valid JSON`);
    }
    if (typeof parsed !== "object" || parsed === null) {
      throw new Error(`sample at line ${index + 1} must be an object`);
    }
    const record = parsed as Record<string, unknown>;
    if (typeof record.id !== "string" || record.id === "") {
      throw new Error(`sample at line ${index + 1} needs a non-empty id`);
    }
    if (typeof record.output !== "string") {
      throw new Error(`sample at line ${index + 1} needs a string output`);
    }
    samples.push({ id: record.id, output: record.output });
  }
  if (samples.length === 0) throw new Error("no samples found");
  return samples;
}

function checkRule(rule: Rule, output: string): string[] {
  const issues: string[] = [];
  if (rule.pattern !== null) {
    const expression = new RegExp(rule.pattern, rule.flags);
    if (!expression.test(output)) {
      issues.push(`output does not match /${rule.pattern}/`);
    }
  }
  const length = [...output].length;
  if (rule.minLength !== null && length < rule.minLength) {
    issues.push(`length ${length} is below min_length ${rule.minLength}`);
  }
  if (rule.maxLength !== null && length > rule.maxLength) {
    issues.push(`length ${length} exceeds max_length ${rule.maxLength}`);
  }
  return issues;
}

export function evaluate(samples: Sample[], ruleSet: RuleSet): Report {
  const violations: Violation[] = [];
  const failed = new Set<string>();
  for (const sample of samples) {
    for (const rule of ruleSet.rules) {
      for (const detail of checkRule(rule, sample.output)) {
        violations.push({ sample: sample.id, rule: rule.name, severity: rule.severity, detail });
        if (rule.severity === "error") failed.add(sample.id);
      }
    }
  }
  return {
    samples: samples.length,
    checks: samples.length * ruleSet.rules.length,
    failedSamples: [...failed],
    violations,
  };
}

export function formatReport(report: Report, verbose: boolean): string {
  const lines: string[] = [
    `samples: ${report.samples}`,
    `checks: ${report.checks}`,
    `failed: ${report.failedSamples.length}`,
  ];
  const shown = verbose ? report.violations : report.violations.filter((item) => item.severity === "error");
  for (const violation of shown) {
    lines.push(`${violation.severity} ${violation.sample} [${violation.rule}] ${violation.detail}`);
  }
  if (report.failedSamples.length > 0) {
    lines.push(`failing ids: ${report.failedSamples.join(", ")}`);
  }
  return lines.join("\n");
}
