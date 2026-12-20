import { handle, requireCtx } from "@/lib/auth";
import { createInvoice, listInvoices } from "@/lib/biz";

export const GET = handle(async (req: Request) => {
  const status = new URL(req.url).searchParams.get("status") || undefined;
  return Response.json({ invoices: await listInvoices(await requireCtx(req), status) });
});
export const POST = handle(async (req: Request) => {
  const ctx = await requireCtx(req, "member");
  return Response.json({ id: await createInvoice(ctx, await req.json().catch(() => ({}))) });
});
