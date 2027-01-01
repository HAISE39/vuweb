import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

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
    <div className="min-h-screen flex items-center justify-center px-5" style={{ background: 'var(--bg)' }}>
      <div className="card p-8 max-w-md w-full rise">
        <p className="text-[12px] font-mono-ui uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>Satu langkah lagi</p>
        <h1 className="font-display font-bold text-xl mb-2">ID akun IMVU kamu</h1>
        <p className="text-[13.5px] leading-relaxed mb-6" style={{ color: 'var(--ink-dim)' }}>
          Ini ID akun yang bot akan kenal sebagai bos-nya di room. Satu akun Google cuma boleh satu ID IMVU —
          pilih yang benar karena nanti tidak bisa diganti sendiri.
        </p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="imvuid" className="block text-[13px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>ID IMVU</label>
            <input
              id="imvuid"
              className="input w-full px-4 py-2.5 text-sm font-mono-ui"
              placeholder="contoh: HAISE39"
              value={imvuId}
              onChange={(e) => setImvuId(e.target.value)}
              autoComplete="off"
              autoFocus
            />
          </div>
          {error && (
            <p className="text-[13px] px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{error}</p>
          )}
          <button type="submit" disabled={saving} className="btn-primary w-full px-5 py-2.5 text-sm">
            {saving ? 'Menyimpan...' : 'Kirim untuk konfirmasi'}
          </button>
        </form>
        <p className="mt-4 text-[12px]" style={{ color: 'var(--ink-faint)' }}>
          Setelah ini kamu masuk sesi tunggu. Admin akan menyetujui pendaftaranmu sebelum dashboard musik terbuka.
        </p>
      </div>
    </div>
  );
}
