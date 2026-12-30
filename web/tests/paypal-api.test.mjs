// The PayPal test checkout for plan upgrades through the real route handlers and the in-memory
// database (PGlite). PayPal itself is replaced by a stand-in for fetch, so no network call is made.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";

delete process.env.DATABASE_URL;
delete process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
delete process.env.PAYPAL_CLIENT_SECRET;

const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const customers = await import("../src/app/api/customers/route.ts");
const billingRoute = await import("../src/app/api/billing/route.ts");
const config = await import("../src/app/api/paypal/route.ts");
const paypalRoute = await import("../src/app/api/billing/paypal/route.ts");
const payLink = await import("../src/app/api/billing/pay-link/route.ts");

const post = (body, token) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const get = (path, token) =>
  new Request(`http://localhost${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
const signIn = async (role) => (await (await demo(post({ role }))).json()).token;

// PayPal's sandbox, as the server sees it: the orders it knows about and what each one paid.
const paypal = new Map();
let paypalDown = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (!u.startsWith("https://api-m.sandbox.paypal.com/")) return realFetch(url, init);
  if (paypalDown) throw new TypeError("fetch failed");
  if (u.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "tok" });
  const id = decodeURIComponent(u.split("/").pop());
  const value = paypal.get(id);
  if (!value) return new Response("", { status: 404 });
  return Response.json({
    id,
    status: "COMPLETED",
    purchase_units: [{ amount: { currency_code: "USD", value }, payments: { captures: [{ status: "COMPLETED" }] } }],
  });
};
after(() => {
  globalThis.fetch = realFetch;
});

const setUp = () => {
  process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = "test-client";
  process.env.PAYPAL_CLIENT_SECRET = "test-secret";
};
const tearDown = () => {
  delete process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  delete process.env.PAYPAL_CLIENT_SECRET;
};

describe("PayPal test checkout for plan upgrades", () => {
  let owner;
  let admin;
  const plan = async () => (await (await billingRoute.GET(get("/api/billing", owner))).json()).plan;
  const payPaypal = (planId, paypalOrderId, token = owner) =>
    paypalRoute.POST(post({ plan: planId, paypalOrderId }, token));

  before(async () => {
    owner = await signIn("owner");
    admin = await signIn("admin");
  });
  beforeEach(() => {
    paypalDown = false;
    setUp();
  });
  after(tearDown);

  it("is off without the client ID and secret, and demo-card upgrades work as before", async () => {
    tearDown();
    assert.equal((await (await config.GET()).json()).enabled, false);
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = "test-client";
    assert.equal((await (await config.GET()).json()).enabled, false, "the secret is needed too");
    assert.equal((await payPaypal("scale", "5O190127TN364715T")).status, 409);
    assert.equal(await plan(), "growth");
  });

  it("is on with both set, and only the owner can pay", async () => {
    assert.deepEqual(await (await config.GET()).json(), {
      enabled: true,
      clientId: "test-client",
      rate: 155,
      rateText: "Demo rate: US$1 = J$155",
      sandbox: true,
    });
    assert.equal((await paypalRoute.GET(get("/api/billing/paypal?plan=scale", admin))).status, 403);
    assert.equal((await payPaypal("scale", "5O190127TN364715T", admin)).status, 403);
    const quote = await (await paypalRoute.GET(get("/api/billing/paypal?plan=scale", owner))).json();
    assert.equal(quote.usd_total, "96.13");
    assert.equal(quote.name, "Scale");
    assert.equal((await paypalRoute.GET(get("/api/billing/paypal?plan=growth", owner))).status, 409, "already on it");
  });

  it("changes the plan only after PayPal confirms the exact US dollar price, once per PayPal order", async () => {
    assert.equal((await payPaypal("scale", "../../v1/oauth2")).status, 400);
    assert.equal((await payPaypal("scale", "UNKNOWN0000001")).status, 402);
    paypal.set("GROWTHPRICE0001", "31.61");
    assert.equal((await payPaypal("scale", "GROWTHPRICE0001")).status, 402, "paid the Growth price, not Scale");
    paypal.set("SCALEORDER00001", "96.13");
    paypalDown = true;
    assert.equal((await payPaypal("scale", "SCALEORDER00001")).status, 503);
    paypalDown = false;
    assert.equal(await plan(), "growth", "nothing changed yet");

    const res = await payPaypal("scale", "SCALEORDER00001");
    assert.equal(res.status, 200);
    const b = await res.json();
    assert.equal(b.plan, "scale");
    assert.equal(b.history[0].paypal_order_id, "SCALEORDER00001");
    assert.equal(b.history[0].amount, 14900);
    assert.equal(b.history[0].card_last4, null);
    assert.match(
      b.history[0].note,
      /Scale plan, monthly \(PayPal sandbox order SCALEORDER00001, US\$96\.13 at demo rate/,
    );

    // Back to Growth with the demo card, then try to reuse the same PayPal payment.
    assert.equal((await billingRoute.POST(post({ plan: "growth" }, owner))).status, 200);
    const again = await payPaypal("scale", "SCALEORDER00001");
    assert.equal(again.status, 409);
    assert.match((await again.json()).error, /already been used/);
    assert.equal(await plan(), "growth");
    const starter = await payPaypal("starter", "SCALEORDER00002");
    assert.equal(starter.status, 409, "the usual seat rule still applies before anything else");
    assert.match((await starter.json()).error, /Remove some people first/);
  });

  it("gives the phone app a pay link that pays one plan and is not a sign-in", async () => {
    assert.equal((await payLink.POST(post({ plan: "scale" }, admin))).status, 403);
    assert.equal((await payLink.POST(post({ plan: "starter" }, owner))).status, 409, "too many people for Starter");
    const res = await payLink.POST(post({ plan: "scale" }, owner));
    assert.equal(res.status, 200);
    const url = new URL((await res.json()).url);
    assert.equal(url.pathname, "/pay/plan");
    assert.equal(url.searchParams.get("plan"), "scale");
    const t = url.searchParams.get("t");

    const q = (p) => `/api/billing/paypal?plan=${p}&t=${encodeURIComponent(t)}`;
    assert.equal((await paypalRoute.GET(get(q("scale")))).status, 200);
    assert.equal((await paypalRoute.GET(get(q("growth")))).status, 401, "only the plan in the link");
    assert.equal((await customers.GET(get("/api/customers", t))).status, 401, "a pay link is never a session");

    paypal.set("PHONEORDER00001", "96.13");
    const paid = await paypalRoute.POST(post({ plan: "scale", t, paypalOrderId: "PHONEORDER00001" }));
    assert.equal(paid.status, 200);
    assert.equal((await paid.json()).plan, "scale");
    assert.equal(await plan(), "scale");
  });
});

describe("PayPal repeats of the same payment", () => {
  it("answers a repeat or a simultaneous duplicate of one payment with the plan it paid for, charging once", async () => {
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = "test-client";
    process.env.PAYPAL_CLIENT_SECRET = "test-secret";
    const kemar = await signIn("other");
    paypal.set("REPEATORDER0001", "31.61");
    const pay = () => paypalRoute.POST(post({ plan: "growth", paypalOrderId: "REPEATORDER0001" }, kemar));
    const [a, b] = await Promise.all([pay(), pay()]);
    assert.deepEqual([a.status, b.status], [200, 200]);
    const again = await pay();
    assert.equal(again.status, 200);
    const bill = await again.json();
    assert.equal(bill.plan, "growth");
    assert.equal(bill.history.filter((h) => h.paypal_order_id === "REPEATORDER0001").length, 1, "charged once");
    const owner = await signIn("owner");
    const elsewhere = await paypalRoute.POST(post({ plan: "growth", paypalOrderId: "REPEATORDER0001" }, owner));
    assert.equal(elsewhere.status, 409, "another company can't use it");
    tearDown();
  });
});
