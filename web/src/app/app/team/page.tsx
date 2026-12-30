"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { can, useSession, type Role } from "@/components/session";
import { Avatar, Badge, ErrorBox, Modal, PageHead, Spinner } from "@/components/ui";
import { ago, api, useApi } from "@/lib/client";

type Member = {
  id: number;
  name: string;
  email: string;
  color: string;
  role: Role;
  status: string;
  title: string;
  created_at: string;
};

const ROLE_HELP: Record<string, string> = {
  owner: "Everything, including billing",
  admin: "Team and all records, not billing",
  member: "Creates invoices, customers and expenses",
  viewer: "Can see everything, change nothing",
};

export default function Team() {
  const { me } = useSession();
  const { data, error, loading, reload } = useApi<{ members: Member[]; seats: { used: number; limit: number } }>(
    "/api/team",
  );
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", role: "member", title: "" });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const admin = can(me?.role, "admin");
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setErr("");
    setNote("");
    try {
      await fn();
      if (done) setNote(done);
      reload();
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  };
  const invite = async () => {
    if (await run(() => api("/api/team", { body: f }), `Invite sent to ${f.email} (demo: no email goes out).`)) {
      setOpen(false);
      setF({ name: "", email: "", role: "member", title: "" });
    }
  };
  if (loading && !data) return <Spinner />;
  if (!data) return <ErrorBox message={error} />;
  const full = data.seats.used >= data.seats.limit;
  return (
    <div>
      <PageHead title="Team" sub={`${data.seats.used} of ${data.seats.limit} seats used on the ${me?.plan?.name} plan`}>
        {admin ? (
          <button className="btn-primary" onClick={() => setOpen(true)} disabled={full}>
            <UserPlus size={16} /> Invite someone
          </button>
        ) : null}
      </PageHead>
      {full && admin ? (
        <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Every seat is taken.{" "}
          {me?.role === "owner" ? (
            <Link href="/app/billing" className="font-semibold underline">
              Upgrade the plan
            </Link>
          ) : (
            "Ask the owner to upgrade the plan"
          )}{" "}
          to add more people.
        </div>
      ) : null}
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-500"
          style={{ width: `${Math.min(100, (data.seats.used / data.seats.limit) * 100)}%` }}
        />
      </div>
      {note ? <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{note}</div> : null}
      <ErrorBox message={err} />
      <div className="card mt-2 divide-y divide-slate-100">
        {data.members.map((m) => {
          const editable =
            admin && m.role !== "owner" && m.id !== me?.user.id && (me?.role === "owner" || m.role !== "admin");
          return (
            <div key={m.id} className="flex flex-wrap items-center gap-3 p-4">
              <Avatar name={m.name} color={m.color} size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {m.name}{" "}
                  {m.id === me?.user.id ? <span className="text-xs font-medium text-slate-500">(you)</span> : null}
                </p>
                <p className="truncate text-sm text-slate-500">
                  {m.title ? `${m.title} · ` : ""}
                  {m.email}
                </p>
              </div>
              {m.status === "invited" ? (
                <span className="text-xs text-slate-500">Invited {ago(m.created_at)}</span>
              ) : null}
              {m.status === "invited" ? <Badge status="invited" /> : null}
              {editable ? (
                <select
                  aria-label={`Role for ${m.name}`}
                  className="input w-auto py-1.5"
                  value={m.role}
                  onChange={(e) =>
                    run(
                      () => api(`/api/team/${m.id}`, { method: "PATCH", body: { role: e.target.value } }),
                      `${m.name} is now ${e.target.value === "admin" ? "an" : "a"} ${e.target.value}.`,
                    )
                  }
                >
                  {me?.role === "owner" ? <option value="admin">Admin</option> : null}
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                </select>
              ) : (
                <Badge status={m.role} />
              )}
              {editable ? (
                <button
                  className="btn-danger px-3 py-1.5"
                  onClick={() => run(() => api(`/api/team/${m.id}`, { method: "DELETE" }), `${m.name} was removed.`)}
                >
                  Remove
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="card mt-6 p-5">
        <h2 className="mb-3 font-bold">What each role can do</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(ROLE_HELP).map(([r, t]) => (
            <div key={r} className="rounded-xl bg-slate-50 p-3 text-sm">
              <Badge status={r} />
              <p className="mt-2 text-slate-600">{t}</p>
            </div>
          ))}
        </div>
      </div>
      {open ? (
        <Modal title="Invite someone" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="in">
                Name
              </label>
              <input
                id="in"
                className="input"
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="ie">
                Email
              </label>
              <input
                id="ie"
                className="input"
                type="email"
                value={f.email}
                onChange={(e) => setF({ ...f, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="it">
                Job title
              </label>
              <input
                id="it"
                className="input"
                value={f.title}
                onChange={(e) => setF({ ...f, title: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className="label" htmlFor="ir">
                Role
              </label>
              <select id="ir" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                {me?.role === "owner" ? <option value="admin">Admin: {ROLE_HELP.admin}</option> : null}
                <option value="member">Member: {ROLE_HELP.member}</option>
                <option value="viewer">Viewer: {ROLE_HELP.viewer}</option>
              </select>
            </div>
            <ErrorBox message={err} />
            <button className="btn-primary w-full" onClick={invite}>
              Send invite
            </button>
            <p className="text-center text-xs text-slate-500">
              No email is sent in this concept: they join by signing up with this email, or accept in the app if they
              already have an account.
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
