import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { query } from "./db.js";
import authRoutes from "./routes/auth.js";
import referenceRoutes from "./routes/reference.js";
import downtimeRoutes from "./routes/downtimes.js";
import statsRoutes from "./routes/stats.js";
import userRoutes from "./routes/users.js";
import analyticsRoutes from "./routes/analytics.js";
import { AppError } from "./errors.js";
import catalogRoutes from "./routes/catalog.js";
const app = express();

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(cookieParser());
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
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", db: "unavailable" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/reference", referenceRoutes);
app.use("/api/downtimes", downtimeRoutes);

app.use((err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Внутрішня помилка сервера" });
});

export default app;
