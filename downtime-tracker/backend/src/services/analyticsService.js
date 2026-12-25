import { downtimeRepository } from "../repositories/downtimeRepository.js";

const groupBy = (items, keyFn) => {
  const map = new Map();
  for (const item of items) {
    const key = keyFn(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
};

const percentile = (sorted, p) => {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
};

export function detectAnomalies(
  downtimes,
  { minSamples = 5, iqrK = 1.5, minRatio = 1.5 } = {},
) {
  const finished = downtimes.filter((d) => !d.isActive);
  const byPair = groupBy(finished, (d) => `${d.equipmentId}:${d.reasonId}`);
  const byReason = groupBy(finished, (d) => String(d.reasonId));

  const summaries = new Map();
  const result = [];
  for (const d of downtimes) {
    const pair = byPair.get(`${d.equipmentId}:${d.reasonId}`) ?? [];
    const reason = byReason.get(String(d.reasonId)) ?? [];

    let group;
    let baseline;
    if (pair.length >= minSamples) {
      group = pair;
      baseline = "equipment_reason";
    } else if (reason.length >= minSamples) {
      group = reason;
      baseline = "reason";
    } else {
      continue;
    }

    if (!summaries.has(group)) {
      const sorted = group.map((x) => x.durationSeconds).sort((a, b) => a - b);
      const q1 = percentile(sorted, 0.25);
      const q3 = percentile(sorted, 0.75);
      summaries.set(group, {
        median: percentile(sorted, 0.5),
        threshold: q3 + iqrK * (q3 - q1),
      });
    }
    const { median, threshold } = summaries.get(group);

    if (
      median > 0 &&
      d.durationSeconds > threshold &&
      d.durationSeconds >= median * minRatio
    ) {
      result.push({
        id: d.id,
        equipmentId: d.equipmentId,
        equipmentName: d.equipmentName,
        lineId: d.lineId,
        lineName: d.lineName,
        startedAt: d.startedAt,
        reasonName: d.reasonName,
        isActive: d.isActive,
        isFailure: d.isFailure,
        endedAt: d.endedAt,
        durationSeconds: d.durationSeconds,
        medianSeconds: Math.round(median),
        thresholdSeconds: Math.round(threshold),
        ratio: Math.round((d.durationSeconds / median) * 10) / 10,
        baseline,
      });
    }
  }
  return result.sort((a, b) => b.ratio - a.ratio);
}

export function rankEquipment(finished) {
  const rows = [...groupBy(finished, (d) => d.equipmentId).values()].map(
    (list) => ({
      equipmentId: list[0].equipmentId,
      equipmentName: list[0].equipmentName,
      lineId: list[0].lineId,
      lineName: list[0].lineName,
      count: list.length,
      totalSeconds: Math.round(
        list.reduce((sum, d) => sum + d.durationSeconds, 0),
      ),
    }),
  );
  if (rows.length === 0) return [];

  const maxCount = rows.reduce((max, row) => Math.max(max, row.count), 1);
  const maxTotal = rows.reduce(
    (max, row) => Math.max(max, row.totalSeconds),
    1,
  );

  return rows
    .map((r) => {
      const score = Math.round(
        (0.5 * (r.count / maxCount) + 0.5 * (r.totalSeconds / maxTotal)) * 100,
      );
      return {
        ...r,
        score,
        level: score >= 70 ? "high" : score >= 40 ? "medium" : "low",
      };
    })
    .sort((a, b) => b.score - a.score || b.totalSeconds - a.totalSeconds)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export function createAnalyticsService(repo) {
  return {
    async getReport({ from, to, ...scope } = {}) {
      const all = await repo.findAll(scope);
      const now = new Date();
      const inPeriod = (d) =>
        d.isActive
          ? (!to || d.startedAt < to) && (!from || from <= now)
          : (!from || d.endedAt >= from) && (!to || d.endedAt < to);

      const anomalies = detectAnomalies(all).filter(inPeriod);
      const ranking = rankEquipment(
        all.filter((d) => !d.isActive && inPeriod(d)),
      );

      return { anomalies, ranking };
    },
  };
}

export const analyticsService = createAnalyticsService(downtimeRepository);
