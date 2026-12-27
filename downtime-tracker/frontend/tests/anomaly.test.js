import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, selectAnomalies } from "../src/utils/anomaly.js";

test("Симулятор перевіряє обидва пороги, межі критичності та неповну історію", () => {
  const limits = {
    thresholdSeconds: 10,
    ratioFloorSeconds: 12,
    limitSeconds: 12,
    highSeconds: 18,
    criticalSeconds: 24,
  };
  assert.deepEqual(
    [11, 12, 17, 18, 24].map((t) => evaluate(limits, t)),
    ["normal", "warning", "warning", "high", "critical"],
  );
  assert.equal(evaluate({ ...limits, thresholdSeconds: 12 }, 12), "normal");
  assert.equal(evaluate({}, 18), null);
  assert.equal(evaluate(limits, NaN), null);
});
test("Пошук за причиною враховує стан, рівень та пріоритет", () => {
  const common = {
    reasonName: "Відмова",
    lineName: "Лінія 1",
    equipmentName: "A",
    severity: "high",
    durationSeconds: 12,
    limitSeconds: 7,
  };
  const rows = [
    { ...common, isActive: false },
    { ...common, isActive: true },
    { ...common, isActive: true, severity: "critical" },
  ];
  const filters = { search: " відм ", status: "active", severity: "high" };
  assert.deepEqual(selectAnomalies(rows, filters), [rows[1]]);
  assert.equal(selectAnomalies(rows, { search: "" })[0].isActive, true);
  assert.equal(rows[0].isActive, false);
});
