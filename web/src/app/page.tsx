"use client";

import { BarChart3, Building2, Check, FileText, Lock, Receipt, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { DemoButtons } from "@/components/DemoButtons";
import { Logo } from "@/components/Logo";
import { useSession } from "@/components/session";
import { useEffect, useState } from "react";
import { short } from "@/lib/client";

type Preview = {
  kpis: { revenue: number; outstanding: number; spent: number };
  months: { month: string; revenue: number; expenses: number }[];
};

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    price: "Free",
    blurb: "For getting started",
    features: ["Up to 3 team members", "10 invoices a month", "Customers and expenses"],
  },
  {
    id: "growth",
    name: "Growth",
    price: "J$4,900",
    blurb: "For growing teams",
    features: ["Up to 10 team members", "Unlimited invoices", "Activity log", "Expense reports"],
    best: true,
  },
  {
    id: "scale",
    name: "Scale",
    price: "J$14,900",
    blurb: "For busy businesses",
    features: ["Up to 50 team members", "Unlimited invoices", "Activity log", "Priority support"],
  },
];

const FEATURES = [
  {
    icon: BarChart3,
    title: "See the month at a glance",
    body: "Money in, money out, what's owed and what's late, on one screen.",
  },
  {
    icon: FileText,
    title: "Invoices that get paid",
    body: "Create, send and mark invoices paid. Overdue ones float to the top.",
  },
  {
    icon: Receipt,
    title: "Every expense in its place",
    body: "Rent, supplies, payroll. See where the money goes by category.",
  },
  {
    icon: Users,
    title: "Your team, your rules",
    body: "Owners, admins, members and viewers each see and do the right things.",
  },
  {
    icon: Building2,
    title: "More than one business",
    body: "Run several companies from one login and switch in a tap.",
  },
  {
    icon: Lock,
    title: "Each company kept separate",
    body: "Every record belongs to one company. Nobody sees another's data.",
  },
];

export default function Home() {
  const { me } = useSession();
  // The preview card shows the demo company's live figures, the same ones its dashboard shows.
  const [pv, setPv] = useState<Preview | null>(null);
  useEffect(() => {
    fetch("/api/preview")
      .then((r) => (r.ok ? r.json() : null))
      .then(setPv)
      .catch(() => {});
  }, []);
  const max = Math.max(1, ...(pv?.months || []).flatMap((m) => [m.revenue, m.expenses]));
  return (
    <div>
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo light />
          <div className="flex items-center gap-2">
            {me ? (
              <Link href="/app" className="btn bg-white text-brand-700 hover:bg-brand-50">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn text-white hover:bg-white/10">
                  Sign in
                </Link>
                <Link href="/signup" className="btn bg-white text-brand-700 hover:bg-brand-50">
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 pb-28 pt-32 text-white">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium ring-1 ring-white/20">
              <ShieldCheck size={15} /> Made for Caribbean small businesses
            </span>
            <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              The back office for your small business.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              Invoices, customers, expenses and your team in one place, with a plan that grows with you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn bg-white px-5 py-3 text-base text-brand-700 hover:bg-brand-50">
                Start free
              </Link>
              <Link href="/login" className="btn px-5 py-3 text-base text-white ring-1 ring-white/30 hover:bg-white/10">
                See the demo
              </Link>
            </div>
            <div className="mt-8">
              <p className="mb-2 text-sm text-white/70">Or jump straight in as</p>
              <DemoButtons compact />
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="card rotate-1 p-5 text-slate-900 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-bold">Blue Mahoe Coffee</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Growth plan
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ["Paid this month", pv?.kpis.revenue],
                    ["Owed to you", pv?.kpis.outstanding],
                    ["Spent this month", pv?.kpis.spent],
                  ] as [string, number | undefined][]
                ).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-600">{k}</p>
                    <p className="text-lg font-extrabold">
                      {v === undefined ? (
                        <span
                          className="inline-block h-6 w-16 animate-pulse rounded bg-slate-200"
                          aria-label="Loading"
                        />
                      ) : (
                        short(v)
                      )}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex h-32 items-end gap-2">
                {(
                  pv?.months || Array.from({ length: 6 }, (_, i) => ({ month: String(i), revenue: 0, expenses: 0 }))
                ).map((m) => (
                  <div
                    key={m.month}
                    className="flex h-full flex-1 items-end gap-1"
                    title={pv ? `${m.month}: paid in ${short(m.revenue)}, spent ${short(m.expenses)}` : undefined}
                  >
                    <div
                      className="flex-1 rounded-t-md bg-brand-500"
                      style={{ height: `${(m.revenue / max) * 100}%` }}
                    />
                    <div
                      className="flex-1 rounded-t-md bg-slate-300"
                      style={{ height: `${(m.expenses / max) * 100}%` }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-14 max-w-6xl px-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon size={20} />
              </div>
              <h3 className="font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-500">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-3xl font-extrabold tracking-tight">Simple plans, billed monthly</h2>
        <p className="mt-2 text-center text-slate-500">
          Start free. Upgrade when your team grows. Change or cancel any time.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.id} className={`card relative p-6 ${p.best ? "ring-2 ring-brand-500" : ""}`}>
              {p.best ? (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white">
                  Most popular
                </span>
              ) : null}
              <h3 className="text-lg font-bold">{p.name}</h3>
              <p className="text-sm text-slate-500">{p.blurb}</p>
              <p className="mt-4 text-3xl font-black">
                {p.price}
                <span className="text-sm font-medium text-slate-500">{p.price === "Free" ? "" : " / month"}</span>
              </p>
              <ul className="mt-5 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check size={16} className="text-brand-600" /> {f}
                  </li>
                ))}
              </ul>
              <Link href="/signup" className={`mt-6 w-full ${p.best ? "btn-primary" : "btn-ghost"}`}>
                Choose {p.name}
              </Link>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        Ledgerline is a portfolio concept. Designed and Developed by Tajé Pierre André Thomas. Companies, people and
        payments here are made up, and no real money moves.
      </footer>
    </div>
  );
}
