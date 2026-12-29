import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { isAlreadyThere, setUpDatabase } from "../src/lib/setup.ts";
import { SCHEMA } from "../src/lib/seed.ts";

const pgError = (code) => Object.assign(new Error(`postgres error ${code}`), { code });

describe("first-run database setup", () => {
  it("treats only the already-exists errors as harmless", () => {
    for (const code of ["23505", "42P07", "42710", "42701"]) assert.equal(isAlreadyThere(pgError(code)), true, code);
    assert.equal(isAlreadyThere(pgError("42601")), false, "a syntax error is not harmless");
    assert.equal(isAlreadyThere(new Error("network down")), false);
    assert.equal(isAlreadyThere(null), false);
  });

  it("skips a schema statement that a second instance raced, and still seeds once", async () => {
    const pg = new PGlite();
    let raced = false;
    const run = async (text, params = []) => {
      if (!raced && text.includes("billing_paypal_order_id_key")) {
        raced = true;
        await pg.query(text, params);
        throw pgError("23505"); // what Postgres says when another instance made the index first
      }
      return (await pg.query(text, params)).rows;
    };
    let seeds = 0;
    const seeded = await setUpDatabase(run, SCHEMA, async (r) => {
      seeds += 1;
      await r("INSERT INTO companies (id, name) VALUES (1, 'Test')");
      await r("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@test.demo', 'x')");
    });
    assert.equal(raced, true);
    assert.equal(seeded, true);
    assert.equal(seeds, 1);
  });

  it("lets only one of two instances that start together seed an empty database", async () => {
    const pg = new PGlite();
    const run = async (text, params = []) => (await pg.query(text, params)).rows;
    let seeds = 0;
    const seed = async (r) => {
      seeds += 1;
      await r("INSERT INTO companies (id, name) VALUES (1, 'Test')");
      await r("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@test.demo', 'x')");
    };
    const results = await Promise.all([setUpDatabase(run, SCHEMA, seed), setUpDatabase(run, SCHEMA, seed)]);
    assert.equal(seeds, 1);
    assert.deepEqual(results.sort(), [false, true]);
    const [{ n }] = (await pg.query("SELECT COUNT(*)::int AS n FROM users")).rows;
    assert.equal(n, 1);
  });

  it("does not seed a database that already has users", async () => {
    const pg = new PGlite();
    const run = async (text, params = []) => (await pg.query(text, params)).rows;
    for (const stmt of SCHEMA) await run(stmt);
    await run("INSERT INTO companies (id, name) VALUES (1, 'Live')");
    await run("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@live.demo', 'x')");
    let seeds = 0;
    assert.equal(await setUpDatabase(run, SCHEMA, async () => void (seeds += 1)), false);
    assert.equal(seeds, 0);
  });

  it("gives the claim back when seeding fails, so the next start can seed", async () => {
    const pg = new PGlite();
    const run = async (text, params = []) => (await pg.query(text, params)).rows;
    await assert.rejects(
      setUpDatabase(run, SCHEMA, async () => {
        throw new Error("seed broke");
      }),
      /seed broke/,
    );
    let seeds = 0;
    assert.equal(
      await setUpDatabase(run, SCHEMA, async (r) => {
        seeds += 1;
        await r("INSERT INTO companies (id, name) VALUES (1, 'Test')");
        await r("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@test.demo', 'x')");
      }),
      true,
    );
    assert.equal(seeds, 1);
  });

  it("rethrows any other error", async () => {
    const run = async () => {
      throw pgError("42601");
    };
    await assert.rejects(
      setUpDatabase(run, ["SELECT 1"], async () => {}),
      /42601/,
    );
  });
});
