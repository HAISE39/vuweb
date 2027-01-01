import { useEffect, useState } from 'react';
import { Clock, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Spinner, StatusBadge } from '@/components/ui';

export default function WaitingRoom() {
  const { buyer, refreshBuyer, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  if (!buyer) return <Spinner label="Memuat status akun..." />;

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshBuyer();
    setRefreshing(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5" style={{ background: 'var(--bg)' }}>
      <div className="card p-8 max-w-md w-full text-center rise">
        <div className="mb-6 flex justify-center">
          {buyer.status === 'pending' && (
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(224,168,58,0.12)' }}>
              <Clock size={26} color="#e0a83a" />
            </span>
          )}
          {buyer.status === 'rejected' && (
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(224,90,90,0.12)' }}>
              <XCircle size={26} color="#e05a5a" />
            </span>
          )}
          {buyer.status === 'approved' && (
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(45,212,167,0.12)' }}>
              <CheckCircle2 size={26} color="#2dd4a7" />
            </span>
          )}
        </div>

        <h1 className="font-display font-bold text-xl mb-2">
          {buyer.status === 'pending' && 'Sesi tunggu'}
          {buyer.status === 'rejected' && 'Pendaftaran ditolak'}
          {buyer.status === 'approved' && 'Kamu sudah disetujui'}
        </h1>

        <p className="text-[13.5px] leading-relaxed mb-5" style={{ color: 'var(--ink-dim)' }}>
          {buyer.status === 'pending' &&
            `Akun IMVU "${buyer.imvu_id}" sudah tercatat. Admin sedang mengonfirmasi bahwa kamu memang buyer bot ini. Halaman ini otomatis buka dashboard begitu disetujui.`}
          {buyer.status === 'rejected' &&
            (buyer.rejected_reason
              ? `Pendaftaran akun "${buyer.imvu_id}" ditolak: ${buyer.rejected_reason}`
              : `Pendaftaran akun "${buyer.imvu_id}" ditolak admin. Hubungi admin kalau kamu merasa ini keliru.`)}
          {buyer.status === 'approved' && 'Dashboard sudah dibuka untukmu.'}
        </p>

        <StatusBadge status={buyer.status} />

        <div className="mt-7 flex flex-col gap-2.5">
          {buyer.status === 'approved' ? (
            <a href="/app" className="btn-primary px-5 py-2.5 text-sm">Buka dashboard</a>
          ) : (
            <button onClick={onRefresh} disabled={refreshing} className="btn-ghost px-5 py-2.5 text-sm flex items-center justify-center gap-2">
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Mengecek...' : 'Cek status lagi'}
            </button>
          )}
          <button onClick={signOut} className="text-[12.5px] py-1 hover:underline" style={{ color: 'var(--ink-faint)' }}>
            Keluar dari akun ini
          </button>
        </div>
      </div>
    </div>
  );
}
