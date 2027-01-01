"use client";
import { useState } from "react";
import { categoryLabel, SEVERITIES, severityLabel, type Category, type FixEntry, type Lang, type Severity } from "@auditor/core";
import { dict } from "@/lib/i18n";
import { CopyButton } from "./CopyButton";
import { SEV_SHAPE, SeverityTag } from "./Severity";

export interface ProblemView {
  id: string;
  category: Category;
  /** Looked up on the server, so the browser gets only the fixes this report needs. */
  fix: Pick<FixEntry, "whatsWrong" | "whyItMatters" | "whoItAffects" | "before" | "after"> | null;
  severity: Severity;
  title: string;
  pages: string[];
  /** Found once for the whole site, such as a missing header. */
  siteWide: boolean;
  count: number;
  evidence: string[];
  reference: string | null;
  helpUrl: string | null;
}

function FixPanel({ p, lang }: { p: ProblemView; lang: Lang }) {
  const t = dict(lang).problems;
  const { fix } = p;
  return (
    <div className="fix-grid" style={{ marginTop: 18 }}>
      <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 18, fontSize: 17, lineHeight: 1.55 }}>
        {fix ? (
          <>
            <div><h4>{t.whatsWrong}</h4><p>{fix.whatsWrong}</p></div>
            <div><h4>{t.whyItMatters}</h4><p>{fix.whyItMatters}</p></div>
            <div><h4>{t.whoItAffects}</h4><p>{fix.whoItAffects}</p></div>
          </>
        ) : (
          <div>
            <h4>{t.whatsWrong}</h4>
            <p>{p.title}.</p>
            <p style={{ marginTop: 10, font: "400 14px/1.5 var(--mono)" }}>
              {t.noFix}{" "}
              {p.helpUrl && <a href={p.helpUrl} target="_blank" rel="noreferrer">{t.guidance}</a>}
            </p>
          </div>
        )}
        <div>
          <h4>{t.where}</h4>
          <p className="mono" style={{ fontSize: 14 }}>{p.siteWide ? t.wholeSite : p.pages.slice(0, 8).join(" · ")}{!p.siteWide && p.pages.length > 8 ? ` · ${t.more(p.pages.length - 8)}` : ""}</p>
        </div>
      </div>
      <div style={{ flex: "1.3 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
        <h4>{fix ? t.fix : t.found}</h4>
        {fix ? (
          <>
            <div className="diff diff--before"><p>{t.before}</p><pre className="code">{fix.before}</pre></div>
            <div className="diff diff--after"><p>{t.after}</p><pre className="code">{fix.after}</pre></div>
          </>
        ) : null}
        {p.evidence.length > 0 && (
          <div className="diff">
            <p style={{ background: "var(--desk)", color: "var(--ink)" }}>{t.onYourSite}</p>
            <pre className="code">{p.evidence.slice(0, 4).join("\n\n")}</pre>
          </div>
        )}
        {fix && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <CopyButton text={fix.after} label={t.copyFix} lang={lang} className="btn btn--primary" />
          </div>
        )}
      </div>
    </div>
  );
}

export function ProblemList({ problems, lang }: { problems: ProblemView[]; lang: Lang }) {
  const t = dict(lang).problems;
  const where = (p: ProblemView) => (p.siteWide ? t.siteWide : p.pages.length === 1 && p.pages[0] === "/" ? t.homePage : t.pages(p.pages.length));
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
        <h2 id="pr" style={{ margin: 0, fontSize: 32, fontWeight: 700, textTransform: "uppercase" }}>{t.title}</h2>
        <div role="group" aria-label={t.filter} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="btn" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{t.all} {problems.length}</button>
          {SEVERITIES.map((s) => (
            <button key={s} type="button" className="btn" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              <span aria-hidden="true">{SEV_SHAPE[s]}</span> {severityLabel(s, lang)} {count(s)}
            </button>
          ))}
        </div>
      </div>

      {problems.length === 0 ? (
        <div className="win" style={{ padding: 24 }}>
          <p style={{ margin: 0, fontSize: 18 }}>{t.none}</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="mono">{filter !== "all" && t.noneOf(filter)}</p>
      ) : (
        <div className="win lite win--paper" style={{ padding: "14px 20px 18px" }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span><span className="rule" /><span>{t.count(shown.length)}</span><span className="rule" />
          </div>
          <ul className="problem-list">
            {shown.map((p, i) => {
              const isOpen = open.has(p.id);
              return (
                <li key={p.id}>
                  <h3 style={{ margin: 0, font: "inherit" }}>
                    <button type="button" className="problem-toggle" aria-expanded={isOpen} aria-controls={`fix-${p.id}`} onClick={() => toggle(p.id)}>
                      <SeverityTag severity={p.severity} lang={lang} />
                      <span className="t">{p.title}</span>
                      <span className="m">{categoryLabel(p.category, lang).toUpperCase()} · {where(p)}{p.reference ? ` · ${p.reference}` : ""}</span>
                      <span aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
                    </button>
                  </h3>
                  <div id={`fix-${p.id}`} hidden={!isOpen} className="win--violet" style={{ padding: "4px 20px 24px", marginBottom: 12, border: "1px solid var(--violet-line)" }}>
                    <p className="mono" style={{ margin: "14px 0 0", fontSize: 13, letterSpacing: ".06em" }}>{t.position(String(i + 1).padStart(2, "0"), shown.length)}</p>
                    <FixPanel p={p} lang={lang} />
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
