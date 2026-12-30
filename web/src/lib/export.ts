import { log, type Ctx } from "./auth";
import { need } from "./check";
import { q } from "./db";

// "Download your data": everything a company keeps in Ledgerline, as one JSON file, or one
// table as CSV for a spreadsheet. Anyone on the team can export (they can already see all of
// it); password hashes, card details beyond the last four digits and other companies' rows are
// never included.

export const CSV_TABLES = ["invoices", "customers", "expenses"] as const;
export type CsvTable = (typeof CSV_TABLES)[number];

/** Most rows of one kind in an export. */
const MAX_ROWS = 5000;

/** One CSV cell: quoted when needed, and a leading = + - @ is defused so spreadsheets don't run it. */
export function csvCell(value: unknown): string {
  let s =
    value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows to CSV with a header line, in the given column order. */
export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const lines = [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))];
  return lines.join("\r\n") + "\r\n";
}

const QUERIES: Record<CsvTable, { columns: string[]; sql: string }> = {
  invoices: {
    columns: ["number", "customer", "status", "total", "issued_on", "due_on", "paid_on", "items", "created_by"],
    sql: `SELECT 'INV-' || lpad(i.number::text, 4, '0') AS number, c.name AS customer,
            CASE WHEN i.status = 'sent' AND i.due_on < CURRENT_DATE THEN 'overdue' ELSE i.status END AS status,
            i.total, i.issued_on::text AS issued_on, i.due_on::text AS due_on, i.paid_on::text AS paid_on, i.items,
            u.name AS created_by
          FROM invoices i JOIN customers c ON c.id = i.customer_id LEFT JOIN users u ON u.id = i.created_by
          WHERE i.company_id = $1 ORDER BY i.number LIMIT ${MAX_ROWS}`,
  },
  customers: {
    columns: ["name", "email", "phone", "created_at"],
    sql: `SELECT name, email, phone, created_at FROM customers WHERE company_id = $1 ORDER BY name LIMIT ${MAX_ROWS}`,
  },
  expenses: {
    columns: ["spent_on", "category", "vendor", "amount", "created_by"],
    sql: `SELECT x.spent_on::text AS spent_on, x.category, x.vendor, x.amount, u.name AS created_by
          FROM expenses x LEFT JOIN users u ON u.id = x.created_by
          WHERE x.company_id = $1 ORDER BY x.spent_on, x.id LIMIT ${MAX_ROWS}`,
  },
};

/** One table of the caller's company as CSV. */
export async function exportCsv(ctx: Ctx, table: string) {
  need((CSV_TABLES as readonly string[]).includes(table), 400, "Pick invoices, customers or expenses.");
  const { columns, sql } = QUERIES[table as CsvTable];
  const rows = await q(sql, [ctx.company.id]);
  await log(ctx, `Exported ${table} as CSV`);
  return toCsv(columns, rows);
}

/** Everything the caller's company keeps, as one object. */
export async function exportAll(ctx: Ctx) {
  const id = ctx.company.id;
  const c = ctx.company;
  const [invoices, customers, expenses] = await Promise.all(CSV_TABLES.map((t) => q(QUERIES[t].sql, [id])));
  const team = await q(
    `SELECT u.name, u.email, m.role, m.status, m.title, m.created_at AS joined
     FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.company_id = $1 ORDER BY m.created_at`,
    [id],
  );
  const billing = await q(
    `SELECT plan, amount, note, card_last4, paypal_order_id, created_at FROM billing
     WHERE company_id = $1 ORDER BY created_at LIMIT ${MAX_ROWS}`,
    [id],
  );
  const activity = await q(
    `SELECT a.action, u.name AS by, a.created_at FROM activity a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.company_id = $1 ORDER BY a.created_at LIMIT ${MAX_ROWS}`,
    [id],
  );
  await log(ctx, "Exported all of the company's data");
  return {
    exported_at: new Date().toISOString(),
    exported_by: { name: ctx.user.name, email: ctx.user.email, role: ctx.role },
    company: {
      name: c.name,
      industry: c.industry,
      city: c.city,
      plan: c.plan,
      renews_on: c.renews_on,
      created_at: c.created_at,
    },
    team,
    customers,
    invoices,
    expenses,
    billing,
    activity,
  };
}

/** A safe download file name, e.g. "blue-mahoe-coffee-invoices-2026-12-30.csv". */
export function exportFileName(company: string, what: string, ext: "csv" | "json") {
  const slug =
    company
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "company";
  return `${slug}-${what}-${new Date().toISOString().slice(0, 10)}.${ext}`;
}
