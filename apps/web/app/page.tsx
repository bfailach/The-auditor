import { AuditForm } from "@/components/AuditForm";
import { Engine } from "@/components/Engine";
import { FoldWin } from "@/components/FoldWin";
import { Win } from "@/components/Win";

export default function Home() {
  return (
    <main id="main" className="page home">
      <div className="home-row home-row--main">
        <Win title="The engine" titleId="eng" headingLevel={2} className="home-engine">
          <div className="home-engine-art">
            <Engine />
          </div>
        </Win>

        <section className="win win--blue home-audit" aria-labelledby="go">
          <div className="bar">
            <span aria-hidden="true">[■]</span>
            <span className="rule" />
            <span>Audit a site</span>
            <span className="rule" />
            <span>1</span>
          </div>
          <h1 id="go" className="home-title">
            Paste a URL.
            <br />
            Get one scored report.
          </h1>
          <p className="home-lede">
            Accessibility, performance, security and SEO, checked in a real browser. Every problem comes with a plain explanation and the code that fixes it.
          </p>
          <AuditForm />
          <ul aria-label="What gets checked" className="home-chips">
            <li style={{ background: "var(--cyan)" }}>ACCESSIBILITY</li>
            <li style={{ background: "var(--yellow)" }}>PERFORMANCE</li>
            <li style={{ background: "var(--coral)" }}>SECURITY</li>
            <li style={{ background: "var(--purple)" }}>SEO + BEST PRACTICE</li>
          </ul>
        </section>
      </div>

      <div className="home-row home-row--info">
        <FoldWin title="What it checks" titleId="chk" aside="4 modules" className="home-checks">
          <div className="home-checks-grid">
            {[
              ["ACCESSIBILITY", "var(--cyan)", "WCAG 2.2 AA with axe-core: contrast, labels, alt text, headings, keyboard focus, landmarks, ARIA."],
              ["PERFORMANCE", "var(--yellow)", "Lighthouse: LCP, CLS, blocking time, heavy images, render-blocking and unused code, caching."],
              ["SECURITY", "var(--coral)", "Passive only: HTTPS, headers, cookie flags, mixed content, exposed files, vulnerable libraries."],
              ["SEO", "var(--purple)", "Titles, descriptions, broken links, sitemap, robots.txt, canonical, viewport, console errors."],
            ].map(([t, c, d]) => (
              <div key={t}>
                <h3 style={{ color: c }}>┌ {t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </FoldWin>
        <FoldWin title="House rules" titleId="pol" tone="paper" className="home-rules">
          <ul>
            <li>▪ Never sends attack traffic. Looks, doesn&apos;t touch.</li>
            <li>▪ Refuses private and internal network addresses, on every redirect too.</li>
            <li>▪ Respects robots.txt and says who it is in its user agent.</li>
            <li>▪ A few audits per visitor per hour.</li>
          </ul>
        </FoldWin>
      </div>
    </main>
  );
}
