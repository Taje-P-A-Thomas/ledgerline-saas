import { cookies } from "next/headers";
import { one, q } from "./db";
import { DemoFullError } from "./demo";
import { readPayToken, readToken, SessionSecretError, signToken } from "./password";

export type Role = "owner" | "admin" | "member" | "viewer";
export type User = {
  id: number;
  name: string;
  email: string;
  color: string;
  active_company_id: number | null;
  platform_role?: string | null;
};
export type Company = {
  id: number;
  name: string;
  industry: string;
  city: string;
  color: string;
  plan: PlanId;
  card_brand: string | null;
  card_last4: string | null;
  renews_on: string | null;
  created_at: string;
  is_demo?: boolean;
};
export type PlanId = "starter" | "growth" | "scale";
export type Ctx = { user: User; company: Company; role: Role };

export const COOKIE = "ll_session";
const WEEK = 7 * 24 * 3600 * 1000;
const RANK: Record<Role, number> = { viewer: 0, member: 1, admin: 2, owner: 3 };

export const newToken = (uid: number) => signToken({ uid, exp: Date.now() + WEEK });

/** Who is calling: the web app sends a cookie, the phone app sends `Authorization: Bearer <token>`. */
export async function currentUser(req?: Request): Promise<User | null> {
  let token: string | undefined;
  const auth = req?.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) token = auth.slice(7);
  if (!token) token = (await cookies()).get(COOKIE)?.value;
  const p = readToken(token);
  if (!p) return null;
  return one<User>("SELECT id, name, email, color, active_company_id, platform_role FROM users WHERE id = $1", [p.uid]);
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * The tenant guard. Every data route starts here: it finds the caller's active company
 * and their role in it, and every query after this filters by ctx.company.id.
 */
export async function requireCtx(req: Request, min: Role = "viewer"): Promise<Ctx> {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  const rows = await q<Company & { role: Role }>(
    `SELECT c.*, m.role FROM memberships m JOIN companies c ON c.id = m.company_id
     WHERE m.user_id = $1 AND m.status = 'active' ORDER BY (c.id = $2) DESC, m.created_at LIMIT 1`,
    [user.id, user.active_company_id ?? 0],
  );
  const row = rows[0];
  if (!row) throw new HttpError(403, "You're not part of a company yet.");
  const { role, ...company } = row;
  if (RANK[role] < RANK[min]) throw new HttpError(403, roleMessage(min));
  return { user, company: company as Company, role };
}

/**
 * The tenant guard for a pay link (the phone app opens the web PayPal test checkout with one).
 * The link names one company and one plan; its user must still be that company's owner.
 */
export async function payLinkCtx(token: string, plan: string): Promise<Ctx> {
  const link = readPayToken(token);
  if (!link || link.plan !== plan)
    throw new HttpError(401, "This payment link has expired. Open it again from the app.");
  const user = await one<User>("SELECT id, name, email, color, active_company_id FROM users WHERE id = $1", [link.uid]);
  const row = user
    ? await one<Company & { role: Role }>(
        `SELECT c.*, m.role FROM memberships m JOIN companies c ON c.id = m.company_id
         WHERE m.user_id = $1 AND m.company_id = $2 AND m.status = 'active'`,
        [link.uid, link.companyId],
      )
    : null;
  if (!user || !row) throw new HttpError(401, "This payment link has expired. Open it again from the app.");
  const { role, ...company } = row;
  if (role !== "owner") throw new HttpError(403, roleMessage("owner"));
  return { user, company: company as Company, role };
}

function roleMessage(min: Role) {
  if (min === "owner") return "Only the company owner can do that.";
  if (min === "admin") return "Only owners and admins can do that.";
  return "Viewers can look but not change anything.";
}

export const atLeast = (role: Role, min: Role) => RANK[role] >= RANK[min];

export async function log(ctx: Ctx, action: string) {
  await q("INSERT INTO activity (company_id, user_id, action) VALUES ($1,$2,$3)", [
    ctx.company.id,
    ctx.user.id,
    action,
  ]);
}

/** Wrap a route handler so thrown HttpErrors become clean JSON errors. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof DemoFullError) return Response.json({ error: e.message }, { status: 409 });
      if (e instanceof SessionSecretError) {
        console.error(e.message);
        return Response.json({ error: e.publicMessage }, { status: 503 });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}

export function sessionCookie(token: string) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${WEEK / 1000}${process.env.VERCEL ? "; Secure" : ""}`;
}
export const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
