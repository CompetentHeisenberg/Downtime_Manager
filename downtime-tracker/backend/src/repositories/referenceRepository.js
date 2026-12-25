import { query } from "../db.js";

export const referenceRepository = {
  async getAll() {
    const [lines, equipment, reasons] = await Promise.all([
      query(
        "SELECT id, name FROM production_lines WHERE is_active ORDER BY name",
      ),
      query(
        "SELECT e.id, e.name, e.line_id FROM equipment e JOIN production_lines l ON e.line_id = l.id WHERE e.is_active AND l.is_active ORDER BY e.name",
      ),
      query(
        "SELECT id, name FROM downtime_reasons WHERE is_active ORDER BY name",
      ),
    ]);
    return {
      lines: lines.rows,
      equipment: equipment.rows.map((e) => ({
        id: e.id,
        name: e.name,
        lineId: e.line_id,
      })),
      reasons: reasons.rows,
    };
  },
};
