// The platform console and data export, through the real route handlers and the in-memory
// database (PGlite, used whenever DATABASE_URL is unset).
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

delete process.env.DATABASE_URL;
delete process.env.ADMIN_EMAILS;

const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const { POST: signup } = await import("../src/app/api/auth/signup/route.ts");
const platform = await import("../src/app/api/platform/route.ts");
const exporter = await import("../src/app/api/export/route.ts");
const { GET: me } = await import("../src/app/api/me/route.ts");
const { tenantHealth } = await import("../src/lib/platform.ts");
const { csvCell, toCsv, exportFileName } = await import("../src/lib/export.ts");

const post = (body, ip = "192.0.2.1") =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
const get = (path, token) => new Request(`http://localhost${path}`, { headers: { authorization: `Bearer ${token}` } });
const signIn = async (role) => (await (await demo(post({ role }))).json()).token;

after(() => delete process.env.ADMIN_EMAILS);

describe("platform console", () => {
  it("is closed to company owners and signed-out visitors", async () => {
    assert.equal((await platform.GET(get("/api/platform", await signIn("owner")))).status, 403);
    assert.equal((await platform.GET(get("/api/platform", "not-a-token"))).status, 401);
  });

  it("shows the demo operator every tenant, with real customers' companies anonymised", async () => {
    const real = await signup(
      post({ name: "Real Owner", email: "real@example.com", password: "longenough", company: "Real Bakery" }),
    );
    assert.equal(real.status, 200);
    const ops = await signIn("ops");
    const who = await (await me(get("/api/me", ops))).json();
    assert.equal(who.platform, "demo_operator");
    assert.equal(who.company, null);

    const res = await platform.GET(get("/api/platform", ops));
    assert.equal(res.status, 200);
    const d = await res.json();
    assert.equal(d.full, false);
    assert.equal(d.totals.tenants, 4);
    assert.equal(d.totals.paying, 1);
    assert.equal(d.totals.mrr, 4900, "Blue Mahoe Coffee on Growth");
    const names = d.tenants.map((t) => t.name);
    assert.ok(names.includes("Blue Mahoe Coffee"), "sample companies keep their names");
    assert.ok(!names.includes("Real Bakery"), "a real sign-up is anonymised");
    const anon = d.tenants.find((t) => t.name.startsWith("Customer company #"));
    assert.equal(anon.owner, null);
    assert.equal(anon.owner_email, null);
    assert.equal(d.months.length, 6);
    assert.equal(d.plans.find((p) => p.id === "starter").tenants, 3);

    const filtered = await (await platform.GET(get("/api/platform?plan=growth", ops))).json();
    assert.deepEqual(
      filtered.tenants.map((t) => t.name),
      ["Blue Mahoe Coffee"],
    );
  });

  it("gives an ADMIN_EMAILS operator the full view with owners' emails", async () => {
    const res = await signup(
      post(
        { name: "Platform Admin", email: "boss@example.com", password: "longenough", company: "Boss Co" },
        "192.0.2.2",
      ),
    );
    const token = (await res.json()).token;
    assert.equal((await platform.GET(get("/api/platform", token))).status, 403);
    process.env.ADMIN_EMAILS = "someone@else.com, BOSS@example.com";
    const d = await (await platform.GET(get("/api/platform", token))).json();
    assert.equal(d.full, true);
    const bakery = d.tenants.find((t) => t.name === "Real Bakery");
    assert.equal(bakery.owner_email, "real@example.com");
  });

  it("flags tenants that need attention", () => {
    const base = {
      plan: "growth",
      renews_on: "2026-12-01",
      card_last4: null,
      last_paypal: null,
      seats: 10,
      invoices_month: 3,
    };
    assert.deepEqual(tenantHealth(base, "2026-12-30"), ["past_due", "no_payment", "seats_full"]);
    assert.deepEqual(tenantHealth({ ...base, renews_on: "2027-01-04", last_paypal: true, seats: 2 }, "2026-12-30"), [
      "renews_soon",
    ]);
    assert.deepEqual(
      tenantHealth({ ...base, plan: "starter", renews_on: null, seats: 1, invoices_month: 10 }, "2026-12-30"),
      ["invoices_full"],
    );
  });
});

describe("data export", () => {
  it("downloads all of the company's data as JSON, and nothing from other companies", async () => {
    const res = await exporter.GET(get("/api/export", await signIn("viewer")));
    assert.equal(res.status, 200);
    assert.match(
      res.headers.get("content-disposition"),
      /attachment; filename="blue-mahoe-coffee-all-data-\d{4}-\d\d-\d\d\.json"/,
    );
    const d = JSON.parse(await res.text());
    assert.equal(d.company.name, "Blue Mahoe Coffee");
    assert.ok(d.invoices.length > 10);
    assert.ok(d.team.every((m) => !("password_hash" in m)));
    assert.ok(!JSON.stringify(d).includes("kingstonfixit"), "no other company's people");
  });

  it("downloads one table as CSV", async () => {
    const res = await exporter.GET(get("/api/export?table=expenses", await signIn("member")));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/csv/);
    const lines = (await res.text()).trim().split("\r\n");
    assert.equal(lines[0], "spent_on,category,vendor,amount,created_by");
    assert.ok(lines.length > 5);
    assert.equal((await exporter.GET(get("/api/export?table=users", await signIn("member")))).status, 400);
  });

  it("writes safe CSV cells and file names", () => {
    assert.equal(csvCell('He said "hi", then left'), '"He said ""hi"", then left"');
    assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(csvCell(null), "");
    assert.equal(toCsv(["a", "b"], [{ a: 1, b: "x\ny" }]), 'a,b\r\n1,"x\ny"\r\n');
    assert.match(exportFileName("Mahoe & Co!", "invoices", "csv"), /^mahoe-co-invoices-\d{4}-\d\d-\d\d\.csv$/);
  });
});
