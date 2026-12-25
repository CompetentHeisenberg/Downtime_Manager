import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const password = process.env.DEMO_PASSWORD;
if (
  !process.env.DATABASE_URL ||
  !password ||
  password.length < 8 ||
  Buffer.byteLength(password) > 72
)
  throw new Error(
    "Для демо вкажіть DATABASE_URL і DEMO_PASSWORD (від 8 символів до 72 байтів)",
  );
if (process.env.NODE_ENV === "production")
  throw new Error(
    "Демонстраційні користувачі доступні лише для локального запуску",
  );

const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query(`
    INSERT INTO production_lines (name) VALUES ('Лінія 1'), ('Лінія 2') ON CONFLICT DO NOTHING;
    INSERT INTO equipment (line_id, name)
      SELECT id, CASE name WHEN 'Лінія 1' THEN 'Конвеєр А' ELSE 'Прес' END
      FROM production_lines WHERE name IN ('Лінія 1', 'Лінія 2')
      ON CONFLICT DO NOTHING;
    INSERT INTO downtime_reasons (name, is_failure) VALUES
      ('Поломка обладнання', true), ('Планове обслуговування', false),
      ('Брак сировини', false), ('Налаштування / переналагодження', false),
      ('Відсутність електроенергії', false), ('Інше', false)
      ON CONFLICT DO NOTHING;
  `);
  const {
    rows: [line],
  } = await client.query(
    "SELECT id FROM production_lines WHERE name = 'Лінія 1'",
  );
  for (const [name, email, role] of [
    ["Адмін", "admin", "admin"],
    ["Керівник лінії 1", "manager", "line_manager"],
    ["Технічний відділ", "tech", "technician"],
    ["Інженер", "engineer", "engineer"],
  ]) {
    await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, line_id)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING`,
      [
        name,
        email + "@example.com",
        await bcrypt.hash(password, 10),
        role,
        role === "line_manager" ? line.id : null,
      ],
    );
  }
  await client.query("COMMIT");
  console.log("Довідники й демооблікові записи готові");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
