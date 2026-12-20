import { handle, requireCtx } from "@/lib/auth";
import { dashboard } from "@/lib/biz";

export const GET = handle(async (req: Request) => Response.json(await dashboard(await requireCtx(req))));
