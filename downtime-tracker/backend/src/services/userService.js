import bcrypt from "bcryptjs";
import { AppError } from "../errors.js";
import { userRepository } from "../repositories/userRepository.js";

export function createUserService(
  repo,
  hasher = { hash: (p) => bcrypt.hash(p, 10) },
) {
  async function resolveLine(role, lineId) {
    if (role !== "line_manager") return null;
    if (!lineId)
      throw new AppError(400, "Для керівника лінії потрібно вибрати лінію");
    if (!(await repo.lineExists(lineId)))
      throw new AppError(400, "Лінію не знайдено");
    return lineId;
  }

  return {
    async list() {
      return { items: await repo.list() };
    },

    async create({ fullName, email, password, role, lineId }) {
      const line = await resolveLine(role, lineId);
      const passwordHash = await hasher.hash(password);

      const id = await repo.insert({
        fullName,
        email,
        passwordHash,
        role,
        lineId: line,
      });
      if (id === null)
        throw new AppError(409, "Користувач з таким email уже існує");

      return repo.findById(id);
    },

    async update(actor, userId, d) {
      const cur = await repo.findById(userId);
      if (!cur) throw new AppError(404, "Користувача не знайдено");

      if (
        userId === actor.id &&
        ((d.role && d.role !== cur.role) || d.isActive === false)
      ) {
        throw new AppError(
          400,
          "Не можна змінити власну роль або деактивувати себе",
        );
      }

      const role = d.role ?? cur.role;
      const lineId = await resolveLine(
        role,
        d.lineId !== undefined ? d.lineId : cur.lineId,
      );
      const passwordHash = d.password ? await hasher.hash(d.password) : null;

      await repo.update(userId, {
        fullName: d.fullName ?? cur.fullName,
        role,
        lineId,
        isActive: d.isActive ?? cur.isActive,
        passwordHash,
      });
      return repo.findById(userId);
    },
  };
}

export const userService = createUserService(userRepository);
