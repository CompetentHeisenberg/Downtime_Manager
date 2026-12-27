import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectAnomalies,
  createAnalyticsService,
  rankEquipment,
} from "../src/services/analyticsService.js";

let nextId = 1;
const dt = (minutes, o = {}) => ({
  id: nextId++,
  equipmentId: 1,
  equipmentName: "Конвеєр A",
  lineName: "Лінія 1",
  reasonId: 1,
  reasonName: "Поломка",
  isActive: false,
  endedAt: new Date(),
  durationSeconds: minutes * 60,
  ...o,
});

test("простій на 3 години серед нормальних по 10-20 хв позначається аномалією", () => {
  const normal = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 10, 11].map((m) =>
    dt(m),
  );
  const long = dt(180);

  const result = detectAnomalies([...normal, long]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, long.id);
  assert.equal(result[0].ratio, 12);
  assert.equal(result[0].thresholdSeconds, 1620);
});

test("на малій вибірці (менше 5 простоїв) аномалії не визначаються", () => {
  const result = detectAnomalies([dt(10), dt(12), dt(300)]);
  assert.deepEqual(result, []);
});

test("рейтинг враховує і кількість, і тривалість простоїв", () => {
  const a = [dt(10), dt(10), dt(10)];
  const b = [dt(100, { equipmentId: 2, equipmentName: "Прес" })];

  const ranking = rankEquipment([...a, ...b]);

  assert.equal(ranking[0].equipmentId, 2);
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[0].score, 67);
  assert.equal(ranking[1].score, 65);
});
test("Чутливість, повтори, критичність та контроль активних простоїв", async () => {
  const history = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 14, 40].map((m) =>
    dt(m),
  );
  const service = createAnalyticsService({
    findAll: async () => [
      ...history,
      dt(25, { isActive: true }),
      dt(9, { isActive: true, equipmentId: 2 }),
      dt(60, { reasonId: 3 }),
    ],
  });
  const result = await service.getReport();
  assert.equal(result.analysis.checked, 14);
  assert.equal(result.analysis.insufficient, 1);
  assert.equal(result.analysis.active, 1);
  assert.equal(result.analysis.critical, 1);
  assert.equal(result.analysis.excessSeconds, 35 * 60);
  assert.equal(result.watch[0].remainingSeconds, 6 * 60);
  assert.equal(result.watch[0].baseline, "reason");
  assert.deepEqual(
    result.anomalies.map((a) => [
      a.severity,
      a.occurrences,
      a.sampleSize,
      a.limitSeconds,
    ]),
    [
      ["critical", 2, 12, 900],
      ["high", 2, 12, 900],
    ],
  );
  assert.equal(
    (await service.getReport({ sensitivity: "sensitive" })).anomalies.length,
    3,
  );
  assert.equal(
    (await service.getReport({ sensitivity: "strict" })).anomalies[1].severity,
    "warning",
  );
});
