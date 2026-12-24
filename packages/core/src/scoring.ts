import { CATEGORIES, type Category, type Finding, type Scores, type Severity } from "./types.ts";

/** Points one distinct problem takes off its category's score. */
export const PENALTY: Record<Severity, number> = { critical: 20, serious: 10, minor: 3 };

/**
 * Category score: 100 minus a penalty per distinct problem, never below 0.
 * Performance is the Lighthouse performance score, because that already weighs the Core
 * Web Vitals properly; the problems found there still show in the report but do not
 * count twice. A category that could not be measured is null, never 100: "we didn't
 * find anything" and "we didn't look" are different results.
 */
export function scoreCategories(
  findings: Finding[],
  lighthousePerformance: number | null,
  notMeasured: Category[] = [],
): Scores {
  const scores = {} as Scores;
  for (const c of CATEGORIES) {
    if (c === "performance") {
      scores[c] = lighthousePerformance == null ? null : Math.round(lighthousePerformance);
      continue;
    }
    if (notMeasured.includes(c)) {
      scores[c] = null;
      continue;
    }
    const penalty = findings
      .filter((f) => f.category === c)
      .reduce((sum, f) => sum + PENALTY[f.severity], 0);
    scores[c] = Math.max(0, 100 - penalty);
  }
  return scores;
}

/** The average of the categories that were measured. */
export function overallScore(scores: Scores): number {
  const vals = CATEGORIES.map((c) => scores[c]).filter((v): v is number => v != null);
  if (vals.length === 0) return 0;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function grade(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

const SEV_ORDER: Record<Severity, number> = { critical: 0, serious: 1, minor: 2 };
export function sortFindings<T extends Pick<Finding, "severity" | "pages" | "count">>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      SEV_ORDER[a.severity] - SEV_ORDER[b.severity] ||
      b.pages.length - a.pages.length ||
      b.count - a.count,
  );
}
