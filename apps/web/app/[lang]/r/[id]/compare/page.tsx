import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, categoryLabel, compareAudits, findingTitle, toLang } from "@auditor/core";
import { getReport, previousAuditId, shortId, siteHistory } from "@/lib/audits";
import { dict, localPath } from "@/lib/i18n";
import { fmtDate, fmtDay } from "@/lib/ui";
import { AuditForm } from "@/components/AuditForm";
import { SeverityTag } from "@/components/Severity";
import { TrendChart } from "@/components/TrendChart";
import { Win } from "@/components/Win";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: dict(toLang((await params).lang)).compare.title, robots: { index: false, follow: false } };
}

const change = (n: number | null, notMeasured: string) => (n == null ? notMeasured : n > 0 ? `▲ +${n}` : n < 0 ? `▼ ${n}` : "= 0");
const changeColor = (n: number | null) => (n == null ? "var(--ink-2)" : n > 0 ? "var(--green)" : n < 0 ? "var(--coral)" : "var(--ink-2)");

export default async function ComparePage({ params }: Props) {
  const { id, lang: l } = await params;
  const lang = toLang(l);
  const t = dict(lang).compare;
  const { overall, notMeasured } = dict(lang).report;
  const now = await getReport(id);
  if (!now || now.audit.status !== "done") notFound();
  const prevId = await previousAuditId(now.audit.host, now.audit.visitor_hash, now.audit.created_at);
  const prev = prevId ? await getReport(prevId) : null;
  const history = await siteHistory(now.audit.host, now.audit.visitor_hash, now.audit.created_at);

  const toCmp = (r: NonNullable<typeof now>) => ({
    findings: r.findings.map((f) => ({ category: f.category, ruleId: f.rule_id, severity: f.severity, title: findingTitle(f, lang) })),
    scores: r.scores,
    overall: r.audit.overall_score ?? 0,
  });
  const cmp = prev ? compareAudits(toCmp(prev), toCmp(now)) : null;

  return (
    <main id="main" className="page">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <p className="eyebrow">{t.eyebrow(now.audit.host, history.length, fmtDate(history[0]?.created_at ?? now.audit.created_at, lang))}</p>
          <h1 className="page-title">{prev ? t.since(fmtDay(prev.audit.created_at, lang)) : t.first}</h1>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <Link className="btn" href={localPath(lang, `/r/${id}`)}>{t.back}</Link>
          <AuditForm lang={lang} initialUrl={now.audit.url} compact />
        </div>
      </div>

      {prev && cmp ? (
        <>
          <div className="compare-top">
            <Win title={t.summary} titleId="sum" aside={`${shortId(prev.audit.id)} → ${shortId(now.audit.id)}`}>
              <p style={{ margin: "20px 0", fontSize: 24, lineHeight: 1.35, fontWeight: 500 }}>
                <span style={{ color: "var(--green)" }}>{t.fixed(cmp.fixed.length)}</span>,{" "}
                <span style={{ color: "var(--coral)" }}>{t.added(cmp.added.length)}</span>
                {cmp.biggestMove && `, ${t.moved(cmp.biggestMove.category, cmp.biggestMove.points)}`}.
              </p>
              <div className="table-scroll" role="region" aria-label={t.scores} tabIndex={0}>
                <table className="data">
                  <thead><tr><th scope="col">{t.category}</th><th scope="col">{fmtDate(prev.audit.created_at, lang)}</th><th scope="col">{fmtDate(now.audit.created_at, lang)}</th><th scope="col">{t.change}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{overall}</th><td>{prev.audit.overall_score} · {prev.audit.grade}</td><td>{now.audit.overall_score} · {now.audit.grade}</td><td style={{ color: changeColor(cmp.scoreChange.overall) }}>{change(cmp.scoreChange.overall, notMeasured)}</td></tr>
                    {CATEGORIES.map((c) => (
                      <tr key={c}><th scope="row">{categoryLabel(c, lang)}</th><td>{prev.scores[c] ?? "–"}</td><td>{now.scores[c] ?? "–"}</td><td style={{ color: changeColor(cmp.scoreChange[c]) }}>{change(cmp.scoreChange[c], notMeasured)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Win>
            {history.length > 1 && (
              <Win title={t.overTime} titleId="tr">
                <TrendChart lang={lang} points={history.map((h) => ({ date: h.created_at, scores: h.scores }))} />
              </Win>
            )}
          </div>

          <div className="row">
            <Win title={t.fixedTitle(cmp.fixed.length)} titleId="fx" tone="paper" style={{ flex: "1 1 480px" }}>
              {cmp.fixed.length ? (
                <ul style={{ margin: "16px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 17 }}>
                  {cmp.fixed.map((f) => <li key={f.ruleId}>✓ {f.title}</li>)}
                </ul>
              ) : <p style={{ margin: "16px 0 0" }}>{t.nothingFixed}</p>}
            </Win>
            <Win title={t.newTitle(cmp.added.length)} titleId="nw" tone="violet" style={{ flex: "1 1 480px" }}>
              {cmp.added.length ? (
                <ul style={{ margin: "16px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12, fontSize: 17 }}>
                  {cmp.added.map((f) => <li key={f.ruleId} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}><SeverityTag severity={f.severity} lang={lang} /><span>{f.title}</span></li>)}
                </ul>
              ) : <p style={{ margin: "16px 0 0" }}>{t.nothingNew}</p>}
              <p className="mono" style={{ margin: "20px 0 0", fontSize: 13 }}>{t.stillOpen(cmp.stillOpen.length)} · <Link href={localPath(lang, `/r/${id}`)} style={{ color: "#fff" }}>{t.seeThem}</Link></p>
            </Win>
          </div>
        </>
      ) : (
        <Win title={t.none} titleId="none" tone="paper" style={{ maxWidth: 1280 }}>
          <p style={{ margin: "18px 0 0", fontSize: 18 }}>{t.noneLong}</p>
        </Win>
      )}
    </main>
  );
}
