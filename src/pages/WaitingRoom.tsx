import { useState } from 'react';
import { Clock, CheckCircle2, XCircle, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Spinner, StatusBadge, VellixMark } from '@/components/ui';

export default function WaitingRoom() {
  const { buyer, refreshBuyer, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  if (!buyer) return <Spinner label="Memuat status akun..." />;

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshBuyer();
    setRefreshing(false);
  };

  const tone = buyer.status === 'pending'
    ? { color: 'rgb(var(--c-accent))', glow: 'rgb(212 255 79 / 0.35)', icon: Clock }
    : buyer.status === 'rejected'
      ? { color: 'rgb(var(--c-danger))', glow: 'rgb(255 77 94 / 0.3)', icon: XCircle }
      : { color: '#d9bcff', glow: 'rgb(176 108 255 / 0.4)', icon: CheckCircle2 };
  const ToneIcon = tone.icon;

  const timeline = [
    { label: 'Akun IMVU tercatat', done: true },
    { label: 'Konfirmasi admin', done: buyer.status === 'approved', failed: buyer.status === 'rejected' },
    { label: 'Dashboard terbuka', done: buyer.status === 'approved' },
  ];

  return (
    <div className="grid-tex relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <VellixMark size={34} />
          <span className="font-display text-lg font-extrabold tracking-tight">VELLIXAO</span>
        </div>

        <div className="card animate-rise relative overflow-hidden p-6 text-center sm:p-8">
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${tone.glow}, transparent 68%)` }} />

          <div className="relative mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center">
            {buyer.status === 'pending' && (
              <span aria-hidden className="absolute inset-0 rounded-full border" style={{ borderColor: tone.color, animation: 'ping-soft 2s cubic-bezier(0, 0, 0.2, 1) infinite' }} />
            )}
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'rgb(10 8 17 / 0.6)', border: `1px solid ${tone.color}55`, color: tone.color }}>
              <ToneIcon size={27} />
            </span>
          </div>

          <h1 className="font-display text-[1.55rem] font-bold leading-[1.1] tracking-tight mb-2 text-balance">
            {buyer.status === 'pending' && 'Sesi tunggu'}
            {buyer.status === 'rejected' && 'Pendaftaran ditolak'}
            {buyer.status === 'approved' && 'Kamu sudah disetujui'}
          </h1>

          <p className="mx-auto mb-5 max-w-sm text-[13.5px] leading-relaxed text-dim text-pretty">
            {buyer.status === 'pending' &&
              `Akun IMVU "${buyer.imvu_id}" sudah tercatat. Admin sedang mengonfirmasi bahwa kamu memang buyer bot ini. Halaman ini otomatis buka dashboard begitu disetujui.`}
            {buyer.status === 'rejected' &&
              (buyer.rejected_reason
                ? `Pendaftaran akun "${buyer.imvu_id}" ditolak: ${buyer.rejected_reason}`
                : `Pendaftaran akun "${buyer.imvu_id}" ditolak admin. Hubungi admin kalau kamu merasa ini keliru.`)}
            {buyer.status === 'approved' && 'Dashboard sudah dibuka untukmu.'}
          </p>

          <StatusBadge status={buyer.status} />

          <ol className="mt-6 space-y-2.5 text-left">
            {timeline.map((t) => (
              <li key={t.label} className="flex items-center gap-3 rounded-[14px] border border-line/70 bg-[rgb(7_5_12/0.45)] px-3.5 py-2.5">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                  style={t.failed
                    ? { background: 'rgb(255 77 94 / 0.15)', color: 'rgb(var(--c-danger))' }
                    : t.done
                      ? { background: 'rgb(212 255 79 / 0.14)', color: 'rgb(var(--c-accent))' }
                      : { background: 'rgb(255 255 255 / 0.05)', color: 'rgb(var(--c-faint))' }}
                >
                  {t.failed ? '!' : t.done ? '✓' : '•'}
                </span>
                <span className="text-[12.5px]" style={{ color: t.done || t.failed ? 'rgb(var(--c-ink))' : 'rgb(var(--c-faint))' }}>{t.label}</span>
              </li>
            ))}
          </ol>

          <div className="mt-7 flex flex-col gap-2.5">
            {buyer.status === 'approved' ? (
              <a href="/app" className="btn-primary px-5 py-3 text-sm">Buka dashboard</a>
            ) : (
              <button onClick={onRefresh} disabled={refreshing} className="btn-ghost px-5 py-3 text-sm">
                <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
                {refreshing ? 'Mengecek...' : 'Cek status lagi'}
              </button>
            )}
            <button onClick={signOut} className="inline-flex items-center justify-center gap-1.5 py-1 text-[12.5px] text-faint transition-colors hover:text-ink">
              <LogOut size={13} /> Keluar dari akun ini
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
