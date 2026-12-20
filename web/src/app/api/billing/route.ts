import { handle, requireCtx } from "@/lib/auth";
import { billing, changePlan, setCard } from "@/lib/biz";

export const GET = handle(async (req: Request) => Response.json(await billing(await requireCtx(req))));

/** Mock billing: change plan or card. No real payment happens. */
export const POST = handle(async (req: Request) => {
  const ctx = await requireCtx(req, "owner");
  const b = await req.json().catch(() => ({}));
  if (b.card) await setCard(ctx, String(b.card));
  if (b.plan) {
    const fresh = await requireCtx(req, "owner");
    await changePlan(fresh, String(b.plan));
  }
  return Response.json(await billing(await requireCtx(req)));
});
