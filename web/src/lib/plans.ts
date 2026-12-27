import type { PlanId } from "./auth";

/** The three subscription plans and their limits. */
export const PLANS: Record<
  PlanId,
  {
    name: string;
    price: number;
    seats: number;
    invoices: number | null;
    activity: boolean;
    blurb: string;
    features: string[];
  }
> = {
  starter: {
    name: "Starter",
    price: 0,
    seats: 3,
    invoices: 10,
    activity: false,
    blurb: "For getting started",
    features: ["Up to 3 team members", "10 invoices a month", "Customers and expenses"],
  },
  growth: {
    name: "Growth",
    price: 4900,
    seats: 10,
    invoices: null,
    activity: true,
    blurb: "For growing teams",
    features: ["Up to 10 team members", "Unlimited invoices", "Activity log", "Expense reports"],
  },
  scale: {
    name: "Scale",
    price: 14900,
    seats: 50,
    invoices: null,
    activity: true,
    blurb: "For busy businesses",
    features: ["Up to 50 team members", "Unlimited invoices", "Activity log", "Priority support"],
  },
};

export const DEMO_CARDS = [
  { brand: "Visa", last4: "4242" },
  { brand: "Mastercard", last4: "5100" },
];
