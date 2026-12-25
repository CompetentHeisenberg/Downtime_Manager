import { AppError } from "../errors.js";
import { statsRepository } from "../repositories/statsRepository.js";

export function createStatsService(repo) {
  return {
    async getStats(filters) {
      if (filters.from && filters.to && filters.from >= filters.to) {
        throw new AppError(400, "Початок періоду має бути раніше за кінець");
      }

      const [summary, byEquipment, byReason, activeNow, trend, operating] =
        await Promise.all([
          repo.summary(filters),
          repo.byEquipment(filters),
          repo.byReason(filters),
          repo.countActive(filters),
          repo.trend(filters),
          repo.operatingTime(filters),
        ]);

      return {
        summary,
        activeNow,
        byEquipment,
        byReason,
        trend,
        ...operating,
        mttrSeconds: summary.mttrSeconds,
        mtbfSeconds: operating.failureCount
          ? operating.operatingSeconds / operating.failureCount
          : null,
      };
    },
  };
}

export const statsService = createStatsService(statsRepository);
