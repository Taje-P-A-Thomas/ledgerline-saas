"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  const parts = (name || "?").split(" ");
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ background: color, width: size, height: size, fontSize: size * 0.38 }}
    >
      {(parts[0][0] + (parts[1]?.[0] || "")).toUpperCase()}
    </div>
  );
}

export function CompanyMark({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-xl font-extrabold text-white"
      style={{ background: color, width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.trim()[0]?.toUpperCase()}
    </div>
  );
}

// Colour roles: green = done (paid, active), amber = needs attention (overdue, invited),
// blue = in progress (sent, waiting to be paid), slate = neutral. Red is kept for errors and
// destructive actions only, so it always means "something went wrong".
const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-slate-100 text-slate-600" },
  sent: { label: "Sent", cls: "bg-blue-50 text-blue-700" },
  overdue: { label: "Overdue", cls: "bg-amber-100 text-amber-800" },
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700" },
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700" },
  invited: { label: "Invited", cls: "bg-amber-50 text-amber-700" },
  owner: { label: "Owner", cls: "bg-brand-50 text-brand-700" },
  admin: { label: "Admin", cls: "bg-violet-50 text-violet-700" },
  member: { label: "Member", cls: "bg-sky-50 text-sky-700" },
  viewer: { label: "Viewer", cls: "bg-slate-100 text-slate-600" },
};
export function Badge({ status }: { status: string }) {
  const s = STATUS[status] || { label: status, cls: "bg-slate-100 text-slate-600" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        {icon}
      </div>
      <p className="font-semibold">{title}</p>
      {children ? <div className="max-w-sm text-sm text-slate-500">{children}</div> : null}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
  );
}

export function ErrorBox({ message }: { message: string }) {
  return message ? <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div> : null;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {sub ? <p className="mt-0.5 text-sm text-slate-500">{sub}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ReadOnlyNote() {
  return (
    <div className="mb-4 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-600">
      You're a viewer here, so you can look but not change anything.
    </div>
  );
}
