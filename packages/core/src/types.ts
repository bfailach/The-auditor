export type Category = "accessibility" | "performance" | "security" | "seo";
export const CATEGORIES: Category[] = ["accessibility", "performance", "security", "seo"];
export const CATEGORY_LABEL: Record<Category, string> = {
  accessibility: "Accessibility",
  performance: "Performance",
  security: "Security",
  seo: "SEO",
};

/** Score per category, 0 to 100. null = it could not be measured in this audit. */
export type Scores = Record<Category, number | null>;

export type Severity = "critical" | "serious" | "minor";
export const SEVERITIES: Severity[] = ["critical", "serious", "minor"];

/** One problem, merged across every page it was seen on. */
export interface Finding {
  category: Category;
  /** Stable id: an axe rule id, a Lighthouse audit id, or one of ours (e.g. "sec-hsts"). */
  ruleId: string;
  severity: Severity;
  /** Short headline in plain words, e.g. "6 images have no text description". */
  title: string;
  /** Paths of the pages it was seen on ("site-wide" findings use ["/"]). */
  pages: string[];
  /** How many elements or occurrences, when that is meaningful. */
  count: number;
  /** Raw evidence: element snippets, header values, measured numbers. */
  evidence: string[];
  /** A reference such as "WCAG 1.1.1" or "CVE-2020-11022". */
  reference?: string;
  helpUrl?: string;
}

export interface PageResult {
  url: string;
  path: string;
  statusCode: number | null;
  loadMs: number | null;
  problems: number;
  error?: string;
}

export interface Metrics {
  lcpMs?: number;
  cls?: number;
  tbtMs?: number;
  fcpMs?: number;
  speedIndexMs?: number;
  transferBytes?: number;
}

export type LogStatus = "ok" | "run" | "warn" | "fail";
export interface LogLine {
  /** ms since the audit started */
  t: number;
  status: LogStatus;
  text: string;
}

export interface AuditResult {
  url: string;
  finalUrl: string;
  pages: PageResult[];
  findings: Finding[];
  scores: Scores;
  overall: number;
  grade: string;
  metrics: Metrics;
  durationMs: number;
  peakMemoryMb: number | null;
  memory: MemoryReport | null;
  /** Requests the guard refused because they pointed at private or internal addresses. */
  blockedRequests: { target: string; reason: string }[];
}

export interface MemoryReport {
  /** Peak resident memory of the worker process plus every Chromium process it started. */
  peakTreeRssMb: number;
  /** Peak memory of the whole container (cgroup memory.peak), when the kernel exposes it. */
  cgroupPeakMb: number | null;
  /** Peak tree RSS seen during each stage, so we know which step drives the total. */
  byStage: Record<string, number>;
}
