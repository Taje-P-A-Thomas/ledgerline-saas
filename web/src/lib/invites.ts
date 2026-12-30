import type { User } from "./auth";
import { need } from "./check";
import { one, q } from "./db";

// Team invitations. An owner or admin invites someone by email with a role (see team.ts);
// the invite waits as an "invited" membership until that person accepts it, either by
// signing up with the invited email or, if they already have an account, from the app.

export type Invite = { company_id: number; name: string; color: string; role: string; title: string };

/** Invitations waiting for this person. */
export async function listInvites(user: User) {
  return q<Invite>(
    `SELECT c.id AS company_id, c.name, c.color, m.role, m.title FROM memberships m JOIN companies c ON c.id = m.company_id
     WHERE m.user_id = $1 AND m.status = 'invited' ORDER BY m.created_at`,
    [user.id],
  );
}

/** Accepts (joins the company and switches to it) or declines one invitation. */
export async function answerInvite(user: User, companyId: number, accept: boolean) {
  const invite = await one<{ name: string; role: string }>(
    `SELECT c.name, m.role FROM memberships m JOIN companies c ON c.id = m.company_id
     WHERE m.user_id = $1 AND m.company_id = $2 AND m.status = 'invited'`,
    [user.id, companyId],
  );
  need(invite, 404, "That invitation isn't waiting any more.");
  if (accept) {
    await q("UPDATE memberships SET status = 'active' WHERE user_id = $1 AND company_id = $2", [user.id, companyId]);
    await q("UPDATE users SET active_company_id = $2 WHERE id = $1", [user.id, companyId]);
  } else {
    await q("DELETE FROM memberships WHERE user_id = $1 AND company_id = $2 AND status = 'invited'", [
      user.id,
      companyId,
    ]);
  }
  await q("INSERT INTO activity (company_id, user_id, action) VALUES ($1,$2,$3)", [
    companyId,
    user.id,
    accept ? `Joined the team as ${invite!.role}` : "Declined the invitation",
  ]);
}

/**
 * Sign-up for an email that already has a placeholder from an invite: sets the password and
 * name, and turns every waiting invitation into a membership.
 *
 * @returns the account, or null when the email has no placeholder (a normal sign-up).
 */
export async function claimInvitedAccount(email: string, name: string, passwordHash: string) {
  const u = await one<User>(
    `UPDATE users SET name = $2, password_hash = $3 WHERE email = $1 AND password_hash = 'invited'
     RETURNING id, name, email, color, active_company_id`,
    [email, name, passwordHash],
  );
  if (!u) return null;
  const joined = await q<{ company_id: number }>(
    "UPDATE memberships SET status = 'active' WHERE user_id = $1 AND status = 'invited' RETURNING company_id",
    [u.id],
  );
  for (const { company_id } of joined)
    await q("INSERT INTO activity (company_id, user_id, action) VALUES ($1,$2,'Accepted the invitation and joined')", [
      company_id,
      u.id,
    ]);
  if (joined[0]) {
    await q("UPDATE users SET active_company_id = $2 WHERE id = $1", [u.id, joined[0].company_id]);
    u.active_company_id = joined[0].company_id;
  }
  return { user: u, joined: joined.length };
}
