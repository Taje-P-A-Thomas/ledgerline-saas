"use client";

import { Lock, Plus, Receipt, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { can, useSession } from "@/components/session";
import { Empty, ErrorBox, Modal, PageHead, Spinner } from "@/components/ui";
import { api, date, money, useApi } from "@/lib/client";

type Expense = {
  id: number;
  category: string;
  vendor: string;
  amount: number;
  spent_on: string;
  created_by_name: string | null;
};
const CATS = ["Rent", "Supplies", "Payroll", "Utilities", "Marketing", "Equipment", "Travel", "Other"];
const COLORS: Record<string, string> = {
  Rent: "#4f46e5",
  Supplies: "#0ea5e9",
  Payroll: "#8b5cf6",
  Utilities: "#f59e0b",
  Marketing: "#ec4899",
  Equipment: "#10b981",
  Travel: "#64748b",
  Other: "#94a3b8",
};

export default function Expenses() {
  const { me } = useSession();
  const { data, error, loading, reload } = useApi<{
    expenses: Expense[];
    byCategory: { category: string; amount: number }[];
    reports: boolean;
  }>("/api/expenses");
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ category: "Supplies", vendor: "", amount: "", spentOn: today });
  const [err, setErr] = useState("");
  const save = async () => {
    setErr("");
    try {
      await api("/api/expenses", { body: { ...f, amount: Number(f.amount) } });
      setOpen(false);
      setF({ category: "Supplies", vendor: "", amount: "", spentOn: today });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const del = async (id: number) => {
    try {
      await api(`/api/expenses/${id}`, { method: "DELETE" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const total = (data?.byCategory ?? []).reduce((s, c) => s + c.amount, 0);
  return (
    <div>
      <PageHead title="Expenses" sub="What the business spends, by category">
        {can(me?.role, "member") ? (
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> Record expense
          </button>
        ) : null}
      </PageHead>
      <ErrorBox message={error || (open ? "" : err)} />
      {loading && !data ? (
        <Spinner />
      ) : data ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="card overflow-hidden">
            {data.expenses.length === 0 ? (
              <Empty icon={<Receipt />} title="No expenses yet">
                Record rent, supplies and bills to see where the money goes.
              </Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Paid to</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-5 py-2.5 text-right">Amount</th>
                      {can(me?.role, "admin") ? <th /> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.expenses.map((x) => (
                      <tr key={x.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-5 py-3 text-slate-500">{date(x.spent_on)}</td>
                        <td className="px-3 py-3 font-semibold">{x.vendor}</td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[x.category] }} />
                            {x.category}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-semibold">{money(x.amount)}</td>
                        {can(me?.role, "admin") ? (
                          <td className="pr-3">
                            <button
                              onClick={() => del(x.id)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${x.vendor} expense`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="card h-fit p-5">
            <h2 className="font-bold">Last 90 days</h2>
            {data.reports ? (
              <>
                <p className="mb-4 text-2xl font-extrabold">{money(total)}</p>
                <div className="mb-4 flex h-3 overflow-hidden rounded-full">
                  {data.byCategory.map((c) => (
                    <div
                      key={c.category}
                      style={{ width: `${(c.amount / total) * 100}%`, background: COLORS[c.category] }}
                    />
                  ))}
                </div>
                <ul className="space-y-2 text-sm">
                  {data.byCategory.map((c) => (
                    <li key={c.category} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[c.category] }} />
                        {c.category}
                      </span>
                      <span className="font-semibold">
                        {money(c.amount)}{" "}
                        <span className="font-normal text-slate-500">{Math.round((c.amount / total) * 100)}%</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                <Lock size={16} className="mb-1" />
                Expense reports come with the Growth plan.
                <Link href="/app/billing" className="mt-2 block font-semibold text-amber-900 underline">
                  See plans
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
      {open ? (
        <Modal title="Record an expense" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="v">
                Paid to
              </label>
              <input
                id="v"
                className="input"
                value={f.vendor}
                onChange={(e) => setF({ ...f, vendor: e.target.value })}
                placeholder="e.g. Island Power and Water"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="a">
                  Amount (J$)
                </label>
                <input
                  id="a"
                  className="input"
                  inputMode="numeric"
                  value={f.amount}
                  onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d]/g, "") })}
                />
              </div>
              <div>
                <label className="label" htmlFor="d">
                  Date
                </label>
                <input
                  id="d"
                  className="input"
                  type="date"
                  value={f.spentOn}
                  max={today}
                  onChange={(e) => setF({ ...f, spentOn: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="cat">
                Category
              </label>
              <select
                id="cat"
                className="input"
                value={f.category}
                onChange={(e) => setF({ ...f, category: e.target.value })}
              >
                {CATS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <ErrorBox message={err} />
            <button className="btn-primary w-full" onClick={save}>
              Save expense
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
