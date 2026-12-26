import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, loadToken, saveToken } from './api';
import type { Me } from './data';

type Ctx = {
  ready: boolean;
  me: Me | null;
  /** Bumps whenever the company changes, so screens refetch. */
  epoch: number;
  demo: (role: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  switchCompany: (id: number) => Promise<void>;
  /** Ask every screen to refetch after a change. */
  bump: () => void;
  toast: string | null;
  say: (msg: string) => void;
};

const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const d = await api<Me & { user: Me['user'] | null }>('/api/me');
      setMe(d.user ? d : null);
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      if (await loadToken()) await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const finish = useCallback(
    async (token: string) => {
      await saveToken(token);
      const d = await api<Me & { user: Me['user'] | null }>('/api/me');
      setMe(d.user ? d : null);
      setEpoch((e) => e + 1);
      if (d.user) say(`Signed in as ${d.user.name.split(' ')[0]}`);
    },
    [say],
  );

  const demo = useCallback(
    async (role: string) => {
      const { token } = await api<{ token: string }>('/api/auth/demo', { body: { role } });
      await finish(token);
    },
    [finish],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { token } = await api<{ token: string }>('/api/auth/login', { body: { email, password } });
      await finish(token);
    },
    [finish],
  );

  const logout = useCallback(async () => {
    await saveToken(null);
    setMe(null);
    say('Signed out');
  }, [say]);

  const switchCompany = useCallback(
    async (id: number) => {
      await api('/api/companies', { method: 'PATCH', body: { companyId: id } });
      await refresh();
      setEpoch((e) => e + 1);
    },
    [refresh],
  );

  const bump = useCallback(() => setEpoch((e) => e + 1), []);

  return (
    <SessionCtx.Provider value={{ ready, me, epoch, demo, login, logout, refresh, switchCompany, bump, toast, say }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside SessionProvider');
  return c;
}
