import { useEffect, useState, useCallback, createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Buyer } from './types';

interface AuthState {
  session: Session | null;
  user: User | null;
  buyer: Buyer | null;
  loading: boolean;
  refreshBuyer: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBuyer = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from('buyers')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (!error) setBuyer((data as Buyer) ?? null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.user) loadBuyer(data.session.user.id);
      else setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'SIGNED_OUT') {
        // Cek ulang: kadang event keluar datang sesaat (jaringan putus atau
        // tab lain memperbarui token). Kalau sesi masih ada, jangan keluarkan.
        supabase.auth.getSession().then(({ data: check }) => {
          if (check.session) {
            setSession(check.session);
            return;
          }
          setBuyer(null);
          setLoading(false);
        });
        return;
      }
      if (nextSession?.user) {
        (async () => {
          await loadBuyer(nextSession.user.id);
          setLoading(false);
        })();
      } else {
        setLoading(false);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [loadBuyer]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setBuyer(null);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, buyer, loading, refreshBuyer: () => loadBuyer(session!.user.id), signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
