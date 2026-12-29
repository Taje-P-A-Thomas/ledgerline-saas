type Row = Record<string, unknown>;
export type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

/**
 * First-run database setup that is safe when several server instances start at once.
 *
 * On Vercel two cold starts can run the schema at the same moment. Postgres's
 * "IF NOT EXISTS" is not safe against that race: the second instance can fail with a
 * duplicate-key or already-exists error for a table, column or index the first one has just
 * made. Those errors mean the thing is there, so they are skipped. Seeding the demo data is
 * guarded by a claim row, so only one instance ever seeds an empty database.
 */

/** Postgres error codes that mean "someone else just made this": unique_violation, duplicate_table, duplicate_object, duplicate_column. */
const ALREADY_THERE = new Set(["23505", "42P07", "42710", "42701"]);

export function isAlreadyThere(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && ALREADY_THERE.has(code);
}

export const SETUP_TABLE = `CREATE TABLE IF NOT EXISTS app_setup (
    id INT PRIMARY KEY,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

/** Runs one schema statement, skipping the errors a concurrent instance's identical statement causes. */
async function runSchemaStatement(run: Runner, stmt: string) {
  try {
    await run(stmt);
  } catch (error) {
    if (!isAlreadyThere(error)) throw error;
  }
}

/**
 * Creates the schema, then seeds the demo data if the database is empty and this instance
 * wins the claim. A seed that fails gives the claim back, so the next start can try again.
 *
 * @returns true when this instance seeded the database.
 */
export async function setUpDatabase(run: Runner, schema: readonly string[], seed: (run: Runner) => Promise<void>) {
  for (const stmt of [...schema, SETUP_TABLE]) await runSchemaStatement(run, stmt);
  const [{ n }] = (await run("SELECT COUNT(*)::int AS n FROM users")) as { n: number }[];
  if (n !== 0) return false;
  const claimed = await run("INSERT INTO app_setup (id) VALUES (1) ON CONFLICT (id) DO NOTHING RETURNING id");
  if (claimed.length === 0) return false;
  try {
    await seed(run);
  } catch (error) {
    await run("DELETE FROM app_setup WHERE id = 1");
    throw error;
  }
  return true;
}
