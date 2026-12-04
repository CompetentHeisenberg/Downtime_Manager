import { query } from "../db.js";

const SELECT_VIEW = `
  SELECT id, equipment_id, equipment_name, line_id, line_name,
         reason_id, reason_name, started_at, ended_at, is_active,
         EXTRACT(EPOCH FROM duration)::int AS duration_seconds,
         comment, created_by, closed_by
  FROM downtimes_view`;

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
});

export const downtimeRepository = {
  async findEquipment(id) {
    const { rows } = await query(
      "SELECT id, line_id FROM equipment WHERE id = $1 AND is_active",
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
    const { rows } = await query(`${SELECT_VIEW} WHERE id = $1`, [id]);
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

  async close({ id, closedBy, comment }) {
    const res = await query(
      `UPDATE downtimes SET ended_at = now(), closed_by = $2, comment = $3
       WHERE id = $1 AND ended_at IS NULL`,
      [id, closedBy, comment],
    );
    return res.rowCount > 0;
  },

  async list(f) {
    const where = [];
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
    if (f.from) add("started_at >= ?", f.from);
    if (f.to) add("started_at < ?", f.to);

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = await query(
      `SELECT COUNT(*)::int AS n FROM downtimes_view ${whereSql}`,
      params,
    );

    const offset = (f.page - 1) * f.limit;
    const { rows } = await query(
      `${SELECT_VIEW} ${whereSql}
       ORDER BY started_at DESC, id DESC
       LIMIT ${f.limit} OFFSET ${offset}`,
      params,
    );
    return { items: rows.map(toDowntime), total: total.rows[0].n };
  },

  async findAll() {
    const { rows } = await query(`${SELECT_VIEW} ORDER BY id`);
    return rows.map(toDowntime);
  },

  async remove(id) {
    const res = await query("DELETE FROM downtimes WHERE id = $1", [id]);
    return res.rowCount > 0;
  },
};
