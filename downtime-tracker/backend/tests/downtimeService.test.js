import { test } from "node:test";
import assert from "node:assert/strict";
import { createDowntimeService } from "../src/services/downtimeService.js";

const makeRepo = (overrides = {}) => ({
  findEquipment: async () => ({ id: 1, lineId: 1 }),
  reasonExists: async () => true,
  insert: async () => 100,
  findById: async (id) => ({ id, lineId: 1, isActive: true }),
  close: async () => true,
  ...overrides,
});

const admin = { id: 1, role: "admin", lineId: null };
const managerLine2 = { id: 3, role: "line_manager", lineId: 2 };

test("адмін реєструє простій для будь-якої лінії", async () => {
  const service = createDowntimeService(makeRepo());
  const result = await service.register(admin, { equipmentId: 1, reasonId: 1 });
  assert.equal(result.id, 100);
});

test("керівник не може реєструвати простій на чужій лінії (403)", async () => {
  const service = createDowntimeService(makeRepo()); // обладнання з лінії 1
  await assert.rejects(
    service.register(managerLine2, { equipmentId: 1, reasonId: 1 }),
    { status: 403 },
  );
});

test("не можна створити другий активний простій для обладнання (409)", async () => {
  const service = createDowntimeService(makeRepo({ insert: async () => null }));
  await assert.rejects(
    service.register(admin, { equipmentId: 1, reasonId: 1 }),
    { status: 409 },
  );
});

test("повторне завершення простою відхиляється (409)", async () => {
  const service = createDowntimeService(makeRepo({ close: async () => false }));
  await assert.rejects(service.end(admin, 5, "коментар"), { status: 409 });
});
