import type { Metadata } from "next";
import { PENALTY, SEVERITIES, toLang } from "@auditor/core";
import { Win } from "@/components/Win";
import { SeverityTag } from "@/components/Severity";
import { dict } from "@/lib/i18n";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: dict(toLang((await params).lang)).how.title, alternates: { languages: { en: "/how", es: "/es/how" } } };
}

export default async function How({ params }: Props) {
  const lang = toLang((await params).lang);
  const t = dict(lang).how;
  return (
    <main id="main" className="page">
      <div className="stack">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="page-title">{t.heading}</h1>
        <div className="how-intro">
          <p style={{ margin: 0, maxWidth: 820, fontSize: 19, lineHeight: 1.5, color: "var(--ink-2)" }}>{t.intro}</p>
          <p style={{ margin: 0, maxWidth: 820, fontSize: 17, lineHeight: 1.5, color: "var(--ink-2)" }}>{t.unmeasured}</p>
        </div>
      </div>
      <div className="how-grid">
        <Win title={t.points} titleId="pts">
          <ul style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 14, fontSize: 17 }}>
            {SEVERITIES.map((s) => (
              <li key={s} style={{ display: "flex", gap: 16, alignItems: "center" }}><SeverityTag severity={s} lang={lang} /> −{PENALTY[s]}: {t.penalty[s]}</li>
            ))}
          </ul>
        </Win>
        <Win title={t.grades} titleId="gr" tone="paper">
          <table className="data" style={{ marginTop: 16 }}>
            <thead><tr><th scope="col">{t.grade}</th><th scope="col">{t.overallScore}</th></tr></thead>
            <tbody>
              <tr><td>A</td><td>{t.range(90, 100)}</td></tr><tr><td>B</td><td>{t.range(80, 89)}</td></tr><tr><td>C</td><td>{t.range(70, 79)}</td></tr><tr><td>D</td><td>{t.range(60, 69)}</td></tr><tr><td>F</td><td>{t.below(60)}</td></tr>
            </tbody>
          </table>
        </Win>
        <Win title={t.scope} titleId="scope" tone="blue">
          <ul style={{ margin: "18px 0 0", paddingLeft: 22, display: "flex", flexDirection: "column", gap: 10, fontSize: 17, lineHeight: 1.5 }}>
            {t.scopeItems.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </Win>
      </div>
    </main>
  );
}
