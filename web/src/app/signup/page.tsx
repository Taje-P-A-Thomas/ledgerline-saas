"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { useSession } from "@/components/session";
import { ErrorBox } from "@/components/ui";
import { api } from "@/lib/client";

const INDUSTRIES = [
  "Cafe or restaurant",
  "Retail shop",
  "Home services",
  "Beauty and wellness",
  "Catering and events",
  "Creative studio",
  "Consulting",
  "Other",
];

export default function Signup() {
  const { refresh } = useSession();
  const router = useRouter();
  const [f, setF] = useState({
    company: "",
    industry: INDUSTRIES[0],
    city: "Kingston",
    name: "",
    email: "",
    password: "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/signup", { body: f });
      await refresh();
      router.push("/app");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-lg px-5 py-12">
      <Link href="/">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Set up your company</h1>
      <p className="mt-1 text-slate-500">Free on the Starter plan. You'll be the owner.</p>
      <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
        <div>
          <label className="label" htmlFor="c">
            Company name
          </label>
          <input
            id="c"
            className="input"
            value={f.company}
            onChange={set("company")}
            placeholder="e.g. Hillside Bakery"
            aria-describedby="c-hint"
          />
          <p id="c-hint" className="mt-1.5 text-xs text-slate-500">
            Invited to a team? Leave this blank and sign up with the email the invite went to.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="i">
              Industry
            </label>
            <select id="i" className="input" value={f.industry} onChange={set("industry")}>
              {INDUSTRIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="city">
              Town or city
            </label>
            <input id="city" className="input" value={f.city} onChange={set("city")} />
          </div>
        </div>
        <hr className="border-slate-100" />
        <div>
          <label className="label" htmlFor="n">
            Your name
          </label>
          <input id="n" className="input" value={f.name} onChange={set("name")} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="e">
            Email
          </label>
          <input id="e" className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="p">
            Password
          </label>
          <input
            id="p"
            className="input"
            type="password"
            value={f.password}
            onChange={set("password")}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </div>
        <ErrorBox message={err} />
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Setting up..." : "Create my company"}
        </button>
        <p className="text-center text-xs text-slate-500">A portfolio concept. Use a made-up email if you like.</p>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Already set up?{" "}
        <Link href="/login" className="font-semibold text-brand-600">
          Sign in
        </Link>
      </p>
    </div>
  );
}
