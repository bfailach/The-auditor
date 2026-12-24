import type { Metadata } from "next";
import { PENALTY } from "@auditor/core";
import { Win } from "@/components/Win";
import { SeverityTag } from "@/components/Severity";

export const metadata: Metadata = { title: "How it scores" };

export default function How() {
  return (
    <main id="main" className="page">
      <div className="stack">
        <p className="eyebrow">THE_AUDITOR / HOW IT SCORES</p>
        <h1 className="page-title">How the auditor scores a site</h1>
        <p style={{ margin: 0, maxWidth: 820, fontSize: 19, lineHeight: 1.5, color: "var(--ink-2)" }}>
          Each category starts at 100. Every distinct problem takes points off, by severity. Performance uses Lighthouse&apos;s own score, which already weighs the Core Web Vitals. The overall score is the average of the four, and the grade follows it.
        </p>
        <p style={{ margin: 0, maxWidth: 820, fontSize: 17, lineHeight: 1.5, color: "var(--ink-2)" }}>
          If a check can&apos;t finish, for example because the page never settles, its category shows as not measured. It is left out of the average, not counted as 0 or 100.
        </p>
      </div>
      <div className="row">
        <Win title="Points per problem" titleId="pts" style={{ flex: "1 1 420px" }}>
          <ul style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 14, fontSize: 17 }}>
            <li style={{ display: "flex", gap: 16, alignItems: "center" }}><SeverityTag severity="critical" /> −{PENALTY.critical}: blocks people or exposes data</li>
            <li style={{ display: "flex", gap: 16, alignItems: "center" }}><SeverityTag severity="serious" /> −{PENALTY.serious}: makes the site much harder to use or trust</li>
            <li style={{ display: "flex", gap: 16, alignItems: "center" }}><SeverityTag severity="minor" /> −{PENALTY.minor}: worth fixing when you can</li>
          </ul>
        </Win>
        <Win title="Grades" titleId="gr" tone="paper" style={{ flex: "1 1 420px" }}>
          <table className="data" style={{ marginTop: 16 }}>
            <thead><tr><th scope="col">GRADE</th><th scope="col">OVERALL SCORE</th></tr></thead>
            <tbody>
              <tr><td>A</td><td>90 to 100</td></tr><tr><td>B</td><td>80 to 89</td></tr><tr><td>C</td><td>70 to 79</td></tr><tr><td>D</td><td>60 to 69</td></tr><tr><td>F</td><td>below 60</td></tr>
            </tbody>
          </table>
        </Win>
      </div>
      <Win title="What it looks at, and what it never does" titleId="scope" tone="blue">
        <ul style={{ margin: "18px 0 0", paddingLeft: 22, display: "flex", flexDirection: "column", gap: 10, fontSize: 17, lineHeight: 1.5 }}>
          <li>The home page plus up to 10 pages it links to on the same site, in headless Chromium.</li>
          <li>Accessibility with axe-core against WCAG 2.2 AA. Automated tools find only some accessibility problems: a clean score doesn&apos;t mean the site is accessible or meets WCAG.</li>
          <li>Performance with Lighthouse on the home page, simulating a mid-range phone on a slow 4G connection.</li>
          <li>Security from the outside only: headers, cookies, the certificate, three well-known file paths, and library versions the page reports about itself. A known-vulnerable version is a reason to update; it doesn&apos;t prove the site can be attacked. It never sends attack traffic.</li>
          <li>It refuses private and internal addresses, checks every redirect and every file the page loads, respects robots.txt, and names itself in its user agent.</li>
        </ul>
      </Win>
    </main>
  );
}
