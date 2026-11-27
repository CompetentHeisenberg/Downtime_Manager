import bcrypt from "bcryptjs";
import { pool, query } from "./db.js";

const { rows } = await query(
  "SELECT id FROM production_lines ORDER BY id LIMIT 1",
);
const lineId = rows[0]?.id;
if (!lineId)
  throw new Error("Немає жодної виробничої лінії: спершу застосуй schema.sql");

const users = [
  {
    fullName: "Адмін",
    email: "admin@example.com",
    password: "admin123",
    role: "admin",
    lineId: null,
  },
  {
    fullName: "Керівник лінії 1",
    email: "manager@example.com",
    password: "manager123",
    role: "line_manager",
    lineId,
  },
  {
    fullName: "Технічний відділ",
    email: "tech@example.com",
    password: "tech123",
    role: "technician",
    lineId: null,
  },
  {
    fullName: "Інженер",
    email: "engineer@example.com",
    password: "engineer123",
    role: "engineer",
    lineId: null,
  },
];

for (const u of users) {
  const hash = await bcrypt.hash(u.password, 10);
  await query(
    `INSERT INTO users (full_name, email, password_hash, role, line_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING`,
    [u.fullName, u.email, hash, u.role, u.lineId],
  );
}

console.log("Seed готовий");
await pool.end();
