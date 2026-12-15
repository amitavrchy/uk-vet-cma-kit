'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { can, type Permission, type Role } from '@cma/shared';
import { api } from './api';

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  practiceIds: string[];
  organisation: { id: string; legalName: string; subscriptionStatus: string };
}
export interface PracticeRef {
  id: string;
  slug: string;
  name: string;
  town: string;
  postcode: string;
  isPublished: boolean;
}

interface Ctx {
  me: Me | null;
  loading: boolean;
  practices: PracticeRef[];
  practiceId: string | null;
  practice: PracticeRef | null;
  setPracticeId: (id: string) => void;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
  can: (p: Permission) => boolean;
}

const AuthCtx = createContext<Ctx | null>(null);
const KEY = 'cma.practiceId';
export const PUBLIC_PATHS = ['/login', '/register', '/accept-invite'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [practices, setPractices] = useState<PracticeRef[]>([]);
  const [practiceId, setPid] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  const reload = useCallback(async () => {
    try {
      const { user } = await api<{ user: Me }>('/auth/me');
      const { practices: list } = await api<{ practices: PracticeRef[] }>('/api/practices');
      setMe(user);
      setPractices(list);
      const stored = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
      setPid(list.find((p) => p.id === stored)?.id ?? list[0]?.id ?? null);
    } catch {
      setMe(null);
      setPractices([]);
      setPid(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onUnauth = () => setMe(null);
    window.addEventListener('cma:unauthorised', onUnauth);
    return () => window.removeEventListener('cma:unauthorised', onUnauth);
  }, []);

  useEffect(() => {
    if (!loading && !me && !PUBLIC_PATHS.includes(pathname)) router.replace('/login');
  }, [loading, me, pathname, router]);

  const value = useMemo<Ctx>(
    () => ({
      me,
      loading,
      practices,
      practiceId,
      practice: practices.find((p) => p.id === practiceId) ?? null,
      setPracticeId: (id) => {
        window.localStorage.setItem(KEY, id);
        setPid(id);
      },
      reload,
      logout: async () => {
        await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined);
        setMe(null);
        setPractices([]);
        router.replace('/login');
      },
      can: (p) => (me ? can(me.role, p) : false),
    }),
    [me, loading, practices, practiceId, reload, router],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
