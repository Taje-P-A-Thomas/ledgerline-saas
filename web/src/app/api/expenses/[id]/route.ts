import { handle, requireCtx } from "@/lib/auth";
import { deleteExpense } from "@/lib/biz";

export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await deleteExpense(await requireCtx(req, "admin"), Number((await ctx.params).id));
  return Response.json({ ok: true });
});
