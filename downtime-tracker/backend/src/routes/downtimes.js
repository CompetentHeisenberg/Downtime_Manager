import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";

const router = Router();
router.use(authenticate);

const SELECT_VIEW = `
  SELECT id, equipment_id, equipment_name, line_id, line_name,
         reason_id, reason_name, started_at, ended_at, is_active,
         EXTRACT(EPOCH FROM duration)::int AS duration_seconds,
         comment, created_by, closed_by
  FROM downtimes_view`;

const toDto = (r) => ({
  id: r.id,
  equipmentId: r.equipment_id,
  equipmentName: r.equipment_name,
  lineId: r.line_id,
  lineName: r.line_name,
  reasonId: r.reason_id,
  reasonName: r.reason_name,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  isActive: r.is_active,
  durationSeconds: r.duration_seconds,
  comment: r.comment,
  createdBy: r.created_by,
  closedBy: r.closed_by,
});

const id = z.coerce.number().int().positive();

const createSchema = z.object({ equipmentId: id, reasonId: id });

router.post("/", requireRole("line_manager", "admin"), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Невірні дані" });
  const { equipmentId, reasonId } = parsed.data;

  const eq = await query(
    "SELECT id, line_id FROM equipment WHERE id = $1 AND is_active",
    [equipmentId],
  );
  if (!eq.rows[0])
    return res.status(400).json({ error: "Обладнання не знайдено" });

  if (
    req.user.role === "line_manager" &&
    eq.rows[0].line_id !== req.user.lineId
  ) {
    return res
      .status(403)
      .json({ error: "Можна реєструвати простої лише своєї лінії" });
  }

  const reason = await query(
    "SELECT id FROM downtime_reasons WHERE id = $1 AND is_active",
    [reasonId],
  );
  if (!reason.rows[0])
    return res.status(400).json({ error: "Причину не знайдено" });

  let newId;
  try {
    const ins = await query(
      "INSERT INTO downtimes (equipment_id, reason_id, created_by) VALUES ($1, $2, $3) RETURNING id",
      [equipmentId, reasonId, req.user.id],
    );
    newId = ins.rows[0].id;
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "Для цього обладнання вже є активний простій" });
    }
    throw err;
  }

  const { rows } = await query(`${SELECT_VIEW} WHERE id = $1`, [newId]);
  res.status(201).json(toDto(rows[0]));
});

const endSchema = z.object({ comment: z.string().trim().max(1000).optional() });

router.patch("/:id/end", async (req, res) => {
  const idParsed = id.safeParse(req.params.id);
  const bodyParsed = endSchema.safeParse(req.body ?? {});
  if (!idParsed.success || !bodyParsed.success)
    return res.status(400).json({ error: "Невірні дані" });

  const downtimeId = idParsed.data;
  const found = await query(
    `SELECT d.id, e.line_id
     FROM downtimes d JOIN equipment e ON e.id = d.equipment_id
     WHERE d.id = $1`,
    [downtimeId],
  );
  if (!found.rows[0])
    return res.status(404).json({ error: "Простій не знайдено" });

  if (
    req.user.role === "line_manager" &&
    found.rows[0].line_id !== req.user.lineId
  ) {
    return res
      .status(403)
      .json({ error: "Можна завершувати простої лише своєї лінії" });
  }

  const upd = await query(
    `UPDATE downtimes SET ended_at = now(), closed_by = $2, comment = $3
     WHERE id = $1 AND ended_at IS NULL`,
    [downtimeId, req.user.id, bodyParsed.data.comment || null],
  );
  if (upd.rowCount === 0)
    return res.status(409).json({ error: "Простій уже завершено" });

  const { rows } = await query(`${SELECT_VIEW} WHERE id = $1`, [downtimeId]);
  res.json(toDto(rows[0]));
});

const listSchema = z.object({
  equipmentId: id.optional(),
  reasonId: id.optional(),
  lineId: id.optional(),
  status: z.enum(["active", "finished"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get("/", async (req, res) => {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Невірні параметри фільтрів" });
  const f = parsed.data;

  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };

  if (f.equipmentId) add("equipment_id = ?", f.equipmentId);
  if (f.reasonId) add("reason_id = ?", f.reasonId);
  if (f.lineId) add("line_id = ?", f.lineId);
  if (f.status === "active") where.push("is_active");
  if (f.status === "finished") where.push("NOT is_active");
  if (f.from) add("started_at >= ?", f.from);
  if (f.to) add("started_at < ?", f.to);

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = await query(
    `SELECT COUNT(*)::int AS n FROM downtimes_view ${whereSql}`,
    params,
  );

  const offset = (f.page - 1) * f.limit;
  const { rows } = await query(
    `${SELECT_VIEW} ${whereSql}
     ORDER BY started_at DESC, id DESC
     LIMIT ${f.limit} OFFSET ${offset}`,
    params,
  );

  res.json({
    items: rows.map(toDto),
    total: total.rows[0].n,
    page: f.page,
    limit: f.limit,
  });
});

export default router;
