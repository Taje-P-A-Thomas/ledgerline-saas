"use client";

import { MailOpen } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import { useSession } from "./session";
import { CompanyMark } from "./ui";

/** Team invitations waiting for the signed-in person, each with Join and Decline. Renders nothing when there are none. */
export function InviteBanner() {
  const { me, refresh } = useSession();
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  if (!me?.invites.length) return null;
  const answer = async (companyId: number, accept: boolean) => {
    setBusy(companyId);
    setErr("");
    try {
      await api("/api/invites", { body: { companyId, accept } });
      if (accept) {
        // Full reload so every screen re-reads data for the company just joined.
        window.location.assign("/app");
        return;
      }
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(0);
  };
  return (
    <div className="space-y-2" aria-live="polite">
      {me.invites.map((inv) => (
        <div key={inv.company_id} className="card flex flex-wrap items-center gap-3 p-4 ring-amber-200">
          <MailOpen size={18} className="text-amber-700" aria-hidden />
          <CompanyMark name={inv.name} color={inv.color} size={32} />
          <p className="min-w-0 flex-1 text-sm">
            <b>{inv.name}</b> invited you to join as {inv.role === "admin" ? "an admin" : `a ${inv.role}`}.
          </p>
          <button className="btn-ghost py-2" disabled={!!busy} onClick={() => answer(inv.company_id, false)}>
            Decline
          </button>
          <button className="btn-primary py-2" disabled={!!busy} onClick={() => answer(inv.company_id, true)}>
            {busy === inv.company_id ? "Joining..." : "Join the team"}
          </button>
        </div>
      ))}
      {err ? (
        <p className="text-sm text-red-700" role="alert">
          {err}
        </p>
      ) : null}
    </div>
  );
}
