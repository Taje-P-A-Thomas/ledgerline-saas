import type { Runner } from "./setup";
import { hashPassword } from "./password";

// The shared demo accounts and the upkeep that keeps their sample companies tidy.
//
// Every visitor signs in to the same demo people, so what one visitor adds would pile up for
// the next. Rows that visitors add to a demo company stay for a day, then are cleared; the
// demo logins themselves can't be removed or demoted; and each demo company has a daily cap.

/** One-tap demo roles and the account each signs in to. */
export const DEMO_LOGINS: Record<string, string> = {
  owner: "owner@ledgerline.demo",
  admin: "admin@ledgerline.demo",
  member: "member@ledgerline.demo",
  viewer: "viewer@ledgerline.demo",
  other: "kemar@kingstonfixit.demo",
  ops: "ops@ledgerline.demo",
};

/** Every seeded demo person, including teammates without a one-tap button. */
export const DEMO_EMAILS = new Set([
  ...Object.values(DEMO_LOGINS),
  "shanice@bluemahoe.demo",
  "dwight@kingstonfixit.demo",
]);

/** Most rows of one kind that visitors can add to one demo company before the daily clean-up. */
export const DEMO_DAILY_CAP = 60;

/** How long rows that visitors add to a demo company are kept. */
const KEEP = "24 hours";

/**
 * One-off data upgrades for schema version 2, safe to run any number of times:
 * marks the seeded companies as demo companies (remembering their plan), records when the
 * sample data ends, and adds the read-only platform operator demo login.
 */
export async function upgradeData(run: Runner) {
  const owners = ["owner@ledgerline.demo", "kemar@kingstonfixit.demo"];
  await run(
    `UPDATE companies SET is_demo = true, demo_plan = plan
     WHERE NOT is_demo AND id IN (
       SELECT m.company_id FROM memberships m JOIN users u ON u.id = m.user_id
       WHERE m.role = 'owner' AND u.email = ANY($1::text[]))`,
    [owners],
  );
  await run("INSERT INTO app_jobs (name, ran_at) VALUES ('demo_baseline', now()) ON CONFLICT (name) DO NOTHING");
  await run(
    `INSERT INTO users (name, email, password_hash, color, platform_role)
     VALUES ('Jordan Ellis', 'ops@ledgerline.demo', $1, '#334155', 'demo_operator')
     ON CONFLICT (email) DO NOTHING`,
    [hashPassword("demo1234")],
  );
}

const VISITOR_ROW = `company_id IN (SELECT id FROM companies WHERE is_demo)
  AND created_at > (SELECT ran_at FROM app_jobs WHERE name = 'demo_baseline')
  AND created_at < now() - interval '${KEEP}'`;

/**
 * Clears what visitors added to the demo companies more than a day ago and puts each demo
 * company back on its own plan. Runs at most once every ten minutes (on a demo sign-in).
 *
 * @returns true when this call did the clean-up.
 */
export async function tidyDemo(run: Runner): Promise<boolean> {
  const claimed = await run(
    `INSERT INTO app_jobs (name, ran_at) VALUES ('demo_tidy', now())
     ON CONFLICT (name) DO UPDATE SET ran_at = now() WHERE app_jobs.ran_at < now() - interval '10 minutes'
     RETURNING name`,
  );
  if (claimed.length === 0) return false;
  await run(`DELETE FROM invoices WHERE ${VISITOR_ROW}`);
  await run(`DELETE FROM expenses WHERE ${VISITOR_ROW}`);
  await run(
    `DELETE FROM customers c WHERE ${VISITOR_ROW} AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.customer_id = c.id)`,
  );
  await run(`DELETE FROM activity WHERE ${VISITOR_ROW}`);
  // Demo-card charges go; PayPal sandbox rows stay so an order id can never be used twice.
  await run(`DELETE FROM billing WHERE ${VISITOR_ROW} AND paypal_order_id IS NULL`);
  await run(
    `DELETE FROM memberships m WHERE ${VISITOR_ROW}
     AND m.user_id NOT IN (SELECT id FROM users WHERE email = ANY($1::text[]))`,
    [[...DEMO_EMAILS]],
  );
  await deleteVisitorCompanies(run);
  await run(
    `UPDATE companies SET plan = demo_plan, renews_on = CASE WHEN demo_plan = 'starter' THEN NULL ELSE CURRENT_DATE + 30 END
     WHERE is_demo AND demo_plan IS NOT NULL AND plan <> demo_plan
       AND COALESCE(plan_changed_at, 'epoch') < now() - interval '${KEEP}'`,
  );
  // Placeholder accounts made by visitors' invites that no company uses any more.
  await run(
    `DELETE FROM users u WHERE u.password_hash = 'invited'
     AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = u.id)
     AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.created_by = u.id)
     AND NOT EXISTS (SELECT 1 FROM expenses x WHERE x.created_by = u.id)
     AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.user_id = u.id)`,
  );
  return true;
}

/** Companies that visitors started from a demo login (is_demo, no demo_plan) are removed after a day. */
async function deleteVisitorCompanies(run: Runner) {
  const old = `SELECT id FROM companies WHERE is_demo AND demo_plan IS NULL AND created_at < now() - interval '${KEEP}'`;
  await run(`UPDATE users SET active_company_id = NULL WHERE active_company_id IN (${old})`);
  for (const table of ["invoices", "expenses", "activity", "billing", "memberships"])
    await run(
      `DELETE FROM ${table} WHERE company_id IN (${old}) ${table === "billing" ? "AND paypal_order_id IS NULL" : ""}`,
    );
  await run(`DELETE FROM customers WHERE company_id IN (${old})`);
  await run(
    `DELETE FROM companies c WHERE c.id IN (${old}) AND NOT EXISTS (SELECT 1 FROM billing b WHERE b.company_id = c.id)`,
  );
}

/** Tables a visitor can add rows to in a demo company, with the message when today's room is used up. */
type DemoTable = "invoices" | "customers" | "expenses" | "memberships" | "companies";

/**
 * Refuses a new row in a demo company once visitors have added DEMO_DAILY_CAP of that kind
 * in the last day. Real companies are never limited here (plan limits still apply).
 */
export async function checkDemoRoom(run: Runner, company: { id: number; is_demo?: boolean }, table: DemoTable) {
  if (!company.is_demo) return;
  const column = table === "companies" ? "id" : "company_id";
  const extra = table === "companies" ? "AND is_demo AND demo_plan IS NULL" : `AND ${column} = $1`;
  const [row] = (await run(
    `SELECT COUNT(*)::int AS n FROM ${table}
     WHERE created_at > GREATEST(now() - interval '${KEEP}', (SELECT ran_at FROM app_jobs WHERE name = 'demo_baseline')) ${extra}`,
    table === "companies" ? [] : [company.id],
  )) as { n: number }[];
  if ((row?.n ?? 0) >= DEMO_DAILY_CAP) throw new DemoFullError();
}

/** The demo company has had its fill of visitor changes for today. */
export class DemoFullError extends Error {
  constructor() {
    super("This demo company is full for today (visitors' additions clear after a day). Sign up free to keep going.");
  }
}
