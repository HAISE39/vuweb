import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { AuthProvider } from '@/lib/auth';
import Landing from '@/pages/Landing';
import Dashboard from '@/pages/Dashboard';
import AdminPanel from '@/pages/AdminPanel';
import Onboard from '@/pages/Onboard';
import WaitingRoom from '@/pages/WaitingRoom';

function Preview() {
  const path = window.location.pathname;
  if (path === '/adm') return <AdminPanel />;
  if (path === '/onboard') return <Onboard />;
  if (path === '/waiting') return <WaitingRoom />;
  if (path === '/app') return <Dashboard />;
  return <Landing />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <Preview />
    </AuthProvider>
  </StrictMode>
);
