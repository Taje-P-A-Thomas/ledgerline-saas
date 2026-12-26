import { handle, type Ctx } from "@/lib/auth";
import { dashboard } from "@/lib/biz";

// Public, read-only: the landing page shows the demo company's real numbers,
// so they always match what the demo dashboard shows. Only totals, no names.
export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const d = await dashboard({ company: { id: 1 } } as unknown as Ctx);
  const k = d.kpis as Record<string, number>;
  return Response.json(
    { kpis: { revenue: k.revenue || 0, outstanding: k.outstanding || 0, spent: k.spent || 0 }, months: d.months },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
});
