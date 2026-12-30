import { handle, HttpError, newToken, sessionCookie, type User } from "@/lib/auth";
import { createCompany } from "@/lib/biz";
import { one } from "@/lib/db";
import { claimInvitedAccount } from "@/lib/invites";
import { hashPassword } from "@/lib/password";
import { checkAttempts, recordAttempt } from "@/lib/ratelimit";

/**
 * Company sign-up: creates the person and their company on the free Starter plan, with them
 * as its owner. Someone who was invited to a team signs up with that email to join it; for
 * them the company name is optional.
 */
export const POST = handle(async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "")
    .trim()
    .slice(0, 80);
  const email = String(b.email || "")
    .trim()
    .toLowerCase();
  const password = String(b.password || "");
  const company = String(b.company || "").trim();
  if (name.length < 2) throw new HttpError(400, "Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120)
    throw new HttpError(400, "That email doesn't look right.");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password.");
  if (password.length > 200) throw new HttpError(400, "Use a password of 200 characters or fewer.");
  if (company && company.length < 2) throw new HttpError(400, "Add your company's name.");
  await checkAttempts(req, "signup");
  await recordAttempt(req, "signup");

  const claimed = await claimInvitedAccount(email, name, hashPassword(password));
  let user = claimed?.user ?? null;
  if (!user) {
    if (!company) throw new HttpError(400, "Add your company's name.");
    user = await one<User>(
      `INSERT INTO users (name, email, password_hash, color) VALUES ($1,$2,$3,'#4F46E5')
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email, color, active_company_id`,
      [name, email, hashPassword(password)],
    );
    if (!user) throw new HttpError(409, "There's already an account with that email. Sign in instead.");
  }
  if (company) await createCompany(user, { name: company, industry: b.industry, city: b.city });
  const token = newToken(user.id);
  return Response.json({ token, joined: claimed?.joined ?? 0 }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
