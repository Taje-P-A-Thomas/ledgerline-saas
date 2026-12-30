// The database schema. Every statement is idempotent and runs on the first start after a
// schema change (see setup.ts); bump SCHEMA_VERSION whenever a statement is added.

/** Raise this by one whenever SCHEMA changes, so warm databases pick the change up. */
export const SCHEMA_VERSION = 2;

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
  // Dec 30, 2026 (schema version 2): sign-in rate limit, platform console, demo upkeep.
  `CREATE TABLE IF NOT EXISTS sign_in_attempts (
    id BIGSERIAL PRIMARY KEY,
    ip_hash TEXT NOT NULL,
    kind TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sign_in_attempts_recent ON sign_in_attempts (ip_hash, kind, created_at)`,
  `CREATE TABLE IF NOT EXISTS app_jobs (
    name TEXT PRIMARY KEY,
    ran_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role TEXT`,
  `ALTER TABLE companies ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE companies ADD COLUMN IF NOT EXISTS demo_plan TEXT`,
  `ALTER TABLE companies ADD COLUMN IF NOT EXISTS plan_changed_at TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS billing_company ON billing (company_id, created_at)`,
];
