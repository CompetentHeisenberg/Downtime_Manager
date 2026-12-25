import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { catalogService } from "../services/catalogService.js";

const router = Router();
router.use(authenticate, requireRole("admin"));

const type = z.enum(["lines", "equipment", "reasons"]);
const id = z.coerce.number().int().positive().max(2147483647);
const name = z.string().trim().min(1, "Вкажіть назву").max(100);
const lineId = z.number().int().positive().max(2147483647);

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Вкажіть час у форматі ГГ:ХХ");
const extra = {
  lineId: lineId.optional(),
  isFailure: z.boolean().optional(),
  workFrom: time.optional(),
  workTo: time.optional(),
};
const createSchema = z.object({ name, ...extra });
const updateSchema = z.object({
  name: name.optional(),
  ...extra,
  isActive: z.boolean().optional(),
});

router.get("/", async (req, res) => {
  res.json(await catalogService.listAll());
});

router.post("/:type", async (req, res) => {
  const t = type.safeParse(req.params.type);
  const body = createSchema.safeParse(req.body);
  if (!t.success) return res.status(404).json({ error: "Невідомий довідник" });
  if (!body.success)
    return res.status(400).json({ error: body.error.issues[0].message });
  res.status(201).json(await catalogService.create(t.data, body.data));
});

router.patch("/:type/:id", async (req, res) => {
  const t = type.safeParse(req.params.type);
  const i = id.safeParse(req.params.id);
  const body = updateSchema.safeParse(req.body ?? {});
  if (!t.success) return res.status(404).json({ error: "Невідомий довідник" });
  if (!i.success) return res.status(400).json({ error: "Невірний id" });
  if (!body.success)
    return res.status(400).json({ error: body.error.issues[0].message });
  res.json(await catalogService.update(t.data, i.data, body.data));
});

router.delete("/:type/:id", async (req, res) => {
  const t = type.safeParse(req.params.type);
  const i = id.safeParse(req.params.id);
  if (!t.success) return res.status(404).json({ error: "Невідомий довідник" });
  if (!i.success) return res.status(400).json({ error: "Невірний id" });
  await catalogService.remove(t.data, i.data);
  res.status(204).end();
});

export default router;
