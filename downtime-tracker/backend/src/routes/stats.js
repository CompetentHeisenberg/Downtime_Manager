import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { statsService } from "../services/statsService.js";

const router = Router();
router.use(authenticate);

const id = z.coerce.number().int().positive();

const statsSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  lineId: id.optional(),
  equipmentId: id.optional(),
  reasonId: id.optional(),
});

router.get("/", async (req, res) => {
  const parsed = statsSchema.safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Невірні параметри" });
  res.json(await statsService.getStats(parsed.data));
});

export default router;
