import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, categoryLabel, findingTitle, getFix, toLang, translateEvidence, translateMessage, type Category, type Lang, type Severity } from "@auditor/core";
import { getReport, previousAuditId, shortId } from "@/lib/audits";
import { dict, localPath } from "@/lib/i18n";
import { isSiteWide, safeLink, wasChecked } from "@/lib/report/model";
import { CAT_COLOR, fmtDateTime, fmtMs } from "@/lib/ui";
import { AuditForm } from "@/components/AuditForm";
import { CopyButton } from "@/components/CopyButton";
import { LiveProgress } from "@/components/LiveProgress";
import { Meter } from "@/components/Meter";
import { moodFor, Portrait } from "@/components/Portrait";
import { ProblemList } from "@/components/ProblemList";
import { Win } from "@/components/Win";

export const dynamic = "force-dynamic";

/** The part of a fix a browser component can receive: `title` is a function, so it stays here. */
function fixText(ruleId: string, lang: Lang) {
  const fix = getFix(ruleId, lang);
  if (!fix) return null;
  const { whatsWrong, whyItMatters, whoItAffects, before, after } = fix;
  return { whatsWrong, whyItMatters, whoItAffects, before, after };
}

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, lang: l } = await params;
  const t = dict(toLang(l));
  const r = await getReport(id);
  // Unlisted: whoever has the link can read it, search engines can't list it.
  const robots = { index: false, follow: false };
  if (!r) return { title: t.notFound.title, robots };
  return { robots, title: r.audit.status === "done" ? `${r.audit.host}: ${r.audit.grade} (${r.audit.overall_score})` : t.live.auditing(r.audit.host) };
}

export default async function ReportPage({ params }: Props) {
  const { id, lang: l } = await params;
  const lang = toLang(l);
  const { live, stopped, report: t } = dict(lang);
  const report = await getReport(id);
  if (!report) notFound();
  const { audit, scores, findings, pages } = report;

  if (audit.status === "queued" || audit.status === "running") {
    return (
      <main id="main" className="page live">
        <div className="stack">
          <p className="eyebrow">{live.eyebrow(shortId(audit.id), fmtDateTime(audit.created_at, lang))}</p>
          <h1 className="page-title">{live.auditing(audit.host)}</h1>
        </div>
        <LiveProgress
          lang={lang}
          id={audit.id}
          initial={{
            status: audit.status,
            progress: audit.progress,
            stage: audit.stage,
            pagesDone: audit.pages_done,
            pagesTotal: audit.pages_total,
            log: audit.log.map((line) => ({ ...line, text: translateMessage(line.text, lang) })),
            partial: audit.partial,
            error: audit.error && translateMessage(audit.error, lang),
          }}
        />
      </main>
    );
  }

  if (audit.status !== "done") {
    return (
      <main id="main" className="page">
        <div className="stack">
          <p className="eyebrow">{stopped.eyebrow(shortId(audit.id), audit.status)}</p>
          <h1 className="page-title">{audit.status === "cancelled" ? stopped.cancelled : stopped.failed}</h1>
        </div>
        <Win title={stopped.why} titleId="why" tone="paper" style={{ maxWidth: 1280 }}>
          <p style={{ margin: "18px 0 20px", fontSize: 18, lineHeight: 1.5 }}>{audit.error ? translateMessage(audit.error, lang) : stopped.unknown}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <Link className="btn" href={localPath(lang, "/")} style={{ color: "var(--navy)" }}>{stopped.another}</Link>
          </div>
        </Win>
      </main>
    );
  }

  const previous = await previousAuditId(audit.host, audit.visitor_hash, audit.created_at);
  const sevCount = (c: Category, s: Severity) => findings.filter((x) => x.category === c && x.severity === s).length;
  const criticals = findings.filter((f) => f.severity === "critical").length;
  const m = audit.metrics ?? {};

  return (
    <main id="main" className="page">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <p className="eyebrow">{t.eyebrow(shortId(audit.id), fmtDateTime(audit.finished_at ?? audit.created_at, lang), pages.filter(wasChecked).length)}</p>
          <h1 className="page-title">{audit.host}</h1>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <CopyButton text={localPath(lang, `/r/${audit.id}`)} label={t.share} lang={lang} />
          <a className="btn" href={`/api/audits/${audit.id}/export/pdf?lang=${lang}`} download>{t.downloadPdf}</a>
          <a className="btn" href={`/api/audits/${audit.id}/export/md?lang=${lang}`} download>{t.downloadMarkdown}</a>
          {previous ? (
            <Link className="btn btn--primary" href={localPath(lang, `/r/${audit.id}/compare`)}>{t.compare}</Link>
          ) : (
            <AuditForm lang={lang} initialUrl={audit.url} compact />
          )}
        </div>
      </div>

      <section aria-labelledby="sc" className="scores">
        <h2 id="sc" className="sr-only">{t.scores}</h2>
        <div className="win win--yellow" style={{ padding: "12px 18px 18px" }}>
          <div className="bar"><span aria-hidden="true">[■]</span><span className="rule" /><span>{t.overall}</span><span className="rule" /></div>
          <div style={{ margin: "10px 0 0", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
            <span style={{ font: "700 88px/1 var(--sans)" }} role="img" aria-label={t.grade(audit.grade)}>{audit.grade}</span>
            <div className="portrait-tile"><Portrait mood={moodFor(audit.grade)} width={96} /></div>
          </div>
          <p style={{ margin: "12px 0 0", font: "600 20px/1 var(--mono)" }}>{audit.overall_score} / 100</p>
          <p style={{ margin: "8px 0 0", font: "500 13px/1.4 var(--mono)" }}>{t.problems(findings.length, criticals)}</p>
        </div>
        {CATEGORIES.map((c) => (
          <div key={c} className="win" style={{ padding: "12px 18px 18px", fontFamily: "var(--mono)" }}>
            <div className="bar"><span aria-hidden="true">[■]</span><span className="rule" /><span>{categoryLabel(c, lang)}</span><span className="rule" /></div>
            <p className="score" style={{ color: CAT_COLOR[c] }}>
              {scores[c] ?? "–"}<span className="sr-only">{scores[c] == null ? ` ${t.notMeasured}` : ` ${t.outOf100}`}</span>
            </p>
            <Meter value={scores[c] ?? 0} color={CAT_COLOR[c]} />
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--ink-2)" }}>
              {scores[c] == null ? t.notMeasuredLong : c === "performance" && m.lcpMs != null ? `LCP ${fmtMs(m.lcpMs)} · CLS ${(m.cls ?? 0).toFixed(2)} · TBT ${fmtMs(m.tbtMs)}` : <><span aria-hidden="true">▲{sevCount(c, "critical")} ◆{sevCount(c, "serious")} ●{sevCount(c, "minor")}</span><span className="sr-only">{t.severityCounts(sevCount(c, "critical"), sevCount(c, "serious"), sevCount(c, "minor"))}</span></>}
            </p>
          </div>
        ))}
      </section>

      <div className="report-body">
        <ProblemList
          lang={lang}
          problems={findings.map((f) => ({
            id: String(f.id),
            category: f.category,
            fix: fixText(f.rule_id, lang),
            severity: f.severity,
            title: findingTitle(f, lang),
            pages: f.pages,
            siteWide: isSiteWide(f),
            count: f.count,
            evidence: f.evidence.map((e) => translateEvidence(e, lang)),
            reference: f.reference,
            helpUrl: safeLink(f.help_url),
          }))}
        />
        <div className="report-pages">
          <Win title={t.pages} titleId="pgs" tone="lavender" aside={t.checked(pages.filter(wasChecked).length)}>
            <div className="table-scroll" role="region" aria-label={t.pagesChecked} tabIndex={0} style={{ marginTop: 16 }}>
              <table className="data">
                <thead><tr><th scope="col">{t.page}</th><th scope="col">{t.status}</th><th scope="col">{t.load}</th><th scope="col">{t.problemsColumn}</th></tr></thead>
                <tbody>
                  {pages.map((p) => (
                    <tr key={p.position}>
                      <td style={{ overflowWrap: "anywhere" }}>{p.path}</td>
                      <td>{p.error ? `✕ ${translateMessage(p.error, lang).slice(0, 60)}` : p.status_code && p.status_code >= 400 ? `✕ ${p.status_code}` : t.pageOk}</td>
                      <td>{fmtMs(p.load_ms)}</td>
                      <td>{p.problems}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Win>
        </div>
      </div>

      <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
        {t.took(fmtMs(audit.duration_ms))}
        {audit.peak_memory_mb ? ` · ${t.memory(audit.peak_memory_mb)}` : ""} · {t.footnote}
      </p>
    </main>
  );
}
