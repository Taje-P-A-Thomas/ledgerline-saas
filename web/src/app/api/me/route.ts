import { currentUser, handle, requireCtx } from "@/lib/auth";
import { myCompanies, PLANS } from "@/lib/biz";

export const GET = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) return Response.json({ user: null });
  const companies = await myCompanies(user);
  if (!companies.length) return Response.json({ user, companies, company: null, role: null });
  const ctx = await requireCtx(req);
  return Response.json({ user, companies, company: ctx.company, role: ctx.role, plan: PLANS[ctx.company.plan] });
});
