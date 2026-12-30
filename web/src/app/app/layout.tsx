"use client";

import {
  Activity,
  BarChart3,
  Check,
  ChevronsUpDown,
  CreditCard,
  Download,
  FileText,
  Gauge,
  LogOut,
  Menu,
  Plus,
  Receipt,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { can, useSession } from "@/components/session";
import { InviteBanner } from "@/components/InviteBanner";
import { Avatar, Badge, CompanyMark, Spinner } from "@/components/ui";
import { api } from "@/lib/client";

const NAV = [
  { href: "/app", label: "Dashboard", icon: BarChart3 },
  { href: "/app/invoices", label: "Invoices", icon: FileText },
  { href: "/app/customers", label: "Customers", icon: UsersRound },
  { href: "/app/expenses", label: "Expenses", icon: Receipt },
  { href: "/app/team", label: "Team", icon: Users },
  { href: "/app/billing", label: "Plan and billing", icon: CreditCard },
  { href: "/app/activity", label: "Activity log", icon: Activity },
  { href: "/app/data", label: "Your data", icon: Download },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { me, ready, logout } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (ready && !me) router.replace("/login");
    // The platform operator demo has no company of its own: its home is the console.
    else if (ready && me && !me.company && !me.invites.length && me.platform) router.replace("/platform");
  }, [ready, me, router]);
  useEffect(() => {
    setOpen(false);
    setPicker(false);
  }, [path]);
  if (!ready || !me) return <Spinner />;
  if (!me.company)
    return (
      <div className="mx-auto max-w-lg p-6 sm:p-10">
        <Logo />
        <h1 className="mt-8 text-2xl font-extrabold tracking-tight">You're not part of a company yet</h1>
        <div className="mt-5 space-y-4">
          <InviteBanner />
          <div className="card flex flex-wrap items-center gap-3 p-5">
            <p className="flex-1 text-sm text-slate-600">Start your own company on the free Starter plan.</p>
            <CreateCompany />
          </div>
          {me.platform ? (
            <Link href="/platform" className="btn-ghost w-full">
              <Gauge size={16} /> Open the platform console
            </Link>
          ) : null}
        </div>
      </div>
    );

  const switchTo = async (id: number) => {
    await api("/api/companies", { method: "PATCH", body: { companyId: id } });
    // Full reload so every screen re-reads data for the new company.
    window.location.assign("/app");
  };

  const side = (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="px-1 pt-1">
        <Link href="/">
          <Logo />
        </Link>
      </div>
      <div className="relative">
        <button
          onClick={() => setPicker(!picker)}
          className="flex w-full items-center gap-3 rounded-xl bg-white p-2.5 text-left ring-1 ring-slate-200 hover:ring-brand-200"
          aria-label="Switch company"
        >
          <CompanyMark name={me.company.name} color={me.company.color} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{me.company.name}</span>
            <span className="block text-xs text-slate-500">
              {me.plan?.name} plan · {me.role ? me.role[0].toUpperCase() + me.role.slice(1) : ""}
            </span>
          </span>
          <ChevronsUpDown size={16} className="text-slate-500" />
        </button>
        {picker ? (
          <div className="card absolute inset-x-0 top-full z-30 mt-2 p-2">
            <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Your companies</p>
            {me.companies.map((c) => (
              <button
                key={c.id}
                onClick={() => switchTo(c.id)}
                className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-slate-50"
              >
                <CompanyMark name={c.name} color={c.color} size={28} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                {c.id === me.company!.id ? <Check size={16} className="text-brand-600" /> : <Badge status={c.role} />}
              </button>
            ))}
            <div className="mt-1 border-t border-slate-100 p-1 pt-2">
              <CreateCompany compact />
            </div>
          </div>
        ) : null}
      </div>
      <nav className="flex flex-col gap-0.5">
        {NAV.map((n) => {
          const on = n.href === "/app" ? path === "/app" : path.startsWith(n.href);
          const locked = n.href === "/app/activity" && !me.plan?.activity;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${on ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}
            >
              <n.icon size={18} /> <span className="flex-1">{n.label}</span>
              {locked ? (
                <span
                  className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-white/20" : "bg-brand-100 text-brand-700"}`}
                >
                  Growth
                </span>
              ) : null}
            </Link>
          );
        })}
        {me.platform ? (
          <Link
            href="/platform"
            className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-white hover:text-slate-900"
          >
            <Gauge size={18} /> <span className="flex-1">Platform console</span>
          </Link>
        ) : null}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
        <Avatar name={me.user.name} color={me.user.color} size={34} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{me.user.name}</p>
          <p className="truncate text-xs text-slate-500">{me.user.email}</p>
        </div>
        <button
          onClick={async () => {
            await logout();
            router.push("/");
          }}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Sign out"
        >
          <LogOut size={17} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-slate-200 bg-slate-50 lg:block">{side}</aside>
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 ring-1 ring-slate-200" aria-label="Open menu">
          <Menu size={20} />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 bg-slate-50" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setOpen(false)}
              className="absolute left-60 top-4 rounded-lg bg-white p-1.5"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
            {side}
          </div>
        </div>
      ) : null}
      <main className="mx-auto w-full max-w-6xl p-4 sm:p-8">
        {!can(me.role, "member") ? (
          <div className="mb-4 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-600">
            You're signed in as a viewer at {me.company.name}, so you can look around but not change anything.
          </div>
        ) : null}
        <div className="mb-4 empty:hidden">
          <InviteBanner />
        </div>
        {children}
      </main>
    </div>
  );
}

/** Starts another company under the same login, then reloads into it. */
function CreateCompany({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const create = async () => {
    if (name.trim().length < 2) return setErr("Add the company's name.");
    setBusy(true);
    setErr("");
    try {
      await api("/api/companies", { body: { name } });
      // Full reload so every screen re-reads data for the new company.
      window.location.assign("/app");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className={compact ? "" : "w-full"}>
      <div className="flex gap-1.5">
        <input
          className={`input ${compact ? "py-1.5" : ""}`}
          placeholder="New company name"
          aria-label="New company name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && create()}
        />
        <button
          className={`btn-primary ${compact ? "px-2.5 py-1.5" : ""}`}
          onClick={create}
          disabled={busy}
          aria-label="Create company"
        >
          <Plus size={16} />
          {compact ? null : "Create"}
        </button>
      </div>
      {err ? (
        <p className="mt-1.5 text-xs text-red-700" role="alert">
          {err}
        </p>
      ) : null}
    </div>
  );
}
