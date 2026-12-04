import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { downtimeService } from "../services/downtimeService.js";

const router = Router();
router.use(authenticate);

const id = z.coerce.number().int().positive();

const createSchema = z.object({ equipmentId: id, reasonId: id });
const endSchema = z.object({ comment: z.string().trim().max(1000).optional() });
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

router.post("/", requireRole("line_manager", "admin"), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Невірні дані" });
  res.status(201).json(await downtimeService.register(req.user, parsed.data));
});

router.patch("/:id/end", async (req, res) => {
  const idParsed = id.safeParse(req.params.id);
  const bodyParsed = endSchema.safeParse(req.body ?? {});
  if (!idParsed.success || !bodyParsed.success)
    return res.status(400).json({ error: "Невірні дані" });
  res.json(
    await downtimeService.end(req.user, idParsed.data, bodyParsed.data.comment),
  );
});

router.get("/", async (req, res) => {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Невірні параметри фільтрів" });
  res.json(await downtimeService.list(parsed.data));
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const idParsed = id.safeParse(req.params.id);
  if (!idParsed.success) return res.status(400).json({ error: "Невірний id" });
  await downtimeService.remove(idParsed.data);
  res.status(204).end();
});

export default router;
