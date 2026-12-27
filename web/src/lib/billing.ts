import { log, type Ctx, type PlanId } from "./auth";
import { need } from "./check";
import { one, q } from "./db";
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
    "SELECT id, plan, amount, note, card_last4, created_at FROM billing WHERE company_id = $1 ORDER BY created_at DESC LIMIT 24",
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

export async function changePlan(ctx: Ctx, plan: string) {
  need(ctx.role === "owner", 403, "Only the company owner can change the plan.");
  need(plan in PLANS, 400, "Pick a plan.");
  const to = plan as PlanId;
  const from = ctx.company.plan;
  need(to !== from, 409, "You're already on that plan.");
  const { seats } = await listTeam(ctx);
  need(
    seats.used <= PLANS[to].seats,
    409,
    `${PLANS[to].name} allows ${PLANS[to].seats} people and your team has ${seats.used}. Remove some people first.`,
  );
  if (PLANS[to].price > 0) {
    need(ctx.company.card_last4, 402, "Add a payment card first.");
    await q("INSERT INTO billing (company_id, plan, amount, note, card_last4) VALUES ($1,$2,$3,$4,$5)", [
      ctx.company.id,
      to,
      PLANS[to].price,
      `${PLANS[to].name} plan, monthly (demo charge)`,
      ctx.company.card_last4,
    ]);
    await q("UPDATE companies SET plan = $2, renews_on = CURRENT_DATE + 30 WHERE id = $1", [ctx.company.id, to]);
  } else {
    await q("UPDATE companies SET plan = 'starter', renews_on = NULL WHERE id = $1", [ctx.company.id]);
  }
  await log(ctx, `Changed the plan from ${PLANS[from].name} to ${PLANS[to].name}`);
}
