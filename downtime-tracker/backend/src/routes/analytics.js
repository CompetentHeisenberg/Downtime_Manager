import { Router } from "express";
import { filterSchema, filterError } from "./filters.js";
import { authenticate } from "../middleware/auth.js";
import { z } from "zod";
import { analyticsService, profiles } from "../services/analyticsService.js";

const router = Router();
router.use(authenticate);

const schema = filterSchema({
  sensitivity: z.enum(Object.keys(profiles)).optional(),
});

router.get("/", async (req, res) => {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(filterError(parsed));
  res.json(await analyticsService.getReport(parsed.data));
});

export default router;
