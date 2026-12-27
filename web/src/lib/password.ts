import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto";

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
}

export function checkPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = scryptSync(pw, salt, 32);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Used only on a developer's machine and in tests, never on a deployed server. */
const DEV_ONLY_SECRET = "local-dev-only-session-secret";

/** Thrown when a deployed server has no usable SESSION_SECRET, so no session is signed or trusted. */
export class SessionSecretError extends Error {
  /** Safe to show visitors: says sign-in is off without naming server settings. */
  readonly publicMessage = "Sign-in is turned off until this server's session key is set up. Please try again later.";
}

/**
 * The key that signs session tokens. A deployed server (production build or any Vercel
 * deployment) must have SESSION_SECRET set; if it is missing or blank the server fails
 * closed instead of falling back to a known value. Local dev and tests use a dev-only key.
 * Checked on each call (at request time), so builds without the secret still pass.
 */
export function sessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.SESSION_SECRET;
  const deployed = env.NODE_ENV === "production" || Boolean(env.VERCEL);
  if (!deployed) return value || DEV_ONLY_SECRET;
  if (!value?.trim()) throw new SessionSecretError("SESSION_SECRET is not set; refusing to sign or accept sessions.");
  return value;
}

const secret = () => sessionSecret();

/** Signed session token: base64url(JSON).signature. Used as a cookie on the web and a bearer token in the phone app. */
export function signToken(payload: { uid: number; exp: number; scope?: "pay"; cid?: number; plan?: string }) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

type Signed = { uid: number; exp: number; scope?: string; cid?: number; plan?: string };

function readSigned(token: string | undefined | null): Signed | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expect = createHmac("sha256", secret()).update(body).digest("base64url");
  if (expect.length !== sig.length || !timingSafeEqual(Buffer.from(expect), Buffer.from(sig))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return typeof p.uid === "number" && p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

/** A full session token. A pay-link token (which has a scope) is never accepted as a session. */
export function readToken(token: string | undefined | null): { uid: number; exp: number } | null {
  const p = readSigned(token);
  return p && p.scope === undefined ? { uid: p.uid, exp: p.exp } : null;
}

const PAY_LINK_LIFE = 30 * 60 * 1000;

/**
 * A short-lived link token that lets the phone app open the web PayPal test checkout for one
 * plan upgrade. It can only pay for that plan, for that company, as that owner, and does nothing else.
 */
export function signPayToken(uid: number, companyId: number, plan: string, now = Date.now()) {
  return signToken({ uid, exp: now + PAY_LINK_LIFE, scope: "pay", cid: companyId, plan });
}

/** Who and what a live pay-link token is for, or null. */
export function readPayToken(
  token: string | undefined | null,
): { uid: number; companyId: number; plan: string } | null {
  const p = readSigned(token);
  return p && p.scope === "pay" && typeof p.cid === "number" && typeof p.plan === "string"
    ? { uid: p.uid, companyId: p.cid, plan: p.plan }
    : null;
}
