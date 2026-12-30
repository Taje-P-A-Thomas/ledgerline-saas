import { currentUser, handle, requireCtx } from "@/lib/auth";
import { myCompanies, PLANS } from "@/lib/biz";
import { listInvites } from "@/lib/invites";
import { platformAccess } from "@/lib/platform";

export const GET = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) return Response.json({ user: null });
  const publicUser = { id: user.id, name: user.name, email: user.email, color: user.color };
  const platform = platformAccess(user);
  const [companies, invites] = await Promise.all([myCompanies(user), listInvites(user)]);
  if (!companies.length)
    return Response.json({ user: publicUser, companies, company: null, role: null, invites, platform });
  const ctx = await requireCtx(req);
  return Response.json({
    user: publicUser,
    companies,
    company: ctx.company,
    role: ctx.role,
    plan: PLANS[ctx.company.plan],
    invites,
    platform,
  });
});
