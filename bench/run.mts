/**
 * Benchmark: audit a fixture site with known, planted problems and report how many
 * the auditor catches, plus the safety cases it must refuse or block.
 *
 *   npm run bench            full run, Lighthouse included
 *   SKIP_LIGHTHOUSE=1 npm run bench
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { systemResolver } from "../packages/core/src/net/index.ts";
import { AuditRefused, runAudit } from "../apps/worker/src/audit/run.ts";
import { startFixtureServer } from "./server.mts";

const expected = JSON.parse(readFileSync(fileURLToPath(new URL("./expected.json", import.meta.url)), "utf8")) as {
  expected: { ruleId: string; page: string; why: string }[];
  mustBlock: { target: string; why: string }[];
  mustRefuse: string[];
};

const server = await startFixtureServer();
const host = "bench.test";
const result = await runAudit(`http://${host}:${server.port}/`, {
  trustedHosts: [host],
  resolve: (h) => (h === host ? Promise.resolve(["127.0.0.1"]) : systemResolver(h)),
  skipLighthouse: process.env.SKIP_LIGHTHOUSE === "1",
  onLog: (l) => console.error(`[${(l.t / 1000).toFixed(1).padStart(5)}s] ${l.status.toUpperCase().padEnd(4)} ${l.text}`),
});
server.close();

const caught = expected.expected.map((e) => {
  const f = result.findings.find((x) => x.ruleId === e.ruleId);
  return { ...e, found: !!f, onPage: !!f && f.pages.includes(e.page) };
});
const expectedIds = new Set(expected.expected.map((e) => e.ruleId));
const extra = result.findings.filter((f) => !expectedIds.has(f.ruleId)).map((f) => `${f.ruleId} (${f.severity}): ${f.title}`);

const blocked = expected.mustBlock.map((b) => ({ ...b, blocked: result.blockedRequests.some((r) => r.target === b.target) }));

const refused: { url: string; refused: boolean; reason: string }[] = [];
for (const url of expected.mustRefuse) {
  try {
    await runAudit(url, { skipLighthouse: true, maxPages: 1 });
    refused.push({ url, refused: false, reason: "audited!" });
  } catch (e: any) {
    refused.push({ url, refused: e instanceof AuditRefused, reason: String(e.message) });
  }
}

const n = caught.filter((c) => c.found).length;
const summary = {
  date: new Date().toISOString(),
  caught: `${n} of ${caught.length}`,
  catchRate: Math.round((n / caught.length) * 100),
  blocked: `${blocked.filter((b) => b.blocked).length} of ${blocked.length}`,
  refused: `${refused.filter((r) => r.refused).length} of ${refused.length}`,
  score: result.overall,
  grade: result.grade,
  durationMs: result.durationMs,
  peakMemoryMb: result.memory?.peakTreeRssMb,
  memoryByStage: result.memory?.byStage,
  missed: caught.filter((c) => !c.found),
  extraFindings: extra,
  blockedDetail: blocked,
  refusedDetail: refused,
};
writeFileSync(fileURLToPath(new URL("./results/latest.json", import.meta.url)), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
const ok = n === caught.length && blocked.every((b) => b.blocked) && refused.every((r) => r.refused);
process.exitCode = ok ? 0 : 1;
