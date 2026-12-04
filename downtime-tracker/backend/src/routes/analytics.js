import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { analyticsService } from "../services/analyticsService.js";

const router = Router();
router.use(authenticate);

const schema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

router.get("/", async (req, res) => {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Невірні параметри" });
  res.json(await analyticsService.getReport(parsed.data));
});

export default router;
