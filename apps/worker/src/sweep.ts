/** Marks audits stuck in queued or running for over 20 minutes as failed (a job crashed or never started). */
import { makePool } from "./db.ts";

const pool = makePool();
const r = await pool.query(
  `update audits set status = 'failed', finished_at = now(),
          error = 'The audit took too long and was stopped. Try again.'
    where status in ('queued', 'running') and created_at < now() - interval '20 minutes'
    returning id`,
);
await pool.end();
console.log(`marked ${r.rowCount} stuck audit(s) as failed`);
