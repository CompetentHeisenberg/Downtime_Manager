import { readFile } from "node:fs/promises";
import { pool, schema } from "./db.js";

if (!process.env.DATABASE_URL) throw new Error("Вкажіть DATABASE_URL у .env");
const importPublic = process.argv.includes("--import-public");
const client = await pool.connect();
try {
  const sql = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  await client.query("SET LOCAL lock_timeout = '5s'");
  if (importPublic) {
    if (schema === "public")
      throw new Error("Для імпорту потрібна нова DB_SCHEMA");
    await client.query(`CREATE SCHEMA "${schema}"`);
  } else if (schema !== "public") {
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  }
  const {
    rows: [current],
  } = await client.query("SELECT current_schema() AS name");
  if (current.name !== schema)
    throw new Error("Перевірте DB_SCHEMA та параметри DATABASE_URL");
  await client.query(sql);
  if (importPublic) {
    const legacy = await readFile(
      new URL("../import-public.sql", import.meta.url),
      "utf8",
    );
    await client.query(legacy);
    for (const table of [
      "production_lines",
      "equipment",
      "downtime_reasons",
      "users",
      "downtimes",
    ]) {
      const {
        rows: [check],
      } = await client.query(`
        SELECT count(*) FILTER (
          WHERE a.id IS NULL OR b.id IS NULL OR NOT (to_jsonb(b) @> to_jsonb(a))
        ) AS mismatches
        FROM public.${table} a FULL JOIN ${table} b USING (id)`);
      if (check.mismatches !== "0") throw new Error("Розбіжність у " + table);
      await client.query(`SELECT setval(pg_get_serial_sequence('${table}', 'id'),
        COALESCE(max(id), 1), max(id) IS NOT NULL) FROM ${table}`);
    }
  }
  await client.query("COMMIT");
  console.log("Схему PostgreSQL оновлено");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
