<p align="center">
  <img src="docs/images/banner.svg" alt="The auditor: paste a URL, get one scored report on accessibility, performance, security and SEO" width="100%">
</p>

<p align="center">
  <strong>Paste a URL. Get one scored report.</strong><br>
  Accessibility, performance, security and SEO, checked in a real browser, with a plain-language explanation and a code fix for every problem.
</p>

<p align="center">
  <a href="https://auditor-web-520930338841.us-central1.run.app"><img alt="Live on Cloud Run" src="https://img.shields.io/badge/live-Cloud%20Run-ffe14d?style=flat-square&labelColor=0b0b0d"></a>
  <a href="https://github.com/bfailach/the-auditor/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/bfailach/the-auditor/ci.yml?branch=main&style=flat-square&label=CI&labelColor=0b0b0d"></a>
  <a href="LICENSE"><img alt="Licence: MIT" src="https://img.shields.io/badge/licence-MIT-ff9c9c?style=flat-square&labelColor=0b0b0d"></a>
  <a href="#results"><img alt="Benchmark: 30 of 30 planted problems caught" src="https://img.shields.io/badge/benchmark-30%2F30-5be38a?style=flat-square&labelColor=0b0b0d"></a>
  <img alt="Node 22" src="https://img.shields.io/badge/Node-22-6ff0f0?style=flat-square&labelColor=0b0b0d&logo=nodedotjs&logoColor=white">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-ededed?style=flat-square&labelColor=0b0b0d&logo=nextdotjs&logoColor=white">
  <img alt="Postgres on Neon" src="https://img.shields.io/badge/Postgres-Neon-b48cff?style=flat-square&labelColor=0b0b0d&logo=postgresql&logoColor=white">
</p>

<p align="center">
  <a href="https://auditor-web-520930338841.us-central1.run.app"><strong>Run an audit</strong></a> ·
  <a href="#what-it-checks">What it checks</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#safety">Safety</a> ·
  <a href="#running-it-locally">Run it locally</a>
</p>

<p align="center">
  <img src="docs/images/auditor-demo.gif" alt="An audit from start to finish: the home page's engine window shows the pixel portrait in a slowly moving tunnel, the URL is pasted, the live log ticks through security, accessibility, SEO and performance, and the report opens with a grade, the portrait pulling a face at it, four scores, the PDF and Markdown downloads and the first problem's fix" width="100%">
</p>

## About

The auditor is a website checker for people who aren't specialists. You paste an address, and a real headless browser opens your home page and up to 10 pages it links to. About a minute later you get one report: an overall grade, a score for each of the four areas, and every problem found, worst first.

Each problem says what's wrong, why it matters, who it affects and where it was seen, with a before/after code fix from a hand-written library of 60+ entries. The site, the reports and both downloads come in English and in [Spanish](https://auditor-web-520930338841.us-central1.run.app/es). Every report has its own share link, and a re-audit shows what got fixed, what's new and how each score moved. An automated report is a starting point: it doesn't replace a manual accessibility review or a security test.

The auditor has a face: a pixel portrait that watches from the engine window on the home page, blinks, and pulls a face at each report's grade, delighted at an A and furious at an F. It's also the tab icon. The pages use the full width of a desktop window and keep every window, column and chart label on a phone.

<p align="center">
  <img src="docs/images/screens.png" alt="Three screens: a report in Spanish with the EN / ES switch in the header, the same report on a phone, and the first page of its PDF download with the scores, a summary and the problems in order" width="100%">
</p>

## What it checks

<p align="center">
  <img src="docs/images/checks.svg" alt="What it checks: accessibility with axe-core, performance with Lighthouse, passive security checks, and SEO and best practice" width="100%">
</p>

<details>
<summary><strong>Check details</strong></summary>

- **Accessibility**: axe-core 4.14 with WCAG 2.2 AA tags, on every page crawled.
- **Performance**: Lighthouse 13 on the home page, as a mid-range phone: LCP, CLS, TBT (the lab stand-in for INP), render-blocking files, heavy images, unused JS and CSS, caching and compression.
- **Security**, passive only: HTTPS and certificate, HSTS, CSP, framing, nosniff, referrer policy, server version headers, cookie flags, mixed content, exposed `/.git` and `/.env`, and known-vulnerable versions of jQuery, jQuery UI, Bootstrap, AngularJS, Lodash, Moment, Handlebars and DOMPurify, read from the page itself and matched against named CVEs. This is a version match: it doesn't test whether the flaw can be exploited on that site.
- **SEO and best practice**: titles (missing, length, duplicates), meta description, viewport, canonical, noindex, h1, robots.txt, sitemap, broken links (up to 40) and console errors.

</details>

<details>
<summary><strong>How it scores</strong></summary>

| | |
| --- | --- |
| Each category | Starts at 100 and loses 20 / 10 / 3 points per distinct critical / serious / minor problem |
| Performance | Lighthouse's own score |
| Overall | The average of the categories that were measured |
| Not measured | If Lighthouse or axe can't finish, that category has no score and is left out of the average |
| Grade | A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, else F |

The same rules are on the site's [How it scores](https://auditor-web-520930338841.us-central1.run.app/how) page.

</details>

## Quick start

1. Open [the auditor](https://auditor-web-520930338841.us-central1.run.app) and paste the address of a public site. **ES** in the header switches to Spanish, and **EN** switches back.
2. Press **Run audit** and watch the live log. You can close the tab: the report keeps its own link.
3. Open any problem to see what's wrong, who it affects and the fix, then **Copy fix**.
4. Filter by **Critical**, **Serious** or **Minor** to work through the worst first.
5. **Download PDF** to share the report, or **Download Markdown** to paste it into an issue tracker or a coding tool. Both hold the scores, a plain-language summary and every problem with its fix.
6. Fix things, then **Re-audit now** and open **Compare with last audit** to see what moved.

Each visitor gets 3 audits an hour.

## How it works

<p align="center">
  <img src="docs/images/pipeline.svg" alt="How it runs: a Next.js app on a Cloud Run service starts one Cloud Run job execution per audit; the worker writes progress and results to Neon Postgres and reaches the web only through a guard proxy" width="100%">
</p>

The web app and the audit are two separate Cloud Run workloads:

- **The web app** (`auditor-web`, a Cloud Run service that scales to zero) takes the URL, checks the rate limits, writes the audit to Postgres as `queued` and starts **one execution of a Cloud Run job** for it. The page then polls `/api/audits/:id` every 2 seconds for the stage, the log and the problems found so far.
- **The audit worker** (`audit-worker`, the Cloud Run job, 2 vCPU and 2 GiB) opens the site in Playwright and headless Chromium, crawls the home page plus up to 10 linked pages, runs every check, scores the result and writes it back.
- **Neon Postgres** holds the audits (which double as the queue), pages, scores and findings, so reports and comparisons are just database reads.

An audit peaks at about **0.8 to 1.4 GB** of memory, worker and all Chromium processes together, so the 2 GiB job has room to spare.

## Safety

The auditor fetches addresses that strangers type, from inside a cloud account. These controls keep an audit away from private networks and from the cloud it runs in, and stop one site from using up the worker.

- **Resolve, then check, then connect.** A guard proxy inside the worker ([`guard-proxy.ts`](packages/core/src/net/guard-proxy.ts)) handles *every* connection: all Chromium tabs (Lighthouse's included), redirects, subresources, WebSockets and the worker's own fetches. It refuses private, loopback, link-local, CGNAT, reserved and IPv6 addresses outside the public range, and only allows ports 80 and 443. It then connects to the IP it checked, so DNS rebinding can't swap the answer.
- **The metadata server is off limits.** `169.254.169.254` and names like `metadata.google.internal` are refused, on every redirect too, and the job's service account can only write logs and read the database secret.
- **Loopback goes through the guard too.** Chromium starts with `--proxy-bypass-list=<-loopback>`, and WebRTC is limited to proxied traffic.
- **Limits on each audit**: 8 minutes in total, 300 MB downloaded, 256 connections at once and a time limit on every script that runs in the page. Downloads are refused, pop-ups are closed and redirects to another site aren't audited.
- **Chromium's sandbox.** The worker runs as a non-root user and starts Chromium with its sandbox. Where the kernel doesn't allow it, the default (`AUDITOR_CHROMIUM_SANDBOX=auto`) logs a warning and continues without it; `require` refuses to audit.
- **Reports aren't listed.** Anyone with a report's link can open it, and search engines are told not to index it. History and comparisons only include audits by the same visitor.
- **Downloads are queued.** Drawing a PDF is the heaviest thing the web app does, so it draws one at a time, keeps the latest 12 and answers 503 when more than six wait.
- **Results from the page are checked too.** axe-core and the page reader run inside the audited page, which could tamper with them, so their results are checked and cut to size before they are saved.
- **Rate limits**: 3 audits per visitor per hour, 50 a day site-wide and 3 running at once, checked in one locked transaction. Visitors are known by a salted hash, never a raw IP.
- **Polite**: passive checks only, no attack traffic. It respects robots.txt and says who it is: `… TheAuditor/0.1 (+https://github.com/bfailach/the-auditor)`.

## Results

<p align="center">
  <img src="docs/images/results.svg" alt="Results: the benchmark caught 30 of 30 planted problems, blocked 2 of 2 internal requests mid-audit and refused 6 of 6 internal URLs; audits peak at 0.78 to 1.4 GB of the 2 GiB job" width="100%">
</p>

<details>
<summary><strong>Results as tables</strong></summary>

**Benchmark** (`npm run bench`, against the fixture site in `bench/site`, which CI also runs):

| | |
| --- | --- |
| Planted problems caught | **30 of 30** |
| Requests to internal addresses blocked mid-audit (a metadata-server image, a redirect to 10.0.0.1) | **2 of 2** |
| Internal URLs refused up front (127.0.0.1, ::1, 10.0.0.1, 169.254.169.254, metadata.google.internal, 2130706433) | **6 of 6** |

**Peak memory per audit** (worker plus all Chromium processes, proportional set size, sampled every 250 ms):

| Site | Pages | Time | Peak memory | Peak stage |
| --- | --- | --- | --- | --- |
| nodejs.org | 10 | 24 s | 1.2 to 1.4 GB | crawl (axe) / Lighthouse |
| pub.dev | 11 | 24 s | 1.34 GB | Lighthouse |
| rubygems.org | 11 | 33 s | 0.87 GB | Lighthouse |
| benchmark fixture | 4 | 6 s | 0.78 GB | Lighthouse |

About 0.3 GB of that is Node and Lighthouse's code before any page opens. These were measured in a development container; on Cloud Run each audit records its own `peak_memory_mb`, read from the container's cgroup.

Known limit: axe-core counts a placeholder as a field's name, so a field labelled *only* by its placeholder isn't reported yet.

</details>

## Running it locally

You need Node 22.19 or later and any Postgres 14+.

```sh
npm install
npx playwright install chromium         # once
cp .env.example .env                     # set DATABASE_URL
npm run db:migrate
npm run dev                              # http://localhost:3000
```

With `AUDIT_LAUNCHER=local` (the default in `.env.example`) the web app spawns the worker on your machine instead of starting a Cloud Run job. You can also run one audit with no database at all:

```sh
npm run audit -- --url https://example.com   # JSON to stdout
```

Behind a corporate proxy, set `AUDITOR_UPSTREAM_PROXY` (development only: it weakens the DNS-rebinding protection, because the upstream proxy resolves names again).

### Tests

```sh
npm test            # unit tests and the guard proxy tests
TEST_DATABASE_URL=postgres://… npm test   # also the queue and report tests; they delete every audit in it, so use a throwaway database
npm run typecheck
npm run bench       # fixture benchmark, writes bench/results/latest.json
npm run test:hostile   # pages built to hang, flood or trick the worker
```

CI runs all of them, plus a production build, on every pull request.

### Deploying

The [Deploy to Cloud Run](.github/workflows/deploy.yml) workflow is started by hand from the Actions tab. It builds both images, pushes them to Artifact Registry and updates the service and the job. The one-time Google Cloud setup (APIs, service accounts, secrets, Workload Identity Federation) is in [deploy/README.md](deploy/README.md).

## Project structure

```text
apps/
├── web/        Next.js 16 app: home, live progress, report, compare, "how it scores",
│               in English and Spanish (/es), with the PDF and Markdown downloads
└── worker/     The audit: src/audit/run.ts crawls and runs every check; src/main.ts is the job entry point
packages/
└── core/       Shared code: URL safety rules and the guard proxy, scoring, comparison,
                and the fix library (src/fixes/library.ts)
db/schema.sql   audits (also the queue), pages, scores, findings
bench/          Fixture site with planted problems, and the benchmark that counts them
deploy/         Cloud Run setup for project the-auditor-518100
docs/           README images, readme_art.py and portrait.mts, which draw them, and engineering-review.md
```

## Next steps

- Lighthouse scores move a few points from run to run, so the compare page should ignore performance findings that flip on small changes.
- A check for fields labelled only by a placeholder.
- More hand-written fixes and a "my sites" list.

## Licence

The auditor is released under the [MIT License](LICENSE). It runs [axe-core](https://github.com/dequelabs/axe-core) (MPL-2.0) and [Lighthouse](https://github.com/GoogleChrome/lighthouse) (Apache-2.0), which keep their own licences.
