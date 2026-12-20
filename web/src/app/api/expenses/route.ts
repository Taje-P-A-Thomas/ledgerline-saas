import { handle, requireCtx } from "@/lib/auth";
import { createExpense, listExpenses } from "@/lib/biz";

export const GET = handle(async (req: Request) => Response.json(await listExpenses(await requireCtx(req))));
export const POST = handle(async (req: Request) => {
  const ctx = await requireCtx(req, "member");
  return Response.json({ id: await createExpense(ctx, await req.json().catch(() => ({}))) });
});
