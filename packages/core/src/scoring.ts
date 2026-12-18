import { CATEGORIES, type Category, type Finding, type Severity } from "./types.ts";

/** Points one distinct problem takes off its category's score. */
export const PENALTY: Record<Severity, number> = { critical: 20, serious: 10, minor: 3 };

/**
 * Category score: 100 minus a penalty per distinct problem, never below 0.
 * Performance uses the Lighthouse performance score when we have one, because that
 * already weighs the Core Web Vitals properly; the problems found there still show
 * in the report but do not count twice.
 */
export function scoreCategories(
  findings: Finding[],
  lighthousePerformance: number | null,
): Record<Category, number> {
  const scores = {} as Record<Category, number>;
  for (const c of CATEGORIES) {
    if (c === "performance" && lighthousePerformance != null) {
      scores[c] = Math.round(lighthousePerformance);
      continue;
    }
    const penalty = findings
      .filter((f) => f.category === c)
      .reduce((sum, f) => sum + PENALTY[f.severity], 0);
    scores[c] = Math.max(0, 100 - penalty);
  }
  return scores;
}

export function overallScore(scores: Record<Category, number>): number {
  const vals = CATEGORIES.map((c) => scores[c]);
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
