import { handle, HttpError, newToken, sessionCookie, type User } from "@/lib/auth";
import { createCompany } from "@/lib/biz";
import { one } from "@/lib/db";
import { hashPassword } from "@/lib/password";

/** Company sign-up: creates the person, their company on the free Starter plan, and makes them the owner. */
export const POST = handle(async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "")
    .trim()
    .slice(0, 80);
  const email = String(b.email || "")
    .trim()
    .toLowerCase();
  const password = String(b.password || "");
  if (name.length < 2) throw new HttpError(400, "Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "That email doesn't look right.");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password.");
  if (String(b.company || "").trim().length < 2) throw new HttpError(400, "Add your company's name.");
  if (await one("SELECT 1 FROM users WHERE email = $1", [email]))
    throw new HttpError(409, "There's already an account with that email.");
  const u = await one<User>(
    "INSERT INTO users (name, email, password_hash, color) VALUES ($1,$2,$3,'#4F46E5') RETURNING id, name, email, color, active_company_id",
    [name, email, hashPassword(password)],
  );
  await createCompany(u!, { name: b.company, industry: b.industry, city: b.city });
  const token = newToken(u!.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
