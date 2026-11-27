import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();
router.use(authenticate, requireRole("admin"));

const ROLES = ["line_manager", "technician", "engineer", "admin"];

const SELECT = `
  SELECT u.id, u.full_name, u.email, u.role, u.line_id, l.name AS line_name,
         u.is_active, u.created_at
  FROM users u LEFT JOIN production_lines l ON l.id = u.line_id`;

const toDto = (r) => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  role: r.role,
  lineId: r.line_id,
  lineName: r.line_name,
  isActive: r.is_active,
  createdAt: r.created_at,
});

const idSchema = z.coerce.number().int().positive();
const password = z
  .string()
  .min(8, "Пароль має містити щонайменше 8 символів")
  .max(72);

async function lineExists(lineId) {
  const { rows } = await query("SELECT 1 FROM production_lines WHERE id = $1", [
    lineId,
  ]);
  return rows.length > 0;
}

// ---------- Список ----------
router.get("/", async (req, res) => {
  const { rows } = await query(
    `${SELECT} ORDER BY u.is_active DESC, u.full_name`,
  );
  res.json({ items: rows.map(toDto) });
});

// ---------- Створення ----------
const createSchema = z.object({
  fullName: z.string().trim().min(1, "Вкажіть ім'я").max(100),
  email: z.string().trim().toLowerCase().email("Невірний email"),
  password,
  role: z.enum(ROLES),
  lineId: z.number().int().positive().nullish(),
});

router.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const d = parsed.data;

  const lineId = d.role === "line_manager" ? d.lineId : null;
  if (d.role === "line_manager") {
    if (!lineId)
      return res
        .status(400)
        .json({ error: "Для керівника лінії потрібно вибрати лінію" });
    if (!(await lineExists(lineId)))
      return res.status(400).json({ error: "Лінію не знайдено" });
  }

  try {
    const hash = await bcrypt.hash(d.password, 10);
    const ins = await query(
      `INSERT INTO users (full_name, email, password_hash, role, line_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [d.fullName, d.email, hash, d.role, lineId],
    );
    const { rows } = await query(`${SELECT} WHERE u.id = $1`, [ins.rows[0].id]);
    res.status(201).json(toDto(rows[0]));
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "Користувач з таким email уже існує" });
    }
    throw err;
  }
});

// ---------- Редагування ----------
const updateSchema = z.object({
  fullName: z.string().trim().min(1, "Вкажіть ім'я").max(100).optional(),
  role: z.enum(ROLES).optional(),
  lineId: z.number().int().positive().nullish(),
  isActive: z.boolean().optional(),
  password: password.optional(),
});

router.patch("/:id", async (req, res) => {
  const idParsed = idSchema.safeParse(req.params.id);
  const parsed = updateSchema.safeParse(req.body ?? {});
  if (!idParsed.success) return res.status(400).json({ error: "Невірний id" });
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.issues[0].message });

  const userId = idParsed.data;
  const d = parsed.data;

  const cur = (await query("SELECT * FROM users WHERE id = $1", [userId]))
    .rows[0];
  if (!cur) return res.status(404).json({ error: "Користувача не знайдено" });

  // Захист від випадкового «відрізання гілки, на якій сидиш»
  if (userId === req.user.id) {
    if ((d.role && d.role !== cur.role) || d.isActive === false) {
      return res
        .status(400)
        .json({ error: "Не можна змінити власну роль або деактивувати себе" });
    }
  }

  const role = d.role ?? cur.role;
  let lineId = d.lineId !== undefined ? d.lineId : cur.line_id;
  if (role !== "line_manager") lineId = null;
  if (role === "line_manager") {
    if (!lineId)
      return res
        .status(400)
        .json({ error: "Для керівника лінії потрібно вибрати лінію" });
    if (!(await lineExists(lineId)))
      return res.status(400).json({ error: "Лінію не знайдено" });
  }

  const hash = d.password ? await bcrypt.hash(d.password, 10) : null;

  await query(
    `UPDATE users
     SET full_name = $2, role = $3, line_id = $4, is_active = $5,
         password_hash = COALESCE($6, password_hash)
     WHERE id = $1`,
    [
      userId,
      d.fullName ?? cur.full_name,
      role,
      lineId,
      d.isActive ?? cur.is_active,
      hash,
    ],
  );

  const { rows } = await query(`${SELECT} WHERE u.id = $1`, [userId]);
  res.json(toDto(rows[0]));
});

export default router;
