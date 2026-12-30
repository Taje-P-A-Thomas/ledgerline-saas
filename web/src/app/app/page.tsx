"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Plus,
  Receipt,
  UserPlus,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { InvoiceTable, type InvoiceRow } from "@/components/InvoiceTable";
import { can, useSession } from "@/components/session";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";
import { money, short, useApi } from "@/lib/client";

type Dash = {
  kpis: {
    revenue: number;
    revenue_last: number;
    outstanding: number;
    open_count: number;
    overdue: number;
    overdue_count: number;
    drafts: number;
    spent: number;
    spent_last: number;
    profit: number;
  };
  months: { month: string; revenue: number; expenses: number }[];
  recent: InvoiceRow[];
  top: { id: number; name: string; paid: number }[];
  counts: { customers: number; invoices: number; expenses: number; team: number };
};

function Change({ now, before, good = "up" }: { now: number; before: number; good?: "up" | "down" }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  const ok = good === "up" ? up : !up;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-semibold ${ok ? "text-emerald-600" : "text-amber-600"}`}
    >
      {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {Math.abs(pct)}% vs last month so far
    </span>
  );
}

export default function Dashboard() {
  const { me } = useSession();
  const { data, error, loading } = useApi<Dash>("/api/dashboard");
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} />;
  const { kpis: k, months, counts } = data;
  const max = Math.max(1, ...months.map((m) => Math.max(m.revenue, m.expenses)));
  const edit = can(me?.role, "member");
  const fresh = counts.invoices === 0 && counts.customers === 0;
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const pace = (v: number) => Math.round((v * dayOfMonth) / daysInMonth);

  return (
    <div>
      <PageHead
        title={`${greeting()}, ${me?.user.name.split(" ")[0]}`}
        sub={`Here's how ${me?.company?.name} is doing this month.`}
      >
        {edit ? (
          <Link href="/app/invoices/new" className="btn-primary">
            <Plus size={16} /> New invoice
          </Link>
        ) : null}
      </PageHead>

      {fresh ? (
        <div className="card mb-6 p-6">
          <h2 className="text-lg font-bold">Let's get {me?.company?.name} set up</h2>
          <p className="mt-1 text-sm text-slate-500">Three quick steps and your dashboard comes to life.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { href: "/app/customers", icon: UsersRound, t: "Add your first customer" },
              { href: "/app/invoices/new", icon: FileText, t: "Send your first invoice" },
              { href: "/app/team", icon: UserPlus, t: "Invite your team" },
            ].map((s) => (
              <Link
                key={s.t}
                href={s.href}
                className="flex items-center gap-3 rounded-xl bg-brand-50 p-4 font-semibold text-brand-700 hover:bg-brand-100"
              >
                <s.icon size={18} /> {s.t}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {k.overdue_count ? (
        <Link
          href="/app/invoices?status=overdue"
          className="mb-5 flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100/70"
        >
          <AlertTriangle size={18} />{" "}
          <span className="flex-1">
            <b>
              {k.overdue_count} invoice{k.overdue_count === 1 ? " is" : "s are"} overdue
            </b>
            , {money(k.overdue)} in total.
          </span>{" "}
          <span className="font-semibold">Review</span>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi
          label="Paid this month"
          value={money(k.revenue)}
          foot={<Change now={k.revenue} before={pace(k.revenue_last)} />}
        />
        <Kpi
          label="Owed to you"
          value={money(k.outstanding)}
          foot={
            <span className="text-xs text-slate-500">
              {k.open_count} open invoice{k.open_count === 1 ? "" : "s"}
            </span>
          }
        />
        <Kpi
          label="Spent this month"
          value={money(k.spent)}
          foot={<Change now={k.spent} before={pace(k.spent_last)} good="down" />}
        />
        <Kpi
          label="Profit this month"
          value={money(k.profit)}
          tone={k.profit < 0 ? "text-amber-700" : "text-emerald-700"}
          foot={<span className="text-xs text-slate-500">Paid in minus spent</span>}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold">Money in and out</h2>
            <div className="flex gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-600" /> Paid in
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Spent
              </span>
            </div>
          </div>
          <div className="flex h-56 items-end gap-3">
            {months.map((m, i) => (
              <div key={m.month} className="flex h-full flex-1 flex-col justify-end gap-2">
                <div className="flex flex-1 items-end justify-center gap-1">
                  <div
                    title={`Paid in ${money(m.revenue)}`}
                    className={`w-1/2 max-w-7 rounded-t-md ${i === months.length - 1 ? "bg-brand-400" : "bg-brand-600"}`}
                    style={{ height: `${(m.revenue / max) * 100}%` }}
                  />
                  <div
                    title={`Spent ${money(m.expenses)}`}
                    className="w-1/2 max-w-7 rounded-t-md bg-slate-300"
                    style={{ height: `${(m.expenses / max) * 100}%` }}
                  />
                </div>
                <div className="text-center">
                  <p className="text-xs font-semibold text-slate-600">{m.month}</p>
                  <p className="text-[11px] text-slate-500">{short(m.revenue - m.expenses)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Best customers</h2>
          {data.top.filter((t) => t.paid > 0).length === 0 ? (
            <p className="text-sm text-slate-500">Paid invoices will show your best customers here.</p>
          ) : (
            <ul className="space-y-3">
              {data.top
                .filter((t) => t.paid > 0)
                .map((t) => (
                  <li key={t.id}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{t.name}</span>
                      <span>{short(t.paid)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-brand-500"
                        style={{ width: `${(t.paid / data.top[0].paid) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
            </ul>
          )}
          <div className="mt-5 grid grid-cols-2 gap-2 text-sm">
            <Link href="/app/customers" className="rounded-xl bg-slate-50 p-3 hover:bg-slate-100">
              <UsersRound size={16} className="mb-1 text-brand-600" />
              <b>{counts.customers}</b> customers
            </Link>
            <Link href="/app/expenses" className="rounded-xl bg-slate-50 p-3 hover:bg-slate-100">
              <Receipt size={16} className="mb-1 text-brand-600" />
              <b>{counts.expenses}</b> expenses
            </Link>
          </div>
        </div>
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="font-bold">Latest invoices</h2>
          <Link href="/app/invoices" className="text-sm font-semibold text-brand-600">
            See all
          </Link>
        </div>
        <InvoiceTable rows={data.recent} />
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  foot,
  tone = "",
}: {
  label: string;
  value: string;
  foot?: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-xs text-slate-500 sm:text-sm">{label}</p>
      <p className={`mt-1 text-lg font-extrabold tracking-tight sm:text-2xl ${tone}`}>{value}</p>
      <div className="mt-1 min-h-5">{foot}</div>
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
