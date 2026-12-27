import { AppError } from "../errors.js";
import { dashboardRepository } from "../repositories/dashboardRepository.js";
import { statsRepository } from "../repositories/statsRepository.js";
import { analyticsService } from "./analyticsService.js";
import { kyivMidnight } from "../routes/filters.js";

const kyivDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const criticalSeconds = 3600;

export function calendar(days, now) {
  const today = Date.parse(kyivDay.format(now) + "T00:00:00Z");
  return Array.from({ length: days }, (_, i) =>
    new Date(today - (days - 1 - i) * 86400000).toISOString().slice(0, 10),
  );
}

export function summarize(
  lines,
  { scheduledSeconds, operatingSeconds },
  anomalies,
) {
  const machines = lines.flatMap((l) => l.machines);
  const active = new Map(
    anomalies.filter((a) => a.isActive).map((a) => [a.id, a]),
  );
  const critical = [];
  for (const m of machines) {
    if (!m.stop) continue;
    const anomaly = active.get(m.stop.id);
    m.severity = anomaly?.severity;
    if (
      m.stop.isFailure &&
      (m.stop.durationSeconds >= criticalSeconds || m.severity === "critical")
    ) {
      critical.push({ ...m.stop, statistical: m.severity === "critical" });
    }
  }
  return {
    total: machines.length,
    running: machines.filter((m) => m.state === "running").length,
    stopped: machines.filter((m) => m.stop).length,
    off: machines.filter((m) => m.state === "off").length,
    requests: machines.filter((m) => m.stop?.requestId).length,
    repairing: machines.filter((m) => m.state === "repair").length,
    availability:
      scheduledSeconds > 0 ? (operatingSeconds / scheduledSeconds) * 100 : null,
    scheduledSeconds,
    operatingSeconds,
    criticalSeconds,
    critical: critical.sort((a, b) => b.durationSeconds - a.durationSeconds),
  };
}

export async function getDashboard({ days, equipmentId }) {
  const now = new Date();
  const dates = calendar(days, now);
  const filters = { equipmentId, from: kyivMidnight(dates[0]), to: now };
  const [lines, events, operating, daily, report] = await Promise.all([
    dashboardRepository.equipment(equipmentId),
    dashboardRepository.events(equipmentId),
    statsRepository.operatingTime(filters),
    statsRepository.trend(filters),
    analyticsService.getReport(filters),
  ]);
  if (equipmentId && !lines.length)
    throw new AppError(404, "Обладнання не знайдено");
  const byDay = new Map(daily.map((d) => [d.date, d]));
  const trend = dates.map(
    (date) => byDay.get(date) ?? { date, count: 0, totalSeconds: 0 },
  );
  const summary = summarize(lines, operating, report.anomalies);
  return {
    asOf: now,
    lines,
    summary,
    events,
    trend,
    anomalySummary: { ...report.analysis, total: report.anomalies.length },
    topAnomaly:
      report.anomalies.find((a) => a.isActive) ?? report.anomalies[0] ?? null,
  };
}
