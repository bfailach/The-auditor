import { CATEGORIES, type Category, type Severity } from "./types.ts";

export interface ComparableFinding {
  category: Category;
  ruleId: string;
  severity: Severity;
  title: string;
}

export interface Comparison<F extends ComparableFinding> {
  fixed: F[];
  added: F[];
  stillOpen: F[];
  scoreChange: Record<Category | "overall", number>;
  /** e.g. "7 problems fixed, 2 new, performance up 12 points" */
  headline: string;
}

const key = (f: ComparableFinding) => `${f.category}:${f.ruleId}`;

export function compareAudits<F extends ComparableFinding>(
  before: { findings: F[]; scores: Record<Category, number>; overall: number },
  after: { findings: F[]; scores: Record<Category, number>; overall: number },
): Comparison<F> {
  const beforeKeys = new Set(before.findings.map(key));
  const afterKeys = new Set(after.findings.map(key));
  const fixed = before.findings.filter((f) => !afterKeys.has(key(f)));
  const added = after.findings.filter((f) => !beforeKeys.has(key(f)));
  const stillOpen = after.findings.filter((f) => beforeKeys.has(key(f)));

  const scoreChange = { overall: after.overall - before.overall } as Record<Category | "overall", number>;
  for (const c of CATEGORIES) scoreChange[c] = (after.scores[c] ?? 0) - (before.scores[c] ?? 0);

  const parts = [
    `${fixed.length} problem${fixed.length === 1 ? "" : "s"} fixed`,
    `${added.length} new`,
  ];
  // Mention the category that moved most.
  const biggest = CATEGORIES.map((c) => [c, scoreChange[c]] as const).sort(
    (a, b) => Math.abs(b[1]) - Math.abs(a[1]),
  )[0];
  if (biggest && biggest[1] !== 0) {
    parts.push(`${biggest[0]} ${biggest[1] > 0 ? "up" : "down"} ${Math.abs(biggest[1])} points`);
  }
  return { fixed, added, stillOpen, scoreChange, headline: parts.join(", ") };
}
