"use client";

import { ArrowLeft, CheckCircle2, Printer, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { can, useSession } from "@/components/session";
import { Badge, CompanyMark, ErrorBox, Spinner } from "@/components/ui";
import { api, date, money, useApi } from "@/lib/client";

type Invoice = {
  id: number;
  label: string;
  status: string;
  total: number;
  issued_on: string;
  due_on: string;
  paid_on: string | null;
  created_at: string;
  customer_name: string;
  customer_email: string;
  created_by_name: string | null;
  items: { desc: string; qty: number; price: number }[];
};

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useSession();
  const { data, error, loading, setData } = useApi<{ invoice: Invoice }>(`/api/invoices/${id}`);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} />;
  const inv = data.invoice;
  const edit = can(me?.role, "member");
  const act = async (action: string) => {
    setBusy(action);
    setErr("");
    try {
      const r = await api<{ invoice: Invoice | null }>(`/api/invoices/${inv.id}`, { body: { action } });
      if (!r.invoice) router.push("/app/invoices");
      else setData({ invoice: r.invoice });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/app/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft size={16} /> Invoices
        </Link>
        <div className="flex flex-wrap gap-2">
          {edit && inv.status === "draft" ? (
            <button className="btn-danger" onClick={() => act("delete")} disabled={!!busy}>
              <Trash2 size={16} /> Delete draft
            </button>
          ) : null}
          {edit && inv.status === "draft" ? (
            <button className="btn-primary" onClick={() => act("send")} disabled={!!busy}>
              <Send size={16} /> {busy === "send" ? "Sending..." : "Send to customer"}
            </button>
          ) : null}
          {edit && (inv.status === "sent" || inv.status === "overdue") ? (
            <button className="btn-primary" onClick={() => act("paid")} disabled={!!busy}>
              <CheckCircle2 size={16} /> {busy === "paid" ? "Saving..." : "Mark as paid"}
            </button>
          ) : null}
          <button className="btn-ghost" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
        </div>
      </div>
      <ErrorBox message={err} />
      <div className="card mt-2 p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            {me?.company ? <CompanyMark name={me.company.name} color={me.company.color} size={44} /> : null}
            <div>
              <p className="text-lg font-extrabold">{me?.company?.name}</p>
              <p className="text-sm text-slate-500">{me?.company?.city}, Jamaica</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black tracking-tight">{inv.label}</p>
            <div className="mt-1">
              <Badge status={inv.status} />
            </div>
          </div>
        </div>
        <div className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
          <div>
            <p className="label">Billed to</p>
            <p className="font-semibold">{inv.customer_name}</p>
            <p className="text-slate-500">{inv.customer_email}</p>
          </div>
          <div>
            <p className="label">Issued</p>
            <p className="font-semibold">{date(inv.issued_on)}</p>
          </div>
          <div>
            <p className="label">{inv.paid_on ? "Paid" : "Due"}</p>
            <p className={`font-semibold ${inv.status === "overdue" ? "text-amber-700" : ""}`}>
              {date(inv.paid_on || inv.due_on)}
            </p>
          </div>
        </div>
        <table className="mt-8 w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="py-2">Description</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Price</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inv.items.map((it, i) => (
              <tr key={i}>
                <td className="py-3">{it.desc}</td>
                <td className="py-3 text-right">{it.qty}</td>
                <td className="py-3 text-right">{money(it.price)}</td>
                <td className="py-3 text-right font-semibold">{money(it.qty * it.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex justify-end">
          <div className="w-64 rounded-xl bg-slate-50 p-4">
            <div className="flex justify-between text-lg font-extrabold">
              <span>Total</span>
              <span>{money(inv.total)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">No GCT added in this concept.</p>
          </div>
        </div>
        {inv.created_by_name ? <p className="mt-8 text-xs text-slate-500">Created by {inv.created_by_name}</p> : null}
      </div>
    </div>
  );
}
