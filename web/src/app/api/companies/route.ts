import { currentUser, handle, HttpError } from "@/lib/auth";
import { createCompany, switchCompany } from "@/lib/biz";

/** Start another company under the same login. */
export const POST = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  return Response.json({ id: await createCompany(user, await req.json().catch(() => ({}))) });
});

/** Switch which company you're working in. */
export const PATCH = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  const { companyId } = await req.json().catch(() => ({}));
  await switchCompany(user, Number(companyId));
  return Response.json({ ok: true });
});
