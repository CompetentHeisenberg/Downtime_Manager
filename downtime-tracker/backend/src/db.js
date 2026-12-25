import pg from "pg";

export const schema = process.env.DB_SCHEMA || "public";
if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema))
  throw new Error("Некоректна назва DB_SCHEMA");

export const pool = new pg.Pool({
  options: `-c search_path=${schema}`,
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  statement_timeout: 15000,
});

export const query = (text, params) => pool.query(text, params);
