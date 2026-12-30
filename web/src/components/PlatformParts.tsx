"use client";

import { money, short } from "@/lib/client";

// Pieces of the platform console (src/app/platform/page.tsx).

export type Health = "past_due" | "renews_soon" | "no_payment" | "seats_full" | "invoices_full";

export type Tenant = {
  id: number;
  name: string;
  city: string | null;
  industry: string | null;
  owner: string | null;
  owner_email: string | null;
  plan: "starter" | "growth" | "scale";
  price: number;
  renews_on: string | null;
  seats: number;
  seat_limit: number;
  invoices_month: number;
  invoice_limit: number | null;
  pays_with: "paypal" | "card" | null;
  demo: boolean;
  created_at: string;
  health: Health[];
};

export type Overview = {
  full: boolean;
  today: string;
  totals: {
    tenants: number;
    paying: number;
    users: number;
    invited: number;
    mrr: number;
    mrr_at_risk: number;
    new_30d: number;
  };
  plans: { id: string; name: string; price: number; tenants: number }[];
  health: Record<Health, number>;
  months: { month: string; card: number; paypal: number; signups: number }[];
  charges: { id: number; company: string; plan: string; amount: number; paypal: boolean; created_at: string }[];
  tenants: Tenant[];
  page: number;
  pages: number;
  matching: number;
};

/**
 * Colour roles: amber = money at risk (needs someone to act), blue = coming up soon (just
 * information), indigo = an upsell (a tenant has outgrown its plan).
 */
export const HEALTH: Record<Health, { label: string; cls: string; hint: string }> = {
  past_due: { label: "Past due", cls: "bg-amber-100 text-amber-800", hint: "Renewal date has passed" },
  no_payment: { label: "No payment method", cls: "bg-amber-100 text-amber-800", hint: "Paid plan, no card or PayPal" },
  renews_soon: { label: "Renews soon", cls: "bg-blue-50 text-blue-700", hint: "Within 7 days" },
  seats_full: { label: "Seats full", cls: "bg-brand-50 text-brand-700", hint: "Every seat on the plan is used" },
  invoices_full: { label: "Invoice limit hit", cls: "bg-brand-50 text-brand-700", hint: "This month's invoices used" },
};

export function HealthBadge({ h }: { h: Health }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${HEALTH[h].cls}`}>
      {HEALTH[h].label}
    </span>
  );
}

export function Tile({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${tone}`}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-slate-500">{sub}</p> : null}
    </div>
  );
}

/** Six months of plan charges (demo card and PayPal sandbox), stacked, with sign-ups under each bar. */
export function ChargesChart({ months }: { months: Overview["months"] }) {
  const max = Math.max(1, ...months.map((m) => m.card + m.paypal));
  return (
    <div>
      <div className="flex h-40 items-end gap-3" role="img" aria-label="Plan charges for the last six months">
        {months.map((m) => (
          <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[11px] font-semibold tabular-nums text-slate-600">{short(m.card + m.paypal)}</span>
            <div
              className="flex w-full max-w-10 flex-col justify-end overflow-hidden rounded-md bg-slate-100"
              style={{ height: 112 }}
            >
              <div
                className="bg-sky-500"
                style={{ height: `${(m.paypal / max) * 100}%` }}
                title={`PayPal ${money(m.paypal)}`}
              />
              <div
                className="bg-brand-600"
                style={{ height: `${(m.card / max) * 100}%` }}
                title={`Card ${money(m.card)}`}
              />
            </div>
            <span className="text-xs text-slate-600">{m.month}</span>
            <span className="text-[11px] text-slate-500">+{m.signups}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-brand-600" /> Demo card
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> PayPal sandbox
        </span>
        <span>+N = new companies that month</span>
      </div>
    </div>
  );
}
