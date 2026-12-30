import { handle } from "@/lib/auth";
import { platformOverview, requireOperator } from "@/lib/platform";

/** The platform console (read only): ?page=N&plan=starter|growth|scale&health=past_due|renews_soon|... */
export const GET = handle(async (req: Request) => {
  const op = await requireOperator(req);
  const sp = new URL(req.url).searchParams;
  return Response.json(
    await platformOverview(op, {
      page: Number(sp.get("page")) || 1,
      plan: sp.get("plan") || undefined,
      health: sp.get("health") || undefined,
    }),
  );
});
