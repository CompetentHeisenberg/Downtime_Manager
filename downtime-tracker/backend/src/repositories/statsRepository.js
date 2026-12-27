import { readFileSync } from "node:fs";
import { query } from "../db.js";

const operatingTimeSql = readFileSync(
  new URL("./operatingTime.sql", import.meta.url),
  "utf8",
);
const DUR = "EXTRACT(EPOCH FROM duration)";

function build(f, { finished }) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };

  if (f.lineId) add("line_id = ?", f.lineId);
  if (f.equipmentId) add("equipment_id = ?", f.equipmentId);
  if (f.reasonId) add("reason_id = ?", f.reasonId);

  if (finished) {
    where.push("NOT is_active");
    if (f.from) add("ended_at >= ?", f.from);
    if (f.to) add("ended_at < ?", f.to);
  } else {
    where.push("is_active");
  }
  return { whereSql: `WHERE ${where.join(" AND ")}`, params };
}

export const statsRepository = {
  async summary(f) {
    const { whereSql, params } = build(f, { finished: true });
    const { rows } = await query(
      `SELECT COUNT(*)::int AS count,
              ROUND(COALESCE(SUM(${DUR}), 0))::float8 AS total_seconds,
              ROUND(COALESCE(AVG(${DUR}), 0))::float8 AS avg_seconds,
              ROUND(AVG(COALESCE(repair_seconds, ${DUR})) FILTER (WHERE is_failure))::float8 AS mttr_seconds,
              COUNT(*) FILTER (WHERE is_failure AND repair_seconds IS NULL)::int AS estimated_repairs,
              COUNT(*) FILTER (WHERE is_failure)::int AS repair_count
       FROM downtimes_view ${whereSql}`,
      params,
    );
    const r = rows[0];
    return {
      count: r.count,
      totalSeconds: r.total_seconds,
      avgSeconds: r.avg_seconds,
      mttrSeconds: r.mttr_seconds,
      repairCount: r.repair_count,
      estimatedRepairs: r.estimated_repairs,
    };
  },

  async byEquipment(f) {
    const { whereSql, params } = build(f, { finished: true });
    const { rows } = await query(
      `SELECT equipment_id, equipment_name, line_name,
              COUNT(*)::int AS count, ROUND(SUM(${DUR}))::float8 AS total_seconds
       FROM downtimes_view ${whereSql}
       GROUP BY equipment_id, equipment_name, line_name
       ORDER BY total_seconds DESC`,
      params,
    );
    return rows.map((r) => ({
      equipmentId: r.equipment_id,
      equipmentName: r.equipment_name,
      lineName: r.line_name,
      count: r.count,
      totalSeconds: r.total_seconds,
    }));
  },

  async byReason(f) {
    const { whereSql, params } = build(f, { finished: true });
    const { rows } = await query(
      `SELECT reason_id, reason_name,
              COUNT(*)::int AS count, ROUND(SUM(${DUR}))::float8 AS total_seconds
       FROM downtimes_view ${whereSql}
       GROUP BY reason_id, reason_name
       ORDER BY total_seconds DESC`,
      params,
    );
    return rows.map((r) => ({
      reasonId: r.reason_id,
      reasonName: r.reason_name,
      count: r.count,
      totalSeconds: r.total_seconds,
    }));
  },

  async trend(f) {
    const { whereSql, params } = build(f, { finished: true });
    const { rows } = await query(
      `SELECT TO_CHAR((ended_at AT TIME ZONE 'Europe/Kyiv')::date, 'YYYY-MM-DD') AS day,
              COUNT(*)::int AS count,
              ROUND(COALESCE(SUM(${DUR}), 0))::float8 AS total_seconds
       FROM downtimes_view ${whereSql}
       GROUP BY (ended_at AT TIME ZONE 'Europe/Kyiv')::date
       ORDER BY (ended_at AT TIME ZONE 'Europe/Kyiv')::date ASC`,
      params,
    );
    return rows.map((r) => ({
      date: r.day,
      count: r.count,
      totalSeconds: r.total_seconds,
    }));
  },

  async operatingTime(f) {
    if (!f.from || !f.to) return { operatingSeconds: null, failureCount: null };
    const { rows } = await query(operatingTimeSql, [
      f.from,
      f.to,
      f.lineId,
      f.equipmentId,
      f.reasonId,
    ]);
    return {
      operatingSeconds: rows[0].operating_seconds,
      scheduledSeconds: rows[0].scheduled_seconds,
      failureCount: rows[0].failure_count,
    };
  },

  async countActive(f) {
    const { whereSql, params } = build(f, { finished: false });
    const { rows } = await query(
      `SELECT COUNT(*)::int AS n FROM downtimes_view ${whereSql}`,
      params,
    );
    return rows[0].n;
  },
};
