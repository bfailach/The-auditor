/**
 * Housekeeping. Marks audits stuck in queued or running for over 20 minutes as failed (a job
 * crashed or never started) and, only if REPORT_RETENTION_DAYS is set, deletes reports
 * older than that many days.
 */
import { makePool } from "./db.ts";

const pool = makePool();
const r = await pool.query(
  `update audits set status = 'failed', finished_at = now(),
          error = 'The audit took too long and was stopped. Try again.'
    where status in ('queued', 'running') and created_at < now() - interval '20 minutes'
    returning id`,
);
const days = Number(process.env.REPORT_RETENTION_DAYS);
if (process.env.REPORT_RETENTION_DAYS && Number.isInteger(days) && days > 0) {
  const d = await pool.query(`delete from audits where created_at < now() - make_interval(days => $1)`, [days]);
  console.log(`deleted ${d.rowCount} report(s) older than ${days} days`);
}
await pool.end();
console.log(`marked ${r.rowCount} stuck audit(s) as failed`);
