import { randomBytes } from "node:crypto";
import { CATEGORIES, type Category, type LogLine, type Scores, type Severity } from "@auditor/core";
import { db } from "./db";
import { config } from "./config";

export interface AuditRow {
  id: string;
  url: string;
  final_url: string | null;
  host: string;
  status: "queued" | "running" | "done" | "failed" | "cancelled";
  created_at: Date;
  started_at: Date | null;
  finished_at: Date | null;
  visitor_hash: string;
  progress: number;
  stage: string | null;
  pages_done: number;
  pages_total: number;
  log: LogLine[];
  partial: Record<string, number>;
  error: string | null;
  overall_score: number | null;
  grade: string | null;
  metrics: { lcpMs?: number; cls?: number; tbtMs?: number; fcpMs?: number; transferBytes?: number } | null;
  duration_ms: number | null;
  peak_memory_mb: number | null;
}

export interface FindingRow {
  id: string;
  category: Category;
  rule_id: string;
  severity: Severity;
  title: string;
  pages: string[];
  count: number;
  evidence: string[];
  reference: string | null;
  help_url: string | null;
}

export interface PageRow {
  position: number;
  url: string;
  path: string;
  status_code: number | null;
  load_ms: number | null;
  problems: number;
  error: string | null;
}

export const newAuditId = () => randomBytes(9).toString("base64url");
export const shortId = (id: string) => `A-${id.slice(0, 6).toUpperCase()}`;

export type CreateResult =
  | { ok: true; id: string }
  | { ok: false; status: number; reason: string };

/**
 * Inserts a queued audit if the limits allow it. A transaction-level advisory lock makes
 * the limit checks and the insert atomic, so two quick clicks can't both slip through.
 */
export async function createAudit(url: URL, visitor: string): Promise<CreateResult> {
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(4242)");
    const { rows } = await client.query<{ mine: string; site: string; running: string }>(
      `select
         count(*) filter (where visitor_hash = $1 and created_at > now() - interval '1 hour') as mine,
         count(*) filter (where created_at > now() - interval '1 day') as site,
         count(*) filter (where status in ('queued', 'running') and created_at > now() - interval '20 minutes') as running
       from audits where created_at > now() - interval '1 day'`,
      [visitor],
    );
    const r = rows[0]!;
    if (Number(r.mine) >= config.perVisitorPerHour) {
      await client.query("rollback");
      return { ok: false, status: 429, reason: `You've run ${config.perVisitorPerHour} audits in the last hour. Try again a little later.` };
    }
    if (Number(r.site) >= config.sitePerDay) {
      await client.query("rollback");
      return { ok: false, status: 429, reason: "The auditor has reached today's limit. Try again tomorrow." };
    }
    if (Number(r.running) >= config.maxRunning) {
      await client.query("rollback");
      return { ok: false, status: 503, reason: "The auditor is busy with other audits. Try again in a minute." };
    }
    const id = newAuditId();
    await client.query(`insert into audits (id, url, host, visitor_hash) values ($1, $2, $3, $4)`, [
      id,
      url.href,
      url.hostname.toLowerCase().replace(/^www\./, ""),
      visitor,
    ]);
    await client.query("commit");
    return { ok: true, id };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function markLaunchFailed(id: string) {
  await db().query(
    `update audits set status = 'failed', finished_at = now(), error = 'The audit could not be started. Try again in a minute.' where id = $1`,
    [id],
  );
}

export async function getAudit(id: string): Promise<AuditRow | null> {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(id)) return null;
  const { rows } = await db().query<AuditRow>(`select * from audits where id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getReport(id: string) {
  const audit = await getAudit(id);
  if (!audit) return null;
  const [scores, findings, pages] = await Promise.all([
    db().query<{ category: Category; score: number }>(`select category, score from scores where audit_id = $1`, [id]),
    db().query<FindingRow>(`select * from findings where audit_id = $1 order by position`, [id]),
    db().query<PageRow>(`select * from pages where audit_id = $1 order by position`, [id]),
  ]);
  const found = Object.fromEntries(scores.rows.map((s) => [s.category, s.score])) as Partial<Record<Category, number>>;
  const scoreMap = Object.fromEntries(CATEGORIES.map((c) => [c, found[c] ?? null])) as Scores;
  return { audit, scores: scoreMap, findings: findings.rows, pages: pages.rows };
}

/**
 * Earlier finished audits of the same site by the same visitor, oldest first. Reports are
 * reachable only through their link, so another visitor's report of the same site must
 * never show up in a comparison.
 */
export async function siteHistory(host: string, visitor: string, upTo: Date) {
  const { rows } = await db().query<{ id: string; created_at: Date; overall_score: number; grade: string; scores: Partial<Record<Category, number>> }>(
    `select a.id, a.created_at, a.overall_score, a.grade,
            coalesce(jsonb_object_agg(s.category, s.score) filter (where s.category is not null), '{}') as scores
       from audits a left join scores s on s.audit_id = a.id
      where a.host = $1 and a.visitor_hash = $2 and a.status = 'done' and a.created_at < $3::timestamptz + interval '1 millisecond'
      group by a.id
      order by a.created_at desc
      limit 12`,
    [host, visitor, upTo],
  );
  return rows.reverse();
}

export async function previousAuditId(host: string, visitor: string, before: Date): Promise<string | null> {
  const { rows } = await db().query<{ id: string }>(
    `select id from audits where host = $1 and visitor_hash = $2 and status = 'done' and created_at < $3 order by created_at desc limit 1`,
    [host, visitor, before],
  );
  return rows[0]?.id ?? null;
}

/** Only the visitor who started an audit can cancel it. False if nothing was cancelled. */
export async function cancelAudit(id: string, visitor: string): Promise<boolean> {
  const r = await db().query(
    `update audits set status = 'cancelled', finished_at = now(), error = 'Cancelled.'
      where id = $1 and visitor_hash = $2 and status in ('queued', 'running')`,
    [id, visitor],
  );
  return (r.rowCount ?? 0) > 0;
}
