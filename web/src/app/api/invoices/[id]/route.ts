import { handle, requireCtx } from "@/lib/auth";
import { getInvoice, invoiceAction } from "@/lib/biz";

type P = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, ctx: P) => {
  return Response.json({ invoice: await getInvoice(await requireCtx(req), Number((await ctx.params).id)) });
});
export const POST = handle(async (req: Request, ctx: P) => {
  const c = await requireCtx(req, "member");
  const id = Number((await ctx.params).id);
  const { action } = await req.json().catch(() => ({}));
  await invoiceAction(c, id, String(action));
  return Response.json({ invoice: action === "delete" ? null : await getInvoice(c, id) });
});
