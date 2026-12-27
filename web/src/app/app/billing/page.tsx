"use client";

import { Check, CreditCard, Lock } from "lucide-react";
import { useState } from "react";
import PayPalButtons, { PaypalTestNote, type PaypalConfig } from "@/components/PayPalButtons";
import { useSession, type PlanId } from "@/components/session";
import { ErrorBox, Modal, PageHead, Spinner } from "@/components/ui";
import { api, date, money, useApi } from "@/lib/client";
import { usdCentsForJmd, usdValue } from "@/lib/paypal";

type Plan = {
  name: string;
  price: number;
  seats: number;
  invoices: number | null;
  activity: boolean;
  blurb: string;
  features: string[];
};
type Billing = {
  plan: PlanId;
  plans: Record<PlanId, Plan>;
  cards: { brand: string; last4: string }[];
  card: { brand: string; last4: string } | null;
  renews_on: string | null;
  usage: { seats: number; seatLimit: number; invoices: number; invoiceLimit: number | null };
  history: {
    id: number;
    plan: string;
    amount: number;
    note: string;
    card_last4: string | null;
    paypal_order_id: string | null;
    created_at: string;
  }[];
};

export default function BillingPage() {
  const { me, refresh } = useSession();
  const { data, error, loading, setData } = useApi<Billing>("/api/billing");
  const [confirm, setConfirm] = useState<PlanId | null>(null);
  const [cardPick, setCardPick] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: paypal } = useApi<PaypalConfig>("/api/paypal");
  // A PayPal payment the server couldn't confirm yet, so the owner can ask it to check again.
  const [unconfirmed, setUnconfirmed] = useState("");
  if (loading && !data) return <Spinner />;
  if (!data) return <ErrorBox message={error} />;
  const owner = me?.role === "owner";
  const cur = data.plans[data.plan];

  const post = async (body: object, done: string) => {
    setBusy(true);
    setErr("");
    setNote("");
    try {
      setData(await api<Billing>("/api/billing", { body }));
      await refresh();
      setNote(done);
      setConfirm(null);
      setCardPick(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // PayPal test checkout: check the switch is allowed before PayPal opens, then let the server
  // confirm the payment with PayPal before the plan changes.
  const preparePaypal = async (plan: PlanId) => {
    setErr("");
    try {
      const quote = await api<{ usd_total: string; name: string }>(`/api/billing/paypal?plan=${plan}`);
      return {
        usdCents: Math.round(Number(quote.usd_total) * 100),
        description: `Ledgerline ${quote.name} plan, first month (test payment)`,
      };
    } catch (e) {
      setErr((e as Error).message);
      return null;
    }
  };
  const paidWithPaypal = async (plan: PlanId, paypalOrderId: string) => {
    setBusy(true);
    setErr("");
    try {
      setData(await api<Billing>("/api/billing/paypal", { body: { plan, paypalOrderId } }));
      await refresh();
      setUnconfirmed("");
      setNote(`You're on the ${data.plans[plan].name} plan now, paid with PayPal (test).`);
      setConfirm(null);
    } catch (e) {
      setUnconfirmed(paypalOrderId);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const paypalOn = Boolean(paypal?.enabled && paypal.clientId);

  return (
    <div>
      <PageHead title="Plan and billing" sub={`${me?.company?.name} is on the ${cur.name} plan`} />
      {!owner ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          <Lock size={16} /> Only the company owner can change the plan or the card.
        </div>
      ) : null}
      {note ? <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{note}</div> : null}
      {!confirm ? <ErrorBox message={err} /> : null}

      <div className="mt-2 grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-slate-500">Current plan</p>
          <p className="mt-1 text-2xl font-extrabold">{cur.name}</p>
          <p className="text-sm text-slate-500">
            {cur.price
              ? `${money(cur.price)} a month${data.renews_on ? `, renews ${date(data.renews_on)}` : ""}`
              : "Free"}
          </p>
        </div>
        <Usage label="Team seats" used={data.usage.seats} limit={data.usage.seatLimit} />
        <Usage label="Invoices this month" used={data.usage.invoices} limit={data.usage.invoiceLimit} />
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {(Object.keys(data.plans) as PlanId[]).map((id) => {
          const p = data.plans[id];
          const isCur = id === data.plan;
          const up = p.price > cur.price;
          return (
            <div key={id} className={`card flex flex-col p-6 ${isCur ? "ring-2 ring-brand-500" : ""}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">{p.name}</h3>
                {isCur ? (
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                    Current
                  </span>
                ) : null}
              </div>
              <p className="text-sm text-slate-500">{p.blurb}</p>
              <p className="mt-3 text-3xl font-black">
                {p.price ? money(p.price) : "Free"}
                <span className="text-sm font-medium text-slate-400">{p.price ? " / month" : ""}</span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check size={16} className="text-brand-600" />
                    {f}
                  </li>
                ))}
              </ul>
              {owner && !isCur ? (
                <button
                  className={`mt-5 ${up ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => {
                    setErr("");
                    setConfirm(id);
                  }}
                >
                  {up ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Payment card</h2>
          {data.card ? (
            <div className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-slate-800 to-slate-600 p-4 text-white">
              <CreditCard size={22} />
              <div className="flex-1">
                <p className="font-semibold">{data.card.brand}</p>
                <p className="text-sm tracking-widest text-white/80">•••• {data.card.last4}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No card on file. Paid plans need one.</p>
          )}
          {owner ? (
            <button className="btn-ghost mt-3" onClick={() => setCardPick(true)}>
              {data.card ? "Change card" : "Add a card"}
            </button>
          ) : null}
          <p className="mt-3 text-xs text-slate-400">
            Demo cards only. This concept never asks for or stores real card numbers.
          </p>
        </div>
        <div className="card overflow-hidden">
          <h2 className="p-5 pb-3 font-bold">Billing history</h2>
          {data.history.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">No charges yet. You're on the free plan.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {data.history.map((h) => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-500">{date(h.created_at)}</td>
                    <td className="px-3 py-2.5">{h.note}</td>
                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-slate-400 sm:table-cell">
                      {h.card_last4 ? `•••• ${h.card_last4}` : h.paypal_order_id ? "PayPal (test)" : ""}
                    </td>
                    <td className="px-5 py-2.5 text-right font-semibold">{money(h.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {confirm ? (
        <Modal
          title={`Switch to ${data.plans[confirm].name}?`}
          onClose={() => {
            setConfirm(null);
            setUnconfirmed("");
          }}
        >
          <p className="text-sm text-slate-600">
            {data.plans[confirm].price
              ? `${me?.company?.name} moves to ${data.plans[confirm].name} today. ${money(data.plans[confirm].price)} is charged to ${data.card ? `${data.card.brand} ending ${data.card.last4}` : "your card"} now and every month after. This is a demo charge; no real money moves.`
              : `${me?.company?.name} moves to the free Starter plan today. You keep your data, but the team is limited to ${data.plans.starter.seats} seats and ${data.plans.starter.invoices} invoices a month.`}
          </p>
          <ErrorBox message={err} />
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(null)}>
              Keep {cur.name}
            </button>
            <button
              className="btn-primary"
              disabled={busy}
              onClick={() => post({ plan: confirm }, `You're on the ${data.plans[confirm].name} plan now.`)}
            >
              {busy ? "Switching..." : `Switch to ${data.plans[confirm].name}`}
            </button>
          </div>
          {paypalOn && paypal?.clientId && data.plans[confirm].price > 0 ? (
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold">Or pay with PayPal (test sandbox)</p>
              <PaypalTestNote usd={usdValue(usdCentsForJmd(data.plans[confirm].price))} rateText={paypal.rateText} />
              {busy ? (
                <p className="text-center text-sm text-slate-500" role="status">
                  Checking the payment with PayPal…
                </p>
              ) : null}
              {unconfirmed ? (
                <button
                  className="btn-primary w-full"
                  disabled={busy}
                  onClick={() => paidWithPaypal(confirm, unconfirmed)}
                >
                  Check the PayPal payment again
                </button>
              ) : (
                <PayPalButtons
                  key={confirm}
                  clientId={paypal.clientId}
                  prepare={() => preparePaypal(confirm)}
                  onPaid={(id) => paidWithPaypal(confirm, id)}
                  onError={() => setErr("PayPal couldn't finish the payment. Nothing was charged. Try again.")}
                  onCancel={() => setErr("PayPal was closed before paying. Nothing was charged.")}
                />
              )}
            </div>
          ) : null}
        </Modal>
      ) : null}
      {cardPick ? (
        <Modal title="Choose a demo card" onClose={() => setCardPick(false)}>
          <div className="grid gap-3">
            {data.cards.map((c) => (
              <button
                key={c.last4}
                disabled={busy}
                onClick={() => post({ card: c.last4 }, `${c.brand} ending ${c.last4} is now the card on file.`)}
                className="flex items-center gap-3 rounded-xl p-4 text-left ring-1 ring-slate-200 hover:ring-brand-400"
              >
                <CreditCard size={20} className="text-brand-600" />
                <span className="flex-1 font-semibold">
                  {c.brand} ending {c.last4}
                </span>
                {data.card?.last4 === c.last4 ? <Check size={18} className="text-brand-600" /> : null}
              </button>
            ))}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 12;
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">
        {used}
        <span className="text-base font-medium text-slate-400"> / {limit ?? "unlimited"}</span>
      </p>
      <div className="mt-2 h-2 rounded-full bg-slate-100">
        <div
          className={`h-2 rounded-full ${limit && used >= limit ? "bg-amber-500" : "bg-brand-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
