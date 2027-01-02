import { useEffect, useState } from 'react';
import { ArrowRight, Play, Radio, ListMusic, Terminal, Check, Menu, X, Users, Music2, DoorOpen, Instagram } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase, authRedirectUrl } from '@/lib/supabase';
import { FeatureGrid, VellixMark, GoogleLogo, EqualizerBars } from '@/components/ui';

const commands = [
  { cmd: '!play blinding lights', desc: 'putar lagu sekarang' },
  { cmd: '!queue', desc: 'lihat antrean bernomor' },
  { cmd: '!skip', desc: 'lewati lagu (moderator)' },
  { cmd: '!playlist set chill', desc: 'pilih playlist untuk room ini' },
  { cmd: '!hug HAISE39', desc: 'aksi seru bareng bot' },
  { cmd: '!rl', desc: 'lihat semua room tempat bot stay' },
];

function GoogleButton({ onClick, disabled, label, className }: { onClick: () => void; disabled: boolean; label: string; className?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-3 font-semibold rounded-xl transition-all active:scale-[0.98] disabled:opacity-50 ${className}`}
      style={{ background: '#ffffff', color: '#1a1a1a' }}
    >
      <GoogleLogo size={19} />
      {disabled ? 'Membuka Google...' : label}
    </button>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* top bar */}
      <header className="sticky top-0 z-40" style={{ background: 'rgba(11,14,19,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5">
            <VellixMark />
            <span className="font-display font-bold text-lg tracking-wide">VELLIX</span>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-[13.5px]" style={{ color: 'var(--ink-dim)' }}>
            <a href="#fitur" className="hover:opacity-80 transition-opacity">Fitur</a>
            <a href="#command" className="hover:opacity-80 transition-opacity">Command</a>
            <a href="#cara" className="hover:opacity-80 transition-opacity">Cara kerja</a>
          </nav>
          {user ? (
            <a href="/app" className="btn-primary px-4 py-2 text-[13.5px]">Buka dashboard</a>
          ) : (
            <div className="hidden md:block">
              <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Masuk dengan Google" className="px-4 py-2 text-[13.5px]" />
            </div>
          )}
          <button className="md:hidden p-2" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menuOpen && (
          <div className="md:hidden border-t px-5 py-4 space-y-3" style={{ borderColor: 'var(--line)', background: 'var(--bg-raised)' }}>
            <a href="#fitur" onClick={() => setMenuOpen(false)} className="block text-[14px] py-1.5" style={{ color: 'var(--ink-dim)' }}>Fitur</a>
            <a href="#command" onClick={() => setMenuOpen(false)} className="block text-[14px] py-1.5" style={{ color: 'var(--ink-dim)' }}>Command</a>
            <a href="#cara" onClick={() => setMenuOpen(false)} className="block text-[14px] py-1.5" style={{ color: 'var(--ink-dim)' }}>Cara kerja</a>
            {user ? (
              <a href="/app" className="btn-primary w-full px-4 py-2.5 text-sm block text-center">Buka dashboard</a>
            ) : (
              <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Masuk dengan Google" className="w-full px-4 py-2.5 text-sm" />
            )}
          </div>
        )}
      </header>

      {/* hero */}
      <section className="grid-tex relative overflow-hidden">
        <div
          className="absolute pointer-events-none"
          style={{ top: '-30%', left: '50%', transform: 'translateX(-50%)', width: 700, height: 500, background: 'radial-gradient(ellipse, rgba(59,156,255,0.13) 0%, transparent 65%)' }}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-5 pt-14 pb-16 md:pt-28 md:pb-24 relative">
          <div className="max-w-2xl">
            <span className="badge mb-5 md:mb-6 rise" style={{ background: 'rgba(59,156,255,0.1)', color: '#3b9cff', border: '1px solid rgba(59,156,255,0.25)' }}>
              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: '#3b9cff' }} />
              Bot musik IMVU — siap stay di 5 room kamu
            </span>
            <h1 className="font-display font-bold text-[2.15rem] leading-[1.12] sm:text-5xl md:text-6xl md:leading-[1.08] tracking-tight rise" style={{ animationDelay: '60ms' }}>
              Room IMVU kamu,
              <br />
              <span className="neon-text">musiknya jalan terus.</span>
            </h1>
            <p className="mt-4 md:mt-5 text-[15px] sm:text-[16.5px] md:text-[17px] leading-relaxed max-w-xl rise" style={{ color: 'var(--ink-dim)', animationDelay: '120ms' }}>
              VELLIX duduk di room IMVU kamu dan memutar lagu dari YouTube ke radio room. Request lagu lewat chat,
              atur playlist dari dashboard ini — tanpa nyentuh panel server satu kali pun.
            </p>
            <div className="mt-7 md:mt-8 flex flex-col sm:flex-row gap-3 rise" style={{ animationDelay: '180ms' }}>
              {user ? (
                <a href="/app" className="btn-primary px-6 py-3 text-sm flex items-center justify-center gap-2">
                  Buka dashboard <ArrowRight size={16} />
                </a>
              ) : (
                <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Mulai — masuk dengan Google" className="px-6 py-3 text-sm" />
              )}
              <a href="#command" className="btn-ghost px-6 py-3 text-sm flex items-center justify-center gap-2">
                <Terminal size={16} /> Lihat command
              </a>
            </div>
            <p className="mt-4 text-[12.5px] rise text-center sm:text-left" style={{ color: 'var(--ink-faint)', animationDelay: '220ms' }}>
              Gratis mulai. 1 akun Google = 1 akun IMVU, maksimal 5 room.
            </p>
          </div>

          {/* mock terminal card */}
          <div
            className="card mt-12 md:mt-16 overflow-hidden rise lg:ml-auto lg:max-w-xl"
            style={{ animationDelay: '260ms', boxShadow: '0 24px 60px -30px rgba(59,156,255,0.35), 0 0 0 1px rgba(59,156,255,0.12)' }}
          >
            <div className="flex items-center gap-1.5 px-4 py-3" style={{ borderBottom: '1px solid var(--line)' }}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#3a4353' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#3a4353' }} />
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#3a4353' }} />
              <span className="ml-3 text-[12px] font-mono-ui hidden sm:inline" style={{ color: 'var(--ink-faint)' }}>room — imvu chat</span>
              <span className="ml-auto flex items-center gap-2">
                <EqualizerBars bars={4} />
                <span className="text-[11.5px] font-mono-ui" style={{ color: '#3b9cff' }}>on air</span>
              </span>
            </div>
            <div className="p-4 sm:p-5 md:p-6 space-y-2.5 font-mono-ui text-[12px] sm:text-[12.5px] md:text-[13px]">
              {[
                { who: 'HAISE39', text: '!play lofi hip hop radio', me: false },
                { who: 'Ken', text: 'Lagu nyambung ke radio. 1 orang di antrean.', me: true },
                { who: 'L14NN', text: '!np', me: false },
                { who: 'Ken', text: 'Sedang: lofi hip hop radio  •  1:24 / 3:02', me: true },
                { who: 'HAISE39', text: '!skip', me: false },
                { who: 'Ken', text: 'Lanjut ke lagu berikutnya.', me: true },
              ].map((l, i) => (
                <div key={i} className="flex gap-2.5 sm:gap-3 rise" style={{ animationDelay: `${300 + i * 90}ms` }}>
                  <span className="shrink-0" style={{ color: l.who === 'Ken' ? '#3b9cff' : 'var(--ink-faint)' }}>{l.who}</span>
                  <span style={{ color: l.who === 'Ken' ? 'var(--ink)' : 'var(--ink-dim)' }}>{l.text}</span>
                </div>
              ))}
            </div>
            {/* now playing bar */}
            <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3" style={{ borderTop: '1px solid var(--line)', background: 'var(--bg)' }}>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg shrink-0" style={{ background: 'rgba(59,156,255,0.12)' }}>
                <Music2 size={16} color="#3b9cff" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium truncate">lofi hip hop radio</p>
                <div className="mt-1.5 h-1 rounded-full overflow-hidden" style={{ background: 'var(--line)' }}>
                  <div className="h-full rounded-full" style={{ width: '42%', background: '#3b9cff' }} />
                </div>
              </div>
              <EqualizerBars bars={3} />
            </div>
          </div>

          {/* stats strip */}
          <div className="grid grid-cols-3 gap-3 mt-6">
            {[
              { icon: DoorOpen, big: '5', small: 'room per buyer' },
              { icon: Music2, big: '300', small: 'lagu per playlist' },
              { icon: Users, big: '24/7', small: 'bot stay di room' },
            ].map((s) => (
              <div key={s.small} className="card p-3 sm:p-4 text-center">
                <s.icon size={15} color="#3b9cff" className="mx-auto mb-1.5" />
                <p className="font-display font-bold text-lg sm:text-xl leading-none neon-text">{s.big}</p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--ink-faint)' }}>{s.small}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* features */}
      <section id="fitur" className="max-w-6xl mx-auto px-4 sm:px-5 py-14 md:py-20">
        <p className="text-[12px] font-mono-ui uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>Fitur</p>
        <h2 className="font-display font-bold text-[1.4rem] sm:text-2xl md:text-3xl mb-7 md:mb-8 tracking-tight">Apa yang bot ini lakukan di room kamu</h2>
        <FeatureGrid />
      </section>

      {/* commands */}
      <section id="command" className="max-w-6xl mx-auto px-4 sm:px-5 py-14 md:py-20">
        <p className="text-[12px] font-mono-ui uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>Command</p>
        <h2 className="font-display font-bold text-[1.4rem] sm:text-2xl md:text-3xl mb-7 md:mb-8 tracking-tight">Ketik di chat room, bot nurut</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3">
          {commands.map((c) => (
            <div key={c.cmd} className="card card-hover px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <code className="font-mono-ui text-[12.5px] md:text-[13px]" style={{ color: '#3b9cff' }}>{c.cmd}</code>
              <span className="text-[12.5px] md:text-[13px] sm:text-right" style={{ color: 'var(--ink-dim)' }}>{c.desc}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[13px]" style={{ color: 'var(--ink-faint)' }}>
          Daftar lengkap ada di dashboard setelah kamu masuk.
        </p>
      </section>

      {/* how it works */}
      <section id="cara" className="max-w-6xl mx-auto px-4 sm:px-5 py-14 md:py-20">
        <p className="text-[12px] font-mono-ui uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>Cara kerja</p>
        <h2 className="font-display font-bold text-[1.4rem] sm:text-2xl md:text-3xl mb-7 md:mb-10 tracking-tight">Dari daftar sampai lagu nyala</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {[
            { n: '01', icon: Check, title: 'Masuk & daftarkan ID IMVU', body: 'Login pakai Google, lalu tulis ID akun IMVU kamu. Satu akun Google cuma untuk satu akun IMVU, jadi bot tahu siapa yang dia dengarkan.' },
            { n: '02', icon: Play, title: 'Tunggu konfirmasi', body: 'Admin cek bahwa kamu benar buyer-nya. Begitu disetujui, dashboard musik langsung terbuka — biasanya cepat.' },
            { n: '03', icon: ListMusic, title: 'Atur room & playlist', body: 'Tambahkan room (maks 5), susun playlist per room, atur sapaan, lalu biarkan bot jalan. Kamu pantau semuanya dari sini.' },
          ].map((s) => (
            <div key={s.n} className="card p-5 md:p-6 relative overflow-hidden">
              <span className="font-display font-bold text-5xl absolute -top-1 right-3 opacity-[0.06]" aria-hidden>{s.n}</span>
              <s.icon size={20} color="#3b9cff" className="mb-4" />
              <h3 className="font-display font-semibold text-[15px] mb-2">{s.title}</h3>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-dim)' }}>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* bottom CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-5 pb-16 md:pb-20">
        <div className="card grid-tex p-7 sm:p-10 md:p-12 text-center relative overflow-hidden">
          <div
            className="absolute pointer-events-none inset-x-0 -top-24 h-48"
            style={{ background: 'radial-gradient(ellipse at center, rgba(59,156,255,0.12), transparent 70%)' }}
          />
          <Radio size={22} color="#3b9cff" className="mx-auto mb-4" />
          <h2 className="font-display font-bold text-[1.4rem] sm:text-2xl md:text-3xl tracking-tight mb-3">Radio room kamu siap dipasangi lagu?</h2>
          <p className="text-[14px] max-w-md mx-auto mb-7" style={{ color: 'var(--ink-dim)' }}>
            Masuk dengan Google, daftarkan ID IMVU kamu, dan biarkan VELLIX yang urus musik room kamu mulai hari ini.
          </p>
          {user ? (
            <a href="/app" className="btn-primary px-7 py-3 text-sm inline-flex items-center gap-2">Buka dashboard <ArrowRight size={16} /></a>
          ) : (
            <GoogleButton onClick={signInWithGoogle} disabled={signingIn} label="Masuk dengan Google" className="px-7 py-3 text-sm" />
          )}
        </div>
      </section>

      <footer className="border-t" style={{ borderColor: 'var(--line)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-5 py-8 flex flex-col md:flex-row items-center justify-between gap-3 text-[12.5px] text-center md:text-left" style={{ color: 'var(--ink-faint)' }}>
          <span className="flex items-center gap-2"><VellixMark size={20} /> VELLIX — IMVU music bot control</span>
          <span className="flex items-center gap-3">
            <span>Bukan afiliasi IMVU. Layanan independen untuk pemilik room.</span>
            <a
              href="https://www.instagram.com/vellix_cc"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors"
              style={{ color: '#3b9cff', border: '1px solid rgba(59,156,255,0.35)', background: 'rgba(59,156,255,0.08)' }}
              aria-label="Instagram VELLIX @vellix_cc"
            >
              <Instagram size={13} /> @vellix_cc
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
