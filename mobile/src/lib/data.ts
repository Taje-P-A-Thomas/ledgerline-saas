export type Role = 'owner' | 'admin' | 'member' | 'viewer';
export type PlanId = 'starter' | 'growth' | 'scale';
export type Plan = {
  name: string;
  price: number;
  seats: number;
  invoices: number | null;
  activity: boolean;
  blurb: string;
  features: string[];
};
export type Me = {
  user: { id: number; name: string; email: string; color: string };
  companies: { id: number; name: string; color: string; plan: PlanId; role: Role }[];
  company: { id: number; name: string; industry: string; city: string; color: string; plan: PlanId } | null;
  role: Role | null;
  plan: Plan | null;
  /** Team invitations waiting for this person. */
  invites?: { company_id: number; name: string; color: string; role: Role; title: string }[];
  /** Access to the platform console, if any. */
  platform?: 'operator' | 'demo_operator' | null;
};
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

const RANK: Record<Role, number> = { viewer: 0, member: 1, admin: 2, owner: 3 };
export const can = (role: Role | null | undefined, min: Role) => !!role && RANK[role] >= RANK[min];

// Colour roles: green = done, amber = needs attention, blue = in progress, gray = neutral.
// Red is kept for errors and destructive actions only.
export const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'blue' | 'red' | 'gray' | 'indigo' }> = {
  draft: { label: 'Draft', tone: 'gray' },
  sent: { label: 'Sent', tone: 'blue' },
  overdue: { label: 'Overdue', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
  invited: { label: 'Invited', tone: 'amber' },
  owner: { label: 'Owner', tone: 'indigo' },
  admin: { label: 'Admin', tone: 'indigo' },
  member: { label: 'Member', tone: 'blue' },
  viewer: { label: 'Viewer', tone: 'gray' },
};

export const EXPENSE_COLORS: Record<string, string> = {
  Rent: '#4F46E5',
  Supplies: '#0EA5E9',
  Payroll: '#8B5CF6',
  Utilities: '#F59E0B',
  Marketing: '#EC4899',
  Equipment: '#10B981',
  Travel: '#64748B',
  Other: '#94A3B8',
};
export const EXPENSE_CATEGORIES = Object.keys(EXPENSE_COLORS);

export const money = (n: number) => (n < 0 ? '-J$' : 'J$') + Math.abs(Math.round(Number(n) || 0)).toLocaleString();
export function short(n: number) {
  const a = Math.abs(n);
  const s =
    a >= 1_000_000
      ? (a / 1_000_000).toFixed(2).replace(/\.?0+$/, '') + 'm'
      : a >= 1000
        ? Math.round(a / 1000) + 'k'
        : String(Math.round(a));
  return (n < 0 ? '-J$' : 'J$') + s;
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
export const date = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return date(iso);
}
