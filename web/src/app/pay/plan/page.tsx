"use client";

import { CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Logo } from "@/components/Logo";
import PayPalButtons, { PaypalTestNote, type PaypalConfig } from "@/components/PayPalButtons";
import { ErrorBox, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

// PayPal test checkout (sandbox) for one plan upgrade. The phone app opens this page with a
// short pay-link token (?plan=...&t=...) that only pays for that plan, for that company.

type Quote = { company: string; plan: string; name: string; price: number; usd_total: string | null };

function PayInner() {
  const sp = useSearchParams();
  const plan = sp.get("plan") || "";
  const t = sp.get("t") || "";
  const qs = `plan=${encodeURIComponent(plan)}${t ? `&t=${encodeURIComponent(t)}` : ""}`;
  const { data, error, loading } = useApi<Quote>(`/api/billing/paypal?${qs}`);
  const { data: paypal, loading: configLoading } = useApi<PaypalConfig>("/api/paypal");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState("");
  const [done, setDone] = useState(false);

  if (loading || configLoading) return <Spinner />;
  if (done && data)
    return (
      <Shell>
        <div className="card space-y-3 p-6 text-center">
          <CheckCircle2 className="mx-auto text-brand-600" size={36} />
          <p className="text-lg font-bold">You&apos;re on the {data.name} plan</p>
          <p className="text-sm text-slate-600">
            {data.company} is upgraded. {t ? "Go back to the Ledgerline app; it updates by itself." : ""}
          </p>
          {t ? (
            <a href="ledgerline://billing" className="btn-primary w-full">
              Back to the app
            </a>
          ) : (
            <Link href="/app/billing" className="btn-primary w-full">
              View billing
            </Link>
          )}
        </div>
      </Shell>
    );
  if (error || !data || !data.usd_total)
    return (
      <Shell>
        <ErrorBox message={error || "This plan has nothing to pay."} />
        {!t ? (
          <Link href="/login" className="btn-primary mt-4">
            Sign in
          </Link>
        ) : null}
      </Shell>
    );

  const confirm = async (paypalOrderId: string) => {
    setBusy(true);
    setErr("");
    try {
      await api("/api/billing/paypal", { body: { plan, t, paypalOrderId } });
      setDone(true);
    } catch (e) {
      setUnconfirmed(paypalOrderId);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <h1 className="text-2xl font-black">Pay with PayPal (test)</h1>
      <div className="card space-y-2 p-5 text-sm">
        <p className="text-slate-500">{data.company}</p>
        <p className="text-lg font-bold">{data.name} plan</p>
        <div className="flex justify-between border-t border-slate-100 pt-3 font-semibold">
          <span>First month</span>
          <span>{money(data.price)}</span>
        </div>
        <p className="text-right text-xs text-slate-500">US${data.usd_total} through PayPal</p>
      </div>
      {paypal?.enabled && paypal.clientId ? (
        <div className="card space-y-3 p-5">
          <PaypalTestNote usd={data.usd_total} rateText={paypal.rateText} />
          <ErrorBox message={err} />
          {busy ? (
            <p className="text-center text-sm text-slate-500" role="status">
              Checking the payment with PayPal…
            </p>
          ) : null}
          {unconfirmed ? (
            <button onClick={() => confirm(unconfirmed)} disabled={busy} className="btn-primary w-full">
              Check the PayPal payment again
            </button>
          ) : (
            <PayPalButtons
              clientId={paypal.clientId}
              prepare={async () => ({
                usdCents: Math.round(Number(data.usd_total) * 100),
                description: `Ledgerline ${data.name} plan, first month (test payment)`,
              })}
              onPaid={confirm}
              onError={() => setErr("PayPal couldn't finish the payment. Nothing was charged. Try again.")}
              onCancel={() => setErr("PayPal was closed before paying. Nothing was charged.")}
            />
          )}
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <ShieldCheck size={16} className="shrink-0" /> Ledgerline checks the payment with PayPal before the plan
            changes.
          </p>
        </div>
      ) : (
        <div className="card p-5 text-sm text-slate-600">
          PayPal test checkout isn&apos;t set up here yet. Use a demo card in the app instead.
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-10">
      <Logo />
      {children}
    </div>
  );
}

export default function PayPlanPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <PayInner />
    </Suspense>
  );
}
