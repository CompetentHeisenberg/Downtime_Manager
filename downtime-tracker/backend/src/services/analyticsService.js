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

export const profiles = {
  sensitive: { iqrK: 1, minRatio: 1.25 },
  standard: { iqrK: 1.5, minRatio: 1.5 },
  strict: { iqrK: 2.5, minRatio: 2 },
};

const pairKey = (d) => `${d.equipmentId}:${d.reasonId}`;

function getBounds(group, { iqrK, minRatio }) {
  const sorted = group.map((d) => d.durationSeconds).sort((a, b) => a - b);
  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const medianSeconds = percentile(sorted, 0.5);
  if (medianSeconds <= 0) return null;
  const thresholdSeconds = q3 + iqrK * (q3 - q1);
  const ratioFloorSeconds = medianSeconds * minRatio;
  const limitSeconds = Math.max(thresholdSeconds, ratioFloorSeconds);
  return {
    q1,
    q3,
    medianSeconds,
    thresholdSeconds,
    ratioFloorSeconds,
    limitSeconds,
    highSeconds: limitSeconds * 1.5,
    criticalSeconds: limitSeconds * 2,
  };
}

function analyze(history, selected, inPeriod, { minSamples = 5, ...settings }) {
  const finished = history.filter((d) => !d.isActive);
  const pairs = groupBy(finished, pairKey);
  const reasons = groupBy(finished, (d) => d.reasonId);
  const bounds = new Map();
  const profilesByPair = new Map();
  const anomalies = [];
  const watch = [];
  let insufficient = 0;
  let checked = 0;

  for (const d of selected) {
    const key = pairKey(d);
    if (!profilesByPair.has(key)) {
      const pair = pairs.get(key) ?? [];
      const usePair = pair.length >= minSamples;
      const group = usePair ? pair : (reasons.get(d.reasonId) ?? []);
      if (!bounds.has(group)) {
        bounds.set(
          group,
          group.length >= minSamples ? getBounds(group, settings) : null,
        );
      }
      profilesByPair.set(key, {
        equipmentId: d.equipmentId,
        equipmentName: d.equipmentName,
        lineName: d.lineName,
        reasonId: d.reasonId,
        reasonName: d.reasonName,
        baseline: usePair ? "equipment_reason" : "reason",
        sampleSize: group.length,
        ...bounds.get(group),
      });
    }
    if (!inPeriod(d)) continue;
    const profile = profilesByPair.get(key);
    if (!profile.limitSeconds) {
      insufficient++;
      continue;
    }
    checked++;
    const seconds = d.durationSeconds;
    if (
      seconds <= profile.thresholdSeconds ||
      seconds < profile.ratioFloorSeconds
    ) {
      if (d.isActive)
        watch.push({
          ...d,
          ...profile,
          remainingSeconds: profile.limitSeconds - seconds,
        });
      continue;
    }
    const severity =
      seconds >= profile.criticalSeconds
        ? "critical"
        : seconds >= profile.highSeconds
          ? "high"
          : "warning";
    anomalies.push({
      ...d,
      ...profile,
      severity,
      ratio: Math.round((seconds / profile.medianSeconds) * 10) / 10,
      excessSeconds: seconds - profile.limitSeconds,
    });
  }
  const repeats = groupBy(anomalies, pairKey);
  for (const a of anomalies) a.occurrences = repeats.get(pairKey(a)).length;

  return {
    anomalies: anomalies.sort((a, b) => b.ratio - a.ratio),
    watch: watch.sort((a, b) => a.remainingSeconds - b.remainingSeconds),
    baselines: [...profilesByPair.values()].sort(
      (a, b) =>
        Number(Boolean(b.limitSeconds)) - Number(Boolean(a.limitSeconds)) ||
        b.sampleSize - a.sampleSize ||
        a.equipmentId - b.equipmentId ||
        a.reasonId - b.reasonId,
    ),
    analysis: {
      ...settings,
      minSamples,
      checked,
      insufficient,
      active: anomalies.filter((a) => a.isActive).length,
      critical: anomalies.filter((a) => a.severity === "critical").length,
      excessSeconds: anomalies.reduce((sum, a) => sum + a.excessSeconds, 0),
    },
  };
}

export function detectAnomalies(downtimes, options = {}) {
  return analyze(downtimes, downtimes, () => true, {
    ...profiles.standard,
    ...options,
  }).anomalies;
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
    async getReport({ from, to, sensitivity = "standard", ...scope } = {}) {
      const history = await repo.findAll(scope, { includePeers: true });
      const all = history.filter(
        (d) =>
          (!scope.lineId || d.lineId === scope.lineId) &&
          (!scope.equipmentId || d.equipmentId === scope.equipmentId),
      );
      const now = new Date();
      const inPeriod = (d) =>
        d.isActive
          ? (!to || d.startedAt < to) && (!from || from <= now)
          : (!from || d.endedAt >= from) && (!to || d.endedAt < to);

      const result = analyze(history, all, inPeriod, profiles[sensitivity]);
      const ranking = rankEquipment(
        all.filter((d) => !d.isActive && inPeriod(d)),
      );

      return { ...result, ranking };
    },
  };
}

export const analyticsService = createAnalyticsService(downtimeRepository);
