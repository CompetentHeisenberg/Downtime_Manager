import { query } from "../db.js";

export const dashboardRepository = {
  async equipment(equipmentId) {
    const { rows } = await query(
      `WITH clock AS (SELECT (now() AT TIME ZONE 'Europe/Kyiv')::time AS local_time)
       SELECT l.id AS line_id, l.name AS line_name, e.id, e.name,
              e.work_from, e.work_to, e.is_active AND l.is_active AS enabled,
              CASE WHEN e.work_from = e.work_to THEN true
                   WHEN e.work_from < e.work_to THEN local_time >= e.work_from AND local_time < e.work_to
                   ELSE local_time >= e.work_from OR local_time < e.work_to END AS on_shift,
              d.id AS stop_id, d.started_at, d.reason_id, d.reason_name, d.is_failure,
              EXTRACT(EPOCH FROM d.duration)::float8 AS seconds,
              r.id AS request_id, r.created_at AS requested_at, r.accepted_at, u.full_name AS assignee
         FROM production_lines l CROSS JOIN clock
         LEFT JOIN equipment e ON e.line_id = l.id AND
           (e.is_active OR e.id = $1 OR EXISTS (
            SELECT FROM downtimes WHERE equipment_id = e.id AND ended_at IS NULL AND deleted_at IS NULL))
         LEFT JOIN downtimes_view d ON d.equipment_id = e.id AND d.is_active
         LEFT JOIN repair_requests r ON r.downtime_id = d.id
         LEFT JOIN users u ON u.id = r.accepted_by
        WHERE ($1::int IS NULL AND (l.is_active OR d.id IS NOT NULL) OR e.id = $1)
        ORDER BY l.name, e.name`,
      [equipmentId],
    );
    const lines = new Map();
    for (const row of rows) {
      if (!lines.has(row.line_id))
        lines.set(row.line_id, {
          id: row.line_id,
          name: row.line_name,
          machines: [],
        });
      if (!row.id) continue;
      const stop = row.stop_id
        ? {
            id: row.stop_id,
            startedAt: row.started_at,
            durationSeconds: row.seconds,
            equipmentId: row.id,
            equipmentName: row.name,
            lineId: row.line_id,
            lineName: row.line_name,
            reasonId: row.reason_id,
            reasonName: row.reason_name,
            isFailure: row.is_failure,
            isActive: true,
            requestId: row.request_id,
            requestedAt: row.requested_at,
            acceptedAt: row.accepted_at,
            assignee: row.assignee,
          }
        : null;
      lines.get(row.line_id).machines.push({
        id: row.id,
        name: row.name,
        enabled: row.enabled,
        workFrom: row.work_from.slice(0, 5),
        workTo: row.work_to.slice(0, 5),
        state: stop
          ? stop.acceptedAt
            ? "repair"
            : "stopped"
          : !row.enabled
            ? "disabled"
            : row.on_shift
              ? "running"
              : "off",
        stop,
      });
    }
    return [...lines.values()];
  },

  async events(equipmentId) {
    const { rows } = await query(
      `SELECT d.id, d.equipment_id AS "equipmentId", d.equipment_name AS "equipmentName",
              d.reason_name AS "reasonName", v.kind, v.at
         FROM downtimes_view d
         LEFT JOIN repair_requests r ON r.downtime_id = d.id
         CROSS JOIN LATERAL (VALUES ('start',d.started_at),
           ('request',r.created_at), ('accept',r.accepted_at),
           (CASE WHEN r.id IS NULL THEN 'end' ELSE 'close' END,d.ended_at)) v(kind,at)
        WHERE v.at IS NOT NULL AND ($1::int IS NULL OR d.equipment_id=$1)
        ORDER BY v.at DESC, d.id DESC LIMIT 6`,
      [equipmentId],
    );
    return rows;
  },
};
