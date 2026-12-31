import type { Metadata } from "next";
import { CATEGORIES, categoryLabel, toLang } from "@auditor/core";
import { AuditForm } from "@/components/AuditForm";
import { Engine } from "@/components/Engine";
import { FoldWin } from "@/components/FoldWin";
import { Win } from "@/components/Win";
import { dict } from "@/lib/i18n";

export const metadata: Metadata = { alternates: { languages: { en: "/", es: "/es" } } };

const COLOR = { accessibility: "var(--cyan)", performance: "var(--yellow)", security: "var(--coral)", seo: "var(--purple)" };

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const lang = toLang((await params).lang);
  const t = dict(lang).home;
  return (
    <main id="main" className="page home">
      <div className="home-row home-row--main">
        <Win title={t.engine} titleId="eng" headingLevel={2} className="home-engine">
          <div className="home-engine-art">
            <Engine />
          </div>
        </Win>

        <section className="win win--blue home-audit" aria-labelledby="go">
          <div className="bar">
            <span aria-hidden="true">[■]</span>
            <span className="rule" />
            <span>{t.auditASite}</span>
            <span className="rule" />
            <span>1</span>
          </div>
          <h1 id="go" className="home-title">
            {t.headline[0]}
            <br />
            {t.headline[1]}
          </h1>
          <p className="home-lede">{t.intro}</p>
          <AuditForm lang={lang} />
          <ul aria-label={t.whatGetsChecked} className="home-chips">
            {CATEGORIES.map((c) => <li key={c} style={{ background: COLOR[c] }}>{t.tags[c]}</li>)}
          </ul>
        </section>
      </div>

      <div className="home-row home-row--info">
        <FoldWin title={t.whatItChecks} titleId="chk" aside={t.modules} className="home-checks">
          <div className="home-checks-grid">
            {CATEGORIES.map((c) => (
              <div key={c}>
                <h3 style={{ color: COLOR[c] }}>┌ {categoryLabel(c, lang).toUpperCase()}</h3>
                <p>{t.checks[c]}</p>
              </div>
            ))}
          </div>
        </FoldWin>
        <FoldWin title={t.rulesTitle} titleId="pol" tone="paper" className="home-rules">
          <ul>
            {t.rules.map((r) => <li key={r}>▪ {r}</li>)}
          </ul>
        </FoldWin>
      </div>
    </main>
  );
}
