import { readFileSync } from "node:fs";
import type { AuditResult } from "@auditor/core";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { appendLog, claimAudit, markFailed, saveResult } from "../src/db.ts";

// Needs a throwaway Postgres: TEST_DATABASE_URL=postgres://… npm test
const url = process.env.TEST_DATABASE_URL;

const result = (over: Partial<AuditResult> = {}): AuditResult => ({
  url: "https://a.example/", finalUrl: "https://a.example/", pages: [], findings: [],
  scores: { accessibility: 90, performance: null, security: 80, seo: 100 },
  overall: 90, grade: "A", metrics: {}, durationMs: 1, peakMemoryMb: 1, memory: null, blockedRequests: [], ...over,
});

describe.skipIf(!url)("audit rows", () => {
  let pool: pg.Pool;
  const add = (id: string, status = "queued") =>
    pool.query(`insert into audits (id, url, host, visitor_hash, status) values ($1, 'https://a.example/', 'a.example', 'v', $2)`, [id, status]);
  const status = async (id: string) => (await pool.query(`select status from audits where id = $1`, [id])).rows[0].status;

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url });
    const schema = readFileSync(new URL("../../../db/schema.sql", import.meta.url), "utf8");
    await pool.query(schema);
    await pool.query(schema); // the file says it is safe to run twice
  });
  beforeEach(() => pool.query(`truncate audits cascade`));
  afterAll(() => pool.end());

  it("gives one audit to one worker, however many ask", async () => {
    await add("one");
    const got = await Promise.all(Array.from({ length: 8 }, () => claimAudit(pool, "one")));
    expect(got.filter(Boolean)).toHaveLength(1);
  });
  it("saves a result with a category that could not be measured", async () => {
    await add("two", "running");
    expect(await saveResult(pool, "two", result())).toBe(true);
    const { rows } = await pool.query(`select category from scores where audit_id = 'two' order by 1`);
    expect(rows.map((r) => r.category)).toEqual(["accessibility", "security", "seo"]);
  });
  it("stores a log line with characters that Postgres refuses in JSON", async () => {
    await add("five", "running");
    await appendLog(pool, "five", { t: 1, status: "warn", text: "Couldn't check /a\u0000: \ud83d" });
    const { rows } = await pool.query(`select log from audits where id = 'five'`);
    expect(rows[0].log[0].text).toBe("Couldn't check /a: ");
  });
  it("does not bring a cancelled audit back as done", async () => {
    await add("three", "cancelled");
    expect(await saveResult(pool, "three", result())).toBe(false);
    expect(await status("three")).toBe("cancelled");
  });
  it("does not mark a finished audit as failed", async () => {
    await add("four", "done");
    await markFailed(pool, "four", "late error");
    expect(await status("four")).toBe("done");
  });
});
