import { AppError } from "../errors.js";
import { downtimeRepository } from "../repositories/downtimeRepository.js";

function assertOwnLine(user, lineId, message) {
  if (user.role === "line_manager" && user.lineId !== lineId) {
    throw new AppError(403, message);
  }
}

export function createDowntimeService(repo) {
  return {
    async register(user, { equipmentId, reasonId }) {
      const equipment = await repo.findEquipment(equipmentId);
      if (!equipment) throw new AppError(400, "Обладнання не знайдено");

      assertOwnLine(
        user,
        equipment.lineId,
        "Можна реєструвати простої лише своєї лінії",
      );

      if (!(await repo.reasonExists(reasonId)))
        throw new AppError(400, "Причину не знайдено");

      const id = await repo.insert({
        equipmentId,
        reasonId,
        createdBy: user.id,
      });
      if (id === null)
        throw new AppError(409, "Для цього обладнання вже є активний простій");

      return repo.findById(id);
    },

    async end(user, downtimeId, comment) {
      const downtime = await repo.findById(downtimeId);
      if (!downtime) throw new AppError(404, "Простій не знайдено");

      assertOwnLine(
        user,
        downtime.lineId,
        "Можна завершувати простої лише своєї лінії",
      );

      const closed = await repo.close({
        id: downtimeId,
        closedBy: user.id,
        comment: comment || null,
      });
      if (!closed) throw new AppError(409, "Простій уже завершено");

      return repo.findById(downtimeId);
    },

    async list(filters) {
      const { items, total } = await repo.list(filters);
      return { items, total, page: filters.page, limit: filters.limit };
    },
    async remove(downtimeId) {
      if (!(await repo.remove(downtimeId)))
        throw new AppError(404, "Простій не знайдено");
    },
  };
}

export const downtimeService = createDowntimeService(downtimeRepository);
