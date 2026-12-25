import { test } from "node:test";
import assert from "node:assert/strict";
import { filterSchema, kyivMidnight } from "../src/routes/filters.js";
import {
  createAnalyticsService,
  detectAnomalies,
} from "../src/services/analyticsService.js";
import { createDowntimeService } from "../src/services/downtimeService.js";

test("Зміна годинника в Києві дає добу в 23 або 25 годин", () => {
  for (const [from, to, hours] of [
    ["2025-03-30", "2025-03-31", 23],
    ["2025-10-26", "2025-10-27", 25],
  ]) {
    assert.equal((kyivMidnight(to) - kyivMidnight(from)) / 3600000, hours);
  }
});

test("Фільтр приймає однозначні дати і відхиляє двозначні або неможливі", () => {
  const schema = filterSchema();
  for (const from of ["2025-11-31", "2025-01-01T15:00", "not-a-date", ""]) {
    assert.equal(schema.safeParse({ from }).success, false);
  }
  assert.equal(
    schema.parse({ from: "2025-10-01T00:00:00+03:00" }).from.toISOString(),
    "2025-09-30T21:00:00.000Z",
  );
});

test("Базова вибірка для IQR використовує історію, а звіт обмежений вибраним періодом", async () => {
  const now = new Date("2025-06-20T12:00Z");
  const stop = {
    equipmentId: 1,
    lineId: 7,
    reasonId: 2,
    isActive: false,
    durationSeconds: 30,
  };
  const history = Array.from({ length: 10 }, (_, id) => ({
    ...stop,
    id,
    endedAt: new Date("2025-05-01T12:00Z"),
  }));
  const service = createAnalyticsService({
    async findAll(scope) {
      assert.deepEqual(scope, { lineId: 7, equipmentId: 1 });
      return [
        ...history,
        { ...stop, id: 11, durationSeconds: 300, endedAt: now },
        {
          ...stop,
          id: 12,
          durationSeconds: 400,
          isActive: true,
          startedAt: new Date("2025-08-01T12:00Z"),
        },
      ];
    },
  });
  const report = await service.getReport({
    from: kyivMidnight("2025-06-20"),
    to: kyivMidnight("2025-06-21"),
    lineId: 7,
    equipmentId: 1,
  });
  assert.deepEqual(
    report.anomalies.map((a) => [a.id, a.lineId]),
    [[11, 7]],
  );
  assert.equal(report.ranking[0].count, 1);
});

test("Мала вибірка по машині використовує медіану за причиною", () => {
  const group = Array.from({ length: 6 }, (_, id) => ({
    id,
    equipmentId: id,
    reasonId: 1,
    durationSeconds: id === 5 ? 300 : 30,
  }));
  assert.equal(detectAnomalies(group)[0].baseline, "reason");
});

test("Не можна вказати ремонт для простою без відмови", async () => {
  const service = createDowntimeService({
    findById: async () => ({ isFailure: false }),
  });
  await assert.rejects(service.end({ role: "technician" }, 1, "", 20), {
    status: 400,
  });
});
