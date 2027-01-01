import { inflateSync } from "node:zlib";
import type { Lang, Scores } from "@auditor/core";
import { describe, expect, it } from "vitest";
import type { AuditRow, FindingRow, PageRow } from "../lib/audits";
import { renderMarkdown } from "../lib/report/markdown";
import { inTurn, remember, TooBusy } from "../lib/report/export";
import { buildReport, isSiteWide, reportFilename, safeLink } from "../lib/report/model";
import { renderPdf } from "../lib/report/pdf";

const audit = {
  id: "abcdef123", url: "https://a.example/", final_url: "https://a.example/", host: "a.example", status: "done",
  created_at: new Date("2026-12-31T10:00:00Z"), finished_at: new Date("2026-12-31T10:01:00Z"),
  overall_score: 72, grade: "C", metrics: { lcpMs: 4200, cls: 0.12, tbtMs: 300 },
} as AuditRow;
const scores: Scores = { accessibility: 80, performance: 55, security: 87, seo: null };
const finding = (over: Partial<FindingRow>): FindingRow => ({
  id: "1", category: "accessibility", rule_id: "image-alt", severity: "critical", title: "2 images have no text description",
  pages: ["/"], count: 2, evidence: ['<img src="/a.png">'], reference: "WCAG 1.1.1", help_url: null, ...over,
});
const page = (over: Partial<PageRow> = {}): PageRow => ({ position: 0, url: "https://a.example/", path: "/", status_code: 200, load_ms: 100, problems: 1, error: null, ...over });
const build = (findings: FindingRow[], pages = [page()], lang: Lang = "en") => buildReport({ audit, scores, findings, pages }, "A-ABCDEF", lang);

const pageCount = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const inflated = (pdf: Buffer) =>
  [...pdf.toString("latin1").matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => {
    try { return inflateSync(Buffer.from(m[1]!, "latin1")).toString("latin1"); } catch { return ""; }
  });

describe("fix report", () => {
  it("orders problems by severity and gives each one its fix", () => {
    const r = build([finding({ severity: "minor", rule_id: "sec-nosniff", category: "security", title: "Minor one" }), finding({})]);
    expect(r.problems.map((p) => [p.number, p.severity])).toEqual([[1, "critical"], [2, "minor"]]);
    expect(r.problems[1]!.where).toBeNull();
    const md = renderMarkdown(r);
    expect(md.indexOf("## Critical (1)")).toBeLessThan(md.indexOf("## Minor (1)"));
    expect(md).toContain('alt="Open Tuesday to Sunday');
    expect(md).toContain("| SEO | Not measured |");
    expect(md).toContain("SEO couldn't be measured this time");
  });

  it("is written in Spanish from the same saved report", async () => {
    const r = build([finding({}), finding({ severity: "minor", rule_id: "sec-nosniff", category: "security", evidence: ["(missing)"] })], [page({ error: "Reading the page took longer than 15 s" })], "es");
    const md = renderMarkdown(r);
    expect(md).toContain("### 1. 2 imágenes no tienen descripción de texto");
    expect(md).toContain('alt="Abierto de martes a domingo');
    expect(md).toContain("(falta)");
    expect(md).toContain("La lectura de la página tardó más de 15 s");
    expect(md).toContain("2 problemas: 1 crítico y 1 menor.");
    expect(md).toContain("31 DIC 2026");
    expect(reportFilename(r, "pdf")).toBe("a.example-auditoria-2026-12-31.pdf");
    expect((await renderPdf(r)).toString("latin1")).toContain("/Lang (es)");
  });

  it("says so when a rule has no hand-written fix", () => {
    const md = renderMarkdown(build([finding({ rule_id: "no-such-rule", help_url: "https://help.example/x" })]));
    expect(md).toContain("no hand-written fix");
    expect(md).toContain("<https://help.example/x>");
  });

  it("does not let text from the audited site act as Markdown", () => {
    const md = renderMarkdown(build([finding({ title: "Bad <script> [x](javascript:1)", evidence: ["```\n# Injected\n````"], pages: ["/a`b"] })]));
    expect(md).toContain("Bad \\<script\\> \\[x\\](javascript:1)");
    expect(md).toContain("`````\n```\n# Injected\n````\n`````");
    expect(md).toContain("- `` /a`b ``");
  });

  it("makes a safe file name", () => {
    expect(reportFilename({ ...build([]), host: '[::1]"\r\n' }, "pdf")).toBe("-1--audit-2026-12-31.pdf");
  });

  it("writes a PDF for a report with no problems", async () => {
    const pdf = await renderPdf(build([]));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageCount(pdf)).toBe(1);
  });

  it("has every Spanish letter in its fonts", async () => {
    // Each embedded font lists the Unicode value of every character it draws.
    const spanish = "áéíóúüñÁÉÍÓÚÜÑ¿¡«»ºª€";
    const maps = inflated(await renderPdf(build([finding({ title: spanish, evidence: [spanish] })]))).filter((x) => x.includes("begincmap"));
    const complete = maps.filter((m) => [...spanish].every((ch) => m.toLowerCase().includes(`<${ch.codePointAt(0)!.toString(16).padStart(4, "0")}>`)));
    expect(complete.length).toBeGreaterThanOrEqual(3); // prose, heading and code fonts
  });

  it("carries long and unusual evidence over page breaks", async () => {
    const evidence = ["x".repeat(400), "Привет → 日本語 🎉\u202e\u0007", ...Array.from({ length: 6 }, (_, i) => `${i}\n`.repeat(100))];
    const pdf = await renderPdf(build(Array.from({ length: 3 }, () => finding({ evidence, title: "日本語 ".repeat(60) }))));
    expect(pageCount(pdf)).toBeGreaterThan(6);
    const drawn = inflated(pdf).filter((s) => s.includes("BDC"));
    expect(drawn.length).toBe(pageCount(pdf));
    for (const s of drawn) expect(s.match(/\bBDC\b/g)!.length).toBe(s.match(/\bEMC\b/g)!.length);
  });

  it("keeps guidance links from ending early or running code", () => {
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("not a link")).toBeNull();
    expect(safeLink(null)).toBeNull();
    expect(safeLink("https://a.example/x> <script>")).not.toMatch(/[<> ]/);
  });

  it("tells a problem of the whole site from one on the home page only", () => {
    expect(isSiteWide({ rule_id: "sec-nosniff" })).toBe(true);
    expect(isSiteWide({ rule_id: "image-alt" })).toBe(false);
  });

  it("doesn't count a page that answered with an error as checked", () => {
    const r = build([], [page(), page({ position: 1, path: "/gone", status_code: 404 })]);
    expect(r.summary[0]).toContain("We checked 1 page and");
    expect(r.pages[1]!.error).toBe("HTTP 404");
  });

  it("names every area that shares the lowest score", () => {
    const r = buildReport({ audit, scores: { accessibility: 40, performance: 40, security: 90, seo: 90 }, findings: [], pages: [page()] }, "A", "en");
    expect(r.summary.join(" ")).toContain("The areas that need the most work are Accessibility and Performance, at 40");
  });
});

describe("report downloads", () => {
  it("draws one at a time and refuses when too many wait", async () => {
    let running = 0;
    let most = 0;
    const job = () => inTurn(async () => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
    });
    const all = await Promise.allSettled(Array.from({ length: 10 }, job));
    expect(most).toBe(1);
    expect(all.filter((x) => x.status === "fulfilled")).toHaveLength(6);
    expect(all.filter((x) => x.status === "rejected" && x.reason instanceof TooBusy)).toHaveLength(4);
    await expect(job()).resolves.toBeUndefined();
  });

  it("keeps the latest files and forgets a failed one", async () => {
    const files = new Map<string, Promise<number>>();
    let made = 0;
    const make = async () => ++made;
    expect(await remember(files, "a", make, 2)).toBe(1);
    expect(await remember(files, "a", make, 2)).toBe(1);
    await remember(files, "b", make, 2);
    await remember(files, "c", make, 2);
    expect([...files.keys()]).toEqual(["b", "c"]);
    await expect(remember(files, "d", async () => { throw new Error("no"); }, 2)).rejects.toThrow("no");
    await Promise.resolve();
    expect(files.has("d")).toBe(false);
  });
});
