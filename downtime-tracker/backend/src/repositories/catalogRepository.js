import { query } from "../db.js";

const TABLES = {
  lines: "production_lines",
  equipment: "equipment",
  reasons: "downtime_reasons",
};

const isUnique = (err) => err.code === "23505";
const isForeignKey = (err) => err.code === "23503";

const toSimple = (r) => ({
  id: r.id,
  name: r.name,
  isActive: r.is_active,
  isFailure: r.is_failure,
});
const toEquipment = (r) => ({
  id: r.id,
  name: r.name,
  lineId: r.line_id,
  lineName: r.line_name,
  workFrom: r.work_from.slice(0, 5),
  workTo: r.work_to.slice(0, 5),
  isActive: r.is_active,
});

const EQUIPMENT_SELECT = `
  SELECT e.id, e.name, e.line_id, l.name AS line_name, e.is_active, e.work_from, e.work_to
  FROM equipment e JOIN production_lines l ON l.id = e.line_id`;

export const catalogRepository = {
  async listAll() {
    const [lines, equipment, reasons] = await Promise.all([
      query("SELECT id, name, is_active FROM production_lines ORDER BY name"),
      query(`${EQUIPMENT_SELECT} ORDER BY l.name, e.name`),
      query(
        "SELECT id, name, is_active, is_failure FROM downtime_reasons ORDER BY name",
      ),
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
      `SELECT * FROM ${TABLES[type]} WHERE id = $1`,
      [id],
    );
    return rows[0] ? toSimple(rows[0]) : null;
  },

  async insert(
    type,
    { name, lineId, workFrom = "00:00", workTo = "00:00", isFailure = false },
  ) {
    try {
      const { rows } =
        type === "equipment"
          ? await query(
              "INSERT INTO equipment (name, line_id, work_from, work_to) VALUES ($1, $2, $3, $4) RETURNING id",
              [name, lineId, workFrom, workTo],
            )
          : type === "reasons"
            ? await query(
                "INSERT INTO downtime_reasons (name, is_failure) VALUES ($1, $2) RETURNING id",
                [name, isFailure],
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

  async update(
    type,
    id,
    { name, lineId, isActive, workFrom, workTo, isFailure },
  ) {
    let fields = "name = $2, is_active = $3";
    const params = [id, name, isActive];
    if (type === "equipment") {
      fields += ", line_id = $4, work_from = $5, work_to = $6";
      params.push(lineId, workFrom, workTo);
    } else if (type === "reasons") {
      fields += ", is_failure = $4";
      params.push(isFailure);
    }
    const sql = `UPDATE ${TABLES[type]} SET ${fields} WHERE id = $1`;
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
