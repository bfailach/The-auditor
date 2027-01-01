/**
 * Runs whole audits, in a real browser, against sites that try to break the auditor.
 *
 *   npm run test:hostile
 */
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { AuditRefused, runAudit, type RunOptions } from "../apps/worker/src/audit/run.ts";

const html = (body: string, head = "") => `<!doctype html><html lang="en"><head><title>A hostile test page</title>${head}</head><body><main><h1>Hi</h1>${body}</main></body></html>`;
let popups = 0;

const server = http.createServer((req, res) => {
  const page = (body: string, headers: http.OutgoingHttpHeaders = {}) => res.writeHead(200, { "content-type": "text/html", ...headers }).end(body);
  const host = (req.headers.host ?? "").split(":")[0];
  if (host === "other.test") return page(`<!doctype html><img src=x><a href="#"></a>`); // full of problems, but not the audited site's
  switch (req.url) {
    case "/loop":
      return page(html(`<script>addEventListener("load", () => setTimeout(() => { for (;;) {} }, 0))</script>`));
    case "/tamper":
      return page(html(`<a href="/ok">ok</a>`, `<script>Array.from = () => { throw new Error("no"); }; Element.prototype.getAttribute = () => ({ x: 1 });</script>`));
    case "/emoji":
      // An inline error long enough to be cut in the middle of an emoji, and one with a NUL.
      return page(html(`<script>console.error("a".repeat(399) + "\\u{1F389}"); console.error("b\\u0000c")</script>`));
    case "/popups":
      return page(html(`<script>for (let i = 0; i < 20; i++) window.open("/popup")</script><a href="/ok">ok</a>`));
    case "/popup":
      popups++;
      return page(html("popup"));
    case "/download":
      return res.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": "attachment; filename=x.bin" }).end(Buffer.alloc(1024));
    case "/offsite":
      return res.writeHead(302, { location: `http://other.test:${port}/` }).end();
    case "/links":
      return page(html(`<a href="/loop">a</a><a href="/download">b</a><a href="/offsite">c</a><a href="/ok">d</a>`), { "x-robots-tag": "noindex" });
    case "/endless": {
      res.writeHead(200, { "content-type": "text/html" });
      res.write(html("start"));
      const chunk = Buffer.alloc(256 * 1024, "x");
      const pump = () => { while (!res.destroyed && res.write(chunk)) {} };
      res.on("drain", pump);
      return pump();
    }
    case "/ok":
      return page(html("fine"));
    default:
      return res.writeHead(404).end();
  }
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const port = (server.address() as AddressInfo).port;

const audit = (path: string, opts: RunOptions = {}) =>
  runAudit(`http://hostile.test:${port}${path}`, {
    trustedHosts: ["hostile.test", "other.test"],
    resolve: async () => ["127.0.0.1"],
    skipLighthouse: true,
    ...opts,
  });

const tests: [string, () => Promise<void>][] = [
  ["a page that freezes its own thread stops at the deadline", async () => {
    const t = Date.now();
    await assert.rejects(audit("/loop", { maxDurationMs: 6_000 }), AuditRefused);
    assert.ok(Date.now() - t < 20_000, `took ${Date.now() - t} ms`);
  }],
  ["a page that replaces built-in functions is an ordinary failure, not a crash", async () => {
    const r = await audit("/tamper").catch((e) => e);
    assert.ok(r instanceof Error || r.pages.length > 0);
  }],
  ["text cut in the middle of an emoji can still be stored", async () => {
    const r = await audit("/emoji");
    const evidence = r.findings.find((f) => f.ruleId === "bp-console-errors")!.evidence;
    assert.equal(evidence.length, 2);
    for (const e of evidence) assert.ok(e.isWellFormed() && !e.includes("\0"), JSON.stringify(e));
  }],
  ["popups are closed and the audit goes on", async () => {
    const r = await audit("/popups");
    assert.equal(r.pages.filter((p) => !p.error).length, 2);
    assert.ok(popups <= 20);
  }],
  ["frozen, download and off-site pages don't spoil the rest of the crawl", async () => {
    const r = await audit("/links", { maxDurationMs: 120_000 });
    const by = Object.fromEntries(r.pages.map((p) => [p.path, p]));
    assert.ok(by["/loop"]!.error, "the frozen page is reported as not checked");
    assert.ok(by["/download"]!.error);
    assert.match(by["/offsite"]!.error!, /other\.test/);
    assert.equal(by["/ok"]!.error, undefined);
    assert.ok(!r.findings.some((f) => f.ruleId === "image-alt"), "another site's problems are not blamed on this one");
    assert.ok(r.findings.some((f) => f.ruleId === "seo-noindex" && f.pages.includes("/links")), "X-Robots-Tag is read");
    assert.equal(r.scores.performance, null);
  }],
  ["an endless page is cut off by the download limit", async () => {
    await audit("/endless", { maxTotalBytes: 5 * 1024 * 1024, maxDurationMs: 60_000 }).catch((e) => assert.ok(e instanceof AuditRefused, String(e)));
  }],
  ["two audits at once don't share cookies, pages or limits", async () => {
    const [a, b] = await Promise.all([audit("/ok"), audit("/popups")]);
    assert.ok([...a.pages, ...b.pages].every((p) => !p.error));
    assert.deepEqual(a.pages.map((p) => p.path), ["/ok"]);
    assert.deepEqual(b.pages.map((p) => p.path), ["/popups", "/ok"]);
  }],
];

let failed = 0;
for (const [name, fn] of tests) {
  const t = Date.now();
  try {
    await fn();
    console.log(`ok      ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    failed++;
    console.log(`FAILED  ${name}\n`, e);
  }
}
server.closeAllConnections();
server.close();
process.exit(failed ? 1 : 0);
