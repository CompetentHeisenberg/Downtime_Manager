import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectAnomalies,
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
  assert.equal(result[0].thresholdSeconds, 1620); // 27 хв
});

test("на малій вибірці (менше 5 простоїв) аномалії не визначаються", () => {
  const result = detectAnomalies([dt(10), dt(12), dt(300)]);
  assert.deepEqual(result, []);
});

test("рейтинг враховує і кількість, і тривалість простоїв", () => {
  const a = [dt(10), dt(10), dt(10)]; // 3 простої по 10 хв
  const b = [dt(100, { equipmentId: 2, equipmentName: "Прес" })]; // 1 простій на 100 хв

  const ranking = rankEquipment([...a, ...b]);

  assert.equal(ranking[0].equipmentId, 2);
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[0].score, 67);
  assert.equal(ranking[1].score, 65);
});
