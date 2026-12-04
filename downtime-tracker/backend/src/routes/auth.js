import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { authService } from "../services/authService.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 8 * 60 * 60 * 1000,
};

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Невірні дані" });

  const { token, user } = await authService.login(
    parsed.data.email,
    parsed.data.password,
  );
  res.cookie("token", token, cookieOptions);
  res.json({ user });
});

router.post("/logout", (req, res) => {
  res.clearCookie("token", { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
});

router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

export default router;
