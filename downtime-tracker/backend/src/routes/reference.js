import { Router } from "express";
import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res) => {
  const [lines, equipment, reasons] = await Promise.all([
    query(
      "SELECT id, name FROM production_lines WHERE is_active ORDER BY name",
    ),
    query(
      "SELECT id, name, line_id FROM equipment WHERE is_active ORDER BY name",
    ),
    query(
      "SELECT id, name FROM downtime_reasons WHERE is_active ORDER BY name",
    ),
  ]);
  res.json({
    lines: lines.rows,
    equipment: equipment.rows.map((e) => ({
      id: e.id,
      name: e.name,
      lineId: e.line_id,
    })),
    reasons: reasons.rows,
  });
});

export default router;
