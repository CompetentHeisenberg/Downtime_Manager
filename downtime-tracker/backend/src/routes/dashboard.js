import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { getDashboard } from "../services/dashboardService.js";
import { id, filterError } from "./filters.js";

const router = Router();
const schema = z
  .object({
    days: z.enum(["7", "30", "90"]).default("90").transform(Number),
    equipmentId: id.optional(),
  })
  .strict();

router.get("/", authenticate, async (req, res) => {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(filterError(parsed));
  res.json(await getDashboard(parsed.data));
});
export default router;
