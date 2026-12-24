import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, CATEGORY_LABEL, compareAudits } from "@auditor/core";
import { getReport, previousAuditId, shortId, siteHistory } from "@/lib/audits";
import { fmtDate } from "@/lib/ui";
import { AuditForm } from "@/components/AuditForm";
import { SeverityTag } from "@/components/Severity";
import { TrendChart } from "@/components/TrendChart";
import { Win } from "@/components/Win";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "What changed", robots: { index: false, follow: false } };

const change = (n: number | null) => (n == null ? "not measured" : n > 0 ? `▲ +${n}` : n < 0 ? `▼ ${n}` : "= 0");
const changeColor = (n: number | null) => (n == null ? "var(--ink-2)" : n > 0 ? "var(--green)" : n < 0 ? "var(--coral)" : "var(--ink-2)");

export default async function ComparePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const now = await getReport(id);
  if (!now || now.audit.status !== "done") notFound();
  const prevId = await previousAuditId(now.audit.host, now.audit.visitor_hash, now.audit.created_at);
  const prev = prevId ? await getReport(prevId) : null;
  const history = await siteHistory(now.audit.host, now.audit.visitor_hash, now.audit.created_at);

  const toCmp = (r: NonNullable<typeof now>) => ({
    findings: r.findings.map((f) => ({ category: f.category, ruleId: f.rule_id, severity: f.severity, title: f.title })),
    scores: r.scores,
    overall: r.audit.overall_score ?? 0,
  });
  const cmp = prev ? compareAudits(toCmp(prev), toCmp(now)) : null;

  return (
    <main id="main" className="page">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <p className="eyebrow">{now.audit.host} · {history.length} AUDIT{history.length === 1 ? "" : "S"} SINCE {fmtDate(history[0]?.created_at ?? now.audit.created_at)}</p>
          <h1 className="page-title">{prev ? `What changed since ${fmtDate(prev.audit.created_at).slice(0, 6)}` : "First audit of this site"}</h1>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <Link className="btn" href={`/r/${id}`}>◂ Full report</Link>
          <AuditForm initialUrl={now.audit.url} compact />
        </div>
      </div>

      {prev && cmp ? (
        <>
          <Win title="Summary" titleId="sum" aside={`${shortId(prev.audit.id)} → ${shortId(now.audit.id)}`}>
            <p style={{ margin: "20px 0", fontSize: 24, lineHeight: 1.35, fontWeight: 500 }}>
              <span style={{ color: "var(--green)" }}>{cmp.fixed.length} problem{cmp.fixed.length === 1 ? "" : "s"} fixed</span>,{" "}
              <span style={{ color: "var(--coral)" }}>{cmp.added.length} new</span>
              {cmp.headline.split(", ").slice(2).map((s) => `, ${s}`)}.
            </p>
            <div className="table-scroll" role="region" aria-label="Scores compared" tabIndex={0}>
              <table className="data">
                <thead><tr><th scope="col">CATEGORY</th><th scope="col">{fmtDate(prev.audit.created_at)}</th><th scope="col">{fmtDate(now.audit.created_at)}</th><th scope="col">CHANGE</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Overall</th><td>{prev.audit.overall_score} · {prev.audit.grade}</td><td>{now.audit.overall_score} · {now.audit.grade}</td><td style={{ color: changeColor(cmp.scoreChange.overall) }}>{change(cmp.scoreChange.overall)}</td></tr>
                  {CATEGORIES.map((c) => (
                    <tr key={c}><th scope="row">{CATEGORY_LABEL[c]}</th><td>{prev.scores[c] ?? "–"}</td><td>{now.scores[c] ?? "–"}</td><td style={{ color: changeColor(cmp.scoreChange[c]) }}>{change(cmp.scoreChange[c])}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Win>

          {history.length > 1 && (
            <Win title="Scores over time" titleId="tr">
              <TrendChart points={history.map((h) => ({ date: h.created_at, scores: h.scores }))} />
            </Win>
          )}

          <div className="row">
            <Win title={`Fixed · ${cmp.fixed.length}`} titleId="fx" tone="paper" style={{ flex: "1 1 480px" }}>
              {cmp.fixed.length ? (
                <ul style={{ margin: "16px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 17 }}>
                  {cmp.fixed.map((f) => <li key={f.ruleId}>✓ {f.title}</li>)}
                </ul>
              ) : <p style={{ margin: "16px 0 0" }}>Nothing fixed yet.</p>}
            </Win>
            <Win title={`New · ${cmp.added.length}`} titleId="nw" tone="violet" style={{ flex: "1 1 480px" }}>
              {cmp.added.length ? (
                <ul style={{ margin: "16px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12, fontSize: 17 }}>
                  {cmp.added.map((f) => <li key={f.ruleId} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}><SeverityTag severity={f.severity} /><span>{f.title}</span></li>)}
                </ul>
              ) : <p style={{ margin: "16px 0 0" }}>No new problems.</p>}
              <p className="mono" style={{ margin: "20px 0 0", fontSize: 13 }}>STILL OPEN: {cmp.stillOpen.length} · <Link href={`/r/${id}`} style={{ color: "#fff" }}>see them in the report</Link></p>
            </Win>
          </div>
        </>
      ) : (
        <Win title="No earlier audit" titleId="none" tone="paper">
          <p style={{ margin: "18px 0 0", fontSize: 18 }}>Re-audit this site after you make changes, and this page will show what you fixed, what&apos;s new and how each score moved.</p>
        </Win>
      )}
    </main>
  );
}
