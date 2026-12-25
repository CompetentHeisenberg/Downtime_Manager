import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createUserService } from "../src/services/userService.js";
import { createStatsService } from "../src/services/statsService.js";

const hasher = { hash: async (p) => `hash:${p}` };

const makeUserRepo = (overrides = {}) => ({
  lineExists: async () => true,
  findById: async (id) => ({
    id,
    fullName: "Тест",
    role: "admin",
    lineId: null,
    isActive: true,
  }),
  insert: async () => 10,
  update: async () => {},
  ...overrides,
});

test("керівника лінії не можна створити без лінії (400)", async () => {
  const service = createUserService(makeUserRepo(), hasher);
  await assert.rejects(
    service.create({
      fullName: "Іван",
      email: "ivan@example.com",
      password: randomUUID(),
      role: "line_manager",
      lineId: null,
    }),
    { status: 400 },
  );
});

test("адмін не може деактивувати сам себе (400)", async () => {
  const service = createUserService(makeUserRepo(), hasher);
  await assert.rejects(service.update({ id: 1 }, 1, { isActive: false }), {
    status: 400,
  });
});

test("статистика відхиляє період, де початок пізніше за кінець (400)", async () => {
  const service = createStatsService({});
  await assert.rejects(
    service.getStats({
      from: new Date("2027-02-01"),
      to: new Date("2026-01-01"),
    }),
    { status: 400 },
  );
});
