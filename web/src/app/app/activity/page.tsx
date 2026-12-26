"use client";

import { Activity as Icon, Lock } from "lucide-react";
import Link from "next/link";
import { useSession } from "@/components/session";
import { Avatar, Empty, PageHead, Spinner } from "@/components/ui";
import { ago, useApi } from "@/lib/client";

type Row = { id: number; action: string; created_at: string; name: string | null; color: string | null };

export default function Activity() {
  const { me } = useSession();
  const { data, error, loading } = useApi<{ activity: Row[] }>("/api/activity");
  return (
    <div>
      <PageHead title="Activity log" sub={`Who did what at ${me?.company?.name}`} />
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <div className="card p-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Lock />
          </div>
          <p className="font-bold">{error}</p>
          <p className="mt-1 text-sm text-slate-500">See every invoice, role change and plan change your team makes.</p>
          {me?.role === "owner" ? (
            <Link href="/app/billing" className="btn-primary mt-4">
              See plans
            </Link>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Ask the owner to upgrade.</p>
          )}
        </div>
      ) : !data?.activity.length ? (
        <div className="card">
          <Empty icon={<Icon />} title="Nothing yet">
            Changes your team makes will show up here.
          </Empty>
        </div>
      ) : (
        <div className="card divide-y divide-slate-100">
          {data.activity.map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-4">
              <Avatar name={a.name || "System"} color={a.color || "#94a3b8"} size={34} />
              <p className="flex-1 text-sm">
                <b>{a.name || "Someone"}</b> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
              </p>
              <span className="whitespace-nowrap text-xs text-slate-400">{ago(a.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
