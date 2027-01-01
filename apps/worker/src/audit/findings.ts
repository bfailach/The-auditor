import { getFix, storable, type Category, type Finding, type Severity } from "@auditor/core";

const RANK: Record<Severity, number> = { critical: 0, serious: 1, minor: 2 };

/** Collects problems and merges repeats of the same rule across pages. */
export class FindingSet {
  private map = new Map<string, Finding>();

  add(input: {
    category: Category;
    ruleId: string;
    severity?: Severity;
    page: string;
    count?: number;
    evidence?: string[];
    fallbackTitle?: string;
    reference?: string;
    helpUrl?: string;
  }) {
    const key = `${input.category}:${input.ruleId}`;
    const fix = getFix(input.ruleId);
    const severity = input.severity ?? fix?.severity ?? "minor";
    let f = this.map.get(key);
    if (!f) {
      f = {
        category: input.category,
        ruleId: input.ruleId,
        severity,
        title: "",
        pages: [],
        count: 0,
        evidence: [],
        reference: fix?.reference ?? input.reference,
        helpUrl: input.helpUrl,
      };
      (f as any)._fallbackTitle = input.fallbackTitle && storable(input.fallbackTitle, 200);
      this.map.set(key, f);
    }
    if (RANK[severity] < RANK[f.severity]) f.severity = severity;
    if (!f.pages.includes(input.page)) f.pages.push(input.page);
    f.count += input.count ?? 1;
    for (const e of input.evidence ?? []) {
      const text = storable(e, 400);
      if (f.evidence.length < 8 && !f.evidence.includes(text)) f.evidence.push(text);
    }
  }

  countForPage(page: string): number {
    let n = 0;
    for (const f of this.map.values()) if (f.pages.includes(page)) n++;
    return n;
  }

  list(): Finding[] {
    return [...this.map.values()].map((f) => {
      const fix = getFix(f.ruleId);
      const { _fallbackTitle: fallback, ...rest } = f as Finding & { _fallbackTitle?: string };
      return { ...rest, title: fix ? fix.title(f.count, f.pages.length) : (fallback ?? f.ruleId) };
    });
  }
}
