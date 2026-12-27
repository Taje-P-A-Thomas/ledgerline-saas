import { hashPassword } from "./password";

type Runner = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS companies (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    industry TEXT NOT NULL DEFAULT 'Other',
    city TEXT NOT NULL DEFAULT 'Kingston',
    color TEXT NOT NULL DEFAULT '#4F46E5',
    plan TEXT NOT NULL DEFAULT 'starter',
    card_brand TEXT,
    card_last4 TEXT,
    renews_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#4F46E5',
    active_company_id INT REFERENCES companies(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS memberships (
    company_id INT NOT NULL REFERENCES companies(id),
    user_id INT NOT NULL REFERENCES users(id),
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    title TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (company_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id),
    name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id),
    number INT NOT NULL,
    customer_id INT NOT NULL REFERENCES customers(id),
    items JSONB NOT NULL,
    total INT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    issued_on DATE NOT NULL,
    due_on DATE NOT NULL,
    paid_on DATE,
    created_by INT REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, number)
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id),
    category TEXT NOT NULL,
    vendor TEXT NOT NULL,
    amount INT NOT NULL,
    spent_on DATE NOT NULL,
    created_by INT REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS billing (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id),
    plan TEXT NOT NULL,
    amount INT NOT NULL,
    note TEXT NOT NULL,
    card_last4 TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS activity (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id),
    user_id INT REFERENCES users(id),
    action TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS invoices_company ON invoices (company_id, issued_on)`,
  `CREATE INDEX IF NOT EXISTS expenses_company ON expenses (company_id, spent_on)`,
  `CREATE INDEX IF NOT EXISTS customers_company ON customers (company_id)`,
  `CREATE INDEX IF NOT EXISTS activity_company ON activity (company_id, created_at)`,
  // Dec 2026: PayPal test checkout for plan upgrades. Each PayPal order id pays for one charge only.
  `ALTER TABLE billing ADD COLUMN IF NOT EXISTS paypal_order_id TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS billing_paypal_order_id_key ON billing (paypal_order_id)`,
];

/** Small deterministic random so the sample data is the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

const day = (offset: number) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

/** Build one multi-row INSERT so seeding is a handful of round trips, not hundreds. */
async function insertMany(run: Runner, table: string, cols: string[], rows: unknown[][]) {
  if (!rows.length) return;
  const params: unknown[] = [];
  const values = rows.map(
    (r) =>
      `(${r
        .map((v) => {
          params.push(v);
          return `$${params.length}`;
        })
        .join(",")})`,
  );
  await run(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${values.join(",")}`, params);
}

type Biz = {
  id: number;
  customers: string[];
  products: [string, number][];
  vendors: [string, string, number][];
  perMonth: number;
  creators: number[];
};

export async function seed(run: Runner) {
  const pw = hashPassword("demo1234");
  await insertMany(
    run,
    "companies",
    ["id", "name", "industry", "city", "color", "plan", "card_brand", "card_last4", "renews_on", "created_at"],
    [
      [
        1,
        "Blue Mahoe Coffee",
        "Cafe and roastery",
        "Kingston",
        "#B45309",
        "growth",
        "Visa",
        "4242",
        day(11),
        day(-200),
      ],
      [2, "Mahoe Events", "Catering", "Kingston", "#DB2777", "starter", null, null, null, day(-90)],
      [3, "Kingston Fix-It", "Home repairs", "Kingston", "#0369A1", "starter", null, null, null, day(-150)],
    ],
  );
  await insertMany(
    run,
    "users",
    ["id", "name", "email", "password_hash", "color", "active_company_id", "created_at"],
    [
      [1, "Alicia Brown", "owner@ledgerline.demo", pw, "#7C3AED", 1, day(-200)],
      [2, "Tasha Green", "admin@ledgerline.demo", pw, "#0F766E", 1, day(-180)],
      [3, "Andre Lewis", "member@ledgerline.demo", pw, "#1D4ED8", 1, day(-160)],
      [4, "Grace Clarke", "viewer@ledgerline.demo", pw, "#BE185D", 1, day(-120)],
      [5, "Kemar Reid", "kemar@kingstonfixit.demo", pw, "#C2410C", 3, day(-150)],
      [6, "Shanice Hall", "shanice@bluemahoe.demo", pw, "#15803D", 1, day(-3)],
      [7, "Dwight Morgan", "dwight@kingstonfixit.demo", pw, "#0369A1", 3, day(-140)],
    ],
  );
  await insertMany(
    run,
    "memberships",
    ["company_id", "user_id", "role", "status", "title", "created_at"],
    [
      [1, 1, "owner", "active", "Founder", day(-200)],
      [1, 2, "admin", "active", "Operations manager", day(-180)],
      [1, 3, "member", "active", "Barista lead", day(-160)],
      [1, 4, "viewer", "active", "Accountant", day(-120)],
      [1, 6, "member", "invited", "Weekend supervisor", day(-3)],
      [2, 1, "owner", "active", "Founder", day(-90)],
      [3, 5, "owner", "active", "Owner", day(-150)],
      [3, 7, "member", "active", "Technician", day(-140)],
    ],
  );

  const businesses: Biz[] = [
    {
      id: 1,
      customers: [
        "Hope Road Offices",
        "Liguanea Dental Group",
        "Sunrise Yoga Studio",
        "Harbourview Hotel",
        "Papine Book Club",
        "Barbican Co-working",
        "Red Hills Primary PTA",
        "Constant Spring Gym",
      ],
      products: [
        ["Office coffee service (month)", 85000],
        ["Event coffee bar", 120000],
        ["Whole beans 5 lb", 14000],
        ["Pastry platter", 12000],
        ["Barista training session", 35000],
      ],
      vendors: [
        ["Rent", "Mona Plaza Properties", 150000],
        ["Supplies", "Blue Mountain Growers", 110000],
        ["Payroll", "Staff wages", 360000],
        ["Utilities", "Island Power and Water", 35000],
        ["Marketing", "Kingston Radio Ads", 25000],
        ["Equipment", "Espresso Parts Ltd", 18000],
      ],
      perMonth: 16,
      creators: [1, 2, 3],
    },
    {
      id: 2,
      customers: ["Morrison Wedding", "St Andrew Rotary Lunch", "Cherry Gardens Church"],
      products: [
        ["Buffet for 50", 175000],
        ["Finger food platter", 32000],
        ["Dessert table", 45000],
      ],
      vendors: [
        ["Supplies", "Coronation Market", 60000],
        ["Equipment", "Party Rentals JA", 25000],
        ["Marketing", "Wedding fair stand", 15000],
      ],
      perMonth: 3,
      creators: [1],
    },
    {
      id: 3,
      customers: ["Patricia Henry", "Norbrook Apartments", "Michael Thompson", "Allman Town Clinic", "Grant Family"],
      products: [
        ["Plumbing call-out", 8500],
        ["Water heater install", 48000],
        ["Electrical repair", 15000],
        ["Door and lock fix", 9500],
        ["Monthly maintenance", 30000],
      ],
      vendors: [
        ["Supplies", "Hardware and Lumber", 60000],
        ["Equipment", "Tool rental", 12000],
        ["Utilities", "Fuel for van", 25000],
      ],
      perMonth: 8,
      creators: [5, 7],
    },
  ];

  const r = rng(42);
  let custId = 1;
  let invId = 1;
  const customerRows: unknown[][] = [];
  const invoiceRows: unknown[][] = [];
  const expenseRows: unknown[][] = [];
  for (const b of businesses) {
    const ids: number[] = [];
    for (const name of b.customers) {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z]+/g, ".")
        .replace(/^\.|\.$/g, "");
      customerRows.push([
        custId,
        b.id,
        name,
        `${slug}@example.com`,
        `876-${String(300 + Math.floor(r() * 600))}-${String(1000 + Math.floor(r() * 8999))}`,
        day(-190),
      ]);
      ids.push(custId++);
    }
    // six months of invoices, spread across the days
    const n = b.perMonth * 6;
    const offsets = Array.from({ length: n }, () => -1 - Math.floor(r() * 178)).sort((x, y) => x - y);
    offsets.forEach((issuedOffset, i) => {
      const [desc, price] = b.products[Math.floor(r() * b.products.length)];
      const qty = price > 40000 ? 1 : 1 + Math.floor(r() * 3);
      const items = [{ desc, qty, price }];
      if (r() > 0.6) {
        const [d2, p2] = b.products[Math.floor(r() * b.products.length)];
        if (d2 !== desc) items.push({ desc: d2, qty: 1, price: p2 });
      }
      const total = items.reduce((s, it) => s + it.qty * it.price, 0);
      const due = issuedOffset + 14;
      const roll = r();
      let status = "paid";
      if (issuedOffset >= -30) status = roll < 0.5 ? "paid" : roll < 0.85 || issuedOffset < -7 ? "sent" : "draft";
      else if (due > -45 && roll < 0.06) status = "sent"; // a few left overdue
      const paid = status === "paid" ? day(Math.min(-1, issuedOffset + 2 + Math.floor(r() * 12))) : null;
      invoiceRows.push([
        invId++,
        b.id,
        i + 1,
        ids[Math.floor(r() * ids.length)],
        JSON.stringify(items),
        total,
        status,
        day(issuedOffset),
        day(due),
        paid,
        b.creators[Math.floor(r() * b.creators.length)],
        day(issuedOffset),
      ]);
    });
    for (let m = 5; m >= 0; m--) {
      for (const [category, vendor, base] of b.vendors) {
        const amount = Math.round((base * (0.8 + r() * 0.4)) / 100) * 100;
        // one bill per category in each calendar month, never in the future; payroll is paid at month end
        if (m === 0 && category === "Payroll") continue;
        const now = new Date();
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1 + Math.floor(r() * 27), 12));
        if (d.getTime() > Date.now() - 86400000) continue;
        expenseRows.push([b.id, category, vendor, amount, d.toISOString().slice(0, 10), b.creators[0]]);
      }
    }
  }
  await insertMany(run, "customers", ["id", "company_id", "name", "email", "phone", "created_at"], customerRows);
  await insertMany(
    run,
    "invoices",
    [
      "id",
      "company_id",
      "number",
      "customer_id",
      "items",
      "total",
      "status",
      "issued_on",
      "due_on",
      "paid_on",
      "created_by",
      "created_at",
    ],
    invoiceRows,
  );
  await insertMany(
    run,
    "expenses",
    ["company_id", "category", "vendor", "amount", "spent_on", "created_by"],
    expenseRows,
  );

  const bills: unknown[][] = [];
  for (let m = 5; m >= 0; m--) bills.push([1, "growth", 4900, "Growth plan, monthly", "4242", day(-(m * 30) - 19)]);
  await insertMany(run, "billing", ["company_id", "plan", "amount", "note", "card_last4", "created_at"], bills);

  await insertMany(
    run,
    "activity",
    ["company_id", "user_id", "action", "created_at"],
    [
      [1, 1, "Upgraded the plan from Starter to Growth", day(-170)],
      [1, 2, "Invited Grace Clarke as viewer", day(-121)],
      [1, 3, "Created invoice INV-0094", day(-9)],
      [1, 2, "Invited Shanice Hall as member", day(-3)],
      [1, 1, "Marked invoice INV-0090 as paid", day(-2)],
      [3, 5, "Created the company", day(-150)],
      [2, 1, "Created the company", day(-90)],
    ],
  );

  for (const t of ["companies", "users", "customers", "invoices"]) {
    await run(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
  }
}
