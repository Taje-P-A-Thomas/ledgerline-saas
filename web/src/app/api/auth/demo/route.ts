import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one, q } from "@/lib/db";

const DEMO: Record<string, string> = {
  owner: "owner@ledgerline.demo",
  admin: "admin@ledgerline.demo",
  member: "member@ledgerline.demo",
  viewer: "viewer@ledgerline.demo",
  other: "kemar@kingstonfixit.demo",
};

/** One-tap sign-in to the sample accounts, so visitors can see every role. */
export const POST = handle(async (req: Request) => {
  const { role } = await req.json().catch(() => ({}));
  const email = DEMO[String(role)];
  if (!email) throw new HttpError(400, "Pick a demo role.");
  const u = await one<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!u) throw new HttpError(500, "Demo account missing.");
  // Start every demo session in the account's main company.
  await q(
    "UPDATE users SET active_company_id = (SELECT company_id FROM memberships WHERE user_id = $1 AND status = 'active' ORDER BY created_at LIMIT 1) WHERE id = $1",
    [u.id],
  );
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
