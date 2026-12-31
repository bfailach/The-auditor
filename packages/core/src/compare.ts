import { CATEGORIES, type Category, type Scores, type Severity } from "./types.ts";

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
  /** null when either audit has no score for that category. */
  scoreChange: { overall: number } & Record<Category, number | null>;
  /** The category whose score moved most, or null if none did. */
  biggestMove: { category: Category; points: number } | null;
  /** e.g. "7 problems fixed, 2 new, performance up 12 points" */
  headline: string;
}

const key = (f: ComparableFinding) => `${f.category}:${f.ruleId}`;

export function compareAudits<F extends ComparableFinding>(
  before: { findings: F[]; scores: Scores; overall: number },
  after: { findings: F[]; scores: Scores; overall: number },
): Comparison<F> {
  const beforeKeys = new Set(before.findings.map(key));
  const afterKeys = new Set(after.findings.map(key));
  const fixed = before.findings.filter((f) => !afterKeys.has(key(f)));
  const added = after.findings.filter((f) => !beforeKeys.has(key(f)));
  const stillOpen = after.findings.filter((f) => beforeKeys.has(key(f)));

  const scoreChange = { overall: after.overall - before.overall } as Comparison<F>["scoreChange"];
  for (const c of CATEGORIES) {
    const a = after.scores[c];
    const b = before.scores[c];
    scoreChange[c] = a == null || b == null ? null : a - b;
  }

  const parts = [
    `${fixed.length} problem${fixed.length === 1 ? "" : "s"} fixed`,
    `${added.length} new`,
  ];
  // Mention the category that moved most.
  const biggest = CATEGORIES.map((c) => [c, scoreChange[c] ?? 0] as const).sort(
    (a, b) => Math.abs(b[1]) - Math.abs(a[1]),
  )[0];
  const biggestMove = biggest && biggest[1] !== 0 ? { category: biggest[0], points: biggest[1] } : null;
  if (biggestMove) parts.push(`${biggestMove.category} ${biggestMove.points > 0 ? "up" : "down"} ${Math.abs(biggestMove.points)} points`);
  return { fixed, added, stillOpen, scoreChange, biggestMove, headline: parts.join(", ") };
}
