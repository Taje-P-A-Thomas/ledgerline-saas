import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one, q, runner } from "@/lib/db";
import { DEMO_LOGINS, tidyDemo } from "@/lib/demo";

/** One-tap sign-in to the sample accounts, so visitors can see every role. */
export const POST = handle(async (req: Request) => {
  const { role } = await req.json().catch(() => ({}));
  const email = DEMO_LOGINS[String(role)];
  if (!email) throw new HttpError(400, "Pick a demo role.");
  const u = await one<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!u) throw new HttpError(500, "Demo account missing.");
  // Clear what earlier visitors added more than a day ago (at most every ten minutes).
  await tidyDemo(await runner());
  // Start every demo session in the account's main company.
  await q(
    "UPDATE users SET active_company_id = (SELECT company_id FROM memberships WHERE user_id = $1 AND status = 'active' ORDER BY created_at LIMIT 1) WHERE id = $1",
    [u.id],
  );
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
