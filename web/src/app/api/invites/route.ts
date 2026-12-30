import { currentUser, handle, HttpError } from "@/lib/auth";
import { answerInvite, listInvites } from "@/lib/invites";

/** Team invitations waiting for the signed-in person. */
export const GET = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  return Response.json({ invites: await listInvites(user) });
});

/** Accept or decline one: { companyId, accept: true | false }. */
export const POST = handle(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, "Please sign in first.");
  const b = await req.json().catch(() => ({}));
  const companyId = Number(b.companyId);
  if (!Number.isInteger(companyId) || companyId <= 0) throw new HttpError(400, "Pick an invitation.");
  await answerInvite(user, companyId, b.accept === true);
  return Response.json({ invites: await listInvites(user) });
});
