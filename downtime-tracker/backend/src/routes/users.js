import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/roles.js";
import { userService } from "../services/userService.js";

const router = Router();
router.use(authenticate, requireRole("admin"));

const ROLES = ["line_manager", "technician", "engineer", "admin"];
const idSchema = z.coerce.number().int().positive().max(2147483647);
const password = z
  .string()
  .min(8, "Пароль має містити щонайменше 8 символів")
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Пароль може містити до 72 байтів",
  );

const createSchema = z.object({
  fullName: z.string().trim().min(1, "Вкажіть ім'я").max(100),
  email: z.string().trim().toLowerCase().email("Невірний email"),
  password,
  role: z.enum(ROLES),
  lineId: z.number().int().positive().max(2147483647).nullish(),
});

const updateSchema = z.object({
  fullName: z.string().trim().min(1, "Вкажіть ім'я").max(100).optional(),
  role: z.enum(ROLES).optional(),
  lineId: z.number().int().positive().max(2147483647).nullish(),
  isActive: z.boolean().optional(),
  password: password.optional(),
});

router.get("/", async (req, res) => {
  res.json(await userService.list());
});

router.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.issues[0].message });
  res.status(201).json(await userService.create(parsed.data));
});

router.patch("/:id", async (req, res) => {
  const idParsed = idSchema.safeParse(req.params.id);
  const parsed = updateSchema.safeParse(req.body ?? {});
  if (!idParsed.success) return res.status(400).json({ error: "Невірний id" });
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.issues[0].message });
  res.json(await userService.update(req.user, idParsed.data, parsed.data));
});

export default router;
