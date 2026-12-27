import { handle, HttpError, requireCtx } from "@/lib/auth";
import { checkPlanChange, PLANS } from "@/lib/biz";
import { signPayToken } from "@/lib/password";
import { paypalReady } from "@/lib/paypalVerify";

/** The phone app asks for this link, then opens the web PayPal test checkout for the upgrade. */
export const POST = handle(async (req: Request) => {
  const ctx = await requireCtx(req, "owner");
  const b = await req.json().catch(() => ({}));
  const to = await checkPlanChange(ctx, String(b.plan || ""));
  if (PLANS[to].price <= 0) throw new HttpError(400, "The Starter plan is free, so there's nothing to pay.");
  if (!paypalReady() || !(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "").trim())
    throw new HttpError(409, "PayPal test checkout isn't set up on this server.");
  const url = new URL("/pay/plan", new URL(req.url).origin);
  url.searchParams.set("plan", to);
  url.searchParams.set("t", signPayToken(ctx.user.id, ctx.company.id, to));
  return Response.json({ url: url.toString() });
});
