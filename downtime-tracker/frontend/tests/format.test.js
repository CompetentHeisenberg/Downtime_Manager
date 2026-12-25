import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canEndDowntime,
  formatDuration,
  periodToParams,
  toInputDate,
} from "../src/utils/format.js";

test("Період включає останню дату, зокрема останній день року", () => {
  assert.deepEqual(periodToParams("2025-12-31", "2025-12-31"), {
    from: "2025-12-31",
    to: "2026-01-01",
  });
  assert.deepEqual(periodToParams("", ""), {});
  assert.deepEqual(periodToParams("", "2024-02-28"), { to: "2024-02-29" });
});

test("Київська дата не залежить від часового поясу браузера", () => {
  assert.equal(toInputDate(new Date("2025-07-01T21:30:00Z")), "2025-07-02");
  assert.equal(toInputDate(new Date("2025-01-01T21:30:00Z")), "2025-01-01");
});

test("Журнал та аномалії показують доступні дії за однаковими правилами", () => {
  const stop = { lineId: 1, isActive: true };
  const manager = { role: "line_manager", lineId: 1 };
  assert.equal(canEndDowntime(manager, stop), true);
  assert.equal(canEndDowntime(manager, { ...stop, lineId: 2 }), false);
  assert.equal(canEndDowntime({ role: "unknown" }, stop), false);
  for (const role of ["engineer", "technician", "admin"]) {
    assert.equal(canEndDowntime({ role }, stop), true);
    assert.equal(
      canEndDowntime({ role }, { ...stop, deletedAt: "2025-01-01" }),
      false,
    );
    assert.equal(canEndDowntime({ role }, { ...stop, isActive: false }), false);
  }
});

test("Показує секундну точність для коротких ремонтів", () => {
  assert.equal(formatDuration(1890), "31 хв 30 с");
  assert.equal(formatDuration(-1), "0 с");
});
