import jwt from "jsonwebtoken";
import { query } from "../db.js";

export async function authenticate(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: "Потрібна автентифікація" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Сесія недійсна або закінчилась" });
  }

  const { rows } = await query(
    "SELECT id, full_name, email, role, line_id FROM users WHERE id = $1 AND is_active",
    [payload.sub],
  );
  const u = rows[0];
  if (!u) return res.status(401).json({ error: "Користувача не знайдено" });

  req.user = {
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    lineId: u.line_id,
  };
  next();
}
