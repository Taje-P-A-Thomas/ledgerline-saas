import { handle, requireCtx } from "@/lib/auth";
import { removeMember, setRole } from "@/lib/biz";

type P = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: P) => {
  const { role } = await req.json().catch(() => ({}));
  await setRole(await requireCtx(req, "admin"), Number((await ctx.params).id), String(role));
  return Response.json({ ok: true });
});
export const DELETE = handle(async (req: Request, ctx: P) => {
  await removeMember(await requireCtx(req, "admin"), Number((await ctx.params).id));
  return Response.json({ ok: true });
});
