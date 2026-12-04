import { query } from "../db.js";

const TABLES = {
  lines: "production_lines",
  equipment: "equipment",
  reasons: "downtime_reasons",
};

const isUnique = (err) => err.code === "23505";
const isForeignKey = (err) => err.code === "23503";

const toSimple = (r) => ({ id: r.id, name: r.name, isActive: r.is_active });
const toEquipment = (r) => ({
  id: r.id,
  name: r.name,
  lineId: r.line_id,
  lineName: r.line_name,
  isActive: r.is_active,
});

const EQUIPMENT_SELECT = `
  SELECT e.id, e.name, e.line_id, l.name AS line_name, e.is_active
  FROM equipment e JOIN production_lines l ON l.id = e.line_id`;

export const catalogRepository = {
  async listAll() {
    const [lines, equipment, reasons] = await Promise.all([
      query("SELECT id, name, is_active FROM production_lines ORDER BY name"),
      query(`${EQUIPMENT_SELECT} ORDER BY l.name, e.name`),
      query("SELECT id, name, is_active FROM downtime_reasons ORDER BY name"),
    ]);
    return {
      lines: lines.rows.map(toSimple),
      equipment: equipment.rows.map(toEquipment),
      reasons: reasons.rows.map(toSimple),
    };
  },

  async findById(type, id) {
    if (type === "equipment") {
      const { rows } = await query(`${EQUIPMENT_SELECT} WHERE e.id = $1`, [id]);
      return rows[0] ? toEquipment(rows[0]) : null;
    }
    const { rows } = await query(
      `SELECT id, name, is_active FROM ${TABLES[type]} WHERE id = $1`,
      [id],
    );
    return rows[0] ? toSimple(rows[0]) : null;
  },

  async insert(type, { name, lineId }) {
    try {
      const { rows } =
        type === "equipment"
          ? await query(
              "INSERT INTO equipment (name, line_id) VALUES ($1, $2) RETURNING id",
              [name, lineId],
            )
          : await query(
              `INSERT INTO ${TABLES[type]} (name) VALUES ($1) RETURNING id`,
              [name],
            );
      return rows[0].id;
    } catch (err) {
      if (isUnique(err)) return null;
      throw err;
    }
  },

  async update(type, id, { name, lineId, isActive }) {
    const sql =
      type === "equipment"
        ? "UPDATE equipment SET name = $2, line_id = $3, is_active = $4 WHERE id = $1"
        : `UPDATE ${TABLES[type]} SET name = $2, is_active = $3 WHERE id = $1`;
    const params =
      type === "equipment"
        ? [id, name, lineId, isActive]
        : [id, name, isActive];
    try {
      const res = await query(sql, params);
      return res.rowCount > 0 ? "ok" : "not_found";
    } catch (err) {
      if (isUnique(err)) return "duplicate";
      throw err;
    }
  },

  async remove(type, id) {
    try {
      const res = await query(`DELETE FROM ${TABLES[type]} WHERE id = $1`, [
        id,
      ]);
      return res.rowCount > 0 ? "deleted" : "not_found";
    } catch (err) {
      if (isForeignKey(err)) return "in_use";
      throw err;
    }
  },
};
