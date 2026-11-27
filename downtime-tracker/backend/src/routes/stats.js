import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);

const id = z.coerce.number().int().positive();

const statsSchema = z.object({
  from: z.coerce.date().optional(), // включно, за часом ЗАВЕРШЕННЯ
  to: z.coerce.date().optional(), // НЕ включно
  lineId: id.optional(),
  equipmentId: id.optional(),
  reasonId: id.optional(),
});

const DUR = "EXTRACT(EPOCH FROM duration)";

function buildWhere(f, { finished }) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };

  if (f.lineId) add("line_id = ?", f.lineId);
  if (f.equipmentId) add("equipment_id = ?", f.equipmentId);
  if (f.reasonId) add("reason_id = ?", f.reasonId);

  if (finished) {
    where.push("NOT is_active");
    if (f.from) add("ended_at >= ?", f.from);
    if (f.to) add("ended_at < ?", f.to);
  } else {
    where.push("is_active");
  }
  return { whereSql: `WHERE ${where.join(" AND ")}`, params };
}

router.get("/", async (req, res) => {
  const parsed = statsSchema.safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Невірні параметри" });
  const f = parsed.data;

  const fin = buildWhere(f, { finished: true });
  const act = buildWhere(f, { finished: false });

  const [summary, byEquipment, byReason, active] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS count,
              COALESCE(SUM(${DUR}), 0)::int AS total_seconds,
              COALESCE(AVG(${DUR}), 0)::int AS avg_seconds
       FROM downtimes_view ${fin.whereSql}`,
      fin.params,
    ),
    query(
      `SELECT equipment_id, equipment_name, line_name,
              COUNT(*)::int AS count, SUM(${DUR})::int AS total_seconds
       FROM downtimes_view ${fin.whereSql}
       GROUP BY equipment_id, equipment_name, line_name
       ORDER BY total_seconds DESC`,
      fin.params,
    ),
    query(
      `SELECT reason_id, reason_name,
              COUNT(*)::int AS count, SUM(${DUR})::int AS total_seconds
       FROM downtimes_view ${fin.whereSql}
       GROUP BY reason_id, reason_name
       ORDER BY total_seconds DESC`,
      fin.params,
    ),
    query(
      `SELECT COUNT(*)::int AS n FROM downtimes_view ${act.whereSql}`,
      act.params,
    ),
  ]);

  const s = summary.rows[0];
  res.json({
    summary: {
      count: s.count,
      totalSeconds: s.total_seconds,
      avgSeconds: s.avg_seconds,
    },
    activeNow: active.rows[0].n,
    byEquipment: byEquipment.rows.map((r) => ({
      equipmentId: r.equipment_id,
      equipmentName: r.equipment_name,
      lineName: r.line_name,
      count: r.count,
      totalSeconds: r.total_seconds,
    })),
    byReason: byReason.rows.map((r) => ({
      reasonId: r.reason_id,
      reasonName: r.reason_name,
      count: r.count,
      totalSeconds: r.total_seconds,
    })),
  });
});

export default router;
