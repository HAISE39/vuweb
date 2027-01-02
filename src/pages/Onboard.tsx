import { useState } from 'react';
import { Loader2, ArrowRight, AtSign } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { VellixMark } from '@/components/ui';

const steps = ['Akun Google', 'ID IMVU', 'Konfirmasi admin'];

export default function Onboard() {
  const { user, refreshBuyer } = useAuth();
  const [imvuId, setImvuId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = imvuId.trim();
    if (!id) return setError('ID IMVU wajib diisi.');
    if (!/^[A-Za-z0-9_-]{3,30}$/.test(id)) {
      return setError('Pakai 3-30 huruf, angka, atau garis bawah — contoh: HAISE39.');
    }
    setError('');
    setSaving(true);

    const { data: existing, error: checkErr } = await supabase
      .from('buyers')
      .select('id')
      .eq('imvu_id', id)
      .neq('id', user!.id)
      .maybeSingle();
    if (checkErr) { setSaving(false); return setError('Gagal memeriksa ID. Coba lagi.'); }
    if (existing) { setSaving(false); return setError('ID IMVU itu sudah dipakai akun Google lain.'); }

    const { error: upsertErr } = await supabase
      .from('buyers')
      .upsert(
        { id: user!.id, email: user!.email ?? '', display_name: user!.user_metadata?.full_name || user!.email?.split('@')[0] || '', imvu_id: id },
        { onConflict: 'id' }
      );
    if (upsertErr) { setSaving(false); return setError('Gagal menyimpan. Coba lagi sebentar.'); }

    await refreshBuyer();
    window.location.assign('/app');
  };

  return (
    <div className="grid-tex relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <VellixMark size={34} />
          <span className="font-display text-lg font-extrabold tracking-tight">VELLIXAO</span>
        </div>

        <ol className="mb-4 flex items-center justify-center gap-1 text-[9.5px] font-medium uppercase tracking-[0.08em] text-faint sm:text-[10.5px] sm:tracking-[0.12em]">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-1">
              <span
                className="whitespace-nowrap rounded-full px-2 py-1 sm:px-2.5"
                style={i === 1
                  ? { background: 'rgb(212 255 79 / 0.12)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.3)' }
                  : { border: '1px solid rgb(var(--c-line))' }}
              >
                {s}
              </span>
              {i < steps.length - 1 && <span aria-hidden className="text-line-strong">—</span>}
            </li>
          ))}
        </ol>

        <div className="card animate-rise relative overflow-hidden p-6 sm:p-8">
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full" style={{ background: 'radial-gradient(circle, rgb(176 108 255 / 0.25), transparent 68%)' }} />
          <p className="kicker mb-2.5">Satu langkah lagi</p>
          <h1 className="font-display text-[1.7rem] font-bold leading-[1.1] tracking-tight mb-2 text-balance">
            ID akun <span className="chrome-text">IMVU kamu</span>
          </h1>
          <p className="mb-6 text-[13.5px] leading-relaxed text-dim text-pretty">
            Ini ID akun yang bot akan kenal sebagai bos-nya di room. Satu akun Google cuma boleh satu ID IMVU —
            pilih yang benar karena nanti tidak bisa diganti sendiri.
          </p>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="imvuid" className="mb-1.5 block text-[12.5px] text-dim">ID IMVU</label>
              <div className="input flex items-center gap-2 px-3.5 py-3">
                <AtSign size={15} className="shrink-0 text-faint" />
                <input
                  id="imvuid"
                  className="min-w-0 flex-1 bg-transparent font-mono text-sm outline-none placeholder:text-faint"
                  placeholder="contoh: HAISE39"
                  value={imvuId}
                  onChange={(e) => setImvuId(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoFocus
                />
              </div>
            </div>
            {error && (
              <p className="rounded-xl px-3 py-2.5 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{error}</p>
            )}
            <button type="submit" disabled={saving} className="btn-primary w-full px-5 py-3 text-sm">
              {saving ? <Loader2 size={15} className="spin" /> : <ArrowRight size={15} />}
              {saving ? 'Menyimpan...' : 'Kirim untuk konfirmasi'}
            </button>
          </form>

          <p className="mt-4 text-[12px] leading-relaxed text-faint">
            Setelah ini kamu masuk sesi tunggu. Admin akan menyetujui pendaftaranmu sebelum dashboard musik terbuka.
          </p>
        </div>
      </div>
    </div>
  );
}
