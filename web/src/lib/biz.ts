import { atLeast, HttpError, log, type Ctx, type User } from "./auth";
import { need } from "./check";
import { checkDemoRoom, DEMO_EMAILS } from "./demo";
import { one, q, runner } from "./db";
import { PLANS } from "./plans";

// Business logic for every data route. Plans, team and billing live in their own modules
// and are re-exported here so routes keep importing from "@/lib/biz".
export { DEMO_CARDS, PLANS } from "./plans";
export { activity, invite, listTeam, removeMember, setRole } from "./team";
export { billing, changePlan, checkPlanChange, planUsdCents, setCard } from "./billing";

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Supplies",
  "Payroll",
  "Utilities",
  "Marketing",
  "Equipment",
  "Travel",
  "Other",
];

const invNo = (n: number) => `INV-${String(n).padStart(4, "0")}`;

// ---------- account and companies ----------

export async function myCompanies(user: User) {
  return q(
    `SELECT c.id, c.name, c.color, c.plan, m.role FROM memberships m JOIN companies c ON c.id = m.company_id
            WHERE m.user_id = $1 AND m.status = 'active' ORDER BY c.name`,
    [user.id],
  );
}

export async function switchCompany(user: User, companyId: number) {
  const m = await one("SELECT 1 FROM memberships WHERE user_id = $1 AND company_id = $2 AND status = 'active'", [
    user.id,
    companyId,
  ]);
  need(m, 403, "You're not part of that company.");
  await q("UPDATE users SET active_company_id = $2 WHERE id = $1", [user.id, companyId]);
}

const COLORS = ["#4F46E5", "#0F766E", "#B45309", "#BE185D", "#0369A1", "#7C3AED", "#15803D", "#C2410C"];

export async function createCompany(user: User, body: { name?: string; industry?: string; city?: string }) {
  const name = String(body.name || "")
    .trim()
    .slice(0, 80);
  need(name.length >= 2, 400, "Add your company's name.");
  // A company started from a shared demo login is a demo company too, cleared after a day.
  const demo = DEMO_EMAILS.has(user.email);
  if (demo) await checkDemoRoom(await runner(), { id: 0, is_demo: true }, "companies");
  const c = await one<{ id: number }>(
    "INSERT INTO companies (name, industry, city, color, is_demo) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [
      name,
      String(body.industry || "Other").slice(0, 60),
      String(body.city || "Kingston").slice(0, 60),
      COLORS[name.length % COLORS.length],
      demo,
    ],
  );
  await q("INSERT INTO memberships (company_id, user_id, role, title) VALUES ($1,$2,'owner','Owner')", [
    c!.id,
    user.id,
  ]);
  await q("UPDATE users SET active_company_id = $2 WHERE id = $1", [user.id, c!.id]);
  await q("INSERT INTO activity (company_id, user_id, action) VALUES ($1,$2,'Created the company')", [c!.id, user.id]);
  return c!.id;
}

// ---------- dashboard ----------

export async function dashboard(ctx: Ctx) {
  const cid = ctx.company.id;
  const k = await one<Record<string, number>>(
    `
    SELECT
      COALESCE(SUM(total) FILTER (WHERE status = 'paid' AND date_trunc('month', paid_on) = date_trunc('month', CURRENT_DATE)), 0)::int AS revenue,
      COALESCE(SUM(total) FILTER (WHERE status = 'paid' AND date_trunc('month', paid_on) = date_trunc('month', CURRENT_DATE - interval '1 month')), 0)::int AS revenue_last,
      COALESCE(SUM(total) FILTER (WHERE status = 'sent'), 0)::int AS outstanding,
      COUNT(*) FILTER (WHERE status = 'sent')::int AS open_count,
      COALESCE(SUM(total) FILTER (WHERE status = 'sent' AND due_on < CURRENT_DATE), 0)::int AS overdue,
      COUNT(*) FILTER (WHERE status = 'sent' AND due_on < CURRENT_DATE)::int AS overdue_count,
      COUNT(*) FILTER (WHERE status = 'draft')::int AS drafts
    FROM invoices WHERE company_id = $1`,
    [cid],
  );
  const e = await one<{ spent: number; spent_last: number }>(
    `
    SELECT COALESCE(SUM(amount) FILTER (WHERE date_trunc('month', spent_on) = date_trunc('month', CURRENT_DATE)), 0)::int AS spent,
           COALESCE(SUM(amount) FILTER (WHERE date_trunc('month', spent_on) = date_trunc('month', CURRENT_DATE - interval '1 month')), 0)::int AS spent_last
    FROM expenses WHERE company_id = $1`,
    [cid],
  );
  const months = await q<{ month: string; revenue: number; expenses: number }>(
    `
    WITH m AS (SELECT generate_series(date_trunc('month', CURRENT_DATE) - interval '5 months', date_trunc('month', CURRENT_DATE), interval '1 month') AS m)
    SELECT to_char(m.m, 'Mon') AS month,
      COALESCE((SELECT SUM(total) FROM invoices i WHERE i.company_id = $1 AND i.status = 'paid' AND date_trunc('month', i.paid_on) = m.m), 0)::int AS revenue,
      COALESCE((SELECT SUM(amount) FROM expenses x WHERE x.company_id = $1 AND date_trunc('month', x.spent_on) = m.m), 0)::int AS expenses
    FROM m ORDER BY m.m`,
    [cid],
  );
  const recent = await listInvoices(ctx, undefined, 6);
  const top = await q(
    `SELECT c.id, c.name, COALESCE(SUM(i.total) FILTER (WHERE i.status = 'paid'), 0)::int AS paid
    FROM customers c LEFT JOIN invoices i ON i.customer_id = c.id WHERE c.company_id = $1 GROUP BY c.id ORDER BY 3 DESC LIMIT 5`,
    [cid],
  );
  const counts = await one<{ customers: number; invoices: number; expenses: number; team: number }>(
    `
    SELECT (SELECT COUNT(*) FROM customers WHERE company_id = $1)::int AS customers,
           (SELECT COUNT(*) FROM invoices WHERE company_id = $1)::int AS invoices,
           (SELECT COUNT(*) FROM expenses WHERE company_id = $1)::int AS expenses,
           (SELECT COUNT(*) FROM memberships WHERE company_id = $1)::int AS team`,
    [cid],
  );
  return { kpis: { ...k, ...e, profit: (k?.revenue || 0) - (e?.spent || 0) }, months, recent, top, counts };
}

// ---------- customers ----------

export async function listCustomers(ctx: Ctx) {
  return q(
    `SELECT c.id, c.name, c.email, c.phone, c.created_at,
      COUNT(i.id)::int AS invoices,
      COALESCE(SUM(i.total) FILTER (WHERE i.status = 'paid'), 0)::int AS paid,
      COALESCE(SUM(i.total) FILTER (WHERE i.status = 'sent'), 0)::int AS owing
    FROM customers c LEFT JOIN invoices i ON i.customer_id = c.id
    WHERE c.company_id = $1 GROUP BY c.id ORDER BY c.name`,
    [ctx.company.id],
  );
}

export async function createCustomer(ctx: Ctx, body: { name?: string; email?: string; phone?: string }) {
  need(atLeast(ctx.role, "member"), 403, "Viewers can look but not change anything.");
  const name = String(body.name || "")
    .trim()
    .slice(0, 80);
  need(name.length >= 2, 400, "Add the customer's name.");
  await checkDemoRoom(await runner(), ctx.company, "customers");
  const email = String(body.email || "")
    .trim()
    .slice(0, 120);
  need(!email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 400, "That email doesn't look right.");
  const c = await one<{ id: number }>(
    "INSERT INTO customers (company_id, name, email, phone) VALUES ($1,$2,$3,$4) RETURNING id",
    [
      ctx.company.id,
      name,
      email,
      String(body.phone || "")
        .trim()
        .slice(0, 40),
    ],
  );
  await log(ctx, `Added customer ${name}`);
  return c!.id;
}

// ---------- invoices ----------

const INVOICE_SELECT = `
  SELECT i.id, i.number, i.items, i.total, i.issued_on, i.due_on, i.paid_on, i.created_at,
    CASE WHEN i.status = 'sent' AND i.due_on < CURRENT_DATE THEN 'overdue' ELSE i.status END AS status,
    c.id AS customer_id, c.name AS customer_name, c.email AS customer_email, u.name AS created_by_name
  FROM invoices i JOIN customers c ON c.id = i.customer_id LEFT JOIN users u ON u.id = i.created_by`;

const shape = (r: Record<string, unknown>) => ({
  ...r,
  items: typeof r.items === "string" ? JSON.parse(r.items as string) : r.items,
  label: invNo(r.number as number),
});

export async function listInvoices(ctx: Ctx, status?: string, limit = 200) {
  const params: unknown[] = [ctx.company.id];
  let where = "i.company_id = $1";
  if (status === "overdue") where += " AND i.status = 'sent' AND i.due_on < CURRENT_DATE";
  else if (status === "sent") where += " AND i.status = 'sent' AND i.due_on >= CURRENT_DATE";
  else if (status === "paid" || status === "draft") {
    params.push(status);
    where += ` AND i.status = $2`;
  }
  params.push(limit);
  const rows = await q(
    `${INVOICE_SELECT} WHERE ${where} ORDER BY i.issued_on DESC, i.number DESC LIMIT $${params.length}`,
    params,
  );
  return rows.map(shape);
}

export async function getInvoice(ctx: Ctx, id: number) {
  const r = await one(`${INVOICE_SELECT} WHERE i.id = $1 AND i.company_id = $2`, [id, ctx.company.id]);
  need(r, 404, "Invoice not found.");
  return shape(r!);
}

type Item = { desc: string; qty: number; price: number };

export async function createInvoice(
  ctx: Ctx,
  body: { customerId?: number; items?: Item[]; dueInDays?: number; send?: boolean },
) {
  need(atLeast(ctx.role, "member"), 403, "Viewers can look but not change anything.");
  const cust = await one<{ id: number; name: string }>(
    "SELECT id, name FROM customers WHERE id = $1 AND company_id = $2",
    [Number(body.customerId), ctx.company.id],
  );
  need(cust, 400, "Pick a customer.");
  const items = (Array.isArray(body.items) ? body.items : [])
    .map((it) => ({
      desc: String(it.desc || "")
        .trim()
        .slice(0, 120),
      qty: Math.max(1, Math.round(Number(it.qty) || 1)),
      price: Math.max(0, Math.round(Number(it.price) || 0)),
    }))
    .filter((it) => it.desc && it.price > 0)
    .slice(0, 20);
  need(items.length, 400, "Add at least one line with a description and a price.");
  await checkDemoRoom(await runner(), ctx.company, "invoices");
  const limit = PLANS[ctx.company.plan].invoices;
  if (limit !== null) {
    const used = await one<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM invoices WHERE company_id = $1 AND date_trunc('month', created_at) = date_trunc('month', now())",
      [ctx.company.id],
    );
    need(
      (used?.n || 0) < limit,
      402,
      `The ${PLANS[ctx.company.plan].name} plan includes ${limit} invoices a month. Upgrade for unlimited invoices.`,
    );
  }
  const total = items.reduce((s, it) => s + it.qty * it.price, 0);
  const due = Math.min(90, Math.max(0, Math.round(Number(body.dueInDays ?? 14))));
  // The next number is worked out in the same statement; if two people save at the same
  // moment, the unique (company, number) key turns the loser away and it simply tries again.
  for (let attempt = 0; ; attempt++) {
    const row = await one<{ id: number; number: number }>(
      `INSERT INTO invoices (company_id, number, customer_id, items, total, status, issued_on, due_on, created_by)
       SELECT $1, COALESCE(MAX(number), 0) + 1, $2::int, $3::jsonb, $4::int, $5::text, CURRENT_DATE, CURRENT_DATE + $6::int, $7::int
       FROM invoices WHERE company_id = $1
       ON CONFLICT (company_id, number) DO NOTHING RETURNING id, number`,
      [ctx.company.id, cust!.id, JSON.stringify(items), total, body.send ? "sent" : "draft", due, ctx.user.id],
    );
    if (row) {
      await log(ctx, `Created invoice ${invNo(row.number)} for ${cust!.name}${body.send ? " and sent it" : ""}`);
      return row.id;
    }
    need(attempt < 4, 409, "Someone else is saving an invoice right now. Try again.");
  }
}

export async function invoiceAction(ctx: Ctx, id: number, action: string) {
  need(atLeast(ctx.role, "member"), 403, "Viewers can look but not change anything.");
  const inv = await one<{ id: number; number: number; status: string }>(
    "SELECT id, number, status FROM invoices WHERE id = $1 AND company_id = $2",
    [id, ctx.company.id],
  );
  need(inv, 404, "Invoice not found.");
  const label = invNo(inv!.number);
  if (action === "send") {
    need(inv!.status === "draft", 409, "Only drafts can be sent.");
    await q(
      "UPDATE invoices SET status = 'sent', issued_on = CURRENT_DATE, due_on = CURRENT_DATE + (due_on - issued_on) WHERE id = $1",
      [id],
    );
    await log(ctx, `Sent invoice ${label}`);
  } else if (action === "paid") {
    need(inv!.status === "sent", 409, "Only sent invoices can be marked paid.");
    await q("UPDATE invoices SET status = 'paid', paid_on = CURRENT_DATE WHERE id = $1", [id]);
    await log(ctx, `Marked invoice ${label} as paid`);
  } else if (action === "delete") {
    need(inv!.status === "draft", 409, "Only drafts can be deleted.");
    await q("DELETE FROM invoices WHERE id = $1", [id]);
    await log(ctx, `Deleted draft invoice ${label}`);
  } else throw new HttpError(400, "Unknown action.");
}

// ---------- expenses ----------

export async function listExpenses(ctx: Ctx) {
  const rows = await q(
    `SELECT x.id, x.category, x.vendor, x.amount, x.spent_on, u.name AS created_by_name FROM expenses x LEFT JOIN users u ON u.id = x.created_by
    WHERE x.company_id = $1 ORDER BY x.spent_on DESC, x.id DESC LIMIT 200`,
    [ctx.company.id],
  );
  const byCategory = await q(
    `SELECT category, SUM(amount)::int AS amount FROM expenses WHERE company_id = $1 AND spent_on > CURRENT_DATE - 90 GROUP BY 1 ORDER BY 2 DESC`,
    [ctx.company.id],
  );
  return { expenses: rows, byCategory, reports: PLANS[ctx.company.plan].activity };
}

export async function createExpense(
  ctx: Ctx,
  body: { category?: string; vendor?: string; amount?: number; spentOn?: string },
) {
  need(atLeast(ctx.role, "member"), 403, "Viewers can look but not change anything.");
  const category = EXPENSE_CATEGORIES.includes(String(body.category)) ? String(body.category) : "Other";
  const vendor = String(body.vendor || "")
    .trim()
    .slice(0, 80);
  need(vendor.length >= 2, 400, "Who was it paid to?");
  const amount = Math.round(Number(body.amount));
  need(amount > 0 && amount < 100_000_000, 400, "Enter the amount in J$.");
  await checkDemoRoom(await runner(), ctx.company, "expenses");
  const spentOn = /^\d{4}-\d{2}-\d{2}$/.test(String(body.spentOn))
    ? String(body.spentOn)
    : new Date().toISOString().slice(0, 10);
  const r = await one<{ id: number }>(
    "INSERT INTO expenses (company_id, category, vendor, amount, spent_on, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [ctx.company.id, category, vendor, amount, spentOn, ctx.user.id],
  );
  await log(ctx, `Recorded a J$${amount.toLocaleString("en-US")} ${category.toLowerCase()} expense (${vendor})`);
  return r!.id;
}

export async function deleteExpense(ctx: Ctx, id: number) {
  need(atLeast(ctx.role, "admin"), 403, "Only owners and admins can delete expenses.");
  const x = await one<{ vendor: string }>("DELETE FROM expenses WHERE id = $1 AND company_id = $2 RETURNING vendor", [
    id,
    ctx.company.id,
  ]);
  need(x, 404, "Expense not found.");
  await log(ctx, `Deleted an expense (${x!.vendor})`);
}
