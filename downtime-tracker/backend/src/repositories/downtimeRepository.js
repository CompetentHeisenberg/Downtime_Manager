import { query } from "../db.js";

const selectFrom = (source = "downtimes_view") => `
  SELECT id, equipment_id, equipment_name, line_id, line_name,
         reason_id, reason_name, is_failure, started_at, ended_at, is_active,
         ROUND(EXTRACT(EPOCH FROM duration))::float8 AS duration_seconds,
         comment, created_by, closed_by, deleted_at, repair_seconds,
         (SELECT rr.id FROM repair_requests rr WHERE rr.downtime_id = d.id) AS request_id
  FROM ${source} d`;

const toDowntime = (r) => ({
  id: r.id,
  equipmentId: r.equipment_id,
  equipmentName: r.equipment_name,
  lineId: r.line_id,
  lineName: r.line_name,
  reasonId: r.reason_id,
  reasonName: r.reason_name,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  isActive: r.is_active,
  durationSeconds: r.duration_seconds,
  comment: r.comment,
  createdBy: r.created_by,
  closedBy: r.closed_by,
  deletedAt: r.deleted_at,
  isFailure: r.is_failure,
  repairSeconds: r.repair_seconds,
  requestId: r.request_id,
  acceptedAt: r.accepted_at,
});

export const downtimeRepository = {
  async findEquipment(id) {
    const { rows } = await query(
      `SELECT e.id, e.line_id FROM equipment e JOIN production_lines l ON l.id = e.line_id
       WHERE e.id = $1 AND e.is_active AND l.is_active`,
      [id],
    );
    return rows[0] ? { id: rows[0].id, lineId: rows[0].line_id } : null;
  },

  async reasonExists(id) {
    const { rows } = await query(
      "SELECT 1 FROM downtime_reasons WHERE id = $1 AND is_active",
      [id],
    );
    return rows.length > 0;
  },

  async findById(id) {
    const { rows } = await query(`${selectFrom()} WHERE id = $1`, [id]);
    return rows[0] ? toDowntime(rows[0]) : null;
  },

  async insert({ equipmentId, reasonId, createdBy }) {
    try {
      const { rows } = await query(
        "INSERT INTO downtimes (equipment_id, reason_id, created_by) VALUES ($1, $2, $3) RETURNING id",
        [equipmentId, reasonId, createdBy],
      );
      return rows[0].id;
    } catch (err) {
      if (err.code === "23505") return null;
      throw err;
    }
  },

  async changeRepair(id, actorId, accept) {
    const eligible = `WITH eligible AS (
      SELECT d.id FROM downtimes d JOIN downtime_reasons r ON d.reason_id = r.id
      WHERE d.id = $1 AND d.ended_at IS NULL AND d.deleted_at IS NULL AND r.is_failure
      FOR UPDATE OF d
    )`;
    const statement = accept
      ? `UPDATE repair_requests SET accepted_at = now(), accepted_by = $2
           WHERE downtime_id IN (SELECT id FROM eligible) AND accepted_at IS NULL RETURNING id`
      : `INSERT INTO repair_requests (downtime_id, created_by)
           SELECT id, $2 FROM eligible ON CONFLICT (downtime_id) DO NOTHING RETURNING id`;
    const result = await query(eligible + " " + statement, [id, actorId]);
    return result.rows[0];
  },

  async close({ id, closedBy, comment, repairSeconds }) {
    try {
      const res = await query(
        `UPDATE downtimes SET ended_at = now(), closed_by = $2, comment = $3, repair_seconds = $4
         WHERE id = $1 AND ended_at IS NULL AND deleted_at IS NULL`,
        [id, closedBy, comment, repairSeconds],
      );
      return res.rowCount > 0;
    } catch (err) {
      if (err.constraint === "repair_time_within_stop")
        return "invalid_duration";
      throw err;
    }
  },

  async list(f) {
    const where = f.archive ? ["deleted_at IS NOT NULL"] : [];
    const source = f.archive ? "downtime_records" : "downtimes_view";
    const date = f.basis === "ended" ? "ended_at" : "started_at";
    if (f.basis === "ended") where.push("ended_at IS NOT NULL");
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace("?", `$${params.length}`));
    };

    if (f.equipmentId) add("equipment_id = ?", f.equipmentId);
    if (f.reasonId) add("reason_id = ?", f.reasonId);
    if (f.lineId) add("line_id = ?", f.lineId);
    if (f.status === "active") where.push("is_active");
    if (f.status === "finished") where.push("NOT is_active");
    if (f.from) add(`${date} >= ?`, f.from);
    if (f.to) add(`${date} < ?`, f.to);

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = await query(
      `SELECT COUNT(*)::int AS n FROM ${source} ${whereSql}`,
      params,
    );

    const offset = (f.page - 1) * f.limit;
    const { rows } = await query(
      `${selectFrom(source)} ${whereSql}
       ORDER BY ${date} DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, f.limit, offset],
    );
    return { items: rows.map(toDowntime), total: total.rows[0].n };
  },

  async findAll(
    { lineId, equipmentId, reasonId } = {},
    { includePeers = false } = {},
  ) {
    const { rows } = await query(
      `SELECT d.id, equipment_id, equipment_name, line_id, line_name,
              reason_id, reason_name, is_failure, started_at, ended_at, is_active,
              EXTRACT(EPOCH FROM duration)::float8 AS duration_seconds,
              r.id AS request_id, r.accepted_at
         FROM downtimes_view d
         LEFT JOIN repair_requests r ON r.downtime_id = d.id AND d.is_active
        WHERE ($1::int IS NULL OR line_id = $1)
          AND ($2::int IS NULL OR equipment_id = $2)
          AND ($3::int IS NULL OR reason_id = $3)`,
      [
        includePeers ? null : lineId,
        includePeers ? null : equipmentId,
        reasonId,
      ],
    );
    return rows.map(toDowntime);
  },

  async remove(id, actorId) {
    const res = await query(
      "UPDATE downtimes SET deleted_at = now(), deleted_by = $2 WHERE id = $1 AND deleted_at IS NULL",
      [id, actorId],
    );
    return res.rowCount > 0;
  },

  async restore(id) {
    try {
      const res = await query(
        `UPDATE downtimes d SET deleted_at = NULL, deleted_by = NULL
          WHERE d.id = $1 AND d.deleted_at IS NOT NULL
            AND NOT EXISTS (
              SELECT FROM downtimes other
               WHERE other.equipment_id = d.equipment_id AND other.deleted_at IS NULL
                 AND tstzrange(other.started_at, other.ended_at, '[)') &&
                     tstzrange(d.started_at, d.ended_at, '[)')
            )`,
        [id],
      );
      if (res.rowCount) return "restored";
      const archived = await query(
        "SELECT FROM downtimes WHERE id = $1 AND deleted_at IS NOT NULL",
        [id],
      );
      return archived.rowCount ? "overlap" : "missing";
    } catch (err) {
      if (err.code === "23505") return "overlap";
      throw err;
    }
  },
};
