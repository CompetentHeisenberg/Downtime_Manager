import { query } from "../db.js";

const SELECT = `
  SELECT u.id, u.full_name, u.email, u.role, u.line_id, l.name AS line_name,
         u.is_active, u.created_at
  FROM users u LEFT JOIN production_lines l ON l.id = u.line_id`;

const toUser = (r) => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  role: r.role,
  lineId: r.line_id,
  lineName: r.line_name,
  isActive: r.is_active,
  createdAt: r.created_at,
});

export const userRepository = {
  async list() {
    const { rows } = await query(
      `${SELECT} ORDER BY u.is_active DESC, u.full_name`,
    );
    return rows.map(toUser);
  },

  async findById(id) {
    const { rows } = await query(`${SELECT} WHERE u.id = $1`, [id]);
    return rows[0] ? toUser(rows[0]) : null;
  },

  async findActiveById(id) {
    const { rows } = await query(`${SELECT} WHERE u.id = $1 AND u.is_active`, [
      id,
    ]);
    return rows[0] ? toUser(rows[0]) : null;
  },

  async findByEmail(email) {
    const { rows } = await query(
      `SELECT id, full_name, email, password_hash, role, line_id
       FROM users WHERE email = $1 AND is_active`,
      [email],
    );
    const r = rows[0];
    return r
      ? {
          id: r.id,
          fullName: r.full_name,
          email: r.email,
          role: r.role,
          lineId: r.line_id,
          passwordHash: r.password_hash,
        }
      : null;
  },

  async lineExists(lineId) {
    const { rows } = await query(
      "SELECT 1 FROM production_lines WHERE id = $1 AND is_active",
      [lineId],
    );
    return rows.length > 0;
  },

  async insert({ fullName, email, passwordHash, role, lineId }) {
    try {
      const { rows } = await query(
        `INSERT INTO users (full_name, email, password_hash, role, line_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [fullName, email, passwordHash, role, lineId],
      );
      return rows[0].id;
    } catch (err) {
      if (err.code === "23505") return null;
      throw err;
    }
  },

  async update(id, { fullName, role, lineId, isActive, passwordHash }) {
    await query(
      `UPDATE users
       SET full_name = $2, role = $3, line_id = $4, is_active = $5,
           password_hash = COALESCE($6, password_hash)
       WHERE id = $1`,
      [id, fullName, role, lineId, isActive, passwordHash ?? null],
    );
  },
};
