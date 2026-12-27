import { Router } from "express";
import { z } from "zod";
import { filterSchema, filterError, id } from "./filters.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { downtimeService } from "../services/downtimeService.js";

const router = Router();
router.use(authenticate);

const downtimeId = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((v) => v.length < 19 || v <= "9223372036854775807");

const createSchema = z.object({ equipmentId: id, reasonId: id });
const endSchema = z.object({
  comment: z.string().trim().max(1000).optional(),
  repairSeconds: z.number().int().positive().max(2147483647).optional(),
});
const listSchema = filterSchema({
  status: z.enum(["active", "finished"]).optional(),
  basis: z.enum(["started", "ended"]).default("started"),
  archive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).max(2147483647).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.post("/", requireRole("line_manager", "admin"), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Невірні дані" });
  res.status(201).json(await downtimeService.register(req.user, parsed.data));
});

const repairAction = (accept) => async (req, res) => {
  const parsed = downtimeId.safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ error: "Невірний id" });
  const request = await downtimeService.changeRepair(
    req.user,
    parsed.data,
    accept,
  );
  res.status(accept ? 200 : 201).json(request);
};

router.post("/:id/repair", repairAction(false));
router.patch(
  "/:id/repair/accept",
  requireRole("admin", "technician", "engineer"),
  repairAction(true),
);

router.patch("/:id/end", async (req, res) => {
  const idParsed = downtimeId.safeParse(req.params.id);
  const bodyParsed = endSchema.safeParse(req.body ?? {});
  if (!idParsed.success || !bodyParsed.success)
    return res.status(400).json({ error: "Невірні дані" });
  res.json(
    await downtimeService.end(
      req.user,
      idParsed.data,
      bodyParsed.data.comment,
      bodyParsed.data.repairSeconds,
    ),
  );
});

router.get("/", async (req, res) => {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json(filterError(parsed));
  if (parsed.data.archive && req.user.role !== "admin")
    return res.status(403).json({ error: "Архів доступний адміністратору" });
  res.json(await downtimeService.list(parsed.data));
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const idParsed = downtimeId.safeParse(req.params.id);
  if (!idParsed.success) return res.status(400).json({ error: "Невірний id" });
  await downtimeService.remove(idParsed.data, req.user.id);
  res.status(204).end();
});

router.patch("/:id/restore", requireRole("admin"), async (req, res) => {
  const parsed = downtimeId.safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ error: "Невірний id" });
  await downtimeService.restore(parsed.data);
  res.status(204).end();
});

export default router;
