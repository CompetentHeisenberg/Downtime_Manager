import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { query } from "./db.js";
import authRoutes from "./routes/auth.js";
import referenceRoutes from "./routes/reference.js";
import downtimeRoutes from "./routes/downtimes.js";
import dashboardRoutes from "./routes/dashboard.js";
import statsRoutes from "./routes/stats.js";
import userRoutes from "./routes/users.js";
import analyticsRoutes from "./routes/analytics.js";
import { AppError } from "./errors.js";
import catalogRoutes from "./routes/catalog.js";
const app = express();

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json());
app.use(cookieParser());
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/users", userRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/catalog", catalogRoutes);

app.get("/health", async (req, res) => {
  try {
    const result = await query("SELECT now() AS server_time");
    res.json({
      status: "ok",
      db: "connected",
      serverTime: result.rows[0].server_time,
    });
  } catch {
    console.error("Перевірка підключення до PostgreSQL не вдалася");
    res.status(500).json({ status: "error", db: "unavailable" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/reference", referenceRoutes);
app.use("/api/downtimes", downtimeRoutes);

app.use((req, res) => res.status(404).json({ error: "Маршрут не знайдено" }));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Неправильний формат JSON" });
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "Запит завеликий" });
  if (
    ["ECONNREFUSED", "ETIMEDOUT", "57014", "57P01", "53300"].includes(err.code)
  )
    return res
      .status(503)
      .json({ error: "База даних тимчасово недоступна. Спробуйте ще раз." });
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message });
  }
  const code = /^[A-Z0-9_]{3,25}$/.test(err.code) ? err.code : "INTERNAL";
  console.error("Помилка обробки запиту", code);
  res.status(500).json({ error: "Внутрішня помилка сервера" });
});

export default app;
