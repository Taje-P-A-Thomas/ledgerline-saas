// Exercises the real route handlers against the app's built-in in-memory database
// (PGlite, used whenever DATABASE_URL is unset), seeded with the demo company.
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

delete process.env.DATABASE_URL;

const { POST: login } = await import("../src/app/api/auth/login/route.ts");
const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const customers = await import("../src/app/api/customers/route.ts");
const invoices = await import("../src/app/api/invoices/route.ts");
const { GET: preview } = await import("../src/app/api/preview/route.ts");
const invoice = await import("../src/app/api/invoices/[id]/route.ts");

const json = (body, token) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const get = (path, token) => new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${token}` } });

async function signIn(role) {
  const res = await demo(json({ role }));
  assert.equal(res.status, 200);
  return (await res.json()).token;
}

describe("API routes", () => {
  let owner;
  let viewer;
  before(async () => {
    owner = await signIn("owner");
    viewer = await signIn("viewer");
  });

  it("signs in with email and password and sets a session cookie", async () => {
    const res = await login(json({ email: "OWNER@ledgerline.demo", password: "demo1234" }));
    assert.equal(res.status, 200);
    assert.ok((await res.json()).token);
    assert.match(res.headers.get("set-cookie"), /^ll_session=.+HttpOnly/);
  });

  it("refuses a wrong password with a clear message", async () => {
    const res = await login(json({ email: "owner@ledgerline.demo", password: "nope" }));
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: "That email and password don't match." });
  });

  it("refuses an unknown demo role", async () => {
    const res = await demo(json({ role: "superuser" }));
    assert.equal(res.status, 400);
  });

  it("needs a valid token for company data", async () => {
    const res = await customers.GET(get("/api/customers", "not-a-token"));
    assert.equal(res.status, 401);
  });

  it("lists only the caller's company customers", async () => {
    const res = await customers.GET(get("/api/customers", owner));
    assert.equal(res.status, 200);
    const { customers: list } = await res.json();
    assert.ok(list.length > 0);
    for (const c of list) assert.equal(typeof c.name, "string");
  });

  it("keeps each company's data away from other companies", async () => {
    const other = await signIn("other");
    const mine = (await (await customers.GET(get("/api/customers", owner))).json()).customers;
    const theirs = (await (await customers.GET(get("/api/customers", other))).json()).customers;
    const mineIds = new Set(mine.map((c) => c.id));
    assert.ok(
      theirs.every((c) => !mineIds.has(c.id)),
      "no shared customers",
    );
    const { invoices: ownerInvoices } = await (await invoices.GET(get("/api/invoices", owner))).json();
    assert.ok(ownerInvoices.length > 0);
    const params = { params: Promise.resolve({ id: String(ownerInvoices[0].id) }) };
    assert.equal((await invoice.GET(get(`/api/invoices/${ownerInvoices[0].id}`, other), params)).status, 404);
    assert.equal((await invoice.GET(get(`/api/invoices/${ownerInvoices[0].id}`, owner), params)).status, 200);
  });

  it("validates new customers and blocks viewers", async () => {
    let res = await customers.POST(json({ name: "Bob's Bakery", email: "not-an-email" }, owner));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, "That email doesn't look right.");
    res = await customers.POST(json({ name: "Viewer Try" }, viewer));
    assert.equal(res.status, 403);
    res = await customers.POST(json({ name: "Bob's Bakery", email: "bob@bakery.jm" }, owner));
    assert.equal(res.status, 200);
    assert.equal(typeof (await res.json()).id, "number");
  });

  it("creates invoices with cleaned line items and a computed total", async () => {
    const { customers: list } = await (await customers.GET(get("/api/customers", owner))).json();
    const res = await invoices.POST(
      json(
        {
          customerId: list[0].id,
          items: [
            { desc: "  Website design  ", qty: 2, price: 15000 },
            { desc: "Hosting", qty: 0, price: 2500.6 },
            { desc: "", qty: 1, price: 999 },
          ],
          dueInDays: 400,
        },
        owner,
      ),
    );
    assert.equal(res.status, 200);
    const { id } = await res.json();
    const { invoices: all } = await (await invoices.GET(get("/api/invoices?status=draft", owner))).json();
    const inv = all.find((i) => i.id === id);
    assert.ok(inv, "new invoice is listed as a draft");
    assert.deepEqual(inv.items, [
      { desc: "Website design", qty: 2, price: 15000 },
      { desc: "Hosting", qty: 1, price: 2501 },
    ]);
    assert.equal(inv.total, 32501);
    assert.match(inv.label, /^INV-\d{4}$/);
  });

  it("rejects an invoice with no usable lines", async () => {
    const { customers: list } = await (await customers.GET(get("/api/customers", owner))).json();
    const res = await invoices.POST(json({ customerId: list[0].id, items: [{ desc: "Free", price: 0 }] }, owner));
    assert.equal(res.status, 400);
  });

  it("serves public preview totals without names", async () => {
    const res = await preview();
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(Object.keys(body.kpis).sort(), ["outstanding", "revenue", "spent"]);
    assert.equal(body.months.length, 6);
  });

  it("turns sign-in off (503, no cookie) on a deployed server with no SESSION_SECRET", async () => {
    const saved = { VERCEL: process.env.VERCEL, SESSION_SECRET: process.env.SESSION_SECRET };
    process.env.VERCEL = "1";
    delete process.env.SESSION_SECRET;
    try {
      const res = await demo(json({ role: "owner" }));
      assert.equal(res.status, 503);
      assert.equal(res.headers.get("set-cookie"), null);
      assert.doesNotMatch((await res.json()).error, /SESSION_SECRET/);
      assert.equal(
        (await customers.GET(get("/api/customers", owner))).status,
        503,
        "old tokens are not trusted either",
      );
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
