// What the phone app shows from the platform console (GET /api/platform on the web app).

export type Health = 'past_due' | 'renews_soon' | 'no_payment' | 'seats_full' | 'invoices_full';

export type Tenant = {
  id: number;
  name: string;
  city: string | null;
  owner: string | null;
  owner_email: string | null;
  plan: 'starter' | 'growth' | 'scale';
  price: number;
  renews_on: string | null;
  seats: number;
  seat_limit: number;
  invoices_month: number;
  invoice_limit: number | null;
  pays_with: 'paypal' | 'card' | null;
  demo: boolean;
  created_at: string;
  health: Health[];
};

export type Overview = {
  full: boolean;
  totals: {
    tenants: number;
    paying: number;
    users: number;
    invited: number;
    mrr: number;
    mrr_at_risk: number;
    new_30d: number;
  };
  plans: { id: string; name: string; tenants: number }[];
  health: Record<Health, number>;
  tenants: Tenant[];
  page: number;
  pages: number;
  matching: number;
};

/**
 * Colour roles for billing health: amber = money at risk (someone should act), blue = coming
 * up soon (information), indigo = the tenant has outgrown its plan (an upsell).
 */
export const HEALTH: Record<Health, { label: string; tone: 'amber' | 'blue' | 'indigo' }> = {
  past_due: { label: 'Past due', tone: 'amber' },
  no_payment: { label: 'No payment method', tone: 'amber' },
  renews_soon: { label: 'Renews soon', tone: 'blue' },
  seats_full: { label: 'Seats full', tone: 'indigo' },
  invoices_full: { label: 'Invoice limit hit', tone: 'indigo' },
};

/** The console's query string for a page and optional filters. */
export function platformPath(page: number, plan?: string, health?: Health | '') {
  const q = [`page=${page}`];
  if (plan) q.push(`plan=${encodeURIComponent(plan)}`);
  if (health) q.push(`health=${health}`);
  return `/api/platform?${q.join('&')}`;
}

/** One line about how a tenant pays, e.g. "J$4,900 a month · PayPal". */
export function paysLine(t: Pick<Tenant, 'price' | 'pays_with'>, money: (n: number) => string) {
  if (!t.price) return 'Free plan';
  const how = t.pays_with === 'paypal' ? 'PayPal' : t.pays_with === 'card' ? 'card' : 'no payment method';
  return `${money(t.price)} a month · ${how}`;
}
