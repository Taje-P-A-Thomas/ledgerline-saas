"use client";

import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { InvoiceTable, type InvoiceRow } from "@/components/InvoiceTable";
import { can, useSession } from "@/components/session";
import { Empty, ErrorBox, PageHead, Spinner } from "@/components/ui";
import { money, useApi } from "@/lib/client";

const TABS = [
  { id: "", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "sent", label: "Sent" },
  { id: "draft", label: "Drafts" },
  { id: "paid", label: "Paid" },
];

function Invoices() {
  const { me } = useSession();
  const sp = useSearchParams();
  const router = useRouter();
  const status = sp.get("status") || "";
  const { data, error, loading } = useApi<{ invoices: InvoiceRow[] }>(
    `/api/invoices${status ? `?status=${status}` : ""}`,
  );
  const rows = data?.invoices ?? [];
  const sum = rows.reduce((s, r) => s + r.total, 0);
  return (
    <div>
      <PageHead
        title="Invoices"
        sub={data ? `${rows.length} invoice${rows.length === 1 ? "" : "s"} · ${money(sum)}` : undefined}
      >
        {can(me?.role, "member") ? (
          <Link href="/app/invoices/new" className="btn-primary">
            <Plus size={16} /> New invoice
          </Link>
        ) : null}
      </PageHead>
      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => router.push(`/app/invoices${t.id ? `?status=${t.id}` : ""}`)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${status === t.id ? "bg-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ErrorBox message={error} />
      <div className="card overflow-hidden">
        {loading && !data ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <Empty icon={<FileText />} title={status ? "Nothing in this list" : "No invoices yet"}>
            {status === "overdue"
              ? "Every invoice is paid on time. Nice."
              : "Create an invoice and send it to a customer."}
          </Empty>
        ) : (
          <InvoiceTable rows={rows} />
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Invoices />
    </Suspense>
  );
}
