# The auditor

Paste a URL, get one scored report on **accessibility, performance, security and SEO**.
Every problem comes with a plain-language explanation, who it affects, and a before/after
code fix from a hand-written library. Reports have their own share link, and re-audits
show what got fixed, what's new and how each score moved.

> Status: working prototype (issue No. 008). Runs end to end locally against Postgres.
> Not deployed yet; see [deploy/README.md](deploy/README.md).

## How it works

```
 browser ──POST /api/audits──▶ Next.js app ──insert "queued"──▶ Postgres (Neon)
                                   │                               ▲
                                   └─ start one Cloud Run job ──▶ audit worker
                                      execution per audit          │  Playwright + headless Chromium
 report page polls /api/audits/:id every 2 s ◀── progress, log ────┘  axe-core · Lighthouse · passive checks
```

| Folder | What's in it |
|---|---|
| `apps/web` | Next.js 16 app: home, live progress, report, compare/trends, "how it scores". Styled from the design canvas (Space Grotesk + IBM Plex Mono, terminal windows). |
| `apps/worker` | The audit itself. `src/audit/run.ts` crawls the home page plus up to 10 linked pages and runs every check. `src/main.ts` is the job entry point. |
| `packages/core` | Shared code: URL safety rules and the guard proxy, scoring, comparison, and the **fix library** (`src/fixes/library.ts`, 60+ hand-written entries). |
| `db/schema.sql` | `audits` (also the queue), `pages`, `scores`, `findings`. |
| `bench/` | Fixture site with planted problems, and the benchmark that counts how many are caught. |
| `deploy/` | Cloud Run setup steps for project `the-auditor-518100`. |

### What it checks

* **Accessibility**: axe-core 4.14 with WCAG 2.2 AA tags, on every page crawled.
* **Performance**: Lighthouse 13 on the home page (LCP, CLS, TBT as the lab stand-in for INP,
  render-blocking files, heavy images, unused JS and CSS, caching, compression).
* **Security** (passive only): HTTPS and certificate, HSTS, CSP, framing, nosniff, referrer
  policy, server version headers, cookie flags, mixed content, exposed `/.git` and `/.env`,
  and known-vulnerable versions of jQuery, jQuery UI, Bootstrap, AngularJS, Lodash, Moment,
  Handlebars and DOMPurify (read from the page itself, matched against named CVEs).
* **SEO and best practice**: titles (missing, length, duplicates), meta description, viewport,
  canonical, noindex, h1, robots.txt, sitemap, broken links (up to 40), console errors.

### Scoring

Each category starts at 100 and loses 20 / 10 / 3 points per distinct critical / serious /
minor problem. Performance uses Lighthouse's own score. Overall is the average; A ≥ 90,
B ≥ 80, C ≥ 70, D ≥ 60, else F.

## Safety

The auditor fetches URLs that strangers type, from inside a cloud account, so it is built so
it can't be used to reach private networks:

* **Resolve, then check, then connect.** A guard proxy inside the worker
  (`packages/core/src/net/guard-proxy.ts`) handles *every* connection: all Chromium tabs
  (Lighthouse's included), redirects, subresources, WebSockets, and the worker's own fetches.
  It refuses private, loopback, link-local (incl. the `169.254.169.254` metadata server),
  CGNAT, reserved and IPv6 private/embedded-IPv4 addresses, internal names like
  `metadata.google.internal`, and ports other than 80/443. It then connects to the IP it
  checked, so DNS rebinding can't swap the answer.
* Chromium is started with `--proxy-bypass-list=<-loopback>` so even loopback goes through
  the guard, and WebRTC is limited to proxied traffic.
* Rate limits (3 audits per visitor per hour, 50 a day site-wide, 3 running at once) are
  checked in one locked transaction. Visitors are identified by a salted hash, never a raw IP.
* Respects robots.txt and identifies itself: `… TheAuditor/0.1 (+https://github.com/bfailach/the-auditor)`.

## Results so far

**Benchmark** (`npm run bench`, fixture site in `bench/site` with 30 planted problems):

| | |
|---|---|
| Planted problems caught | **30 of 30** |
| Requests to internal addresses blocked mid-audit (metadata-server image, redirect to 10.0.0.1) | **2 of 2** |
| Internal URLs refused up front (127.0.0.1, ::1, 10.0.0.1, 169.254.169.254, metadata.google.internal, 2130706433) | **6 of 6** |

Known limit: axe-core counts a placeholder as a field's name, so a field labelled *only* by
its placeholder isn't reported yet.

**Memory per audit** (worker + all Chromium processes, proportional set size, sampled every
250 ms; run in a development container whose network blocks many third-party hosts, so
real sites may load more):

| Site | Pages | Time | Peak memory | Peak stage |
|---|---|---|---|---|
| nodejs.org | 10 | 24 s | 1.2 to 1.4 GB | crawl (axe) / Lighthouse |
| pub.dev | 11 | 24 s | 1.34 GB | Lighthouse |
| rubygems.org | 11 | 33 s | 0.87 GB | Lighthouse |
| benchmark fixture | 4 | 6 s | 0.78 GB | Lighthouse |

So the 2 GiB Cloud Run job size in the hosting plan holds, with about 0.6 GB to spare.
About 0.3 GB of that is Node plus Lighthouse's code before any page opens.

## Running it locally

```bash
npm install
npx playwright install chromium        # once
cp .env.example .env                    # set DATABASE_URL (any Postgres 14+)
npm run db:migrate
npm run dev                             # http://localhost:3000, AUDIT_LAUNCHER=local spawns the worker

npm test                                # unit + guard proxy tests
npm run bench                           # fixture benchmark, writes bench/results/latest.json
npm run audit -- --url https://example.com   # one audit, no database, JSON to stdout
```

Behind a corporate proxy, set `AUDITOR_UPSTREAM_PROXY` (development only; it weakens the
DNS-rebinding protection because the upstream proxy resolves names again).

## Next steps

* Deploy (needs the one-time Google Cloud steps in `deploy/README.md`) and check
  `peak_memory_mb` on real Cloud Run executions.
* Lighthouse scores vary a few points run to run; the compare page should ignore
  performance findings that flip on small changes.
* More hand-written fixes, a placeholder-only label check, PDF export, and a "my sites" list.
