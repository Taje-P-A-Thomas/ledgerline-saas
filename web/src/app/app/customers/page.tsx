"use client";

import { Plus, UsersRound } from "lucide-react";
import { useState } from "react";
import { can, useSession } from "@/components/session";
import { Empty, ErrorBox, Modal, PageHead, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

type Customer = {
  id: number;
  name: string;
  email: string;
  phone: string;
  invoices: number;
  paid: number;
  owing: number;
};

export default function Customers() {
  const { me } = useSession();
  const { data, error, loading, reload } = useApi<{ customers: Customer[] }>("/api/customers");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", phone: "" });
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const save = async () => {
    setErr("");
    try {
      await api("/api/customers", { body: f });
      setOpen(false);
      setF({ name: "", email: "", phone: "" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const rows = (data?.customers ?? []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHead title="Customers" sub={data ? `${data.customers.length} customers` : undefined}>
        {can(me?.role, "member") ? (
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> Add customer
          </button>
        ) : null}
      </PageHead>
      <input
        className="input mb-4 max-w-sm"
        placeholder="Search customers"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ErrorBox message={error} />
      <div className="card overflow-hidden">
        {loading && !data ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <Empty icon={<UsersRound />} title="No customers yet">
            Add the people and businesses you bill.
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Customer</th>
                  <th className="hidden px-3 py-2.5 md:table-cell">Contact</th>
                  <th className="px-3 py-2.5 text-right">Invoices</th>
                  <th className="px-3 py-2.5 text-right">Paid</th>
                  <th className="px-5 py-2.5 text-right">Owing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold">{c.name}</td>
                    <td className="hidden px-3 py-3 text-slate-500 md:table-cell">
                      {c.email}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </td>
                    <td className="px-3 py-3 text-right">{c.invoices}</td>
                    <td className="px-3 py-3 text-right">{money(c.paid)}</td>
                    <td
                      className={`px-5 py-3 text-right font-semibold ${c.owing ? "text-amber-700" : "text-slate-400"}`}
                    >
                      {money(c.owing)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {open ? (
        <Modal title="Add customer" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="cn">
                Name
              </label>
              <input
                id="cn"
                className="input"
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="ce">
                Email
              </label>
              <input
                id="ce"
                className="input"
                value={f.email}
                onChange={(e) => setF({ ...f, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="cp">
                Phone
              </label>
              <input
                id="cp"
                className="input"
                value={f.phone}
                onChange={(e) => setF({ ...f, phone: e.target.value })}
              />
            </div>
            <ErrorBox message={err} />
            <button className="btn-primary w-full" onClick={save}>
              Save customer
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
