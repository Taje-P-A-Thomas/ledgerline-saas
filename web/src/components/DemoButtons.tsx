"use client";

import { Eye, Shield, UserRound, Crown, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "./session";

export const DEMOS = [
  {
    role: "owner",
    name: "Alicia Brown",
    what: "Owner of Blue Mahoe Coffee and Mahoe Events. Billing, team and everything else.",
    icon: Crown,
  },
  { role: "admin", name: "Tasha Green", what: "Admin. Runs the team and the books, but not billing.", icon: Shield },
  { role: "member", name: "Andre Lewis", what: "Member. Creates invoices, customers and expenses.", icon: UserRound },
  {
    role: "viewer",
    name: "Grace Clarke",
    what: "Viewer. The accountant: can see everything, change nothing.",
    icon: Eye,
  },
  {
    role: "other",
    name: "Kemar Reid",
    what: "Owner of Kingston Fix-It, a different company on the free plan.",
    icon: Wrench,
  },
];

export function DemoButtons({ compact = false }: { compact?: boolean }) {
  const { demo } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const go = async (role: string) => {
    setBusy(role);
    setErr("");
    try {
      await demo(role);
      router.push("/app");
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  };
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {DEMOS.slice(0, 4).map((d) => (
          <button
            key={d.role}
            onClick={() => go(d.role)}
            disabled={!!busy}
            className="rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 disabled:opacity-60"
          >
            {busy === d.role ? "Opening..." : d.role[0].toUpperCase() + d.role.slice(1)}
          </button>
        ))}
        {err ? <span className="text-sm text-red-200">{err}</span> : null}
      </div>
    );
  }
  return (
    <div className="grid gap-2.5">
      {DEMOS.map((d) => (
        <button
          key={d.role}
          onClick={() => go(d.role)}
          disabled={!!busy}
          className="card flex items-center gap-3 p-3.5 text-left transition hover:ring-brand-200 disabled:opacity-60"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <d.icon size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">
              {d.name} <span className="font-medium text-slate-400">· {d.role === "other" ? "owner" : d.role}</span>
            </span>
            <span className="block text-xs text-slate-500">{d.what}</span>
          </span>
          <span className="text-xs font-semibold text-brand-600">{busy === d.role ? "Opening..." : "Try"}</span>
        </button>
      ))}
      {err ? <p className="text-sm text-red-600">{err}</p> : null}
    </div>
  );
}
