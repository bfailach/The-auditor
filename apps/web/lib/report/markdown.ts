import { CATEGORIES, SEVERITIES } from "@auditor/core";
import { fmtDateTime } from "../ui";
import { clean, type FixReport, type Problem } from "./model";
import { REPORT_TEXT, type ReportText } from "./text";

/** Plain text: titles and evidence come from the audited site, so none of it may act as Markdown or HTML. */
const text = (s: string) => clean(s).replace(/\s+/g, " ").trim().replace(/[\\`*_[\]<>|~]/g, "\\$&").replace(/&(?=#?\w+;)/g, "\\&");

const longestTicks = (s: string) => Math.max(0, ...(s.match(/`+/g) ?? []).map((t) => t.length));

function inlineCode(s: string) {
  const v = clean(s).replace(/\s+/g, " ").trim();
  const ticks = "`".repeat(longestTicks(v) + 1);
  return ticks.length > 1 ? `${ticks} ${v} ${ticks}` : `\`${v}\``;
}

/** A fence longer than any run of backticks inside it, so a snippet can't close its own block. */
function block(s: string) {
  const v = clean(s);
  const fence = "`".repeat(Math.max(3, longestTicks(v) + 1));
  return `${fence}\n${v}\n${fence}`;
}

function problem(p: Problem, t: ReportText): string[] {
  const out = [
    `### ${p.number}. ${text(p.title)}`,
    `**${t.severity[p.severity]}** · ${t.category[p.category]}${p.reference ? ` · ${text(p.reference)}` : ""}`,
  ];
  if (p.fix) {
    out.push(`**${t.whatsWrong}:** ${text(p.fix.whatsWrong)}`, `**${t.whyItMatters}:** ${text(p.fix.whyItMatters)}`, `**${t.whoItAffects}:** ${text(p.fix.whoItAffects)}`);
  } else {
    out.push(t.noFix);
  }
  if (!p.where) out.push(`**${t.where}:** ${t.wholeSite}`);
  else out.push(`**${t.where}:**`, p.where.map((w) => `- ${inlineCode(w)}${w === "/" ? ` (${t.homePage})` : ""}`).join("\n"));
  if (p.evidence.length) out.push(`**${t.onYourSite}:**`, block(p.evidence.join("\n\n")));
  if (p.fix) out.push(`**${t.before}:**`, block(p.fix.before), `**${t.after}:**`, block(p.fix.after));
  if (p.helpUrl) out.push(`${t.moreGuidance}: <${p.helpUrl}>`);
  return out;
}

export function renderMarkdown(r: FixReport): string {
  const t = REPORT_TEXT[r.lang];
  const out: string[] = [
    `# ${text(t.title(r.host))}`,
    `${inlineCode(r.url)} · ${fmtDateTime(r.finished, r.lang)} · ${t.report} ${r.reference}`,
    `## ${t.scores}`,
    [
      `| ${t.area} | ${t.score} | ${t.whatItAsks} |`,
      "| --- | --- | --- |",
      `| **${t.overall}** | **${r.overall} / 100 (${r.grade})** | ${t.overallMeaning} |`,
      ...CATEGORIES.map((c) => `| ${t.category[c]} | ${r.scores[c] == null ? t.notMeasured : `${r.scores[c]} / 100`} | ${t.categoryMeaning[c]} |`),
    ].join("\n"),
  ];
  if (r.vitals) out.push(r.vitals);
  out.push(`## ${t.summary}`, ...r.summary.map(text));

  if (r.problems.length) {
    out.push(
      `## ${t.checklist}`,
      r.problems.map((p) => `- [ ] ${p.number}. ${text(p.title)} (${t.severity[p.severity]}, ${t.category[p.category]})`).join("\n"),
      `## ${t.problemsAndFixes}`,
      t.exampleNote,
    );
    for (const s of SEVERITIES) {
      const group = r.problems.filter((p) => p.severity === s);
      if (group.length) out.push(`## ${t.severity[s]} (${group.length})`, t.severityMeaning[s], ...group.flatMap((p) => problem(p, t)));
    }
  }

  out.push(
    `## ${t.pagesChecked}`,
    r.pages.map((p) => `- ${inlineCode(p.path)}${p.error ? `: ${text(t.pageError(p.error))}` : ""}`).join("\n") || t.none,
    t.limits,
  );
  return out.join("\n\n") + "\n";
}
