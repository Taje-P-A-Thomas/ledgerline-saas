"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DemoButtons } from "@/components/DemoButtons";
import { Logo } from "@/components/Logo";
import { useSession } from "@/components/session";
import { ErrorBox } from "@/components/ui";
import { api } from "@/lib/client";

export default function Login() {
  const { refresh } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/login", { body: { email, password } });
      await refresh();
      router.push("/app");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div>
        <Link href="/">
          <Logo />
        </Link>
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Welcome back</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div>
            <label className="label" htmlFor="pw">
              Password
            </label>
            <input
              id="pw"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <ErrorBox message={err} />
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-sm text-slate-500">
          New to Ledgerline?{" "}
          <Link href="/signup" className="font-semibold text-brand-600">
            Set up your company
          </Link>
        </p>
      </div>
      <div>
        <h2 className="mb-1 font-bold">Try a demo account</h2>
        <p className="mb-4 text-sm text-slate-500">Same company, different roles. See what each person can do.</p>
        <DemoButtons />
      </div>
    </div>
  );
}
