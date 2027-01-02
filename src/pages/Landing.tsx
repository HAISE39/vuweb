import { useEffect, useState } from 'react';
import {
  ArrowRight, Play, Radio, ListMusic, Terminal, Check, Menu, X, Users, Music2, DoorOpen, Instagram,
  Sparkles, ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase, authRedirectUrl } from '@/lib/supabase';
import { useScrolled } from '@/lib/hooks';
import { FeatureGrid, VellixMark, GoogleLogo, EqualizerBars } from '@/components/ui';

const commands = [
  { cmd: '!play blinding lights', desc: 'putar lagu sekarang' },
  { cmd: '!queue', desc: 'lihat antrean bernomor' },
  { cmd: '!skip', desc: 'lewati lagu (moderator)' },
  { cmd: '!playlist set chill', desc: 'pilih playlist untuk room ini' },
  { cmd: '!hug HAISE39', desc: 'aksi seru bareng bot' },
  { cmd: '!rl', desc: 'lihat semua room tempat bot stay' },
];

const tickerItems = [
  'REQUEST LAGU LEWAT CHAT',
  'STREAM TANPA PUTUS',
  'PLAYLIST PER ROOM',
  'AI KEN NGOMONG BALIK',
  'SAMPAI 5 ROOM',
  'KENDALI DARI HP',
];

const steps = [
  {
    n: '01',
    icon: Check,
    title: 'Masuk & daftarkan ID IMVU',
    body: 'Login pakai Google, lalu tulis ID akun IMVU kamu. Satu akun Google cuma untuk satu akun IMVU, jadi bot tahu siapa yang dia dengarkan.',
  },
  {
    n: '02',
    icon: Play,
    title: 'Tunggu konfirmasi',
    body: 'Admin cek bahwa kamu benar buyer-nya. Begitu disetujui, dashboard musik langsung terbuka — biasanya cepat.',
  },
  {
    n: '03',
    icon: ListMusic,
    title: 'Atur room & playlist',
    body: 'Tambahkan room (maks 5), susun playlist per room, atur sapaan, lalu biarkan bot jalan. Kamu pantau semuanya dari sini.',
  },
];

function GoogleButton({
  onClick,
  disabled,
  label,
  className = '',
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2.5 rounded-[14px] bg-[#faf8ff] font-semibold text-[#171326] transition-all hover:bg-white active:scale-[0.975] disabled:opacity-55 ${className}`}
      style={{ boxShadow: '0 0 0 1px rgb(255 255 255 / 0.6), 0 16px 34px -18px rgb(176 108 255 / 0.8)' }}
    >
      <GoogleLogo size={18} />
      {disabled ? 'Membuka Google...' : label}
    </button>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const scrolled = useScrolled(12);

  useEffect(() => {
    document.title = 'VELLIX — IMVU Music Bot Control';
  }, []);

  const signInWithGoogle = async () => {
    setSigningIn(true);
    const next = window.location.pathname === '/' ? '/app' : window.location.pathname;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirectUrl(next) },
    });
    if (error) {
      console.error(error);
      setSigningIn(false);
    }
  };

  const navLinks = [
    { href: '#fitur', label: 'Fitur' },
    { href: '#command', label: 'Command' },
    { href: '#cara', label: 'Cara kerja' },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* ---------- Sticky header ---------- */}
      <header className="site-header sticky top-0 z-50" data-scrolled={scrolled}>
        <div className="mx-auto flex h-[62px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="/" className="flex items-center gap-2.5" aria-label="VELLIX — beranda">
            <VellixMark size={34} />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[17px] font-extrabold tracking-tight">VELLIXAO</span>
              <span className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.22em] text-faint">IMVU Music Bot</span>
            </span>
          </a>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi halaman">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-full px-3.5 py-2 text-[13px] text-dim transition-colors hover:bg-white/5 hover:text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <a href="/app" className="btn-primary hidden px-4 py-2.5 text-[13px] sm:inline-flex">
                Buka dashboard <ArrowRight size={15} />
              </a>
            ) : (
              <GoogleButton
                onClick={signInWithGoogle}
                disabled={signingIn}
                label="Masuk dengan Google"
                className="hidden px-4 py-2.5 text-[13px] md:inline-flex"
              />
            )}
            <button
              type="button"
              className="btn-ghost h-10 w-10 !rounded-full md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="animate-rise md:hidden">
            <div className="mx-4 mb-3 rounded-[22px] border border-line-strong/70 bg-raised/95 p-3 shadow-2xl backdrop-blur-xl">
              {navLinks.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3.5 py-3 text-[14px] text-dim transition-colors hover:bg-white/5 hover:text-ink"
                >
                  {l.label}
                  <ChevronRight size={15} className="text-faint" />
                </a>
              ))}
              <div className="mt-2 border-t border-line/70 pt-3">
                {user ? (
                  <a href="/app" className="btn-primary w-full px-4 py-3 text-sm">
                    Buka dashboard <ArrowRight size={15} />
                  </a>
                ) : (
                  <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Masuk dengan Google" className="w-full px-4 py-3 text-sm" />
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ---------- Hero ---------- */}
      <section className="grid-tex relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-16 lg:pb-16 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div className="relative z-10">
              <span
                className="badge rise mb-6"
                style={{ background: 'rgb(176 108 255 / 0.12)', color: '#e3d1ff', border: '1px solid rgb(176 108 255 / 0.32)' }}
              >
                <span className="lamp lamp-pulse" />
                Bot musik IMVU — siaran 24/7
              </span>

              <h1
                className="rise font-display text-[2.5rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-[3.4rem] lg:text-[3.9rem] text-balance"
                style={{ animationDelay: '60ms' }}
              >
                Room IMVU kamu,
                <br />
                <span className="brand-text">musiknya jalan</span>
                <br />
                <span className="chrome-text">terus.</span>
              </h1>

              <p
                className="rise mt-5 max-w-lg text-[15px] leading-relaxed text-dim sm:text-[16.5px] text-pretty"
                style={{ animationDelay: '120ms' }}
              >
                VELLIX duduk di room IMVU kamu dan memutar lagu dari YouTube ke radio room. Request lagu lewat chat,
                atur playlist dari dashboard ini — tanpa nyentuh panel server satu kali pun.
              </p>

              <div className="rise mt-7 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: '180ms' }}>
                {user ? (
                  <a href="/app" className="btn-primary px-6 py-3.5 text-sm">
                    Buka dashboard <ArrowRight size={16} />
                  </a>
                ) : (
                  <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Mulai — masuk dengan Google" className="px-6 py-3.5 text-sm" />
                )}
                <a href="#command" className="btn-ghost px-6 py-3.5 text-sm">
                  <Terminal size={16} /> Lihat command
                </a>
              </div>

              <p className="rise mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-faint" style={{ animationDelay: '220ms' }}>
                <span className="inline-flex items-center gap-1.5"><Sparkles size={13} className="text-accent" /> Gratis mulai</span>
                <span aria-hidden>•</span>
                <span>1 akun Google = 1 akun IMVU</span>
                <span aria-hidden>•</span>
                <span>Maksimal 5 room</span>
              </p>
            </div>

            {/* Artwork frame with layered floating UI */}
            <div className="rise relative mx-auto w-full max-w-[460px] lg:max-w-none" style={{ animationDelay: '240ms' }}>
              <div
                className="relative overflow-hidden rounded-[30px] border border-line-strong/70"
                style={{
                  boxShadow: '0 40px 90px -40px rgb(0 0 0 / 0.95), 0 0 0 1px rgb(176 108 255 / 0.14), 0 0 80px -30px rgb(176 108 255 / 0.55)',
                }}
              >
                <img
                  src="/hero-booth.png"
                  alt="Ilustrasi booth radio malam dengan konsol analog dan piringan hitam bercahaya ungu"
                  className="aspect-[4/5] w-full object-cover sm:aspect-[5/5]"
                  loading="eager"
                />
                <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(10 8 17 / 0.05) 0%, transparent 40%, rgb(10 8 17 / 0.82) 100%)' }} />

                <span
                  className="badge absolute left-4 top-4"
                  style={{ background: 'rgb(10 8 17 / 0.66)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.35)', backdropFilter: 'blur(10px)' }}
                >
                  <span className="lamp lamp-pulse" /> ON AIR
                </span>

                <div className="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
                  <div className="card-glass !rounded-[22px] p-3.5 sm:p-4" style={{ background: 'rgb(16 12 25 / 0.72)' }}>
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                        style={{ background: 'conic-gradient(from 210deg, #b06cff, #2a1c3f 35%, #b06cff 70%, #2a1c3f)', boxShadow: '0 0 22px -4px rgb(176 108 255 / 0.8)' }}
                      >
                        <span className="h-3 w-3 rounded-full border border-white/50 bg-bg" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-faint">Sedang diputar</p>
                        <p className="truncate font-display text-[15px] font-semibold tracking-tight">lofi hip hop radio</p>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full w-[42%] rounded-full" style={{ background: 'linear-gradient(90deg, #b06cff, #d4ff4f)' }} />
                        </div>
                      </div>
                      <EqualizerBars bars={4} className="shrink-0" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats — console meters */}
          <div className="rise mt-10 grid grid-cols-3 gap-2.5 sm:gap-3.5 lg:mt-14" style={{ animationDelay: '300ms' }}>
            {[
              { icon: DoorOpen, big: '5', small: 'room per buyer' },
              { icon: Music2, big: '300', small: 'lagu per playlist' },
              { icon: Users, big: '24/7', small: 'bot stay di room' },
            ].map((s) => (
              <div key={s.small} className="card relative overflow-hidden p-3.5 sm:p-5">
                <span className="absolute right-3 top-3 hidden sm:block"><EqualizerBars bars={3} playing={false} /></span>
                <s.icon size={16} className="mb-2.5 text-accent" />
                <p className="chrome-text font-display text-2xl font-extrabold leading-none tracking-tight sm:text-3xl">{s.big}</p>
                <p className="mt-1.5 text-[11px] leading-snug text-faint sm:text-[12px]">{s.small}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Ticker */}
        <div className="border-y border-line/70 bg-surface/50 py-3.5 backdrop-blur-sm">
          <div className="ticker" aria-hidden>
            {[0, 1].map((copy) => (
              <div key={copy} className="ticker-track">
                {tickerItems.map((t) => (
                  <span key={t} className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.22em] text-dim">
                    <span className="lamp" /> {t}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-col gap-3 md:mb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="kicker mb-2.5">Fitur</p>
            <h2 className="max-w-xl font-display text-[1.65rem] font-bold leading-[1.1] tracking-tight sm:text-3xl md:text-[2.15rem] text-balance">
              Apa yang bot ini lakukan di room kamu
            </h2>
          </div>
          <p className="max-w-xs text-[13px] leading-relaxed text-dim md:text-right">
            Enam hal yang bikin radio room jalan sendiri, tanpa kamu harus duduk di depan server.
          </p>
        </div>
        <FeatureGrid />
      </section>

      {/* ---------- Commands / console ---------- */}
      <section id="command" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-14 sm:px-6 md:pb-20">
        <div className="card overflow-hidden">
          <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
            <div className="relative flex flex-col justify-between gap-8 border-b border-line/70 p-6 sm:p-8 lg:border-b-0 lg:border-r">
              <div>
                <p className="kicker mb-2.5">Command</p>
                <h2 className="font-display text-[1.55rem] font-bold leading-[1.12] tracking-tight sm:text-[2rem] text-balance">
                  Ketik di chat room, <span className="chrome-text">bot nurut.</span>
                </h2>
                <p className="mt-3 text-[13.5px] leading-relaxed text-dim text-pretty">
                  Semua perintah jalan langsung di chat IMVU. Daftar lengkap ada di dashboard setelah kamu masuk.
                </p>
              </div>
              <div className="hidden items-center gap-3 lg:flex">
                <EqualizerBars bars={6} />
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-faint">Signals live</span>
              </div>
            </div>

            <div className="bg-[rgb(7_5_12/0.45)]">
              <div className="flex items-center gap-2 border-b border-line/70 px-4 py-3 sm:px-5">
                <span className="lamp" />
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-faint">imvu chat · room</span>
                <span className="ml-auto font-mono text-[11px] text-accent">/help</span>
              </div>
              <ul className="divide-y divide-line/60">
                {commands.map((c) => (
                  <li
                    key={c.cmd}
                    className="group flex flex-col gap-1 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5"
                  >
                    <code className="font-mono text-[12.5px] text-accent sm:text-[13px]">{c.cmd}</code>
                    <span className="text-[12.5px] text-dim sm:text-right">{c.desc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="cara" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-14 sm:px-6 md:pb-20">
        <div className="mb-8 md:mb-10">
          <p className="kicker mb-2.5">Cara kerja</p>
          <h2 className="max-w-xl font-display text-[1.65rem] font-bold leading-[1.1] tracking-tight sm:text-3xl md:text-[2.15rem] text-balance">
            Dari daftar sampai lagu nyala
          </h2>
        </div>
        <ol className="relative grid gap-4 md:grid-cols-3 md:gap-5">
          <span aria-hidden className="absolute left-0 right-0 top-[38px] hidden h-px bg-gradient-to-r from-transparent via-brand/40 to-transparent md:block" />
          {steps.map((s, i) => (
            <li
              key={s.n}
              className="card card-hover relative overflow-hidden p-5 sm:p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[16px]"
                  style={{ background: 'linear-gradient(160deg, rgb(176 108 255 / 0.3), rgb(176 108 255 / 0.06))', border: '1px solid rgb(176 108 255 / 0.35)' }}
                >
                  <s.icon size={19} className="text-accent" />
                </span>
                <span className="font-display text-4xl font-extrabold leading-none tracking-tight text-ink/[0.08]" aria-hidden>{s.n}</span>
              </div>
              <h3 className="mb-2 font-display text-[17px] font-semibold tracking-tight text-balance">{s.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-dim text-pretty">{s.body}</p>
              {i < steps.length - 1 && <span aria-hidden className="absolute -right-2 top-[38px] hidden h-2 w-2 rotate-45 border-r border-t border-brand/50 bg-bg md:block" />}
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Bottom CTA ---------- */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
        <div className="card grid-tex relative overflow-hidden p-8 text-center sm:p-12 md:p-16">
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgb(176 108 255 / 0.28), transparent 68%)' }} />
          <span className="mx-auto mb-5 inline-flex h-12 w-12 items-center justify-center rounded-[18px]" style={{ background: 'rgb(212 255 79 / 0.1)', border: '1px solid rgb(212 255 79 / 0.3)' }}>
            <Radio size={22} className="text-accent" />
          </span>
          <h2 className="mx-auto max-w-xl font-display text-[1.7rem] font-bold leading-[1.1] tracking-tight sm:text-[2.35rem] text-balance">
            Radio room kamu siap dipasangi lagu?
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-dim text-pretty">
            Masuk dengan Google, daftarkan ID IMVU kamu, dan biarkan VELLIX yang urus musik room kamu mulai hari ini.
          </p>
          <div className="mt-7 flex justify-center">
            {user ? (
              <a href="/app" className="btn-primary px-7 py-3.5 text-sm">
                Buka dashboard <ArrowRight size={16} />
              </a>
            ) : (
              <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Masuk dengan Google" className="px-7 py-3.5 text-sm" />
            )}
          </div>
        </div>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center text-[12.5px] text-faint sm:px-6 md:flex-row md:text-left">
          <span className="flex items-center gap-2.5">
            <VellixMark size={24} />
            <span>VELLIXAO — IMVU music bot control</span>
          </span>
          <span className="flex flex-wrap items-center justify-center gap-3">
            <span>Bukan afiliasi IMVU. Layanan independen untuk pemilik room.</span>
            <a
              href="https://www.instagram.com/vellix_cc"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors"
              style={{ color: '#e3d1ff', border: '1px solid rgb(176 108 255 / 0.35)', background: 'rgb(176 108 255 / 0.1)' }}
              aria-label="Instagram VELLIXAO @vellix_cc"
            >
              <Instagram size={13} /> @vellix_cc
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
