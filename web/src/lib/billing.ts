import { HttpError, log, type Ctx, type PlanId } from "./auth";
import { need } from "./check";
import { one, q } from "./db";
import { DEMO_RATE_TEXT, isPaypalOrderId, usdCentsForJmd, usdValue } from "./paypal";
import { paypalReady, verifyPaypalOrder } from "./paypalVerify";
import { DEMO_CARDS, PLANS } from "./plans";
import { listTeam } from "./team";

// ---------- billing (mock) ----------

export async function billing(ctx: Ctx) {
  const { seats } = await listTeam(ctx);
  const inv = await one<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM invoices WHERE company_id = $1 AND date_trunc('month', created_at) = date_trunc('month', now())",
    [ctx.company.id],
  );
  const history = await q(
    "SELECT id, plan, amount, note, card_last4, paypal_order_id, created_at FROM billing WHERE company_id = $1 ORDER BY created_at DESC LIMIT 24",
    [ctx.company.id],
  );
  const c = ctx.company;
  return {
    plan: c.plan,
    plans: PLANS,
    cards: DEMO_CARDS,
    card: c.card_last4 ? { brand: c.card_brand, last4: c.card_last4 } : null,
    renews_on: c.renews_on,
    usage: { seats: seats.used, seatLimit: seats.limit, invoices: inv?.n || 0, invoiceLimit: PLANS[c.plan].invoices },
    history,
  };
}

export async function setCard(ctx: Ctx, last4: string) {
  need(ctx.role === "owner", 403, "Only the company owner can manage billing.");
  const card = DEMO_CARDS.find((d) => d.last4 === last4);
  need(card, 400, "Pick one of the demo cards. This concept never takes real card numbers.");
  await q("UPDATE companies SET card_brand = $2, card_last4 = $3 WHERE id = $1", [
    ctx.company.id,
    card!.brand,
    card!.last4,
  ]);
  await log(ctx, `Changed the payment card to ${card!.brand} ending ${card!.last4}`);
}

/** Checks that the owner may move the company to `plan` (seats fit, not already on it). */
export async function checkPlanChange(ctx: Ctx, plan: string): Promise<PlanId> {
  need(ctx.role === "owner", 403, "Only the company owner can change the plan.");
  need(plan in PLANS, 400, "Pick a plan.");
  const to = plan as PlanId;
  need(to !== ctx.company.plan, 409, "You're already on that plan.");
  const { seats } = await listTeam(ctx);
  need(
    seats.used <= PLANS[to].seats,
    409,
    `${PLANS[to].name} allows ${PLANS[to].seats} people and your team has ${seats.used}. Remove some people first.`,
  );
  return to;
}

/** What the PayPal test checkout charges for a plan: its J$ price in US dollars at the demo rate. */
export function planUsdCents(plan: PlanId) {
  return usdCentsForJmd(PLANS[plan].price);
}

/**
 * Every plan change goes through here. Paid plans are charged to a demo card, or, with
 * `payment.method === "paypal"`, to a PayPal sandbox order that the server checks with PayPal
 * (completed, USD, exactly the plan's price, never used before) before the plan changes.
 *
 * The PayPal path is idempotent: PayPal's approval, a page reload and the phone app's
 * "check again" can all send the same order id. The first one records the charge; any repeat
 * for the same company and plan is answered with the plan it already paid for, and a repeat
 * from anywhere else is refused. Recording the charge and changing the plan happen in one
 * statement that never trips the unique key on paypal_order_id.
 *
 * @returns "changed", or "already" when this PayPal order had already paid for this plan.
 */
export async function changePlan(
  ctx: Ctx,
  plan: string,
  payment: { method?: string; paypalOrderId?: string } = {},
): Promise<"changed" | "already"> {
  const paypal = payment.method === "paypal";
  if (paypal) {
    const id = payment.paypalOrderId ?? "";
    need(isPaypalOrderId(id), 400, "That isn't a PayPal order.");
    if (await alreadyPaid(ctx, id, plan)) return "already";
  }
  const to = await checkPlanChange(ctx, plan);
  const from = ctx.company.plan;
  if (PLANS[to].price > 0 && paypal) {
    if (!(await payWithPaypal(ctx, to, payment.paypalOrderId ?? ""))) return "already";
  } else if (PLANS[to].price > 0) {
    need(ctx.company.card_last4, 402, "Add a payment card first.");
    await q("INSERT INTO billing (company_id, plan, amount, note, card_last4) VALUES ($1,$2,$3,$4,$5)", [
      ctx.company.id,
      to,
      PLANS[to].price,
      `${PLANS[to].name} plan, monthly (demo charge)`,
      ctx.company.card_last4,
    ]);
    await q("UPDATE companies SET plan = $2, renews_on = CURRENT_DATE + 30, plan_changed_at = now() WHERE id = $1", [
      ctx.company.id,
      to,
    ]);
  } else {
    need(!paypal, 400, "The Starter plan is free, so there's nothing to pay.");
    await q("UPDATE companies SET plan = 'starter', renews_on = NULL, plan_changed_at = now() WHERE id = $1", [
      ctx.company.id,
    ]);
  }
  await log(
    ctx,
    `Changed the plan from ${PLANS[from].name} to ${PLANS[to].name}${paypal ? " (PayPal test payment)" : ""}`,
  );
  return "changed";
}

/**
 * True when this PayPal order already paid for `plan` at this company and the company is still
 * on that plan (a repeat of the same payment). Refuses an order that paid for anything else,
 * including an old payment replayed after the company moved off that plan.
 */
async function alreadyPaid(ctx: Ctx, orderId: string, plan: string) {
  const used = await one<{ company_id: number; plan: string; current: string }>(
    `SELECT b.company_id, b.plan, c.plan AS current FROM billing b JOIN companies c ON c.id = b.company_id
     WHERE b.paypal_order_id = $1`,
    [orderId],
  );
  if (!used) return false;
  const repeat = used.company_id === ctx.company.id && used.plan === plan && used.current === plan;
  need(repeat, 409, "That PayPal payment has already been used.");
  return true;
}

/**
 * Checks the order with PayPal, then records the charge and moves the plan in one statement.
 *
 * @returns false when a simultaneous request with the same order id got there first.
 */
async function payWithPaypal(ctx: Ctx, to: PlanId, id: string): Promise<boolean> {
  need(paypalReady(), 409, "PayPal test checkout isn't set up on this server.");
  const cents = planUsdCents(to);
  const check = await verifyPaypalOrder(id, cents);
  if (!check.ok) {
    console.error(`PayPal check for company ${ctx.company.id} could not pass (${check.status}): ${check.reason}`);
    if (check.status === "unverified")
      throw new HttpError(503, "We couldn't confirm the PayPal payment yet. Try again in a minute.");
    throw new HttpError(402, "PayPal didn't confirm a payment of this plan's price.");
  }
  const note = `${PLANS[to].name} plan, monthly (PayPal sandbox order ${id}, US$${usdValue(cents)} at ${DEMO_RATE_TEXT.toLowerCase()})`;
  // ON CONFLICT DO NOTHING: a request that loses a race on the same order id inserts nothing,
  // changes nothing, and is then answered by alreadyPaid like any other repeat.
  const changed = await q(
    `WITH charge AS (
       INSERT INTO billing (company_id, plan, amount, note, card_last4, paypal_order_id)
       VALUES ($1, $2, $3, $4, NULL, $5)
       ON CONFLICT (paypal_order_id) DO NOTHING RETURNING id
     )
     UPDATE companies SET plan = $2, renews_on = CURRENT_DATE + 30, plan_changed_at = now()
     WHERE id = $1 AND EXISTS (SELECT 1 FROM charge) RETURNING id`,
    [ctx.company.id, to, PLANS[to].price, note, id],
  );
  if (changed.length > 0) return true;
  if (await alreadyPaid(ctx, id, to)) return false;
  throw new HttpError(409, "That PayPal payment has already been used.");
}
