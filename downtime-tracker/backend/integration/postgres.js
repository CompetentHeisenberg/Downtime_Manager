import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { once } from "node:events";

const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  throw new Error("Use a local PostgreSQL instance for integration tests");
const schema = "test_" + randomUUID().replaceAll("-", "");
url.searchParams.set(
  "options",
  "-c search_path=" + schema + " -c timezone=UTC",
);
process.env.DATABASE_URL = url.href;
process.env.DB_SCHEMA = schema;
process.env.JWT_SECRET = randomUUID();
process.env.DEMO_PASSWORD = randomUUID();
const { pool, query } = await import("../src/db.js");
const { default: app } = await import("../src/app.js");
const ddl = await readFile(new URL("../schema.sql", import.meta.url), "utf8");

let server,
  api,
  admin,
  manager,
  engineer,
  line,
  machine,
  other,
  failure,
  planned;
let created = false;

async function request(
  path,
  { method = "GET", body, cookie = admin, status = 200 } = {},
) {
  const response = await fetch(api + path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie ?? "" },
    body: JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json();
  assert.equal(response.status, status, method + " " + path.split("?")[0]);
  assert.equal(response.headers.get("cache-control"), "no-store");
  if (path === "/auth/login") {
    assert.ok(response.headers.get("set-cookie")?.includes("HttpOnly"));
    assert.deepEqual(Object.keys(data), ["user"]);
    assert.deepEqual(Object.keys(data.user).sort(), [
      "email",
      "fullName",
      "id",
      "lineId",
      "role",
    ]);
  }
  return path === "/auth/login"
    ? response.headers.get("set-cookie").split(";")[0]
    : data;
}
const login = (email) =>
  request("/auth/login", {
    method: "POST",
    body: {
      email: email + "@example.com",
      password: process.env.DEMO_PASSWORD,
    },
  });
const create = (type, body) =>
  request("/catalog/" + type, { method: "POST", status: 201, body });

before(async () => {
  await query("CREATE SCHEMA " + schema);
  created = true;
  assert.equal(
    (await query("SELECT current_schema() AS name")).rows[0].name,
    schema,
  );
  await query(ddl);
  const bcrypt = (await import("bcryptjs")).default;
  const hash = await bcrypt.hash(process.env.DEMO_PASSWORD, 4);
  await query(
    `INSERT INTO users(full_name,email,password_hash,role)
    VALUES ('Admin','admin@example.com',$1,'admin')`,
    [hash],
  );
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  api = "http://127.0.0.1:" + server.address().port + "/api";
  admin = await login("admin");
  line = await create("lines", { name: "L1" });
  const line2 = await create("lines", { name: "L2" });
  machine = await create("equipment", { name: "E1", lineId: line.id });
  other = await create("equipment", {
    name: "E2",
    lineId: line2.id,
    workFrom: "08:00",
    workTo: "16:00",
  });
  failure = await create("reasons", { name: "F", isFailure: true });
  planned = await create("reasons", { name: "P" });
  for (const [name, role] of [
    ["manager", "line_manager"],
    ["engineer", "engineer"],
  ]) {
    await request("/users", {
      method: "POST",
      status: 201,
      body: {
        fullName: name,
        email: name + "@example.com",
        password: process.env.DEMO_PASSWORD,
        role,
        lineId: role === "line_manager" ? line.id : null,
      },
    });
  }
  manager = await login("manager");
  engineer = await login("engineer");
  await query(ddl);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  try {
    if (created) await query("DROP SCHEMA " + schema + " CASCADE");
  } finally {
    await pool.end();
  }
});

test("Профіль і список користувачів не повертають облікових секретів", async () => {
  const { user } = await request("/auth/me", { cookie: manager });
  const { items } = await request("/users");
  assert.ok(items.length > 0);
  for (const record of [user, ...items]) {
    assert.ok(
      !Object.keys(record).some((key) =>
        /password|hash|secret|token/i.test(key),
      ),
    );
  }
  await request("/users", { cookie: manager, status: 403 });
});

test("API rejects invalid periods, malformed IDs and oversized pages", async () => {
  for (const path of ["/stats", "/analytics", "/downtimes"]) {
    for (const q of [
      "from=2025-02-29",
      "from=2026-04-02&to=2026-04-01",
      "from=2026-01-01&to=2026-01-01",
    ])
      await request(path + "?" + q, { status: 400 });
  }
  await request("/downtimes?limit=500", { status: 400 });
  await request("/downtimes/bad/end", { method: "PATCH", status: 400 });
  await request("/downtimes", { cookie: "", status: 401 });
});

test("roles, duplicate registration, archive, recovery and conflict with another stop", async () => {
  const body = { equipmentId: machine.id, reasonId: failure.id };
  await request("/downtimes", {
    method: "POST",
    cookie: engineer,
    body,
    status: 403,
  });
  await request("/downtimes", {
    method: "POST",
    cookie: manager,
    body: { ...body, equipmentId: other.id },
    status: 403,
  });
  const first = await request("/downtimes", {
    method: "POST",
    cookie: manager,
    body,
    status: 201,
  });
  const path = "/downtimes/" + first.id;
  await request("/downtimes", { method: "POST", body, status: 409 });
  await request(path, { method: "DELETE", cookie: manager, status: 403 });
  await request(path, { method: "DELETE", status: 204 });
  assert.equal((await request("/downtimes")).total, 0);
  assert.equal((await request("/stats")).activeNow, 0);
  await request("/downtimes?archive=true", { cookie: engineer, status: 403 });
  assert.equal((await request("/downtimes?archive=true")).total, 1);
  await request(path + "/restore", {
    method: "PATCH",
    cookie: manager,
    status: 403,
  });
  await request(path + "/restore", { method: "PATCH", status: 204 });
  await request(path, { method: "DELETE", status: 204 });
  const second = await request("/downtimes", {
    method: "POST",
    body,
    status: 201,
  });
  await request(path + "/restore", { method: "PATCH", status: 409 });
  const end = "/downtimes/" + second.id + "/end";
  await request(end, {
    method: "PATCH",
    body: { repairSeconds: 86400 },
    status: 400,
  });
  await query(
    "UPDATE downtimes SET started_at = now() - interval '10 minutes' WHERE id = $1",
    [second.id],
  );
  const closed = await request(end, {
    method: "PATCH",
    cookie: engineer,
    body: { comment: "OK", repairSeconds: 120 },
  });
  assert.equal(closed.isActive, false);
  assert.equal(closed.comment, "OK");
  assert.equal(closed.repairSeconds, 120);
  const kpi = await request("/stats");
  assert.equal(kpi.mttrSeconds, 120);
  assert.equal(kpi.summary.estimatedRepairs, 0);
  await request(end, { method: "PATCH", status: 409 });
  await request("/downtimes/" + second.id, { method: "DELETE", status: 204 });
  assert.equal((await request("/analytics")).ranking.length, 0);
});

test("Kyiv day, shift boundaries, stopped time, completed repairs and analytics scope", async () => {
  const period = "?from=2025-01-15&to=2025-01-16";
  await query(
    `INSERT INTO downtimes (equipment_id, reason_id, started_at, ended_at, created_by, closed_by)
    VALUES ($1,$3,'2025-01-14 21:00Z','2025-01-14 23:00Z',1,1),
           ($1,$3,'2025-01-15 05:00Z','2025-01-15 06:00Z',1,1),
           ($1,$4,'2025-01-15 14:00Z','2025-01-15 17:00Z',1,1),
           ($2,$3,'2025-01-15 12:00Z','2025-01-15 14:00Z',1,1),
           ($2,$4,'2025-01-15 16:00Z','2025-01-15 18:00Z',1,1)`,
    [machine.id, other.id, failure.id, planned.id],
  );
  const stats = await request("/stats" + period);
  assert.equal(stats.summary.count, 5);
  assert.deepEqual(stats.trend, [
    { date: "2025-01-15", count: 5, totalSeconds: 36000 },
  ]);
  assert.equal(stats.summary.repairCount, 3);
  assert.equal(stats.summary.estimatedRepairs, 3);
  assert.equal(stats.mttrSeconds, 6000);
  assert.equal(stats.failureCount, 2);
  assert.equal(stats.operatingSeconds, (24 - 5 + 8 - 2) * 3600);
  assert.equal(stats.mtbfSeconds, 45000);
  const scoped = period + "&lineId=" + line.id + "&equipmentId=" + machine.id;
  const report = await request("/analytics" + scoped);
  assert.equal(report.ranking.length, 1);
  assert.equal(report.ranking[0].count, 3);
  assert.equal(
    (await request("/downtimes" + scoped + "&basis=ended")).total,
    3,
  );
  assert.equal((await request("/downtimes" + scoped)).total, 2);
  const empty = await request("/stats?from=2024-01-01&to=2024-01-02");
  assert.equal(empty.mtbfSeconds, null);
  assert.equal(empty.mttrSeconds, null);
});

test("overnight shift and short Kyiv daylight-saving day", async () => {
  await request("/catalog/equipment/" + other.id, {
    method: "PATCH",
    body: { workFrom: "22:00", workTo: "06:00" },
  });
  const data = await request("/stats?from=2025-03-30&to=2025-03-31");
  assert.equal(data.operatingSeconds, (23 + 7) * 3600);
});
