import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth';
import Landing from '@/pages/Landing';
import Onboard from '@/pages/Onboard';
import WaitingRoom from '@/pages/WaitingRoom';
import Dashboard from '@/pages/Dashboard';
import AdminPanel from '@/pages/AdminPanel';
import { Spinner } from '@/components/ui';

type Route = 'landing' | 'app' | 'adm';

function usePathRoute(): Route {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  if (path === '/adm') return 'adm';
  if (path === '/app' || path.startsWith('/app/')) return 'app';
  return 'landing';
}

function BuyerFlow() {
  const { session, user, buyer, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <Spinner label="Menyiapkan sesi..." />
      </div>
    );
  }
  if (!session || !user) return <Landing />;
  if (!buyer) return <Onboard />;
  if (buyer.status !== 'approved') return <WaitingRoom />;
  return <Dashboard />;
}

function Root() {
  const route = usePathRoute();
  if (route === 'adm') return <AdminPanel />;
  if (route === 'app') return <BuyerFlow />;
  return <Landing />;
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
