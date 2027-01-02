// Mock auth khusus preview desain (dev-only).
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import * as fixtures from './data';

interface PreviewAuth {
  session: { user: { id: string; email: string } } | null;
  user: { id: string; email: string } | null;
  buyer: typeof fixtures.buyerRow | null;
  loading: boolean;
  refreshBuyer: () => Promise<void>;
  signOut: () => Promise<void>;
}

const user = { id: fixtures.buyerId, email: fixtures.buyerRow.email };
const path = typeof window !== 'undefined' ? window.location.pathname : '/';

const state: PreviewAuth = {
  session: { user },
  user,
  buyer: path === '/onboard' ? null : path === '/waiting' ? { ...fixtures.buyerRow, status: 'pending' } : { ...fixtures.buyerRow },
  loading: false,
  refreshBuyer: async () => {},
  signOut: async () => {},
};

const Ctx = createContext<PreviewAuth>(state);

export function AuthProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useAuth(): PreviewAuth {
  return useContext(Ctx);
}
