import pg from "pg";
import { storable, type AuditResult, type LogLine } from "@auditor/core";

export function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // One audit at a time per job execution: a tiny pool is plenty and keeps Neon connections low.
  return new pg.Pool({ connectionString: url, max: 2, idleTimeoutMillis: 5_000 });
}

export type Pool = pg.Pool;

export async function claimAudit(pool: Pool, id: string) {
  const r = await pool.query<{ id: string; url: string; status: string }>(
    `update audits set status = 'running', started_at = now(), progress = 1
      where id = $1 and status = 'queued'
      returning id, url, status`,
    [id],
  );
  return r.rows[0] ?? null;
}

export async function appendLog(pool: Pool, id: string, line: LogLine) {
  await pool.query(`update audits set log = log || $2::jsonb where id = $1`, [id, JSON.stringify([{ ...line, text: storable(line.text, 1000) }])]);
}

export async function setProgress(pool: Pool, id: string, progress: number, stage: string, done: number, total: number) {
  await pool.query(
    `update audits set progress = $2, stage = $3,
            pages_done = greatest(pages_done, $4), pages_total = greatest(pages_total, $5)
      where id = $1`,
    [id, progress, stage, done, total],
  );
}

export async function setPartial(pool: Pool, id: string, category: string, problems: number) {
  await pool.query(`update audits set partial = partial || jsonb_build_object($2::text, $3::int) where id = $1`, [id, category, problems]);
}

export async function isCancelled(pool: Pool, id: string) {
  const r = await pool.query(`select status from audits where id = $1`, [id]);
  return r.rows[0]?.status === "cancelled";
}

export async function saveResult(pool: Pool, id: string, res: AuditResult) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    // The visitor may have cancelled, or the sweep given up, while the last step ran.
    const current = await client.query<{ status: string }>(`select status from audits where id = $1 for update`, [id]);
    if (current.rows[0]?.status !== "running") {
      await client.query("rollback");
      return false;
    }
    await client.query(`delete from pages where audit_id = $1`, [id]);
    await client.query(`delete from scores where audit_id = $1`, [id]);
    await client.query(`delete from findings where audit_id = $1`, [id]);
    for (const [i, p] of res.pages.entries()) {
      await client.query(
        `insert into pages (audit_id, position, url, path, status_code, load_ms, problems, error)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, i, p.url, p.path, p.statusCode, p.loadMs, p.problems, p.error ?? null],
      );
    }
    for (const [category, score] of Object.entries(res.scores)) {
      if (score == null) continue; // not measured: the report shows a dash
      await client.query(`insert into scores (audit_id, category, score) values ($1, $2, $3)`, [id, category, score]);
    }
    for (const [i, f] of res.findings.entries()) {
      await client.query(
        `insert into findings (audit_id, position, category, rule_id, severity, title, pages, count, evidence, reference, help_url)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [id, i, f.category, f.ruleId, f.severity, f.title, f.pages, f.count, JSON.stringify(f.evidence), f.reference ?? null, f.helpUrl ?? null],
      );
    }
    await client.query(
      `update audits set status = 'done', finished_at = now(), progress = 100, stage = 'done',
              final_url = $2, overall_score = $3, grade = $4, metrics = $5, duration_ms = $6,
              peak_memory_mb = $7, memory = $8, pages_done = $9, pages_total = $9
        where id = $1`,
      [id, res.finalUrl, res.overall, res.grade, JSON.stringify(res.metrics), res.durationMs, res.peakMemoryMb, JSON.stringify(res.memory), res.pages.length],
    );
    await client.query("commit");
    return true;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

export async function markFailed(pool: Pool, id: string, reason: string) {
  await pool.query(
    `update audits set status = 'failed', finished_at = now(), error = $2
      where id = $1 and status in ('queued', 'running')`,
    [id, storable(reason, 500)],
  );
}
