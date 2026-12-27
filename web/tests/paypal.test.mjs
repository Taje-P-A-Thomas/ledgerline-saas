import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  capturedOrderId,
  isPaypalEnabled,
  isPaypalOrderId,
  JMD_PER_USD,
  paypalOrder,
  paypalSdkUrl,
  usdCentsForJmd,
  usdValue,
} from "../src/lib/paypal.ts";
import {
  orderMatches,
  paypalApiBase,
  paypalCredentials,
  paypalReady,
  verifyPaypalOrder,
} from "../src/lib/paypalVerify.ts";

const ID = "5O190127TN364715T";
const env = { NEXT_PUBLIC_PAYPAL_CLIENT_ID: "client", PAYPAL_CLIENT_SECRET: "secret" };
const order = (over = {}) => ({
  id: ID,
  status: "COMPLETED",
  purchase_units: [
    { amount: { currency_code: "USD", value: "31.61" }, payments: { captures: [{ status: "COMPLETED" }] } },
  ],
  ...over,
});

// A stand-in for fetch that answers the token call, then the order call, and records both.
function fakeFetch(orderAnswer, tokenAnswer = () => Response.json({ access_token: "tok" })) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/v1/oauth2/token")) return tokenAnswer();
    return orderAnswer();
  };
  return { fn, calls };
}

describe("PayPal helpers", () => {
  it("is only offered with a client ID", () => {
    assert.equal(isPaypalEnabled(undefined), false);
    assert.equal(isPaypalEnabled("  "), false);
    assert.equal(isPaypalEnabled("abc"), true);
    assert.equal(paypalSdkUrl("a b"), "https://www.paypal.com/sdk/js?client-id=a%20b&currency=USD&intent=capture");
  });

  it("charges the plan price in US dollars at the fixed demo rate", () => {
    assert.equal(JMD_PER_USD, 155);
    assert.equal(usdValue(usdCentsForJmd(4900)), "31.61"); // Growth
    assert.equal(usdValue(usdCentsForJmd(14900)), "96.13"); // Scale
  });

  it("builds a one-unit USD order and trims the description", () => {
    const o = paypalOrder("x".repeat(200), 3161);
    assert.equal(o.intent, "CAPTURE");
    assert.deepEqual(o.purchase_units[0].amount, { currency_code: "USD", value: "31.61" });
    assert.equal(o.purchase_units[0].description.length, 127);
  });

  it("only counts completed captures and real-looking order ids", () => {
    assert.equal(capturedOrderId({ status: "COMPLETED", id: ID }), ID);
    assert.equal(capturedOrderId({ status: "APPROVED", id: ID }), null);
    assert.equal(isPaypalOrderId(ID), true);
    for (const bad of ["", "short", "has space 12345", "../../v1/x", 12345678, null])
      assert.equal(isPaypalOrderId(bad), false);
  });
});

describe("PayPal server check", () => {
  it("uses the sandbox unless PAYPAL_ENV is live, and needs both a client ID and a secret", () => {
    assert.equal(paypalApiBase({}), "https://api-m.sandbox.paypal.com");
    assert.equal(paypalApiBase({ PAYPAL_ENV: "live" }), "https://api-m.paypal.com");
    assert.equal(paypalCredentials({ NEXT_PUBLIC_PAYPAL_CLIENT_ID: "pub" }), null);
    assert.equal(paypalReady(env), true);
  });

  it("an order matches only when completed, in USD, for exactly the price", () => {
    assert.equal(orderMatches(order(), ID, 3161), null);
    assert.match(orderMatches(order(), ID, 9613), /amount/);
    assert.match(orderMatches(order({ status: "APPROVED" }), ID, 3161), /APPROVED/);
    const jmd = order();
    jmd.purchase_units[0].amount.currency_code = "JMD";
    assert.match(orderMatches(jmd, ID, 3161), /USD/);
  });

  it("verified, rejected or unverified depending on PayPal's answer", async () => {
    let f = fakeFetch(() => Response.json(order()));
    assert.deepEqual(await verifyPaypalOrder(ID, 3161, { env, fetchImpl: f.fn }), { ok: true, status: "verified" });
    assert.equal(f.calls[1].url, `https://api-m.sandbox.paypal.com/v2/checkout/orders/${ID}`);
    f = fakeFetch(() => new Response("", { status: 404 }));
    assert.equal((await verifyPaypalOrder(ID, 3161, { env, fetchImpl: f.fn })).status, "rejected");
    assert.equal((await verifyPaypalOrder(ID, 3161, { env: {}, fetchImpl: f.fn })).status, "unverified");
    const down = async () => {
      throw new TypeError("fetch failed");
    };
    assert.equal((await verifyPaypalOrder(ID, 3161, { env, fetchImpl: down })).status, "unverified");
  });
});
