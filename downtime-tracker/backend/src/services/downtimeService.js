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

    async changeRepair(user, id, accept) {
      const downtime = await repo.findById(id);
      if (!downtime) throw new AppError(404, "Простій не знайдено");
      assertOwnLine(
        user,
        downtime.lineId,
        "Можна створювати заявки лише для своєї лінії",
      );
      if (!downtime.isFailure)
        throw new AppError(
          400,
          "Заявка на ремонт доступна лише для відмови обладнання",
        );
      const request = await repo.changeRepair(id, user.id, accept);
      if (!request)
        throw new AppError(
          409,
          "Стан заявки або простою змінився. Оновіть сторінку.",
        );
      return request;
    },

    async end(user, downtimeId, comment, repairSeconds) {
      const downtime = await repo.findById(downtimeId);
      if (!downtime) throw new AppError(404, "Простій не знайдено");

      assertOwnLine(
        user,
        downtime.lineId,
        "Можна завершувати простої лише своєї лінії",
      );

      if (repairSeconds != null && !downtime.isFailure)
        throw new AppError(
          400,
          "Час ремонту можна ввести лише для відмови обладнання",
        );

      const closed = await repo.close({
        repairSeconds: repairSeconds ?? null,
        id: downtimeId,
        closedBy: user.id,
        comment: comment || null,
      });
      if (closed === "invalid_duration")
        throw new AppError(400, "Час ремонту не може перевищувати час простою");
      if (!closed) throw new AppError(409, "Простій уже завершено");

      return repo.findById(downtimeId);
    },

    async list(filters) {
      const { items, total } = await repo.list(filters);
      return { items, total, page: filters.page, limit: filters.limit };
    },
    async remove(downtimeId, actorId) {
      if (!(await repo.remove(downtimeId, actorId)))
        throw new AppError(404, "Простій не знайдено");
    },

    async restore(downtimeId) {
      const result = await repo.restore(downtimeId);
      if (result === "overlap")
        throw new AppError(
          409,
          "Час простою перетинається з іншим записом цього обладнання",
        );
      if (result === "missing")
        throw new AppError(404, "Запису немає в архіві");
    },
  };
}

export const downtimeService = createDowntimeService(downtimeRepository);
