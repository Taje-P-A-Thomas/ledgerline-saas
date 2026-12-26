"use client";

import Link from "next/link";
import { date, money } from "@/lib/client";
import { Badge } from "./ui";

export type InvoiceRow = {
  id: number;
  label: string;
  customer_name: string;
  total: number;
  status: string;
  issued_on: string;
  due_on: string;
  paid_on: string | null;
};

export function InvoiceTable({ rows }: { rows: InvoiceRow[] }) {
  if (!rows.length) return <p className="px-5 pb-6 text-sm text-slate-500">No invoices here yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-2.5">Invoice</th>
            <th className="px-3 py-2.5">Customer</th>
            <th className="hidden px-3 py-2.5 sm:table-cell">Issued</th>
            <th className="hidden px-3 py-2.5 md:table-cell">Due</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="px-5 py-2.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="px-5 py-3 font-semibold">
                <Link href={`/app/invoices/${r.id}`} className="hover:text-brand-600">
                  {r.label}
                </Link>
              </td>
              <td className="max-w-48 truncate px-3 py-3">
                <Link href={`/app/invoices/${r.id}`}>{r.customer_name}</Link>
              </td>
              <td className="hidden px-3 py-3 text-slate-500 sm:table-cell">{date(r.issued_on)}</td>
              <td className="hidden px-3 py-3 text-slate-500 md:table-cell">
                {r.status === "paid" && r.paid_on ? `Paid ${date(r.paid_on)}` : date(r.due_on)}
              </td>
              <td className="px-3 py-3">
                <Badge status={r.status} />
              </td>
              <td className="px-5 py-3 text-right font-semibold">{money(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
