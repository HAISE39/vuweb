import { Zap, Radio, ListMusic, MessageSquare, Layers, ShieldCheck, Clock, CloudRain, X } from 'lucide-react';
import type { ReactNode } from 'react';

export function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.9 6.6-9.6 6.6-16.2z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.5 2.1-5.8 0-10.6-3.9-12.4-9.2H4.4v5.7C8.1 41 15.5 46 24 46z" />
      <path fill="#FBBC05" d="M11.6 28.1c-.4-1.3-.7-2.7-.7-4.1s.2-2.8.7-4.1v-5.7H4.4C2.9 17.2 2 20.5 2 24s.9 6.8 2.4 9.8l7.2-5.7z" />
      <path fill="#EA4335" d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.3-6.3C35 4.2 30 2 24 2 15.5 2 8.1 7 4.4 14.2l7.2 5.7c1.8-5.3 6.6-9.1 12.4-9.1z" />
    </svg>
  );
}

export function EqualizerBars({ bars = 5, playing = true, className = '' }: { bars?: number; playing?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-end gap-[3px] h-5 ${className}`} aria-hidden>
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className="w-[3px] rounded-sm"
          style={{
            height: playing ? undefined : '5px',
            background: 'rgb(var(--c-accent))',
            opacity: playing ? 1 : 0.35,
            animation: playing ? `eq 820ms ease-in-out ${i * 130}ms infinite alternate` : 'none',
            boxShadow: playing ? '0 0 10px rgb(var(--c-accent) / 0.55)' : 'none',
          }}
        />
      ))}
    </span>
  );
}

export function VellixMark({ size = 32, ring = true }: { size?: number; ring?: boolean }) {
  return (
    <img
      src="/logo.png"
      alt="VELLIXAO"
      width={size}
      height={size}
      className="inline-block rounded-[10px] object-cover shrink-0"
      style={{
        width: size,
        height: size,
        border: ring ? '1px solid rgb(var(--c-brand) / 0.45)' : undefined,
        boxShadow: ring ? '0 0 18px -4px rgb(var(--c-brand) / 0.7)' : undefined,
      }}
    />
  );
}

export function StatusBadge({ status }: { status: 'pending' | 'approved' | 'rejected' }) {
  const map = {
    pending: { label: 'Menunggu konfirmasi', color: '#e4ff8d', bg: 'rgb(212 255 79 / 0.1)', border: 'rgb(212 255 79 / 0.3)', icon: Clock },
    approved: { label: 'Disetujui', color: '#c9a2ff', bg: 'rgb(176 108 255 / 0.14)', border: 'rgb(176 108 255 / 0.35)', icon: ShieldCheck },
    rejected: { label: 'Ditolak', color: '#ff7f8e', bg: 'rgb(255 77 94 / 0.1)', border: 'rgb(255 77 94 / 0.3)', icon: CloudRain },
  } as const;
  const s = map[status];
  const Icon = s.icon;
  return (
    <span className="badge" style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      <Icon size={12} />
      {s.label}
    </span>
  );
}

const featureIcons = [Zap, Radio, ListMusic, MessageSquare, Layers, ShieldCheck] as const;

const featureData: { title: string; body: string }[] = [
  {
    title: 'Putar lagu instan',
    body: 'Tinggal ketik !play judul lagu atau link YouTube di chat room. Bot langsung carikan, ubah ke MP3, dan pasang di radio room tanpa putus.',
  },
  {
    title: 'Stream tanpa putus',
    body: 'Bot menyiarkan lewat link stream tetap. Radio room dipasang sekali, ganti lagu sebanyak apa pun pendengar tidak terlempar dari room.',
  },
  {
    title: 'Playlist per room',
    body: 'Susun playlist di dashboard ini, atur lagu apa yang jalan pas room sepi. Lagu request tetap didahulukan, playlist lanjut kalau antrean kosong.',
  },
  {
    title: 'Obrolan AI Ken',
    body: 'Bot bisa diajak ngobrol, punya mood sendiri ke tiap orang, dan jawab pakai gaya bicara yang bisa kamu atur sendiri lewat dashboard.',
  },
  {
    title: 'Sampai 5 room',
    body: 'Satu akun bot bisa stay di beberapa room sekaligus. Tiap room punya antrean, playlist, dan link stream masing-masing.',
  },
  {
    title: 'Kendali penuh dari HP',
    body: 'Pause, skip, atur antrean, terima undangan room, semuanya dari dashboard ini. Tanpa buka panel server, tanpa ketik command di IMVU.',
  },
];

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-6">
      {featureData.map((f, i) => {
        const Icon = featureIcons[i % featureIcons.length];
        // Bento: 4+2, lalu 3 kartu 2 kolom, ditutup satu strip penuh.
        const last = i === featureData.length - 1;
        const span = i === 0
          ? 'lg:col-span-4'
          : last
            ? 'lg:col-span-6'
            : 'lg:col-span-2';
        const feature = i === 0;
        return (
          <article
            key={f.title}
            className={`card card-hover rise relative overflow-hidden p-5 sm:p-6 ${span}`}
            style={{ animationDelay: `${i * 55}ms` }}
          >
            {feature && (
              <span
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full"
                style={{ background: 'radial-gradient(circle, rgb(var(--c-brand) / 0.28), transparent 68%)' }}
              />
            )}
            <div className={last ? 'relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-10' : 'relative'}>
              <div className="min-w-0 max-w-xl">
                <div className="mb-4 flex items-start justify-between gap-4">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] shrink-0"
                    style={{
                      background: 'linear-gradient(160deg, rgb(var(--c-brand) / 0.28), rgb(var(--c-brand) / 0.06))',
                      border: '1px solid rgb(var(--c-brand) / 0.35)',
                      boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.12)',
                    }}
                  >
                    <Icon size={18} color="rgb(var(--c-accent))" />
                  </span>
                  {feature && (
                    <span className="badge" style={{ background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.25)' }}>
                      <span className="lamp lamp-pulse" /> Live
                    </span>
                  )}
                </div>
                <h3 className="font-display font-semibold text-[17px] tracking-tight mb-2 text-balance">{f.title}</h3>
                <p className="text-[13.5px] leading-relaxed text-dim text-pretty">{f.body}</p>
              </div>
              {last && (
                <div className="hidden shrink-0 items-center gap-3 rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] px-4 py-3 lg:flex" aria-hidden>
                  <EqualizerBars bars={5} />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Remote control</p>
                    <p className="font-display text-[13.5px] font-semibold tracking-tight">Pause · Skip · Antrean</p>
                  </div>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status" aria-live="polite">
      <span
        className="spin inline-block h-8 w-8 rounded-full border-2 border-t-transparent"
        style={{ borderColor: 'rgb(var(--c-brand))', borderTopColor: 'transparent' }}
      />
      {label && <p className="text-[13px] text-dim">{label}</p>}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center p-8 text-center">
      <span
        className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-[18px]"
        style={{ background: 'rgb(var(--c-brand) / 0.14)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(var(--c-brand) / 0.3)' }}
      >
        {icon}
      </span>
      <h3 className="font-display font-semibold text-[16px] mb-1.5 text-balance">{title}</h3>
      <p className="text-[13.5px] leading-relaxed max-w-sm mb-5 text-dim text-pretty">{body}</p>
      {action}
    </div>
  );
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s lalu`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}j lalu`;
  return `${Math.floor(h / 24)}h lalu`;
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn-ghost h-9 w-9 shrink-0 !rounded-full"
      aria-label="Tutup"
    >
      <X size={16} />
    </button>
  );
}
