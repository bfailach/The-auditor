/**
 * Entry point of the audit worker.
 *
 *   node --import tsx src/main.ts <auditId>        run a queued audit and save it (Cloud Run job)
 *   node --import tsx src/main.ts --url <url>      run once without a database and print JSON
 *
 * On Cloud Run the job is started once per audit with the audit id as its argument.
 */
import { writeFileSync } from "node:fs";
import { AuditRefused, runAudit, type RunOptions } from "./audit/run.ts";
import { appendLog, claimAudit, isCancelled, makePool, markFailed, saveResult, setPartial, setProgress } from "./db.ts";

const allowPrivate = process.env.AUDITOR_UNSAFE_ALLOW_PRIVATE === "1";
if (allowPrivate) console.warn("WARNING: AUDITOR_UNSAFE_ALLOW_PRIVATE=1, private addresses can be audited. Development only.");
const base: RunOptions = {
  allowPrivate,
  upstreamProxy: process.env.AUDITOR_UPSTREAM_PROXY || undefined,
  maxPages: Number(process.env.MAX_PAGES ?? 11),
  skipLighthouse: process.env.SKIP_LIGHTHOUSE === "1",
};

async function runFromCli(url: string, out?: string) {
  const res = await runAudit(url, {
    ...base,
    onLog: (l) => console.error(`[${(l.t / 1000).toFixed(1).padStart(5)}s] ${l.status.toUpperCase().padEnd(4)} ${l.text}`),
  });
  const json = JSON.stringify(res, null, 2);
  if (out) writeFileSync(out, json);
  else console.log(json);
  console.error(
    `\nscore ${res.overall} (${res.grade}) · ${res.findings.length} problems · ${res.pages.length} pages · ${(res.durationMs / 1000).toFixed(1)} s · peak memory ${res.memory?.peakTreeRssMb} MB (process tree PSS)` +
      (res.memory?.cgroupPeakMb != null ? `, container cgroup peak ${res.memory.cgroupPeakMb} MB (whole container since it started)` : ""),
  );
}

async function runFromDb(id: string) {
  const pool = makePool();
  try {
    const row = await claimAudit(pool, id);
    if (!row) {
      console.error(`audit ${id} is not queued; nothing to do`);
      return;
    }
    // Progress writes are fire-and-forget in order, so a slow database never slows the audit.
    let chain = Promise.resolve();
    const queue = (fn: () => Promise<unknown>) => {
      chain = chain.then(fn).then(() => {}, (e) => console.error("progress write failed", e));
    };
    try {
      const res = await runAudit(row.url, {
        ...base,
        onLog: (l) => queue(() => appendLog(pool, id, l)),
        onProgress: (p, stage, done, total) => queue(() => setProgress(pool, id, p, stage, done, total)),
        onPartial: ({ category, problems }) => queue(() => setPartial(pool, id, category, problems)),
        isCancelled: () => isCancelled(pool, id),
      });
      await chain;
      if (!(await saveResult(pool, id, res))) {
        console.error(`audit ${id} was cancelled or stopped before it could be saved`);
        return;
      }
      console.log(JSON.stringify({ id, overall: res.overall, findings: res.findings.length, durationMs: res.durationMs, memory: res.memory }));
    } catch (e: any) {
      await chain;
      const reason = e instanceof AuditRefused ? e.message : "The audit stopped because of an internal error. Try again in a few minutes.";
      console.error(e);
      await appendLog(pool, id, { t: 0, status: "fail", text: reason });
      await markFailed(pool, id, reason);
      process.exitCode = e instanceof AuditRefused ? 0 : 1;
    }
  } finally {
    await pool.end();
  }
}

const args = process.argv.slice(2);
if (args[0] === "--url" && args[1]) {
  const outIdx = args.indexOf("--out");
  await runFromCli(args[1], outIdx > 0 ? args[outIdx + 1] : undefined);
} else if (args[0]) {
  await runFromDb(args[0]);
} else {
  console.error("usage: main.ts <auditId> | --url <url> [--out file.json]");
  process.exitCode = 2;
}
