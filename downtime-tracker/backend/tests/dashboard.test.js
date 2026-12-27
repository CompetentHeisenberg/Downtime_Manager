import { test } from "node:test";
import assert from "node:assert/strict";
import { calendar, summarize } from "../src/services/dashboardService.js";

test("Календар панелі охоплює київські дні навіть на межі літнього часу", () => {
  assert.deepEqual(calendar(3, new Date("2025-03-30T21:10Z")), [
    "2025-03-29",
    "2025-03-30",
    "2025-03-31",
  ]);
});

test("Доступність визначена лише за запланований час, заявка враховується у простоях", () => {
  const lines = [
    {
      machines: [
        { state: "running" },
        { state: "off" },
        {
          state: "stopped",
          stop: { id: 1, durationSeconds: 8000, isFailure: false },
        },
        {
          state: "repair",
          stop: { id: 2, durationSeconds: 800, isFailure: true, requestId: 3 },
        },
      ],
    },
  ];
  const summary = summarize(
    lines,
    { scheduledSeconds: 400, operatingSeconds: 300 },
    [{ id: 2, isActive: true, severity: "critical" }],
  );
  assert.equal(summary.availability, 75);
  assert.equal(summary.critical[0].id, 2);
  assert.equal(summary.critical.length, 1);
  assert.deepEqual(
    [
      summary.running,
      summary.off,
      summary.stopped,
      summary.requests,
      summary.repairing,
    ],
    [1, 1, 2, 1, 1],
  );
  assert.equal(
    summarize([], { scheduledSeconds: 0, operatingSeconds: 0 }, [])
      .availability,
    null,
  );
});
