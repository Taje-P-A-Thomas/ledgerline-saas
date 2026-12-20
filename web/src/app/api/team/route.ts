import { handle, requireCtx } from "@/lib/auth";
import { invite, listTeam } from "@/lib/biz";

export const GET = handle(async (req: Request) => Response.json(await listTeam(await requireCtx(req))));
export const POST = handle(async (req: Request) => {
  await invite(await requireCtx(req, "admin"), await req.json().catch(() => ({})));
  return Response.json({ ok: true });
});
