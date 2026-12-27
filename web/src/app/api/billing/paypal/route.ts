import { handle, payLinkCtx, requireCtx } from "@/lib/auth";
import { billing, changePlan, checkPlanChange, PLANS, planUsdCents } from "@/lib/biz";
import { usdValue } from "@/lib/paypal";

// PayPal test checkout (sandbox) for a plan upgrade. Used by the billing page and by the
// /pay/plan page the phone app opens with a short pay-link token. Only the owner can pay.

const ctxFor = (req: Request, plan: string, t: string | null | undefined) =>
  t ? payLinkCtx(t, plan) : requireCtx(req, "owner");

/** What PayPal will charge for the plan, after checking the switch is allowed. */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const plan = sp.get("plan") || "";
  const ctx = await ctxFor(req, plan, sp.get("t"));
  const to = await checkPlanChange(ctx, plan);
  return Response.json({
    company: ctx.company.name,
    from: ctx.company.plan,
    plan: to,
    name: PLANS[to].name,
    price: PLANS[to].price,
    usd_total: PLANS[to].price > 0 ? usdValue(planUsdCents(to)) : null,
  });
});

/** Finish the upgrade once PayPal has captured the payment; the server checks it with PayPal first. */
export const POST = handle(async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  const plan = String(b.plan || "");
  const t = typeof b.t === "string" ? b.t : null;
  const ctx = await ctxFor(req, plan, t);
  await changePlan(ctx, plan, { method: "paypal", paypalOrderId: String(b.paypalOrderId || "") });
  return Response.json(await billing(await ctxFor(req, plan, t)));
});
