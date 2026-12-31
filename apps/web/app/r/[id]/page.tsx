import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@auditor/core";
import { getReport, previousAuditId, shortId } from "@/lib/audits";
import { CAT_COLOR, fmtDateTime, fmtMs } from "@/lib/ui";
import { AuditForm } from "@/components/AuditForm";
import { CopyButton } from "@/components/CopyButton";
import { LiveProgress } from "@/components/LiveProgress";
import { Meter } from "@/components/Meter";
import { ProblemList } from "@/components/ProblemList";
import { Win } from "@/components/Win";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = await getReport(id);
  // Unlisted: whoever has the link can read it, search engines can't list it.
  const robots = { index: false, follow: false };
  if (!r) return { title: "Report not found", robots };
  return { robots, title: r.audit.status === "done" ? `${r.audit.host}: ${r.audit.grade} (${r.audit.overall_score})` : `Auditing ${r.audit.host}` };
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getReport(id);
  if (!report) notFound();
  const { audit, scores, findings, pages } = report;

  if (audit.status === "queued" || audit.status === "running") {
    return (
      <main id="main" className="page">
        <div className="stack">
          <p className="eyebrow">AUDIT {shortId(audit.id)} · STARTED {fmtDateTime(audit.created_at)}</p>
          <h1 className="page-title">Auditing {audit.host}</h1>
        </div>
        <LiveProgress
          id={audit.id}
          initial={{
            status: audit.status,
            progress: audit.progress,
            stage: audit.stage,
            pagesDone: audit.pages_done,
            pagesTotal: audit.pages_total,
            log: audit.log,
            partial: audit.partial,
            error: audit.error,
          }}
        />
      </main>
    );
  }

  if (audit.status !== "done") {
    return (
      <main id="main" className="page">
        <div className="stack">
          <p className="eyebrow">AUDIT {shortId(audit.id)} · {audit.status.toUpperCase()}</p>
          <h1 className="page-title">{audit.status === "cancelled" ? "Audit cancelled" : "This audit didn't finish"}</h1>
        </div>
        <Win title="What happened" titleId="why" tone="paper">
          <p style={{ margin: "18px 0 20px", fontSize: 18, lineHeight: 1.5 }}>{audit.error ?? "The audit stopped before it finished."}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <Link className="btn" href="/" style={{ color: "var(--navy)" }}>Audit another site</Link>
          </div>
        </Win>
      </main>
    );
  }

  const previous = await previousAuditId(audit.host, audit.visitor_hash, audit.created_at);
  const sevCount = (c: Category) => {
    const f = findings.filter((x) => x.category === c);
    return `▲${f.filter((x) => x.severity === "critical").length} ◆${f.filter((x) => x.severity === "serious").length} ●${f.filter((x) => x.severity === "minor").length}`;
  };
  const criticals = findings.filter((f) => f.severity === "critical").length;
  const m = audit.metrics ?? {};

  return (
    <main id="main" className="page">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <p className="eyebrow">REPORT {shortId(audit.id)} · {fmtDateTime(audit.finished_at ?? audit.created_at)} · {pages.length} PAGE{pages.length === 1 ? "" : "S"} CHECKED</p>
          <h1 className="page-title">{audit.host}</h1>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <CopyButton text={`/r/${audit.id}`} label="Copy share link" />
          <a className="btn" href={`/api/audits/${audit.id}/export/pdf`} download>Download PDF</a>
          <a className="btn" href={`/api/audits/${audit.id}/export/md`} download>Download Markdown</a>
          {previous ? (
            <Link className="btn btn--primary" href={`/r/${audit.id}/compare`}>Compare with last audit ▸</Link>
          ) : (
            <AuditForm initialUrl={audit.url} compact />
          )}
        </div>
      </div>

      <section aria-labelledby="sc" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 28 }}>
        <h2 id="sc" className="sr-only">Scores</h2>
        <div className="win win--yellow" style={{ padding: "12px 18px 18px" }}>
          <div className="bar"><span aria-hidden="true">[■]</span><span className="rule" /><span>Overall</span><span className="rule" /></div>
          <p style={{ margin: "10px 0 0", display: "flex", alignItems: "baseline", gap: 12 }}>
            <span style={{ font: "700 88px/1 var(--sans)" }} aria-label={`Grade ${audit.grade}`}>{audit.grade}</span>
            <span style={{ font: "600 20px/1 var(--mono)" }}>{audit.overall_score} / 100</span>
          </p>
          <p style={{ margin: "8px 0 0", font: "500 13px/1.4 var(--mono)" }}>{findings.length} problems · {criticals} critical</p>
        </div>
        {CATEGORIES.map((c) => (
          <div key={c} className="win" style={{ padding: "12px 18px 18px", fontFamily: "var(--mono)" }}>
            <div className="bar"><span aria-hidden="true">[■]</span><span className="rule" /><span>{CATEGORY_LABEL[c]}</span><span className="rule" /></div>
            <p style={{ margin: "14px 0 10px", font: "600 48px/1 var(--mono)", color: CAT_COLOR[c] }}>
              {scores[c] ?? "–"}<span className="sr-only">{scores[c] == null ? " not measured" : " out of 100"}</span>
            </p>
            <Meter value={scores[c] ?? 0} color={CAT_COLOR[c]} />
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--ink-2)" }}>
              {scores[c] == null ? "Not measured, so it isn't in the overall score" : c === "performance" && m.lcpMs != null ? `LCP ${fmtMs(m.lcpMs)} · CLS ${(m.cls ?? 0).toFixed(2)} · TBT ${fmtMs(m.tbtMs)}` : <><span aria-hidden="true">{sevCount(c)}</span><span className="sr-only">{sevCount(c).replace("▲", "critical ").replace("◆", ", serious ").replace("●", ", minor ")}</span></>}
            </p>
          </div>
        ))}
      </section>

      <ProblemList
        problems={findings.map((f) => ({
          id: String(f.id),
          category: f.category,
          ruleId: f.rule_id,
          severity: f.severity,
          title: f.title,
          pages: f.pages,
          count: f.count,
          evidence: f.evidence,
          reference: f.reference,
          helpUrl: f.help_url,
        }))}
      />

      <Win title="Pages in this audit" titleId="pgs" tone="lavender" aside={`${pages.length} checked`}>
        <div className="table-scroll" role="region" aria-label="Pages checked" tabIndex={0} style={{ marginTop: 16 }}>
          <table className="data" style={{ minWidth: 560 }}>
            <thead><tr><th scope="col">PAGE</th><th scope="col">STATUS</th><th scope="col">LOAD</th><th scope="col">PROBLEMS</th></tr></thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.position}>
                  <td style={{ overflowWrap: "anywhere" }}>{p.path}</td>
                  <td>{p.error ? `✕ ${p.error.slice(0, 60)}` : p.status_code && p.status_code >= 400 ? `✕ ${p.status_code}` : "✓ checked"}</td>
                  <td>{fmtMs(p.load_ms)}</td>
                  <td>{p.problems}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Win>

      <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
        Audit took {fmtMs(audit.duration_ms)}
        {audit.peak_memory_mb ? ` · peak memory ${audit.peak_memory_mb} MB` : ""} · Performance is measured by Lighthouse on the home page with a simulated mid-range phone.
      </p>
    </main>
  );
}
