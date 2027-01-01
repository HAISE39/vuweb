import { Zap, Radio, ListMusic, MessageSquare, Layers, ShieldCheck, Clock, CloudRain } from 'lucide-react';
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

export function EqualizerBars({ bars = 5, playing = true }: { bars?: number; playing?: boolean }) {
  return (
    <span className="inline-flex items-end gap-[3px] h-5" aria-hidden>
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className="w-[3px] rounded-sm"
          style={{
            height: playing ? undefined : '6px',
            background: '#2dd4a7',
            opacity: playing ? undefined : 0.4,
            animation: playing ? `eq 900ms ease-in-out ${i * 140}ms infinite alternate` : 'none',
          }}
        />
      ))}
      <style>{`@keyframes eq { from { height: 5px; } to { height: 19px; } }`}</style>
    </span>
  );
}

export function VellixMark({ size = 30 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg"
      style={{ width: size, height: size, background: 'rgba(45,212,167,0.12)', border: '1px solid rgba(45,212,167,0.3)' }}
    >
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none">
        <path d="M4 5l8 14L20 5" stroke="#2dd4a7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function StatusBadge({ status }: { status: 'pending' | 'approved' | 'rejected' }) {
  const map = {
    pending: { label: 'Menunggu konfirmasi', color: '#e0a83a', bg: 'rgba(224,168,58,0.12)', icon: Clock },
    approved: { label: 'Disetujui', color: '#2dd4a7', bg: 'rgba(45,212,167,0.12)', icon: ShieldCheck },
    rejected: { label: 'Ditolak', color: '#e05a5a', bg: 'rgba(224,90,90,0.12)', icon: CloudRain },
  } as const;
  const s = map[status];
  const Icon = s.icon;
  return (
    <span className="badge" style={{ background: s.bg, color: s.color }}>
      <Icon size={13} />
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {featureData.map((f, i) => {
        const Icon = featureIcons[i % featureIcons.length];
        return (
          <div key={f.title} className="card card-hover p-5 rise" style={{ animationDelay: `${i * 60}ms` }}>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg mb-4" style={{ background: 'rgba(45,212,167,0.1)' }}>
              <Icon size={18} color="#2dd4a7" />
            </span>
            <h3 className="font-display font-semibold text-[15px] mb-1.5" style={{ letterSpacing: '0.01em' }}>{f.title}</h3>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-dim)' }}>{f.body}</p>
          </div>
        );
      })}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14" role="status" aria-live="polite">
      <span
        className="inline-block w-7 h-7 rounded-full border-2 border-t-transparent"
        style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }}
      />
      {label && <p className="text-[13px]" style={{ color: 'var(--ink-dim)' }}>{label}</p>}
      <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card p-8 flex flex-col items-center text-center">
      <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl mb-4" style={{ background: 'var(--bg-hover)', color: 'var(--ink-dim)' }}>
        {icon}
      </span>
      <h3 className="font-display font-semibold text-[15px] mb-1">{title}</h3>
      <p className="text-[13.5px] max-w-sm mb-4" style={{ color: 'var(--ink-dim)' }}>{body}</p>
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
