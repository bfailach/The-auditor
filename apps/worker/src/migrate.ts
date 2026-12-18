import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makePool } from "./db.ts";

const sql = readFileSync(fileURLToPath(new URL("../../../db/schema.sql", import.meta.url)), "utf8");
const pool = makePool();
await pool.query(sql);
await pool.end();
console.log("schema applied");
