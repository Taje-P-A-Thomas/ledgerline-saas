import { handle, requireCtx } from "@/lib/auth";
import { createCustomer, listCustomers } from "@/lib/biz";

export const GET = handle(async (req: Request) =>
  Response.json({ customers: await listCustomers(await requireCtx(req)) }),
);
export const POST = handle(async (req: Request) => {
  const ctx = await requireCtx(req, "member");
  return Response.json({ id: await createCustomer(ctx, await req.json().catch(() => ({}))) });
});
