"use client";
import { useState } from "react";
import { CATEGORY_LABEL, getFix, SEVERITIES, type Category, type Severity } from "@auditor/core";
import { CopyButton } from "./CopyButton";
import { SEV_SHAPE, SeverityTag } from "./Severity";

export interface ProblemView {
  id: string;
  category: Category;
  ruleId: string;
  severity: Severity;
  title: string;
  pages: string[];
  count: number;
  evidence: string[];
  reference: string | null;
  helpUrl: string | null;
}

const where = (pages: string[]) => (pages.length === 1 && pages[0] === "/" ? "SITE-WIDE" : `${pages.length} PAGE${pages.length === 1 ? "" : "S"}`);

function FixPanel({ p }: { p: ProblemView }) {
  const fix = getFix(p.ruleId);
  return (
    <div className="fix-grid" style={{ marginTop: 18 }}>
      <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 18, fontSize: 17, lineHeight: 1.55 }}>
        {fix ? (
          <>
            <div><h4>WHAT&apos;S WRONG</h4><p>{fix.whatsWrong}</p></div>
            <div><h4>WHY IT MATTERS</h4><p>{fix.whyItMatters}</p></div>
            <div><h4>WHO IT AFFECTS</h4><p>{fix.whoItAffects}</p></div>
          </>
        ) : (
          <div>
            <h4>WHAT&apos;S WRONG</h4>
            <p>{p.title}.</p>
            <p style={{ marginTop: 10, font: "400 14px/1.5 var(--mono)" }}>
              No hand-written explanation for this rule yet.{" "}
              {p.helpUrl && <a href={p.helpUrl} target="_blank" rel="noreferrer">Read the checker&apos;s guidance</a>}
            </p>
          </div>
        )}
        <div>
          <h4>WHERE WE SAW IT</h4>
          <p className="mono" style={{ fontSize: 14 }}>{p.pages.slice(0, 8).join(" · ")}{p.pages.length > 8 ? ` · +${p.pages.length - 8} more` : ""}</p>
        </div>
      </div>
      <div style={{ flex: "1.3 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
        <h4>{fix ? "THE FIX" : "WHAT WE FOUND"}</h4>
        {fix ? (
          <>
            <div className="diff diff--before"><p>− BEFORE</p><pre className="code">{fix.before}</pre></div>
            <div className="diff diff--after"><p>+ AFTER</p><pre className="code">{fix.after}</pre></div>
          </>
        ) : null}
        {p.evidence.length > 0 && (
          <div className="diff">
            <p style={{ background: "var(--desk)", color: "var(--ink)" }}>ON YOUR SITE</p>
            <pre className="code">{p.evidence.slice(0, 4).join("\n\n")}</pre>
          </div>
        )}
        {fix && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <CopyButton text={fix.after} label="Copy fix" className="btn btn--primary" />
          </div>
        )}
      </div>
    </div>
  );
}

export function ProblemList({ problems }: { problems: ProblemView[] }) {
  const [filter, setFilter] = useState<Severity | "all">("all");
  const [open, setOpen] = useState<Set<string>>(() => new Set(problems[0] ? [problems[0].id] : []));
  const shown = filter === "all" ? problems : problems.filter((p) => p.severity === filter);
  const count = (s: Severity) => problems.filter((p) => p.severity === s).length;
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section aria-labelledby="pr" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
        <h2 id="pr" style={{ margin: 0, fontSize: 32, fontWeight: 700, textTransform: "uppercase" }}>Problems, worst first</h2>
        <div role="group" aria-label="Filter by severity" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="btn" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All {problems.length}</button>
          {SEVERITIES.map((s) => (
            <button key={s} type="button" className="btn" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              <span aria-hidden="true">{SEV_SHAPE[s]}</span> {s[0]!.toUpperCase() + s.slice(1)} {count(s)}
            </button>
          ))}
        </div>
      </div>

      {problems.length === 0 ? (
        <div className="win" style={{ padding: 24 }}>
          <p style={{ margin: 0, fontSize: 18 }}>No problems found on the pages we checked. Nice work.</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="mono">No {filter} problems.</p>
      ) : (
        <div className="win lite win--paper" style={{ padding: "14px 20px 18px" }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span><span className="rule" /><span>{shown.length} problem{shown.length === 1 ? "" : "s"}</span><span className="rule" />
          </div>
          <ul className="problem-list">
            {shown.map((p, i) => {
              const isOpen = open.has(p.id);
              return (
                <li key={p.id}>
                  <h3 style={{ margin: 0, font: "inherit" }}>
                    <button type="button" className="problem-toggle" aria-expanded={isOpen} aria-controls={`fix-${p.id}`} onClick={() => toggle(p.id)}>
                      <SeverityTag severity={p.severity} />
                      <span className="t">{p.title}</span>
                      <span className="m">{CATEGORY_LABEL[p.category].toUpperCase()} · {where(p.pages)}{p.reference ? ` · ${p.reference}` : ""}</span>
                      <span aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
                    </button>
                  </h3>
                  <div id={`fix-${p.id}`} hidden={!isOpen} className="win--violet" style={{ padding: "4px 20px 24px", marginBottom: 12, border: "1px solid var(--violet-line)" }}>
                    <p className="mono" style={{ margin: "14px 0 0", fontSize: 13, letterSpacing: ".06em" }}>PROBLEM {String(i + 1).padStart(2, "0")} OF {shown.length}</p>
                    <FixPanel p={p} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
