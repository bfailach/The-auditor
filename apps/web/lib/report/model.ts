import { CATEGORIES, findingTitle, getFix, translateEvidence, translateMessage, SEVERITIES, type Category, type FixEntry, type Scores, type Severity } from "@auditor/core";
import type { AuditRow, FindingRow, PageRow } from "../audits";
import { fmtMs } from "../ui";
import { REPORT_TEXT, type ReportLang } from "./text";

/** A guidance link, normalised so that it can't end a Markdown link early, or null if it isn't a web address. */
export function safeLink(url: string | null): string | null {
  if (!url || !URL.canParse(url)) return null;
  const { protocol, href } = new URL(url);
  return protocol === "https:" || protocol === "http:" ? href : null;
}

/** Whether a page was looked at. One that failed to load or answered with an error is listed, but nothing on it was checked. */
export const wasChecked = (p: Pick<PageRow, "error" | "status_code">) => !p.error && (p.status_code ?? 200) < 400;

/** What the PDF and the Markdown file are both written from, so they always say the same thing. */
export interface FixReport {
  lang: ReportLang;
  host: string;
  url: string;
  reference: string;
  finished: Date;
  grade: string;
  overall: number;
  scores: Scores;
  /** Lighthouse's numbers in words, or null when performance wasn't measured. */
  vitals: string | null;
  /** The plain-language summary, one paragraph per entry. */
  summary: string[];
  problems: Problem[];
  pages: { path: string; error: string | null }[];
}

export interface Problem {
  number: number;
  severity: Severity;
  category: Category;
  title: string;
  /** The pages it was seen on, or null when it is about the whole site. */
  where: string[] | null;
  evidence: string[];
  reference: string | null;
  helpUrl: string | null;
  fix: FixEntry | undefined;
}

/** These are found once for the whole site, but stored against the page "/". */
export const isSiteWide = (f: Pick<FindingRow, "rule_id">) =>
  (f.rule_id.startsWith("sec-") && !["sec-mixed-content", "sec-vulnerable-library"].includes(f.rule_id)) ||
  ["seo-robots-missing", "seo-sitemap-missing"].includes(f.rule_id);

export function buildReport(
  { audit, scores, findings, pages }: { audit: AuditRow; scores: Scores; findings: FindingRow[]; pages: PageRow[] },
  reference: string,
  lang: ReportLang,
): FixReport {
  const t = REPORT_TEXT[lang];
  // Findings are stored worst first. Grouping keeps that order inside each severity.
  const problems = SEVERITIES.flatMap((s) => findings.filter((f) => f.severity === s)).map((f, i) => ({
    number: i + 1,
    severity: f.severity,
    category: f.category,
    title: findingTitle(f, lang),
    where: isSiteWide(f) ? null : f.pages,
    evidence: f.evidence.filter((e) => e.trim()).map((e) => translateEvidence(e, lang)),
    reference: f.reference,
    helpUrl: safeLink(f.help_url),
    fix: getFix(f.rule_id, lang),
  }));
  const m = audit.metrics ?? {};
  const overall = audit.overall_score ?? 0;
  const grade = audit.grade ?? "–";

  const count = (sev: Severity) => problems.filter((p) => p.severity === sev).length;
  const summary = [
    t.result(audit.host, overall, grade, pages.filter(wasChecked).length, { critical: count("critical"), serious: count("serious"), minor: count("minor") }),
  ];
  const measured = CATEGORIES.filter((c) => scores[c] != null);
  const lowest = Math.min(...measured.map((c) => scores[c]!));
  if (measured.length > 1 && lowest < 90) summary.push(t.weakest(measured.filter((c) => scores[c] === lowest).map((c) => t.category[c]), lowest));
  const missing = CATEGORIES.filter((c) => scores[c] == null);
  if (missing.length) summary.push(t.leftOut(missing.map((c) => t.category[c])));

  return {
    lang,
    host: audit.host,
    url: audit.final_url ?? audit.url,
    reference,
    finished: new Date(audit.finished_at ?? audit.created_at),
    grade,
    overall,
    scores,
    vitals:
      scores.performance != null && m.lcpMs != null
        ? t.vitals(fmtMs(m.lcpMs), (m.cls ?? 0).toFixed(2), fmtMs(m.tbtMs))
        : null,
    summary,
    problems,
    pages: pages.map((p) => ({ path: p.path, error: p.error ? translateMessage(p.error, lang) : (p.status_code && p.status_code >= 400 ? `HTTP ${p.status_code}` : null) })),
  };
}

/** e.g. "example.com-audit-2026-12-31.pdf", or "-auditoria-" in Spanish. The host comes from a typed URL, so keep only safe characters. */
export const reportFilename = (r: FixReport, ext: string) =>
  `${r.host.replace(/[^a-z0-9.-]+/gi, "-").slice(0, 100)}-${REPORT_TEXT[r.lang].fileWord}-${r.finished.toISOString().slice(0, 10)}.${ext}`;

/** Text from the audited site can hold control and text-direction characters that garble a document. */
export const clean = (s: string) =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "  ")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "");
