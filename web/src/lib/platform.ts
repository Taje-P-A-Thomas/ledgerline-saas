import { currentUser, HttpError, type PlanId, type User } from "./auth";
import { q } from "./db";
import { PLANS } from "./plans";

// The platform console: Ledgerline's own view across every tenant (company), for whoever runs
// the service. It reads only; it never changes a tenant's data.
//
// Who gets in:
// - an email listed in ADMIN_EMAILS (comma-separated, set on the server), or a user whose
//   platform_role is "operator": the full view, with company names and owners' emails;
// - the demo operator (platform_role "demo_operator"): the same figures, but companies other
//   than the sample ones are shown without their name, city or owner.

export type Operator = { user: User; full: boolean };
export type Health = "past_due" | "renews_soon" | "no_payment" | "seats_full" | "invoices_full";

/** Emails that get the full platform console, from ADMIN_EMAILS. */
export function operatorEmails(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** "operator", "demo_operator" or null for this person. */
export function platformAccess(user: Pick<User, "email" | "platform_role">): "operator" | "demo_operator" | null {
  if (operatorEmails().has(user.email.toLowerCase()) || user.platform_role === "operator") return "operator";
  return user.platform_role === "demo_operator" ? "demo_operator" : null;
}

/** The guard for every platform route. */
export async function requireOperator(req: Request): Promise<Operator> {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  const access = platformAccess(user);
  if (!access) throw new HttpError(403, "Only the people who run Ledgerline can open the platform console.");
  return { user, full: access === "operator" };
}

export type TenantRow = {
  id: number;
  name: string;
  city: string;
  industry: string;
  plan: PlanId;
  renews_on: string | null;
  card_last4: string | null;
  is_demo: boolean;
  created_at: string;
  seats: number;
  invoices_month: number;
  last_paypal: boolean | null;
  owner_name: string | null;
  owner_email: string | null;
};

const DAY = 24 * 3600 * 1000;

/** What needs attention for one tenant. `today` is YYYY-MM-DD from the database. */
export function tenantHealth(t: TenantRow, today: string): Health[] {
  const plan = PLANS[t.plan] ?? PLANS.starter;
  const out: Health[] = [];
  if (plan.price > 0) {
    if (t.renews_on && t.renews_on < today) out.push("past_due");
    else if (t.renews_on && Date.parse(t.renews_on) - Date.parse(today) <= 7 * DAY) out.push("renews_soon");
    if (!t.card_last4 && !t.last_paypal) out.push("no_payment");
  }
  if (t.seats >= plan.seats) out.push("seats_full");
  if (plan.invoices !== null && t.invoices_month >= plan.invoices) out.push("invoices_full");
  return out;
}

/** A tenant as the console shows it; the demo operator sees real customers' companies anonymised. */
export function shapeTenant(t: TenantRow, today: string, full: boolean) {
  const open = full || t.is_demo;
  const plan = PLANS[t.plan] ?? PLANS.starter;
  return {
    id: t.id,
    name: open ? t.name : `Customer company #${t.id}`,
    city: open ? t.city : null,
    industry: open ? t.industry : null,
    owner: open ? t.owner_name : null,
    owner_email: full ? t.owner_email : null,
    plan: t.plan,
    price: plan.price,
    renews_on: t.renews_on,
    seats: t.seats,
    seat_limit: plan.seats,
    invoices_month: t.invoices_month,
    invoice_limit: plan.invoices,
    pays_with: t.last_paypal ? "paypal" : t.card_last4 ? "card" : null,
    demo: t.is_demo,
    created_at: t.created_at,
    health: tenantHealth(t, today),
  };
}

const TENANTS_SQL = `
  SELECT c.id, c.name, c.city, c.industry, c.plan, c.renews_on::text AS renews_on, c.card_last4, c.is_demo, c.created_at,
    (SELECT COUNT(*) FROM memberships m WHERE m.company_id = c.id)::int AS seats,
    (SELECT COUNT(*) FROM invoices i WHERE i.company_id = c.id
       AND date_trunc('month', i.created_at) = date_trunc('month', now()))::int AS invoices_month,
    (SELECT b.paypal_order_id IS NOT NULL FROM billing b WHERE b.company_id = c.id
       ORDER BY b.created_at DESC, b.id DESC LIMIT 1) AS last_paypal,
    o.name AS owner_name, o.email AS owner_email
  FROM companies c
  LEFT JOIN LATERAL (SELECT u.name, u.email FROM memberships m JOIN users u ON u.id = m.user_id
                     WHERE m.company_id = c.id AND m.role = 'owner' ORDER BY m.created_at LIMIT 1) o ON true
  ORDER BY c.created_at DESC, c.id DESC LIMIT 2000`;

export const PAGE_SIZE = 20;

/** Everything on the console: totals, plan mix, billing health, monthly charges, tenants and recent charges. */
export async function platformOverview(op: Operator, opts: { page?: number; plan?: string; health?: string } = {}) {
  const [{ today }] = await q<{ today: string }>("SELECT CURRENT_DATE::text AS today");
  const rows = (await q<TenantRow>(TENANTS_SQL)).map((t) => shapeTenant(t, today, op.full));
  const paying = rows.filter((t) => t.price > 0);
  const atRisk = paying.filter((t) => t.health.includes("past_due") || t.health.includes("no_payment"));
  const [people] = await q<{ users: number; invited: number }>(
    `SELECT COUNT(*) FILTER (WHERE password_hash <> 'invited')::int AS users,
            COUNT(*) FILTER (WHERE password_hash = 'invited')::int AS invited FROM users`,
  );
  const months = await q<{ month: string; card: number; paypal: number; signups: number }>(`
    WITH m AS (SELECT generate_series(date_trunc('month', CURRENT_DATE) - interval '5 months', date_trunc('month', CURRENT_DATE), interval '1 month') AS m)
    SELECT to_char(m.m, 'Mon') AS month,
      COALESCE((SELECT SUM(amount) FROM billing b WHERE b.paypal_order_id IS NULL AND date_trunc('month', b.created_at) = m.m), 0)::int AS card,
      COALESCE((SELECT SUM(amount) FROM billing b WHERE b.paypal_order_id IS NOT NULL AND date_trunc('month', b.created_at) = m.m), 0)::int AS paypal,
      (SELECT COUNT(*) FROM companies c WHERE date_trunc('month', c.created_at) = m.m)::int AS signups
    FROM m ORDER BY m.m`);
  const charges = await q<{
    id: number;
    company_id: number;
    plan: string;
    amount: number;
    paypal: boolean;
    created_at: string;
  }>(
    `SELECT id, company_id, plan, amount, paypal_order_id IS NOT NULL AS paypal, created_at FROM billing
     ORDER BY created_at DESC, id DESC LIMIT 15`,
  );
  const names = new Map(rows.map((t) => [t.id, t.name]));

  const filtered = rows.filter(
    (t) => (!opts.plan || t.plan === opts.plan) && (!opts.health || t.health.includes(opts.health as Health)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(opts.page || 1)));
  const count = (h: Health) => rows.filter((t) => t.health.includes(h)).length;

  return {
    full: op.full,
    today,
    totals: {
      tenants: rows.length,
      paying: paying.length,
      users: people?.users ?? 0,
      invited: people?.invited ?? 0,
      mrr: paying.reduce((s, t) => s + t.price, 0),
      mrr_at_risk: atRisk.reduce((s, t) => s + t.price, 0),
      new_30d: rows.filter((t) => Date.parse(t.created_at) > Date.now() - 30 * DAY).length,
    },
    plans: (Object.keys(PLANS) as PlanId[]).map((id) => ({
      id,
      name: PLANS[id].name,
      price: PLANS[id].price,
      tenants: rows.filter((t) => t.plan === id).length,
    })),
    health: {
      past_due: count("past_due"),
      renews_soon: count("renews_soon"),
      no_payment: count("no_payment"),
      seats_full: count("seats_full"),
      invoices_full: count("invoices_full"),
    },
    months,
    charges: charges.map((c) => ({ ...c, company: names.get(c.company_id) ?? `Company #${c.company_id}` })),
    tenants: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pages,
    matching: filtered.length,
  };
}
