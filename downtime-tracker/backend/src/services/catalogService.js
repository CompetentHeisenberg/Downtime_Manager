import { AppError } from "../errors.js";
import { catalogRepository } from "../repositories/catalogRepository.js";

export function createCatalogService(repo) {
  async function assertLine(lineId) {
    if (!lineId)
      throw new AppError(400, "Для обладнання потрібно вибрати лінію");
    if (!(await repo.findById("lines", lineId))?.isActive)
      throw new AppError(400, "Лінію не знайдено");
  }

  return {
    listAll: () => repo.listAll(),

    async create(type, data) {
      if (type === "equipment") await assertLine(data.lineId);

      const id = await repo.insert(type, data);
      if (id === null)
        throw new AppError(409, "Запис з такою назвою вже існує");
      return repo.findById(type, id);
    },

    async update(type, id, data) {
      const cur = await repo.findById(type, id);
      if (!cur) throw new AppError(404, "Запис не знайдено");

      if (type === "equipment" && data.lineId !== undefined)
        await assertLine(data.lineId);

      const result = await repo.update(type, id, {
        name: data.name ?? cur.name,
        lineId: data.lineId ?? cur.lineId,
        isActive: data.isActive ?? cur.isActive,
        workFrom: data.workFrom ?? cur.workFrom,
        workTo: data.workTo ?? cur.workTo,
        isFailure: data.isFailure ?? cur.isFailure,
      });
      if (result === "duplicate")
        throw new AppError(409, "Запис з такою назвою вже існує");
      return repo.findById(type, id);
    },

    async remove(type, id) {
      const result = await repo.remove(type, id);
      if (result === "not_found") throw new AppError(404, "Запис не знайдено");
      if (result === "in_use") {
        throw new AppError(
          409,
          "Не можна видалити: запис використовується. Деактивуйте його замість видалення",
        );
      }
    },
  };
}

export const catalogService = createCatalogService(catalogRepository);
