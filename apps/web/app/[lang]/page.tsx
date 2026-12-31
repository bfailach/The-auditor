import type { Metadata } from "next";
import { CATEGORIES, categoryLabel, toLang } from "@auditor/core";
import { AuditForm } from "@/components/AuditForm";
import { Engine } from "@/components/Engine";
import { Win } from "@/components/Win";
import { dict } from "@/lib/i18n";

export const metadata: Metadata = { alternates: { languages: { en: "/", es: "/es" } } };

const COLOR = { accessibility: "var(--cyan)", performance: "var(--yellow)", security: "var(--coral)", seo: "var(--purple)" };

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const lang = toLang((await params).lang);
  const t = dict(lang).home;
  return (
    <main id="main" className="page" style={{ gap: 56, paddingTop: 48 }}>
      <div className="row">
        <Win title={t.engine} titleId="eng" headingLevel={2} style={{ flex: "1 1 560px", padding: "14px 18px 18px" }}>
          <div style={{ marginTop: 12 }}>
            <Engine />
          </div>
        </Win>

        <section className="win win--blue" aria-labelledby="go" style={{ flex: "1 1 480px", padding: "14px 24px 28px", marginTop: 64 }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span>
            <span className="rule" />
            <span>{t.auditASite}</span>
            <span className="rule" />
            <span>1</span>
          </div>
          <h1 id="go" style={{ margin: "28px 0 12px", fontSize: "clamp(32px, 4.5vw, 48px)", lineHeight: 1.02, fontWeight: 700, textTransform: "uppercase" }}>
            {t.headline[0]}
            <br />
            {t.headline[1]}
          </h1>
          <p style={{ margin: "0 0 28px", fontSize: 18, lineHeight: 1.5, maxWidth: 520 }}>
            {t.intro}
          </p>
          <AuditForm lang={lang} />
          <ul aria-label={t.whatGetsChecked} style={{ listStyle: "none", margin: "28px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8, font: "600 13px/1 var(--mono)", letterSpacing: ".05em" }}>
            {CATEGORIES.map((c) => <li key={c} style={{ padding: "8px 10px", background: COLOR[c], color: "var(--desk)" }}>{t.tags[c]}</li>)}
          </ul>
        </section>
      </div>

      <div className="row">
        <Win title={t.whatItChecks} titleId="chk" aside={t.modules} style={{ flex: "3 1 640px" }}>
          <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 24, font: "400 14px/1.55 var(--mono)" }}>
            {CATEGORIES.map((c) => (
              <div key={c}>
                <h3 style={{ margin: "0 0 8px", fontSize: 14, color: COLOR[c] }}>┌ {categoryLabel(c, lang).toUpperCase()}</h3>
                <p style={{ margin: 0, color: "var(--ink-2)" }}>{t.checks[c]}</p>
              </div>
            ))}
          </div>
        </Win>
        <Win title={t.rulesTitle} titleId="pol" tone="paper" style={{ flex: "2 1 400px" }}>
          <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 16, lineHeight: 1.45 }}>
            {t.rules.map((r) => <li key={r}>▪ {r}</li>)}
          </ul>
        </Win>
      </div>
    </main>
  );
}
