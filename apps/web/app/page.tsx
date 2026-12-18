import { AuditForm } from "@/components/AuditForm";
import { Engine } from "@/components/Engine";
import { Win } from "@/components/Win";

export default function Home() {
  return (
    <main id="main" className="page" style={{ gap: 56, paddingTop: 48 }}>
      <div className="row">
        <Win title="The engine" titleId="eng" headingLevel={2} style={{ flex: "1 1 560px", padding: "14px 18px 18px" }}>
          <div style={{ marginTop: 12 }}>
            <Engine />
          </div>
        </Win>

        <section className="win win--blue" aria-labelledby="go" style={{ flex: "1 1 480px", padding: "14px 24px 28px", marginTop: 64 }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span>
            <span className="rule" />
            <span>Audit a site</span>
            <span className="rule" />
            <span>1</span>
          </div>
          <h1 id="go" style={{ margin: "28px 0 12px", fontSize: "clamp(32px, 4.5vw, 48px)", lineHeight: 1.02, fontWeight: 700, textTransform: "uppercase" }}>
            Paste a URL.
            <br />
            Get one scored report.
          </h1>
          <p style={{ margin: "0 0 28px", fontSize: 18, lineHeight: 1.5, maxWidth: 520 }}>
            Accessibility, performance, security and SEO, checked in a real browser. Every problem comes with a plain explanation and the code that fixes it.
          </p>
          <AuditForm />
          <ul aria-label="What gets checked" style={{ listStyle: "none", margin: "28px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8, font: "600 13px/1 var(--mono)", letterSpacing: ".05em" }}>
            <li style={{ padding: "8px 10px", background: "var(--cyan)", color: "var(--desk)" }}>ACCESSIBILITY</li>
            <li style={{ padding: "8px 10px", background: "var(--yellow)", color: "var(--desk)" }}>PERFORMANCE</li>
            <li style={{ padding: "8px 10px", background: "var(--coral)", color: "var(--desk)" }}>SECURITY</li>
            <li style={{ padding: "8px 10px", background: "var(--purple)", color: "var(--desk)" }}>SEO + BEST PRACTICE</li>
          </ul>
        </section>
      </div>

      <div className="row">
        <Win title="What it checks" titleId="chk" aside="4 modules" style={{ flex: "3 1 640px" }}>
          <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 24, font: "400 14px/1.55 var(--mono)" }}>
            {[
              ["ACCESSIBILITY", "var(--cyan)", "WCAG 2.2 AA with axe-core: contrast, labels, alt text, headings, keyboard focus, landmarks, ARIA."],
              ["PERFORMANCE", "var(--yellow)", "Lighthouse: LCP, CLS, blocking time, heavy images, render-blocking and unused code, caching."],
              ["SECURITY", "var(--coral)", "Passive only: HTTPS, headers, cookie flags, mixed content, exposed files, vulnerable libraries."],
              ["SEO", "var(--purple)", "Titles, descriptions, broken links, sitemap, robots.txt, canonical, viewport, console errors."],
            ].map(([t, c, d]) => (
              <div key={t}>
                <h3 style={{ margin: "0 0 8px", fontSize: 14, color: c }}>┌ {t}</h3>
                <p style={{ margin: 0, color: "var(--ink-2)" }}>{d}</p>
              </div>
            ))}
          </div>
        </Win>
        <Win title="House rules" titleId="pol" tone="paper" style={{ flex: "2 1 400px" }}>
          <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 16, lineHeight: 1.45 }}>
            <li>▪ Never sends attack traffic. Looks, doesn&apos;t touch.</li>
            <li>▪ Refuses private and internal network addresses, on every redirect too.</li>
            <li>▪ Respects robots.txt and says who it is in its user agent.</li>
            <li>▪ A few audits per visitor per hour.</li>
          </ul>
        </Win>
      </div>
    </main>
  );
}
