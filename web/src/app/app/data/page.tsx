"use client";

import { Check, Download, FileJson, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/session";
import { ErrorBox, PageHead } from "@/components/ui";

const FILES = [
  {
    id: "all",
    title: "Everything, as one JSON file",
    what: "Company details, team, customers, invoices with their lines, expenses, billing history and the activity log.",
    icon: FileJson,
  },
  {
    id: "invoices",
    title: "Invoices (CSV)",
    what: "One row per invoice, ready for a spreadsheet.",
    icon: FileSpreadsheet,
  },
  { id: "customers", title: "Customers (CSV)", what: "Names, emails and phone numbers.", icon: FileSpreadsheet },
  { id: "expenses", title: "Expenses (CSV)", what: "Date, category, vendor and amount.", icon: FileSpreadsheet },
];

/** Saves a response as a file with the name the server gave it. */
async function save(res: Response) {
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "")?.[1] || "ledgerline-export";
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function YourData() {
  const { me } = useSession();
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");
  const [err, setErr] = useState("");
  const download = async (id: string) => {
    setBusy(id);
    setErr("");
    setDone("");
    try {
      const res = await fetch(id === "all" ? "/api/export" : `/api/export?table=${id}`, {
        credentials: "same-origin",
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "");
      await save(res);
      setDone(id);
    } catch (e) {
      setErr((e as Error).message || "The download didn't work. Check your connection and try again.");
    }
    setBusy("");
  };
  return (
    <div>
      <PageHead
        title="Your data"
        sub={`Download what ${me?.company?.name ?? "your company"} keeps in Ledgerline, whenever you like.`}
      />
      <div className="mb-4">
        <ErrorBox message={err} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {FILES.map((f) => (
          <div key={f.id} className="card flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon size={19} />
              </span>
              <div>
                <p className="font-bold">{f.title}</p>
                <p className="text-sm text-slate-500">{f.what}</p>
              </div>
            </div>
            <button
              className={done === f.id ? "btn-ghost mt-auto text-emerald-700" : "btn-primary mt-auto"}
              onClick={() => download(f.id)}
              disabled={!!busy}
            >
              {done === f.id ? <Check size={16} /> : <Download size={16} />}
              {busy === f.id ? "Preparing..." : done === f.id ? "Downloaded" : "Download"}
            </button>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm text-slate-500">
        Anyone on the team can download, because everyone can already see these records. Each download is written to the
        activity log. Password and card details are never included.
      </p>
    </div>
  );
}
