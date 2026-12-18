import pg from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __auditorPool: pg.Pool | undefined;
}

/** One small pool per server instance (Cloud Run max 2 instances keeps Neon connections low). */
export function db(): pg.Pool {
  if (!globalThis.__auditorPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalThis.__auditorPool = new pg.Pool({ connectionString: url, max: 4, idleTimeoutMillis: 10_000 });
  }
  return globalThis.__auditorPool;
}
