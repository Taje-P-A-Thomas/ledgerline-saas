import { handle, requireCtx } from "@/lib/auth";
import { activity } from "@/lib/biz";

export const GET = handle(async (req: Request) => Response.json({ activity: await activity(await requireCtx(req)) }));
