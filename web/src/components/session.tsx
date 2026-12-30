"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";

export type Role = "owner" | "admin" | "member" | "viewer";
export type PlanId = "starter" | "growth" | "scale";
export type Me = {
  user: { id: number; name: string; email: string; color: string };
  companies: { id: number; name: string; color: string; plan: PlanId; role: Role }[];
  company: { id: number; name: string; industry: string; city: string; color: string; plan: PlanId } | null;
  role: Role | null;
  plan: { name: string; seats: number; invoices: number | null; activity: boolean } | null;
  /** Team invitations waiting for this person. */
  invites: { company_id: number; name: string; color: string; role: Role; title: string }[];
  /** Access to the platform console, if any. */
  platform: "operator" | "demo_operator" | null;
};
type Session = {
  me: Me | null;
  ready: boolean;
  refresh: () => Promise<void>;
  demo: (role: string) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<Session>({
  me: null,
  ready: false,
  refresh: async () => {},
  demo: async () => {},
  logout: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const d = await api<Me & { user: Me["user"] | null }>("/api/me");
      setMe(d.user ? d : null);
    } catch {
      setMe(null);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const demo = useCallback(
    async (role: string) => {
      await api("/api/auth/demo", { body: { role } });
      await refresh();
    },
    [refresh],
  );
  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setMe(null);
  }, []);
  return <Ctx.Provider value={{ me, ready, refresh, demo, logout }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);

const RANK: Record<Role, number> = { viewer: 0, member: 1, admin: 2, owner: 3 };
export const can = (role: Role | null | undefined, min: Role) => !!role && RANK[role] >= RANK[min];
