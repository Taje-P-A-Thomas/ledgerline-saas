"use client";

import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { can, useSession } from "@/components/session";
import { ErrorBox, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

type Line = { desc: string; qty: string; price: string };

export default function NewInvoice() {
  const { me } = useSession();
  const router = useRouter();
  const { data } = useApi<{ customers: { id: number; name: string }[] }>("/api/customers");
  const [customerId, setCustomerId] = useState("");
  const [newCustomer, setNewCustomer] = useState("");
  const [lines, setLines] = useState<Line[]>([{ desc: "", qty: "1", price: "" }]);
  const [due, setDue] = useState("14");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data?.customers.length && !customerId) setCustomerId(String(data.customers[0].id));
  }, [data, customerId]);
  if (!data) return <Spinner />;
  if (!can(me?.role, "member")) return <ErrorBox message="Viewers can't create invoices." />;
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const setLine = (i: number, k: keyof Line, v: string) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const save = async (send: boolean) => {
    setBusy(true);
    setErr("");
    try {
      let cid = Number(customerId);
      if (customerId === "new") cid = (await api<{ id: number }>("/api/customers", { body: { name: newCustomer } })).id;
      const { id } = await api<{ id: number }>("/api/invoices", {
        body: {
          customerId: cid,
          dueInDays: Number(due),
          send,
          items: lines.map((l) => ({ desc: l.desc, qty: Number(l.qty), price: Number(l.price) })),
        },
      });
      router.push(`/app/invoices/${id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/app/invoices"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft size={16} /> Invoices
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight">New invoice</h1>
      <div className="card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="cust">
              Customer
            </label>
            <select id="cust" className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="new">+ New customer</option>
            </select>
            {customerId === "new" ? (
              <input
                className="input mt-2"
                placeholder="Customer name"
                value={newCustomer}
                onChange={(e) => setNewCustomer(e.target.value)}
                autoFocus
              />
            ) : null}
          </div>
          <div>
            <label className="label" htmlFor="due">
              Payment due
            </label>
            <select id="due" className="input" value={due} onChange={(e) => setDue(e.target.value)}>
              <option value="0">On receipt</option>
              <option value="7">In 7 days</option>
              <option value="14">In 14 days</option>
              <option value="30">In 30 days</option>
            </select>
          </div>
        </div>
        <div>
          <p className="label">Items</p>
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_64px_120px_36px] gap-2">
                <input
                  className="input"
                  placeholder="What you did or sold"
                  value={l.desc}
                  onChange={(e) => setLine(i, "desc", e.target.value)}
                  aria-label="Description"
                />
                <input
                  className="input px-2 text-center"
                  inputMode="numeric"
                  value={l.qty}
                  onChange={(e) => setLine(i, "qty", e.target.value)}
                  aria-label="Quantity"
                />
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="Price J$"
                  value={l.price}
                  onChange={(e) => setLine(i, "price", e.target.value.replace(/[^\d]/g, ""))}
                  aria-label="Price"
                />
                <button
                  className="rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-600 disabled:opacity-30"
                  onClick={() => setLines(lines.filter((_, j) => j !== i))}
                  disabled={lines.length === 1}
                  aria-label="Remove line"
                >
                  <Trash2 size={16} className="mx-auto" />
                </button>
              </div>
            ))}
          </div>
          <button
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600"
            onClick={() => setLines([...lines, { desc: "", qty: "1", price: "" }])}
          >
            <Plus size={15} /> Add a line
          </button>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
          <span className="font-semibold text-slate-600">Total</span>
          <span className="text-2xl font-black">{money(total)}</span>
        </div>
        <ErrorBox message={err} />
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn-ghost" onClick={() => save(false)} disabled={busy}>
            Save as draft
          </button>
          <button className="btn-primary" onClick={() => save(true)} disabled={busy}>
            {busy ? "Saving..." : "Create and send"}
          </button>
        </div>
      </div>
    </div>
  );
}
