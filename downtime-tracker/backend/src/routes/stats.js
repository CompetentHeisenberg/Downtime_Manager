import { Router } from "express";
import { filterSchema, filterError } from "./filters.js";
import { authenticate } from "../middleware/auth.js";
import { statsService } from "../services/statsService.js";

const router = Router();
router.use(authenticate);

const statsSchema = filterSchema();

router.get("/", async (req, res) => {
  const parsed = statsSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(filterError(parsed));
  res.json(await statsService.getStats(parsed.data));
});

export default router;
