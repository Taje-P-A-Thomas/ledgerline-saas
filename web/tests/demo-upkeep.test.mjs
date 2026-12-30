// Upkeep of the shared demo companies, the schema version gate and PayPal repeats, against the
// in-memory database (PGlite, used whenever DATABASE_URL is unset).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";

delete process.env.DATABASE_URL;

const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const customers = await import("../src/app/api/customers/route.ts");
const { q, runner } = await import("../src/lib/db.ts");
const { tidyDemo, checkDemoRoom, DEMO_DAILY_CAP } = await import("../src/lib/demo.ts");
const { setUpDatabase, schemaIsCurrent } = await import("../src/lib/setup.ts");
const { SCHEMA } = await import("../src/lib/seed.ts");

const post = (body, token) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const signIn = async (role) => (await (await demo(post({ role }))).json()).token;

describe("demo upkeep", () => {
  it("marks the sample companies as demo companies and keeps their plans", async () => {
    await signIn("owner");
    const rows = await q("SELECT name, is_demo, demo_plan FROM companies ORDER BY id");
    assert.deepEqual(
      rows.map((r) => [r.name, r.is_demo, r.demo_plan]),
      [
        ["Blue Mahoe Coffee", true, "growth"],
        ["Mahoe Events", true, "starter"],
        ["Kingston Fix-It", true, "starter"],
      ],
    );
  });

  it("clears visitors' additions after a day and puts the plan back", async () => {
    await q("UPDATE app_jobs SET ran_at = now() - interval '36 hours' WHERE name = 'demo_baseline'");
    const [old] = await q(
      "INSERT INTO customers (company_id, name, created_at) VALUES (1, 'Old Visitor Row', now() - interval '30 hours') RETURNING id",
    );
    const [fresh] = await q("INSERT INTO customers (company_id, name) VALUES (1, 'Fresh Visitor Row') RETURNING id");
    const [seeded] = await q("SELECT id FROM customers WHERE company_id = 1 ORDER BY id LIMIT 1");
    await q("UPDATE companies SET plan = 'starter', plan_changed_at = now() - interval '2 days' WHERE id = 1");
    await q("DELETE FROM app_jobs WHERE name = 'demo_tidy'");

    const run = await runner();
    assert.equal(await tidyDemo(run), true);
    assert.equal(await tidyDemo(run), false, "at most every ten minutes");
    const left = (await q("SELECT id FROM customers WHERE company_id = 1")).map((r) => r.id);
    assert.ok(!left.includes(old.id), "the day-old visitor row is gone");
    assert.ok(left.includes(fresh.id), "today's visitor row stays");
    assert.ok(left.includes(seeded.id), "sample data stays");
    const [co] = await q("SELECT plan FROM companies WHERE id = 1");
    assert.equal(co.plan, "growth");
  });

  it("caps what visitors add to a demo company in a day", async () => {
    const run = await runner();
    await q(
      `INSERT INTO customers (company_id, name) SELECT 2, 'Filler ' || g FROM generate_series(1, ${DEMO_DAILY_CAP}) g`,
    );
    await assert.rejects(checkDemoRoom(run, { id: 2, is_demo: true }, "customers"), /full for today/);
    await checkDemoRoom(run, { id: 2, is_demo: false }, "customers");
    const owner = await signIn("owner");
    await q("UPDATE users SET active_company_id = 2 WHERE email = 'owner@ledgerline.demo'");
    const res = await customers.POST(post({ name: "One Too Many" }, owner));
    assert.equal(res.status, 409);
    assert.match((await res.json()).error, /Sign up free/);
  });
});

describe("schema version", () => {
  it("skips the schema once the version is recorded, and upgrades once", async () => {
    const pg = new PGlite();
    const statements = [];
    const run = async (text, params = []) => {
      statements.push(text);
      return (await pg.query(text, params)).rows;
    };
    let upgrades = 0;
    const seed = async (r) => {
      await r("INSERT INTO companies (id, name) VALUES (1, 'Test')");
      await r("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@test.demo', 'x')");
    };
    const upgrade = async () => void (upgrades += 1);
    assert.equal(await schemaIsCurrent(run, 2), false);
    assert.equal(await setUpDatabase(run, SCHEMA, seed, { version: 2, upgrade }), true);
    assert.equal(await schemaIsCurrent(run, 2), true);
    statements.length = 0;
    assert.equal(await setUpDatabase(run, SCHEMA, seed, { version: 2, upgrade }), false);
    assert.equal(upgrades, 1);
    assert.ok(!statements.some((s) => s.includes("CREATE TABLE")), "no schema statements on a warm database");
    await setUpDatabase(run, SCHEMA, seed, { version: 3, upgrade });
    assert.equal(upgrades, 2, "a new version runs the upgrade again");
  });
});
