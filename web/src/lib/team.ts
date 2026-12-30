import { atLeast, log, type Ctx, type Role } from "./auth";
import { need } from "./check";
import { one, q, runner } from "./db";
import { checkDemoRoom, DEMO_EMAILS } from "./demo";
import { PLANS } from "./plans";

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
  need(email.length <= 120, 400, "That email doesn't look right.");
  const { seats } = await listTeam(ctx);
  need(
    seats.used < seats.limit,
    402,
    `Your ${PLANS[ctx.company.plan].name} plan has ${seats.limit} seats and they're all used. Upgrade to add more people.`,
  );
  await checkDemoRoom(await runner(), ctx.company, "memberships");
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
  const m = await one<{ role: Role; name: string; email: string }>(
    "SELECT m.role, u.name, u.email FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.company_id = $1 AND m.user_id = $2",
    [ctx.company.id, userId],
  );
  need(m, 404, "That person isn't on the team.");
  need(
    !(ctx.company.is_demo && DEMO_EMAILS.has(m!.email)),
    403,
    "The demo team stays as it is, so every visitor can try each role. Invite someone new to try this.",
  );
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

// ---------- activity ----------

export async function activity(ctx: Ctx) {
  need(PLANS[ctx.company.plan].activity, 402, "The activity log comes with the Growth and Scale plans.");
  return q(
    `SELECT a.id, a.action, a.created_at, u.name, u.color FROM activity a LEFT JOIN users u ON u.id = a.user_id
    WHERE a.company_id = $1 ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
    [ctx.company.id],
  );
}
