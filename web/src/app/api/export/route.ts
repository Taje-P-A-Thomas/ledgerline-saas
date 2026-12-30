import { handle, requireCtx } from "@/lib/auth";
import { exportAll, exportCsv, exportFileName } from "@/lib/export";

/**
 * Download the active company's data.
 * - GET /api/export             one JSON file with everything
 * - GET /api/export?table=NAME  one table (invoices, customers or expenses) as CSV
 */
export const GET = handle(async (req: Request) => {
  const ctx = await requireCtx(req);
  const table = new URL(req.url).searchParams.get("table");
  const headers = (name: string, type: string) => ({
    "content-type": type,
    "content-disposition": `attachment; filename="${name}"`,
    "cache-control": "no-store",
  });
  if (table) {
    const csv = await exportCsv(ctx, table);
    return new Response(csv, {
      headers: headers(exportFileName(ctx.company.name, table, "csv"), "text/csv; charset=utf-8"),
    });
  }
  const data = await exportAll(ctx);
  return new Response(JSON.stringify(data, null, 2), {
    headers: headers(exportFileName(ctx.company.name, "all-data", "json"), "application/json; charset=utf-8"),
  });
});
