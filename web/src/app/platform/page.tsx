"use client";

import { ChevronLeft, ChevronRight, Gauge, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { ChargesChart, HEALTH, HealthBadge, Tile, type Health, type Overview } from "@/components/PlatformParts";
import { useSession } from "@/components/session";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { ago, date, money, useApi } from "@/lib/client";

const PLAN_NAMES: Record<string, string> = { starter: "Starter", growth: "Growth", scale: "Scale" };

/** Ledgerline's own console across every tenant: plans, revenue and billing health. Read only. */
export default function Platform() {
  const { me, ready, logout } = useSession();
  const router = useRouter();
  const [plan, setPlan] = useState("");
  const [health, setHealth] = useState<Health | "">("");
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ page: String(page), ...(plan ? { plan } : {}), ...(health ? { health } : {}) });
  const { data, error, loading } = useApi<Overview>(me?.platform ? `/api/platform?${query}` : null);

  useEffect(() => {
    if (ready && !me) router.replace("/login");
  }, [ready, me, router]);
  if (!ready || !me) return <Spinner />;
  if (!me.platform)
    return (
      <div className="mx-auto max-w-lg p-10 text-center">
        <p className="font-bold">The platform console is for the people who run Ledgerline.</p>
        <Link href="/app" className="btn-primary mt-4">
          Back to your company
        </Link>
      </div>
    );

  const filter = (next: { plan?: string; health?: Health | "" }) => {
    if (next.plan !== undefined) setPlan(next.plan);
    if (next.health !== undefined) setHealth(next.health);
    setPage(1);
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-8">
          <Link href="/" aria-label="Ledgerline home">
            <Logo />
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 sm:inline-flex">
            <Gauge size={14} /> Platform console
          </span>
          <span className="flex-1" />
          {me.company ? (
            <Link href="/app" className="btn-ghost py-2 text-sm">
              Your company
            </Link>
          ) : null}
          <button
            onClick={async () => {
              await logout();
              router.push("/");
            }}
            className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">Every company on Ledgerline</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Tenants, subscriptions and billing health. This view only reads.
        </p>
        {me.platform === "demo_operator" ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
            <ShieldCheck size={17} className="mt-0.5 shrink-0" aria-hidden />
            Demo operator view: the sample companies show in full, and companies that real visitors signed up are shown
            without their name, town or owner.
          </p>
        ) : null}

        {loading && !data ? (
          <Spinner />
        ) : error && !data ? (
          <div className="mt-6">
            <ErrorBox message={error} />
          </div>
        ) : data ? (
          <Body data={data} plan={plan} health={health} filter={filter} setPage={setPage} />
        ) : null}
      </main>
    </div>
  );
}

function Body({
  data,
  plan,
  health,
  filter,
  setPage,
}: {
  data: Overview;
  plan: string;
  health: Health | "";
  filter: (next: { plan?: string; health?: Health | "" }) => void;
  setPage: (p: number) => void;
}) {
  const t = data.totals;
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Tile label="Companies" value={String(t.tenants)} sub={`+${t.new_30d} in 30 days`} />
        <Tile
          label="Paying"
          value={String(t.paying)}
          sub={`${Math.round((t.paying / Math.max(1, t.tenants)) * 100)}% of companies`}
        />
        <Tile label="Monthly revenue" value={money(t.mrr)} sub="From paid plans" tone="text-emerald-700" />
        <Tile
          label="Revenue at risk"
          value={money(t.mrr_at_risk)}
          sub="Past due or no payment method"
          tone={t.mrr_at_risk ? "text-amber-700" : ""}
        />
        <Tile label="People" value={String(t.users)} sub={`${t.invited} invites waiting`} />
        <Tile label="Plans" value={data.plans.map((p) => p.tenants).join(" / ")} sub="Starter / Growth / Scale" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="card p-5" aria-labelledby="charges-h">
          <h2 id="charges-h" className="mb-4 font-bold">
            Plan charges, last six months
          </h2>
          <ChargesChart months={data.months} />
        </section>
        <section className="card p-5" aria-labelledby="health-h">
          <h2 id="health-h" className="mb-3 font-bold">
            Billing health
          </h2>
          <ul className="space-y-1.5">
            {(Object.keys(HEALTH) as Health[]).map((h) => (
              <li key={h}>
                <button
                  onClick={() => filter({ health: health === h ? "" : h })}
                  aria-pressed={health === h}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-slate-50 ${health === h ? "ring-2 ring-brand-500" : "ring-1 ring-slate-100"}`}
                >
                  <HealthBadge h={h} />
                  <span className="flex-1 text-slate-500">{HEALTH[h].hint}</span>
                  <b className="tabular-nums">{data.health[h]}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card mt-4 overflow-hidden" aria-labelledby="tenants-h">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
          <h2 id="tenants-h" className="flex-1 font-bold">
            Companies <span className="font-medium text-slate-500">({data.matching})</span>
          </h2>
          <label className="sr-only" htmlFor="plan-filter">
            Plan
          </label>
          <select
            id="plan-filter"
            className="input w-auto py-2"
            value={plan}
            onChange={(e) => filter({ plan: e.target.value })}
          >
            <option value="">All plans</option>
            {data.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.tenants})
              </option>
            ))}
          </select>
          {plan || health ? (
            <button className="btn-ghost py-2" onClick={() => filter({ plan: "", health: "" })}>
              Clear filters
            </button>
          ) : null}
        </div>
        {!data.tenants.length ? (
          <Empty icon={<Gauge />} title="No companies match">
            Try another plan or clear the filters.
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Company</th>
                  <th className="px-4 py-2.5">Plan</th>
                  <th className="px-4 py-2.5">Seats</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">Invoices this month</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">Renews</th>
                  <th className="px-4 py-2.5">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.tenants.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">
                        {c.name} {c.demo ? <span className="text-xs font-medium text-slate-500">(sample)</span> : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        {[c.owner, c.owner_email, c.city].filter(Boolean).join(" · ") || `Joined ${ago(c.created_at)}`}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {PLAN_NAMES[c.plan]}
                      <p className="text-xs text-slate-500">
                        {c.price
                          ? `${money(c.price)} · ${c.pays_with === "paypal" ? "PayPal" : c.pays_with === "card" ? "card" : "no method"}`
                          : "Free"}
                      </p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {c.seats} / {c.seat_limit}
                    </td>
                    <td className="hidden px-4 py-3 tabular-nums md:table-cell">
                      {c.invoices_month} / {c.invoice_limit ?? "unlimited"}
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">{c.renews_on ? date(c.renews_on) : "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.health.length ? (
                          c.health.map((h) => <HealthBadge key={h} h={h} />)
                        ) : (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            Healthy
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.pages > 1 ? (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-3 text-sm">
            <span className="text-slate-500">
              Page {data.page} of {data.pages}
            </span>
            <button
              className="btn-ghost p-2.5"
              disabled={data.page <= 1}
              onClick={() => setPage(data.page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              className="btn-ghost p-2.5"
              disabled={data.page >= data.pages}
              onClick={() => setPage(data.page + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        ) : null}
      </section>

      <section className="card mt-4 p-5" aria-labelledby="recent-h">
        <h2 id="recent-h" className="mb-3 font-bold">
          Latest plan charges
        </h2>
        {!data.charges.length ? (
          <p className="text-sm text-slate-500">No charges yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.charges.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1 truncate font-semibold">{c.company}</span>
                <span className="text-slate-500">{PLAN_NAMES[c.plan] ?? c.plan}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {c.paypal ? "PayPal sandbox" : "Demo card"}
                </span>
                <b className="tabular-nums">{money(c.amount)}</b>
                <span className="w-20 text-right text-xs text-slate-500">{ago(c.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
