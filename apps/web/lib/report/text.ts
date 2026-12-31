import { CATEGORY_LABEL, type Category, type Severity } from "@auditor/core";

/** Languages the report can be written in. Add one here and TypeScript asks for its entry in REPORT_TEXT. */
export type ReportLang = "en";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Every fixed word in the PDF and the Markdown file. Problem titles and fixes come from the finding and the fix library. */
const en = {
  title: (host: string) => `Audit fix report: ${host}`,
  kicker: (reference: string) => `The auditor · Fix report ${reference}`,
  report: "Report",
  category: CATEGORY_LABEL as Record<Category, string>,
  categoryMeaning: {
    accessibility: "Can everyone use the site, including people with disabilities?",
    performance: "How fast does the home page load on a mid-range phone?",
    security: "Are the visible protections for visitors in place?",
    seo: "Can search engines find and understand the site?",
  } as Record<Category, string>,
  severity: { critical: "Critical", serious: "Serious", minor: "Minor" } as Record<Severity, string>,
  severityMeaning: {
    critical: "Blocks people or exposes data. Fix these first.",
    serious: "Makes the site much harder to use or trust.",
    minor: "Worth fixing when you can.",
  } as Record<Severity, string>,

  scores: "Scores",
  area: "Area",
  score: "Score",
  whatItAsks: "What it asks",
  overall: "Overall",
  overallMeaning: "The average of the areas below",
  notMeasured: "Not measured",
  vitals: (lcp: string, cls: string, tbt: string) =>
    `Main content appears after ${lcp} (LCP), layout shift is ${cls} (CLS) and scripts block the page for ${tbt} (TBT).`,

  summary: "Summary",
  result: (host: string, overall: number, grade: string, pages: number, counts: Record<Severity, number>) => {
    const total = counts.critical + counts.serious + counts.minor;
    const parts = (["critical", "serious", "minor"] as const).filter((s) => counts[s]).map((s) => `${counts[s]} ${s}`);
    return `${host} scored ${overall} out of 100, a grade ${grade}. We checked ${plural(pages, "page")} and found ${
      total ? `${plural(total, "problem")}: ${list(parts)}.` : "no problems."
    }`;
  },
  weakest: (areas: string[], score: number) => `The area that needs the most work is ${list(areas)}, at ${score} out of 100.`,
  leftOut: (areas: string[]) => `${list(areas)} couldn't be measured this time, so the overall score leaves ${areas.length === 1 ? "it" : "them"} out.`,

  checklist: "Checklist",
  inOrder: "What to fix, in order",
  problemsAndFixes: "Problems and fixes",
  exampleNote:
    'The before and after code shows the pattern with example names and values. Adapt it to your own code. The parts marked "on your site" were copied from the pages we checked.',
  whatsWrong: "What's wrong",
  whyItMatters: "Why it matters",
  whoItAffects: "Who it affects",
  noFix: "There's no hand-written fix for this problem yet.",
  where: "Where",
  wholeSite: "The whole site",
  homePage: "home page",
  onYourSite: "On your site",
  before: "Before (example)",
  after: "After (example)",
  moreGuidance: "More guidance",

  about: "About this report",
  pagesChecked: "Pages checked",
  pageError: (error: string) => `not checked fully (${error})`,
  none: "None.",
  limits: "This is an automated report, so it's a starting point: it doesn't replace a manual accessibility review or a security test.",
  hiddenCharacters: (mark: string) => `${mark} stands for characters this document's fonts can't show. The Markdown version of the report has them.`,
};

export type ReportText = typeof en;
export const REPORT_TEXT: Record<ReportLang, ReportText> = { en };
export const isReportLang = (v: string | null): v is ReportLang => v != null && Object.hasOwn(REPORT_TEXT, v);
