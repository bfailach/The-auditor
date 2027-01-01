# Engineering review

December 2026. Scope: address safety, the guard proxy, the browser, crawling, scoring, reports, the web app, tests and documentation.

## Findings and changes

| # | Severity | Finding | Change |
|---|---|---|---|
| 1 | High | Chromium ran with `--no-sandbox`, although the Dockerfile said its sandbox was on. A page that exploited Chromium would have had the worker's own access | [`browser.ts`](../apps/worker/src/audit/browser.ts) starts it with the sandbox. `AUDITOR_CHROMIUM_SANDBOX` is `auto`, `require` or `off` |
| 2 | High | Nothing limited an audit as a whole: no overall deadline, no byte limit and no time limit on scripts evaluated in the page. One hostile page could hold a job until Cloud Run's 15-minute timeout | 8-minute deadline, 300 MB, 256 connections, 60-second idle limit, and 15, 45 and 120 seconds for page scripts, axe and Lighthouse |
| 3 | High | If Lighthouse or axe failed, its category scored 100 and raised the overall grade | The category has no score, shows as not measured and is left out of the average |
| 4 | Medium | Comparison and history showed other visitors' audits of the same host, with links to their unlisted reports | Limited to the same visitor |
| 5 | Medium | A cancelled audit could be saved as finished | Results are saved only while the audit is running |
| 6 | Medium | A page could send an `x-auditor-blocked` header and forge the worker's own records. Facts read from a page were used without checks | The header is removed. Page facts are checked and cut to size |
| 7 | Medium | IPv6 was checked against a list of private ranges, so unlisted reserved ranges passed. Azure's internal address `168.63.129.16` was allowed | IPv6 is limited to the public range (`2000::/3`). The Azure address is refused |
| 8 | Medium | Redirects to another site were audited as if they were the site. Pop-ups and downloads were accepted | Off-site redirects are skipped, pop-ups closed, downloads refused |
| 9 | Low | The Moment.js entry matched versions outside the advisory's range. Library findings read as confirmed vulnerabilities | Range corrected. The text says it is a version match |
| 10 | Low | A truncated response was passed to the browser as if it were complete | The connection is dropped |
| 11 | Low | Reports had no `noindex`. `POST` accepted any content type. Deleting someone else's audit looked like success | `noindex` header and metadata, 415 and 403 |
| 12 | Low | In development, live progress stopped after the first request. Failed copies and cancellations said nothing | Fixed |
| 13 | Low | Report tables that scroll sideways on a phone couldn't be reached with a keyboard, and the fifth score card fell onto its own row | Fixed |

Reports are still kept forever by default. `REPORT_RETENTION_DAYS` makes the sweep delete old ones.

## Checks run

| Check | Before | After |
|---|---|---|
| `npm test` | 54 of 54 | 86 of 86, with `TEST_DATABASE_URL` set |
| `npm run typecheck`, `npm run build` | Typecheck passes | Both pass |
| `npm run bench` | 29 of 30, with Lighthouse off | 30 of 30 problems, 2 of 2 internal requests blocked, 6 of 6 addresses refused |
| `npm run test:hostile` | Didn't exist | 6 of 6 |
| Full audit through the production web app and local Postgres | Not run | Finished; report, method and not-found pages checked with axe at desktop size, report also at 390 px |

With `AUDITOR_CHROMIUM_SANDBOX=require` and a non-root user, an audit finished with no `--no-sandbox` process. As root, Chromium can't use its sandbox and the worker says so.

## Not verified

- **Cloud Run.** Nothing was deployed. Whether its kernel allows Chromium's sandbox is unknown: see [deploy/README.md](../deploy/README.md#after-the-first-deploy).
- **The Docker images and the changed CI workflow.** There was no Docker daemon or GitHub runner to run them.
- **The memory figures** in the README. They come from earlier measurements; this review only measured the fixture site (about 0.8 GB).

## Remaining limits

- The lab performance score varies between runs. Comparisons still count findings that flip on small changes.
- axe accepts a placeholder as a field's name, so a field labelled only by its placeholder isn't reported.
- Visitors are identified by IP address. People behind one address share a limit, and history.
- `AUDITOR_UPSTREAM_PROXY` weakens the protection against DNS rebinding. It's for development.

## AI tool references

None were found in tracked files: no dependencies, prompts, configuration or text.

## Second review, January 2027

Scope: what was added since the first one: the Spanish site, the PDF and Markdown downloads, the portrait, the tunnel and the wider layout.

| # | Severity | Finding | Change |
|---|---|---|---|
| 1 | High | A whole audit was lost if text from the site couldn't be stored. Evidence is cut at 400 characters, which can split an emoji in two, and Postgres refuses half a character, or a NUL, inside JSON | [`storable`](../packages/core/src/text.ts) cleans evidence, titles, log lines and errors |
| 2 | Medium | Anyone with a report's link could keep the web app busy. A PDF took 2.5 s of processor time for 90 problems with full evidence, on a service with one CPU, and was drawn again for every request | PDFs are drawn one at a time, the latest 12 are kept, and a seventh request in the queue gets a 503 |
| 3 | Medium | axe-core's results come from inside the audited page and were saved as they came. With invented titles of 3,000 characters a PDF took 11 s | Rule names, titles, links and counts are checked and cut to size |
| 4 | Low | A problem seen only on the home page was labelled "site-wide" in the report, but not in its downloads | Both use the same rule. The label is "home page" |
| 5 | Low | Pages that answered with an error, such as 404, counted as checked | They are listed, not counted |
| 6 | Low | The Markdown file is offered for coding tools and holds text copied from the audited site | It says that this text is data, not instructions |
| 7 | Low | `ws`, used by Lighthouse, had two published denial-of-service flaws | Updated to 8.23.4 |

| Check | Result |
|---|---|
| `npm test` with a local Postgres 16 | 124 of 124 |
| `npm run typecheck`, `npm run build` | Both pass |
| `npm run bench` | 30 of 30 problems, 2 of 2 internal requests blocked, 6 of 6 addresses refused |
| `npm run test:hostile` | 7 of 7 |
| Production build: home, method, report, comparison and not-found pages, in English and Spanish, at 1440 and 390 px | No axe violations (WCAG 2.2 A and AA tags), no sideways scrolling |

`npm audit` still names jQuery 1.12.4. It is a development dependency that the benchmark site uses on purpose, so that the auditor has an old version to find.

Not checked: the changes on Cloud Run, and the Spanish text by a second reader.
