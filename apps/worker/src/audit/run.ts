import net from "node:net";
import type { Browser, Page } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import lighthouse from "lighthouse";
import robotsParser from "robots-parser";
import semver from "semver";
import {
  storable,
  CATEGORIES,
  CATEGORY_LABEL,
  grade,
  overallScore,
  scoreCategories,
  sortFindings,
  VULNERABLE_LIBRARIES,
  type AuditResult,
  type LogLine,
  type LogStatus,
  type Metrics,
  type PageResult,
  type Severity,
} from "@auditor/core";
import { checkTarget, parseAuditUrl, startGuardProxy, type GuardProxy } from "@auditor/core/net";
import { MemorySampler } from "./memory.ts";
import { inspectTls, makeSafeFetch, type SafeFetch } from "./fetch.ts";
import { FindingSet } from "./findings.ts";
import { COLLECT_PAGE_FACTS, LOAD_TIME_MS, readAxeViolations, readPageFacts, type PageFacts } from "./in-page.ts";
import { launchChromium } from "./browser.ts";

export const BOT_NAME = "TheAuditor";
export const BOT_INFO_URL = "https://github.com/bfailach/the-auditor";

export interface RunOptions {
  /** Home page plus up to maxPages - 1 linked pages. */
  maxPages?: number;
  /** Development only: audit localhost and private addresses (benchmark fixtures). */
  allowPrivate?: boolean;
  /** Tests and benchmark only: host names that stand in for public sites, and how to resolve them. */
  trustedHosts?: string[];
  resolve?: (host: string) => Promise<string[]>;
  /** Development only: chain the guard through another proxy. */
  upstreamProxy?: string;
  /** Skip Lighthouse (faster benchmark runs). */
  skipLighthouse?: boolean;
  /** Most links to check for "broken links". */
  maxLinkChecks?: number;
  /** The whole audit stops after this long. Default 8 minutes, well inside the job's own limit. */
  maxDurationMs?: number;
  /** Most bytes the audit may download. Default 300 MB. */
  maxTotalBytes?: number;
  onLog?: (line: LogLine) => void | Promise<void>;
  onProgress?: (percent: number, stage: string, pagesDone: number, pagesTotal: number) => void | Promise<void>;
  /** Called after each category finishes, with problems found so far (for the live screen). */
  onPartial?: (counts: { category: string; problems: number }) => void | Promise<void>;
  isCancelled?: () => Promise<boolean>;
}

export class AuditRefused extends Error {}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const SKIP_EXT = /\.(pdf|jpe?g|png|gif|webp|avif|svg|zip|mp4|mp3|webm|docx?|xlsx?|pptx?|ics|xml|json|txt)$/i;

function axeSeverity(impact: string | null | undefined): Severity {
  if (impact === "critical") return "critical";
  if (impact === "serious") return "serious";
  return "minor";
}

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(port));
    });
  });
}

const pathOf = (u: string) => {
  const url = new URL(u);
  return url.pathname + url.search;
};

/** Rejects if `work` takes longer than `ms`. Nothing inside a hostile page can be trusted to return. */
async function within<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${what} took longer than ${Math.round(ms / 1000)} s`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    work.catch(() => {}); // it may still fail later, with nobody listening
  }
}

const EVALUATE_MS = 15_000;
const AXE_MS = 45_000;
const LIGHTHOUSE_MS = 120_000;

interface Resources {
  guard: GuardProxy | null;
  browser: Browser | null;
  memory: MemorySampler;
  expired: boolean;
}

/**
 * Runs one audit with a deadline. Closing the browser and the guard is what actually
 * stops the work: any step still waiting on a page fails as soon as they are gone.
 */
export async function runAudit(inputUrl: string, opts: RunOptions = {}): Promise<AuditResult> {
  const res: Resources = { guard: null, browser: null, memory: new MemorySampler(), expired: false };
  const maxMs = opts.maxDurationMs ?? 8 * 60_000;
  let timer: NodeJS.Timeout | undefined;
  const work = executeAudit(inputUrl, opts, res);
  work.catch(() => {});
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          res.expired = true;
          reject(new AuditRefused("The site took too long to audit, so the auditor stopped."));
        }, maxMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    res.memory.stop();
    await Promise.race([res.browser?.close().catch(() => {}), new Promise((r) => setTimeout(r, 10_000).unref())]);
    await res.guard?.close().catch(() => {});
  }
}

async function executeAudit(inputUrl: string, opts: RunOptions, res: Resources): Promise<AuditResult> {
  const started = Date.now();
  const maxPages = Math.max(1, Math.min(opts.maxPages ?? 11, 25));
  const policy = { allowPrivate: !!opts.allowPrivate, trustedHosts: opts.trustedHosts, resolve: opts.resolve };
  const memory = res.memory;
  memory.start();

  const log = async (status: LogStatus, text: string) => {
    await opts.onLog?.({ t: Date.now() - started, status, text });
  };
  let pct = 0;
  const progress = async (p: number, stage: string, done = 0, total = 0) => {
    pct = Math.max(pct, Math.min(99, Math.round(p)));
    memory.setStage(stage);
    await opts.onProgress?.(pct, stage, done, total);
  };

  // 1. Check the address before anything connects to it.
  const parsed = parseAuditUrl(inputUrl, policy);
  if (!parsed.ok) throw new AuditRefused(parsed.reason);
  const startUrl = parsed.url;
  const port = Number(startUrl.port || (startUrl.protocol === "https:" ? 443 : 80));
  const target = await checkTarget(startUrl.hostname, port, policy);
  if (!target.ok) throw new AuditRefused(`Refused: ${target.reason}.`);
  await log("ok", "Address resolves to a public server");
  await progress(3, "checking address");

  const findings = new FindingSet();
  const pages: PageResult[] = [];
  const metrics: Metrics = {};
  let lighthousePerformance: number | null = null;
  let pagesWithAxe = 0;

  const guard = (res.guard = await startGuardProxy({ ...policy, upstreamProxy: opts.upstreamProxy, maxTotalBytes: opts.maxTotalBytes }));
  const debugPort = await freePort();
  const browser = (res.browser = await launchChromium([
    `--remote-debugging-port=${debugPort}`,
    `--proxy-server=${guard.url}`,
    // Send loopback through the proxy too, so it is checked like everything else.
    "--proxy-bypass-list=<-loopback>",
    // Keep WebRTC from reaching local addresses outside the proxy.
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--disable-dev-shm-usage",
  ]));
  const baseUa = (await browser.newBrowserCDPSession()
    .then((s) => s.send("Browser.getVersion"))
    .then((v) => v.userAgent)
    .catch(() => "Mozilla/5.0 HeadlessChrome")) as string;
  const userAgent = `${baseUa} ${BOT_NAME}/0.1 (+${BOT_INFO_URL})`;
  const safeFetch = makeSafeFetch(guard.url, userAgent);
  const context = await browser.newContext({ userAgent, ignoreHTTPSErrors: false, serviceWorkers: "block", acceptDownloads: false });
  await progress(5, "starting browser");

  // 2. robots.txt: respect it, and note if it is missing.
  const origin = startUrl.origin;
  let robots: ReturnType<typeof robotsParser> | null = null;
  let sitemapsFromRobots: string[] = [];
  try {
    const r = await safeFetch(`${origin}/robots.txt`, { timeoutMs: 8000 });
    if (r.status === 200 && !/<html/i.test(r.text.slice(0, 500))) {
      robots = robotsParser(`${origin}/robots.txt`, r.text);
      sitemapsFromRobots = robots.getSitemaps();
    } else if (r.status === 404) {
      findings.add({ category: "seo", ruleId: "seo-robots-missing", page: "/", evidence: [`GET /robots.txt → ${r.status}`] });
    }
  } catch {
    // unreachable robots.txt: treat as allow-all
  }
  if (robots && robots.isAllowed(startUrl.href, BOT_NAME) === false) {
    throw new AuditRefused("This site's robots.txt asks automated tools not to visit this page, so the auditor won't.");
  }
  await log("ok", robots ? "robots.txt allows auditing" : "No robots.txt found; auditing politely");
  await progress(8, "robots.txt");

  // 3. Open the home page and gather the pages to check.
  const consoleErrors = new Map<string, string[]>();
  const mixed = new Map<string, Set<string>>();
  let currentPath = "/";
  // Errors caused by the guard refusing a request are ours, not the site's.
  const ownError = /ERR_TUNNEL_CONNECTION_FAILED|ERR_PROXY_CONNECTION_FAILED/;
  const pushError = (text: string) => {
    if (ownError.test(text)) return;
    const list = consoleErrors.get(currentPath) ?? consoleErrors.set(currentPath, []).get(currentPath)!;
    if (list.length < 1000) list.push(storable(text, 400));
  };
  // A fresh tab per page keeps memory flat across the crawl.
  const openPage = async () => {
    const p = await context.newPage();
    // Tabs the site opens by itself (window.open) are not part of the audit.
    p.on("popup", (popup) => void popup.close().catch(() => {}));
    p.on("console", (m) => m.type() === "error" && pushError(m.text()));
    p.on("pageerror", (e) => pushError(String(e.message)));
    p.on("request", (req) => {
      if (p.url().startsWith("https:") && req.url().startsWith("http:")) {
        const urls = mixed.get(currentPath) ?? mixed.set(currentPath, new Set()).get(currentPath)!;
        if (urls.size < 500) urls.add(req.url());
      }
    });
    return p;
  };
  let page = await openPage();

  const homeResponse = await page.goto(startUrl.href, { waitUntil: "load", timeout: 30_000 }).catch((e) => {
    throw new AuditRefused(`The home page didn't load: ${String(e.message).split("\n")[0]}`);
  });
  if (!homeResponse) throw new AuditRefused("The home page didn't load.");
  if (homeResponse.status() >= 400) {
    throw new AuditRefused(
      `The site answered ${homeResponse.status()} to the auditor's browser${homeResponse.status() === 403 || homeResponse.status() === 429 ? ", which usually means it blocks automated visitors" : ""}. Nothing was audited.`,
    );
  }
  const finalUrl = new URL(page.url());
  if (finalUrl.origin !== origin) {
    // Followed a redirect to another host (e.g. example.com → www.example.com): check that one too.
    const p2 = Number(finalUrl.port || (finalUrl.protocol === "https:" ? 443 : 80));
    const c2 = await checkTarget(finalUrl.hostname, p2, policy);
    if (!c2.ok) throw new AuditRefused(`Refused after redirect: ${c2.reason}.`);
  }
  await log("ok", "Opened the home page in headless Chromium");
  const homeFacts = readPageFacts(await within(page.evaluate(COLLECT_PAGE_FACTS), EVALUATE_MS, "Reading the home page"));

  const toVisit: string[] = [finalUrl.href];
  const seen = new Set([pathOf(finalUrl.href)]);
  for (const href of homeFacts.links) {
    if (toVisit.length >= maxPages) break;
    let u: URL;
    try {
      u = new URL(href);
    } catch {
      continue;
    }
    if (u.origin !== finalUrl.origin || SKIP_EXT.test(u.pathname)) continue;
    u.hash = "";
    const p = pathOf(u.href);
    if (seen.has(p)) continue;
    if (robots && robots.isAllowed(u.href, BOT_NAME) === false) continue;
    seen.add(p);
    toVisit.push(u.href);
  }
  await log("ok", `Found ${toVisit.length - 1} linked page${toVisit.length === 2 ? "" : "s"} to check`);
  await progress(12, "crawling");

  // 4. Security checks on the site as a whole (passive: reads headers and a few well-known paths).
  await checkSecurity({ findings, safeFetch, guardUrl: guard.url, finalUrl, headers: await homeResponse.allHeaders(), context });
  await log("ok", "Security: HTTPS, headers, cookies, exposed files");
  await progress(18, "security");
  await opts.onPartial?.({ category: "security", problems: findings.list().filter((f) => f.category === "security").length });

  // 5. Each page: accessibility (axe-core), SEO facts, console errors, mixed content, libraries.
  const allLinks = new Map<string, string>(); // link → first page it was seen on
  const titles = new Map<string, string[]>();
  const libraries = new Map<string, { version: string; page: string }>();
  for (let i = 0; i < toVisit.length; i++) {
    if (res.expired) throw new Error("audit expired");
    if (await opts.isCancelled?.()) throw new AuditRefused("Audit cancelled.");
    const url = toVisit[i]!;
    const path = pathOf(url);
    currentPath = path;
    await progress(18 + (i / toVisit.length) * 52, "accessibility", i, toVisit.length);
    await log("run", `Accessibility: axe-core on page ${i + 1} of ${toVisit.length} (${path})`);
    const result: PageResult = { url, path, statusCode: null, loadMs: null, problems: 0 };
    try {
      if (i > 0) {
        await within(page.close(), 5_000, "Closing a page").catch(() => {});
        page = await openPage();
      }
      const resp = i === 0 ? homeResponse : await page.goto(url, { waitUntil: "load", timeout: 30_000 });
      result.statusCode = resp?.status() ?? null;
      const landed = new URL(page.url());
      if (landed.origin !== finalUrl.origin) {
        // The link redirects to another site: its problems are not this site's.
        result.error = `Redirects to ${landed.hostname || "another address"}, which is not part of this site`;
        pages.push(result);
        continue;
      }
      const loadMs = await within(page.evaluate(LOAD_TIME_MS), EVALUATE_MS, "Reading the page").catch(() => null);
      result.loadMs = typeof loadMs === "number" && Number.isFinite(loadMs) && loadMs >= 0 ? Math.min(Math.round(loadMs), 600_000) : null;
      if (result.statusCode && result.statusCode >= 400) {
        findings.add({ category: "seo", ruleId: "seo-broken-links", page: "/", evidence: [`${path} → ${result.statusCode}`] });
        pages.push(result);
        continue;
      }
      const facts = i === 0 ? homeFacts : readPageFacts(await within(page.evaluate(COLLECT_PAGE_FACTS), EVALUATE_MS, "Reading the page"));
      const axe = await within(new AxeBuilder({ page }).withTags(AXE_TAGS).analyze(), AXE_MS, "The accessibility check");
      pagesWithAxe++;
      for (const v of readAxeViolations(axe.violations)) {
        findings.add({
          category: "accessibility",
          ruleId: v.id,
          severity: axeSeverity(v.impact),
          page: path,
          count: v.count,
          evidence: v.html,
          fallbackTitle: v.help,
          reference: v.tags.find((t) => /^wcag\d{3,}$/.test(t))?.replace(/^wcag(\d)(\d)(\d+)$/, "WCAG $1.$2.$3"),
          helpUrl: v.helpUrl,
        });
      }
      seoChecks(findings, facts, path, resp?.headers()["x-robots-tag"]);
      if (facts.title) titles.set(facts.title, [...(titles.get(facts.title) ?? []), path]);
      for (const l of facts.links) if (!allLinks.has(l)) allLinks.set(l, path);
      for (const [name, version] of facts.libraries) if (!libraries.has(name)) libraries.set(name, { version, page: path });
    } catch (e: any) {
      result.error = storable(String(e?.message ?? e).split("\n")[0], 500);
      await log("warn", `Couldn't check ${path}: ${result.error}`);
    }
    pages.push(result);
  }
  for (const [path, errs] of consoleErrors) {
    findings.add({ category: "seo", ruleId: "bp-console-errors", page: path, count: errs.length, evidence: errs.slice(0, 3) });
  }
  for (const [path, urls] of mixed) {
    findings.add({ category: "security", ruleId: "sec-mixed-content", page: path, count: urls.size, evidence: [...urls].slice(0, 4) });
  }
  for (const [title, paths] of titles) {
    if (paths.length > 1) for (const p of paths) findings.add({ category: "seo", ruleId: "seo-title-duplicate", page: p, count: 1, evidence: [title] });
  }
  for (const [name, { version, page: p }] of libraries) {
    for (const v of VULNERABLE_LIBRARIES[name] ?? []) {
      if (semver.valid(semver.coerce(version)) && semver.satisfies(semver.coerce(version)!, v.range)) {
        findings.add({
          category: "security",
          ruleId: "sec-vulnerable-library",
          page: p,
          evidence: [`${name} ${version}: ${v.summary} (${v.advisory}); fixed in ${v.fixedIn}`],
          reference: v.advisory,
        });
        break;
      }
    }
  }
  await log(pagesWithAxe ? "ok" : "warn", `Accessibility and SEO checked on ${pagesWithAxe} page${pagesWithAxe === 1 ? "" : "s"}`);
  await opts.onPartial?.({ category: "accessibility", problems: findings.list().filter((f) => f.category === "accessibility").length });
  await within(page.close(), 5_000, "Closing a page").catch(() => {});

  // 6. Site-wide SEO: sitemap and broken links.
  await progress(72, "seo");
  await log("run", "SEO: links, sitemap, canonical tags");
  await siteSeo({ findings, safeFetch, finalUrl, sitemapsFromRobots, allLinks, maxLinkChecks: opts.maxLinkChecks ?? 40 });
  await log("ok", "SEO: links, sitemap, canonical tags");
  await opts.onPartial?.({ category: "seo", problems: findings.list().filter((f) => f.category === "seo").length });

  // 7. Performance: Lighthouse on the home page (one page; it takes 10 to 30 seconds).
  if (!opts.skipLighthouse) {
    await progress(80, "performance");
    await log("run", "Performance: Lighthouse on the home page");
    try {
      const lh = await within(
        lighthouse(finalUrl.href, { port: debugPort, output: "json", logLevel: "error", onlyCategories: ["performance"] }),
        LIGHTHOUSE_MS,
        "Lighthouse",
      );
      const lhr = lh?.lhr;
      if (lhr?.runtimeError) throw new Error(lhr.runtimeError.message);
      if (lhr) {
        lighthousePerformance = lhr.categories.performance?.score != null ? lhr.categories.performance.score * 100 : null;
        const a = lhr.audits;
        metrics.lcpMs = a["largest-contentful-paint"]?.numericValue;
        metrics.cls = a["cumulative-layout-shift"]?.numericValue;
        metrics.tbtMs = a["total-blocking-time"]?.numericValue;
        metrics.fcpMs = a["first-contentful-paint"]?.numericValue;
        metrics.speedIndexMs = a["speed-index"]?.numericValue;
        metrics.transferBytes = a["total-byte-weight"]?.numericValue;
        perfFindings(findings, lhr.audits, pathOf(finalUrl.href));
        await log(
          lighthousePerformance == null ? "warn" : "ok",
          lighthousePerformance == null ? "Performance: Lighthouse gave no score" : `Performance: Lighthouse score ${Math.round(lighthousePerformance)}`,
        );
      }
    } catch (e: any) {
      await log("warn", `Lighthouse didn't finish: ${String(e?.message ?? e).split("\n")[0]}`);
    }
    await opts.onPartial?.({ category: "performance", problems: findings.list().filter((f) => f.category === "performance").length });
  }

  // 8. Score.
  await progress(97, "scoring");
  const list = sortFindings(findings.list());
  for (const p of pages) p.problems = list.filter((f) => f.pages.includes(p.path)).length;
  const scores = scoreCategories(list, lighthousePerformance, pagesWithAxe === 0 ? ["accessibility"] : []);
  for (const c of CATEGORIES) if (scores[c] == null) await log("warn", `${CATEGORY_LABEL[c]} could not be measured, so it doesn't count towards the overall score`);
  const overall = overallScore(scores);
  const blockedRequests = guard.blocked.filter((b) => b.kind === "private" || b.kind === "port");
  const internal = blockedRequests.filter((b) => b.kind === "private").length;
  if (internal) await log("warn", `Blocked ${internal} request${internal === 1 ? "" : "s"} to private or internal addresses`);
  if (guard.blocked.some((b) => b.kind === "limit")) await log("warn", "The site reached the auditor's download limit, so some files were not loaded");
  await log("ok", "Scoring and writing the report");
  memory.stop();
  const mem = memory.report();
  return {
    url: startUrl.href,
    finalUrl: finalUrl.href,
    pages,
    findings: list,
    scores,
    overall,
    grade: grade(overall),
    metrics,
    durationMs: Date.now() - started,
    peakMemoryMb: mem.peakTreeRssMb,
    memory: mem,
    blockedRequests,
  };
}

const NOINDEX = /\b(noindex|none)\b/i;

function seoChecks(findings: FindingSet, f: PageFacts, path: string, robotsHeader: string | undefined) {
  if (!f.title?.trim()) findings.add({ category: "seo", ruleId: "seo-title-missing", page: path });
  else if (f.title.trim().length < 10 || f.title.trim().length > 65)
    findings.add({ category: "seo", ruleId: "seo-title-length", page: path, evidence: [`"${f.title.trim()}" (${f.title.trim().length} characters)`] });
  if (!f.description?.trim()) findings.add({ category: "seo", ruleId: "seo-description-missing", page: path });
  if (!f.viewport) findings.add({ category: "seo", ruleId: "seo-viewport-missing", page: path });
  if (!f.canonical) findings.add({ category: "seo", ruleId: "seo-canonical-missing", page: path });
  if (f.robots && NOINDEX.test(f.robots)) findings.add({ category: "seo", ruleId: "seo-noindex", page: path, evidence: [f.robots] });
  // "googlebot: noindex" only speaks to one crawler, but it is worth the same warning.
  else if (robotsHeader && NOINDEX.test(robotsHeader))
    findings.add({ category: "seo", ruleId: "seo-noindex", page: path, evidence: [`X-Robots-Tag: ${robotsHeader}`] });
  if (f.h1Count === 0) findings.add({ category: "seo", ruleId: "seo-h1-missing", page: path });
}

async function checkSecurity(args: {
  findings: FindingSet;
  safeFetch: SafeFetch;
  guardUrl: string;
  finalUrl: URL;
  headers: Record<string, string>;
  context: import("playwright").BrowserContext;
}) {
  const { findings, safeFetch, finalUrl, headers } = args;
  const h = (name: string) => headers[name.toLowerCase()];
  const site = "/";
  if (finalUrl.protocol !== "https:") {
    findings.add({ category: "security", ruleId: "sec-no-https", page: site, evidence: [finalUrl.href] });
  } else {
    try {
      const tls = await inspectTls(args.guardUrl, finalUrl.hostname, Number(finalUrl.port || 443));
      if (!tls.authorized) {
        findings.add({ category: "security", ruleId: "sec-cert-invalid", page: site, evidence: [tls.error ?? "untrusted certificate"] });
      } else if (tls.validTo && tls.validTo.getTime() - Date.now() < 14 * 86400_000) {
        findings.add({ category: "security", ruleId: "sec-cert-expiring", page: site, evidence: [`expires ${tls.validTo.toISOString().slice(0, 10)}`] });
      }
    } catch {
      // couldn't inspect; Chromium already loaded the page, so the certificate was accepted
    }
    const hsts = h("strict-transport-security");
    if (!hsts || !/max-age=\d{6,}/i.test(hsts)) {
      findings.add({ category: "security", ruleId: "sec-hsts", page: site, evidence: [hsts ? `Strict-Transport-Security: ${hsts}` : "(missing)"] });
    }
  }
  const csp = h("content-security-policy");
  if (!csp) findings.add({ category: "security", ruleId: "sec-csp", page: site, evidence: ["(missing)"] });
  if (!h("x-frame-options") && !(csp && /frame-ancestors/i.test(csp))) {
    findings.add({ category: "security", ruleId: "sec-frame", page: site, evidence: ["(no X-Frame-Options or frame-ancestors)"] });
  }
  if ((h("x-content-type-options") ?? "").toLowerCase() !== "nosniff") {
    findings.add({ category: "security", ruleId: "sec-nosniff", page: site, evidence: ["(missing)"] });
  }
  if (!h("referrer-policy")) findings.add({ category: "security", ruleId: "sec-referrer", page: site, evidence: ["(missing)"] });
  const versioned = [h("server"), h("x-powered-by")].filter((v): v is string => !!v && /\d+\.\d+/.test(v));
  if (versioned.length) findings.add({ category: "security", ruleId: "sec-server-version", page: site, evidence: versioned });

  // Cookies the site set while loading (read from the browser, so every Set-Cookie counts).
  const cookies = (await args.context.cookies(finalUrl.href)).filter((c) => {
    const d = c.domain.replace(/^\./, "");
    return finalUrl.hostname === d || finalUrl.hostname.endsWith(`.${d}`);
  });
  if (finalUrl.protocol === "https:") {
    const insecure = cookies.filter((c) => !c.secure);
    if (insecure.length) findings.add({ category: "security", ruleId: "sec-cookie-secure", page: site, count: insecure.length, evidence: insecure.map((c) => c.name) });
  }
  const sessionLike = cookies.filter((c) => /sess|auth|token|sid|login/i.test(c.name) && !c.httpOnly);
  if (sessionLike.length) findings.add({ category: "security", ruleId: "sec-cookie-httponly", page: site, count: sessionLike.length, evidence: sessionLike.map((c) => c.name) });

  // Publicly exposed files: three GET requests to well-known paths. Nothing is sent but the request.
  const base = finalUrl.origin;
  const probes: [string, string, (r: { status: number; text: string; headers: Headers }) => boolean][] = [
    ["/.git/HEAD", "sec-exposed-git", (r) => r.status === 200 && /^ref:\s*refs\//m.test(r.text)],
    ["/.git/config", "sec-exposed-git", (r) => r.status === 200 && /\[core\]/.test(r.text)],
    ["/.env", "sec-exposed-env", (r) => r.status === 200 && !/<html/i.test(r.text) && /^[A-Z][A-Z0-9_]*=/m.test(r.text)],
  ];
  for (const [path, rule, hit] of probes) {
    try {
      const r = await args.safeFetch(base + path, { timeoutMs: 8000, maxBytes: 4096, redirect: "manual" });
      if (hit(r)) findings.add({ category: "security", ruleId: rule, page: site, evidence: [`GET ${path} → ${r.status}`] });
    } catch {}
  }
}

async function siteSeo(args: {
  findings: FindingSet;
  safeFetch: SafeFetch;
  finalUrl: URL;
  sitemapsFromRobots: string[];
  allLinks: Map<string, string>;
  maxLinkChecks: number;
}) {
  const { findings, safeFetch, finalUrl } = args;
  const candidates = args.sitemapsFromRobots.length ? args.sitemapsFromRobots.slice(0, 2) : [`${finalUrl.origin}/sitemap.xml`];
  let sitemapOk = false;
  for (const s of candidates) {
    try {
      const r = await safeFetch(s, { timeoutMs: 8000, maxBytes: 64 * 1024 });
      if (r.status === 200 && /<(urlset|sitemapindex)\b/i.test(r.text)) sitemapOk = true;
    } catch {}
  }
  if (!sitemapOk) findings.add({ category: "seo", ruleId: "seo-sitemap-missing", page: "/", evidence: candidates });

  // Broken links: internal links first, then external, capped.
  const links = [...args.allLinks.entries()]
    .map(([u, page]) => {
      const url = new URL(u);
      url.hash = "";
      return [url.href, page, url.origin === finalUrl.origin] as const;
    })
    .filter((v, i, arr) => arr.findIndex((w) => w[0] === v[0]) === i)
    .sort((a, b) => Number(b[2]) - Number(a[2]))
    .slice(0, args.maxLinkChecks);
  const queue = [...links];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [url, page, internal] = item;
      let status: number | string;
      try {
        let r = await safeFetch(url, { method: "HEAD", timeoutMs: 8000 });
        if (r.status === 405 || r.status === 501) r = await safeFetch(url, { timeoutMs: 8000, maxBytes: 1024 });
        status = r.status;
      } catch (e: any) {
        if (e?.blocked) continue; // a link to a private address: not ours to check
        status = e?.cause?.code ?? "no response";
      }
      // Many sites answer bots with 401/403/429/999; only count those for our own site.
      const broken =
        typeof status === "number"
          ? status >= 400 && (internal || ![401, 403, 405, 429, 999].includes(status))
          : internal;
      if (broken) findings.add({ category: "seo", ruleId: "seo-broken-links", page, evidence: [`${url} → ${status}`] });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

const PERF_METRIC_AUDITS = ["largest-contentful-paint", "cumulative-layout-shift", "total-blocking-time"];
const PERF_INSIGHTS = [
  "render-blocking-insight",
  "image-delivery-insight",
  "unused-javascript",
  "unused-css-rules",
  "cache-insight",
  "document-latency-insight",
  "font-display-insight",
  "lcp-discovery-insight",
  "legacy-javascript-insight",
  "third-parties-insight",
  "dom-size-insight",
];

function perfFindings(findings: FindingSet, audits: Record<string, any>, page: string) {
  for (const id of PERF_METRIC_AUDITS) {
    const a = audits[id];
    if (!a || a.score == null || a.score >= 0.9) continue;
    const severity: Severity = a.score < 0.25 ? "critical" : a.score < 0.5 ? "serious" : "minor";
    findings.add({ category: "performance", ruleId: id, severity, page, evidence: [a.displayValue ?? ""], fallbackTitle: a.title });
  }
  for (const id of PERF_INSIGHTS) {
    const a = audits[id];
    if (!a || a.score == null || a.score >= 0.9) continue;
    const savingsMs = Math.max(a.metricSavings?.LCP ?? 0, a.metricSavings?.FCP ?? 0, a.metricSavings?.TBT ?? 0);
    const bytes = a.details?.overallSavingsBytes ?? 0;
    if (savingsMs < 150 && bytes < 25_000 && id !== "cache-insight" && id !== "dom-size-insight") continue;
    const severity: Severity = savingsMs >= 1000 || bytes >= 500_000 ? "serious" : "minor";
    const items: any[] = Array.isArray(a.details?.items) ? a.details.items : [];
    const evidence = [a.displayValue, ...items.slice(0, 4).map((it) => it.url ?? it.source?.url ?? "").filter(Boolean)].filter(Boolean) as string[];
    findings.add({ category: "performance", ruleId: id, severity, page, evidence, fallbackTitle: a.title });
  }
}
