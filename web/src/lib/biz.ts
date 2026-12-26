import { atLeast, HttpError, log, type Ctx, type PlanId, type Role, type User } from "./auth";
import { one, q } from "./db";

export const PLANS: Record<
  PlanId,
  {
    name: string;
    price: number;
    seats: number;
    invoices: number | null;
    activity: boolean;
    blurb: string;
    features: string[];
  }
> = {
  starter: {
    name: "Starter",
    price: 0,
    seats: 3,
    invoices: 10,
    activity: false,
    blurb: "For getting started",
    features: ["Up to 3 team members", "10 invoices a month", "Customers and expenses"],
  },
  growth: {
    name: "Growth",
    price: 4900,
    seats: 10,
    invoices: null,
    activity: true,
    blurb: "For growing teams",
    features: ["Up to 10 team members", "Unlimited invoices", "Activity log", "Expense reports"],
  },
  scale: {
    name: "Scale",
    price: 14900,
    seats: 50,
    invoices: null,
    activity: true,
    blurb: "For busy businesses",
    features: ["Up to 50 team members", "Unlimited invoices", "Activity log", "Priority support"],
  },
};

export const DEMO_CARDS = [
  { brand: "Visa", last4: "4242" },
  { brand: "Mastercard", last4: "5100" },
];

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

const need = (ok: unknown, status: number, msg: string) => {
  if (!ok) throw new HttpError(status, msg);
};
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
  const c = await one<{ id: number }>(
    "INSERT INTO companies (name, industry, city, color) VALUES ($1,$2,$3,$4) RETURNING id",
    [
      name,
      String(body.industry || "Other").slice(0, 60),
      String(body.city || "Kingston").slice(0, 60),
      COLORS[name.length % COLORS.length],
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
  const next = await one<{ n: number }>(
    "SELECT COALESCE(MAX(number), 0)::int + 1 AS n FROM invoices WHERE company_id = $1",
    [ctx.company.id],
  );
  const row = await one<{ id: number }>(
    `INSERT INTO invoices (company_id, number, customer_id, items, total, status, issued_on, due_on, created_by)
     VALUES ($1,$2,$3,$4,$5,$6, CURRENT_DATE, CURRENT_DATE + $7::int, $8) RETURNING id`,
    [ctx.company.id, next!.n, cust!.id, JSON.stringify(items), total, body.send ? "sent" : "draft", due, ctx.user.id],
  );
  await log(ctx, `Created invoice ${invNo(next!.n)} for ${cust!.name}${body.send ? " and sent it" : ""}`);
  return row!.id;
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

// ---------- team ----------

export async function listTeam(ctx: Ctx) {
  const members = await q(
    `SELECT u.id, u.name, u.email, u.color, m.role, m.status, m.title, m.created_at FROM memberships m JOIN users u ON u.id = m.user_id
    WHERE m.company_id = $1 ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'member' THEN 2 ELSE 3 END, u.name`,
    [ctx.company.id],
  );
  return { members, seats: { used: members.length, limit: PLANS[ctx.company.plan].seats } };
}

const ROLES: Role[] = ["admin", "member", "viewer"];
const COLORS2 = ["#0F766E", "#1D4ED8", "#BE185D", "#7C3AED", "#C2410C", "#15803D"];

export async function invite(ctx: Ctx, body: { name?: string; email?: string; role?: string; title?: string }) {
  need(atLeast(ctx.role, "admin"), 403, "Only owners and admins can invite people.");
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  need(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 400, "That email doesn't look right.");
  const role = ROLES.includes(body.role as Role) ? (body.role as Role) : "member";
  const name =
    String(body.name || "")
      .trim()
      .slice(0, 80) || email.split("@")[0];
  const { seats } = await listTeam(ctx);
  need(
    seats.used < seats.limit,
    402,
    `Your ${PLANS[ctx.company.plan].name} plan has ${seats.limit} seats and they're all used. Upgrade to add more people.`,
  );
  let u = await one<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!u) {
    // A placeholder account. In the live product the invite email sets the password.
    u = await one<{ id: number }>(
      "INSERT INTO users (name, email, password_hash, color) VALUES ($1,$2,'invited',$3) RETURNING id",
      [name, email, COLORS2[email.length % COLORS2.length]],
    );
  }
  const exists = await one("SELECT 1 FROM memberships WHERE company_id = $1 AND user_id = $2", [ctx.company.id, u!.id]);
  need(!exists, 409, "That person is already on the team.");
  await q("INSERT INTO memberships (company_id, user_id, role, status, title) VALUES ($1,$2,$3,'invited',$4)", [
    ctx.company.id,
    u!.id,
    role,
    String(body.title || "").slice(0, 60),
  ]);
  await log(ctx, `Invited ${name} as ${role}`);
}

async function target(ctx: Ctx, userId: number) {
  const m = await one<{ role: Role; name: string }>(
    "SELECT m.role, u.name FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.company_id = $1 AND m.user_id = $2",
    [ctx.company.id, userId],
  );
  need(m, 404, "That person isn't on the team.");
  need(m!.role !== "owner", 403, "The owner's role can't be changed here.");
  need(userId !== ctx.user.id, 403, "You can't change your own role.");
  need(ctx.role === "owner" || m!.role !== "admin", 403, "Only the owner can change another admin.");
  return m!;
}

export async function setRole(ctx: Ctx, userId: number, role: string) {
  need(atLeast(ctx.role, "admin"), 403, "Only owners and admins can change roles.");
  need(ROLES.includes(role as Role), 400, "Pick admin, member or viewer.");
  need(ctx.role === "owner" || role !== "admin", 403, "Only the owner can make someone an admin.");
  const m = await target(ctx, userId);
  await q("UPDATE memberships SET role = $3 WHERE company_id = $1 AND user_id = $2", [ctx.company.id, userId, role]);
  await log(ctx, `Changed ${m.name} from ${m.role} to ${role}`);
}

export async function removeMember(ctx: Ctx, userId: number) {
  need(atLeast(ctx.role, "admin"), 403, "Only owners and admins can remove people.");
  const m = await target(ctx, userId);
  await q("DELETE FROM memberships WHERE company_id = $1 AND user_id = $2", [ctx.company.id, userId]);
  await q("UPDATE users SET active_company_id = NULL WHERE id = $1 AND active_company_id = $2", [
    userId,
    ctx.company.id,
  ]);
  await log(ctx, `Removed ${m.name} from the team`);
}

// ---------- billing (mock) ----------

export async function billing(ctx: Ctx) {
  const { seats } = await listTeam(ctx);
  const inv = await one<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM invoices WHERE company_id = $1 AND date_trunc('month', created_at) = date_trunc('month', now())",
    [ctx.company.id],
  );
  const history = await q(
    "SELECT id, plan, amount, note, card_last4, created_at FROM billing WHERE company_id = $1 ORDER BY created_at DESC LIMIT 24",
    [ctx.company.id],
  );
  const c = ctx.company;
  return {
    plan: c.plan,
    plans: PLANS,
    cards: DEMO_CARDS,
    card: c.card_last4 ? { brand: c.card_brand, last4: c.card_last4 } : null,
    renews_on: c.renews_on,
    usage: { seats: seats.used, seatLimit: seats.limit, invoices: inv?.n || 0, invoiceLimit: PLANS[c.plan].invoices },
    history,
  };
}

export async function setCard(ctx: Ctx, last4: string) {
  need(ctx.role === "owner", 403, "Only the company owner can manage billing.");
  const card = DEMO_CARDS.find((d) => d.last4 === last4);
  need(card, 400, "Pick one of the demo cards. This concept never takes real card numbers.");
  await q("UPDATE companies SET card_brand = $2, card_last4 = $3 WHERE id = $1", [
    ctx.company.id,
    card!.brand,
    card!.last4,
  ]);
  await log(ctx, `Changed the payment card to ${card!.brand} ending ${card!.last4}`);
}

export async function changePlan(ctx: Ctx, plan: string) {
  need(ctx.role === "owner", 403, "Only the company owner can change the plan.");
  need(plan in PLANS, 400, "Pick a plan.");
  const to = plan as PlanId;
  const from = ctx.company.plan;
  need(to !== from, 409, "You're already on that plan.");
  const { seats } = await listTeam(ctx);
  need(
    seats.used <= PLANS[to].seats,
    409,
    `${PLANS[to].name} allows ${PLANS[to].seats} people and your team has ${seats.used}. Remove some people first.`,
  );
  if (PLANS[to].price > 0) {
    need(ctx.company.card_last4, 402, "Add a payment card first.");
    await q("INSERT INTO billing (company_id, plan, amount, note, card_last4) VALUES ($1,$2,$3,$4,$5)", [
      ctx.company.id,
      to,
      PLANS[to].price,
      `${PLANS[to].name} plan, monthly (demo charge)`,
      ctx.company.card_last4,
    ]);
    await q("UPDATE companies SET plan = $2, renews_on = CURRENT_DATE + 30 WHERE id = $1", [ctx.company.id, to]);
  } else {
    await q("UPDATE companies SET plan = 'starter', renews_on = NULL WHERE id = $1", [ctx.company.id]);
  }
  await log(ctx, `Changed the plan from ${PLANS[from].name} to ${PLANS[to].name}`);
}

// ---------- activity ----------

export async function activity(ctx: Ctx) {
  need(PLANS[ctx.company.plan].activity, 402, "The activity log comes with the Growth and Scale plans.");
  return q(
    `SELECT a.id, a.action, a.created_at, u.name, u.color FROM activity a LEFT JOIN users u ON u.id = a.user_id
    WHERE a.company_id = $1 ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
    [ctx.company.id],
  );
}
