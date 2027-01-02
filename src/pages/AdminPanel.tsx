import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, XCircle, Clock, Loader2, Activity, Users, Search, Trash2, ExternalLink, Pencil, Radio, Link2 } from 'lucide-react';
import { supabase, authRedirectUrl } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { AdminBuyerRow, AdminActivityRow, AdminSlotRow, BotPanel, BuyerPlan, CustomLink } from '@/lib/types';
import { PANEL_LABELS } from '@/lib/supabase';
import { Spinner, StatusBadge, VellixMark, timeAgo } from '@/components/ui';

export default function AdminPanel() {
  const { user, signOut } = useAuth();
  const [rows, setRows] = useState<AdminBuyerRow[]>([]);
  const [activity, setActivity] = useState<AdminActivityRow[]>([]);
  const [slots, setSlots] = useState<AdminSlotRow[]>([]);
  const [links, setLinks] = useState<Record<string, CustomLink>>({});
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [planDraft, setPlanDraft] = useState<Record<string, BuyerPlan>>({});
  const [expiryDraft, setExpiryDraft] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [buyersRes, activityRes, slotsRes, linksRes] = await Promise.all([
      supabase.rpc('admin_list_buyers'),
      supabase.rpc('admin_all_activity', { p_limit: 80 }),
      supabase.rpc('admin_list_slots'),
      supabase.from('custom_links').select('*'),
    ]);
    if (buyersRes.error) {
      if (buyersRes.error.code === '42501' || /permission denied/i.test(buyersRes.error.message)) setDenied(true);
    } else {
      setRows((buyersRes.data as AdminBuyerRow[]) ?? []);
    }
    if (!activityRes.error) setActivity((activityRes.data as AdminActivityRow[]) ?? []);
    if (!slotsRes.error) setSlots((slotsRes.data as AdminSlotRow[]) ?? []);
    if (!linksRes.error) {
      const map: Record<string, CustomLink> = {};
      for (const link of (linksRes.data as CustomLink[]) ?? []) map[link.buyer_id] = link;
      setLinks(map);
    }
    setLoading(false);
  }, []);

  const toLocalInput = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const savePlan = async (row: AdminBuyerRow) => {
    const plan = planDraft[row.id] ?? row.plan ?? 'basic';
    const expRaw = expiryDraft[row.id] ?? toLocalInput(row.expired_at);
    const expiredAt = expRaw ? new Date(expRaw).toISOString() : null;
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_update_buyer_plan', {
      p_buyer_id: row.id,
      p_plan: plan,
      p_expired_at: expiredAt,
    });
    if (error) {
      window.alert(
        /does not exist/i.test(error.message)
          ? 'Fitur paket & expired belum ada di database. Jalankan file SQL 20270102130000_add_buyer_expiry_and_plan.sql di Supabase SQL Editor.'
          : 'Gagal menyimpan paket: ' + error.message
      );
    } else {
      setPlanDraft((prev) => { const next = { ...prev }; delete next[row.id]; return next; });
      setExpiryDraft((prev) => { const next = { ...prev }; delete next[row.id]; return next; });
    }
    setBusyId(null);
    load();
  };

  const editLinkName = async (row: AdminBuyerRow, current?: string) => {
    const input = window.prompt('Nama link radio baru (huruf kecil, angka, atau -):', current ?? '');
    if (input === null) return;
    const name = input.trim().toLowerCase();
    if (!name) return;
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_update_custom_link', { p_buyer_id: row.id, p_name: name });
    if (error) {
      window.alert(
        /name taken/i.test(error.message)
          ? 'Nama itu sudah dipakai buyer lain.'
          : /invalid name/i.test(error.message)
            ? 'Nama tidak valid. Pakai 3-30 karakter: huruf kecil, angka, atau tanda -.'
            : /does not exist/i.test(error.message)
              ? 'Fungsi admin belum ada. Jalankan migrasi SQL terbaru dulu.'
              : 'Gagal mengganti nama link: ' + error.message
      );
    }
    setBusyId(null);
    load();
  };

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const poll = setInterval(load, 20000);
    return () => clearInterval(poll);
  }, [load]);

  const changePanel = async (row: AdminBuyerRow, panel: BotPanel) => {
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_update_buyer_status', {
      p_buyer_id: row.id,
      p_status: row.status,
      p_reason: null,
      p_panel: panel,
    });
    if (error) {
      window.alert(
        /does not exist|invalid panel|parameter/i.test(error.message)
          ? 'Fitur pilih panel belum ada di database. Jalankan file SQL migrasi add_buyer_panel dulu.'
          : 'Gagal mengubah panel buyer: ' + error.message
      );
    }
    setBusyId(null);
    load();
  };

  const deleteBuyer = async (row: AdminBuyerRow) => {
    const ok = window.confirm(
      `Hapus permanen buyer ${row.email}?\n\nSemua room, playlist, dan riwayat buyer ini ikut terhapus. Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_delete_buyer', { p_buyer_id: row.id });
    if (error) {
      window.alert(
        /does not exist/i.test(error.message)
          ? 'Fungsi hapus belum ada di database. Jalankan file SQL migrasi admin_delete_buyer dulu.'
          : 'Gagal menghapus buyer: ' + error.message
      );
    }
    setBusyId(null);
    load();
  };

  const setStatus = async (row: AdminBuyerRow, status: 'approved' | 'rejected') => {
    let reason: string | null = null;
    if (status === 'rejected') {
      reason = window.prompt('Alasan penolakan (kosongkan jika tanpa alasan):');
      if (reason === null) return;
    }
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_update_buyer_status', {
      p_buyer_id: row.id,
      p_status: status,
      p_reason: reason,
    });
    if (error) {
      window.alert(
        /column .*panel.* does not exist/i.test(error.message)
          ? 'Kolom panel belum ada di database. Jalankan file SQL migrasi 20270102120000_fix_buyers_panel_column.sql di Supabase SQL Editor.'
          : 'Gagal memperbarui status: ' + error.message
      );
    }
    setBusyId(null);
    load();
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}><Spinner label="Memeriksa akses..." /></div>;

  if (denied || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5" style={{ background: 'var(--bg)' }}>
        <div className="card p-8 max-w-sm w-full text-center rise">
          <p className="font-display font-bold text-lg mb-2">404</p>
          <p className="text-[13.5px]" style={{ color: 'var(--ink-dim)' }}>
            Halaman tidak ditemukan atau kamu tidak punya akses ke sini.
          </p>
          {!user && (
            <button
              onClick={async () => {
                await supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: { redirectTo: authRedirectUrl('/adm') },
                });
              }}
              className="mt-6 text-[11px] hover:underline"
              style={{ color: 'var(--ink-faint)' }}
            >
              masuk
            </button>
          )}
        </div>
      </div>
    );
  }

  const filtered = rows.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return r.email.toLowerCase().includes(q) || (r.imvu_id ?? '').toLowerCase().includes(q);
    }
    return true;
  });
  const pendingCount = rows.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <header className="sticky top-0 z-40" style={{ background: 'rgba(11,14,19,0.9)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <VellixMark size={22} />
            <span className="font-display font-semibold text-sm tracking-wide">Control</span>
            {pendingCount > 0 && (
              <span className="badge ml-2" style={{ background: 'rgba(224,168,58,0.14)', color: '#e0a83a' }}>
                <Clock size={12} /> {pendingCount} menunggu
              </span>
            )}
          </div>
          <button onClick={signOut} className="text-[12.5px] hover:underline" style={{ color: 'var(--ink-faint)' }}>Keluar</button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-7">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className="btn-ghost px-3 py-1.5 text-[12.5px] capitalize"
                  style={filter === f ? { borderColor: 'var(--accent-dim)', color: '#3b9cff' } : { color: 'var(--ink-dim)' }}
                >
                  {f === 'all' ? 'Semua' : f}
                </button>
              ))}
              <div className="relative ml-auto">
                <Search size={14} style={{ color: 'var(--ink-faint)', position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  className="input pl-8 pr-3 py-1.5 text-[13px] w-44"
                  placeholder="Cari email / ID"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="card p-8 text-center">
                <Users size={20} style={{ color: 'var(--ink-faint)', margin: '0 auto 8px' }} />
                <p className="text-[13.5px]" style={{ color: 'var(--ink-dim)' }}>Tidak ada buyer yang cocok.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((r) => (
                  <div key={r.id} className="card p-4 rise">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-display font-semibold text-[14.5px]">{r.display_name || r.email}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-[12.5px] font-mono-ui truncate" style={{ color: 'var(--ink-faint)' }}>
                          {r.email} • ID IMVU: {r.imvu_id ?? '—'} • {r.room_count}/{r.max_rooms} room • {PANEL_LABELS[r.panel ?? 'panel1']}
                        </p>
                        <p className="text-[12px] mt-1" style={{ color: 'var(--ink-dim)' }}>
                          Paket: <span className="font-medium">{r.plan === 'pro' ? 'Pro' : 'Basic'}</span>
                          {' • '}
                          Masa aktif:{' '}
                          {r.expired_at
                            ? new Date(r.expired_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                            : 'tanpa batas'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <select
                            value={planDraft[r.id] ?? r.plan ?? 'basic'}
                            onChange={(e) => setPlanDraft((prev) => ({ ...prev, [r.id]: e.target.value as BuyerPlan }))}
                            disabled={busyId === r.id}
                            title="Paket buyer"
                            className="input px-2 py-1.5 text-[12px]"
                          >
                            <option value="basic">Basic</option>
                            <option value="pro">Pro</option>
                          </select>
                          <input
                            type="datetime-local"
                            value={expiryDraft[r.id] ?? toLocalInput(r.expired_at)}
                            onChange={(e) => setExpiryDraft((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            disabled={busyId === r.id}
                            title="Tanggal expired bot"
                            className="input px-2 py-1.5 text-[12px]"
                          />
                          <button
                            onClick={() => savePlan(r)}
                            disabled={busyId === r.id}
                            className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5"
                            title="Simpan paket dan tanggal expired"
                          >
                            {busyId === r.id ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />} Simpan paket
                          </button>
                        </div>
                        <p className="text-[12.5px] mt-1 flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--ink-dim)' }}>
                          <Link2 size={12} color="#3b9cff" />
                          {links[r.id] ? (
                            <span className="font-mono-ui">{links[r.id].name}.vellixao.my.id</span>
                          ) : (
                            <span style={{ color: 'var(--ink-faint)' }}>Belum ada nama link radio</span>
                          )}
                          {links[r.id] && (
                            <button
                              onClick={() => editLinkName(r, links[r.id].name)}
                              disabled={busyId === r.id}
                              className="btn-ghost px-2 py-0.5 text-[11.5px] inline-flex items-center gap-1"
                              title="Ganti nama link radio"
                            >
                              <Pencil size={11} /> Ubah nama
                            </button>
                          )}
                        </p>
                        {r.status === 'rejected' && r.rejected_reason && (
                          <p className="text-[12.5px] mt-1" style={{ color: '#e05a5a' }}>Alasan: {r.rejected_reason}</p>
                        )}
                        {slots.filter((s) => s.buyer_id === r.id).length > 0 && (
                          <div className="mt-2.5 space-y-1.5">
                            <p className="text-[11px] uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--ink-faint)' }}>
                              <Radio size={11} /> Slot room
                            </p>
                            {slots.filter((s) => s.buyer_id === r.id).map((s) => (
                              <div key={s.room_id} className="text-[12px] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
                                <span className="font-medium">{s.label || 'room'}</span>
                                <span className="font-mono-ui" style={{ color: 'var(--ink-faint)' }}>{s.imvu_room_id}</span>
                                <span className="ml-auto" style={{ color: s.playlist_enabled ? '#3b9cff' : 'var(--ink-faint)' }}>
                                  {s.playlist_enabled ? 'ON' : 'OFF'}
                                </span>
                                <span className="w-full text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>
                                  Album aktif: {s.active_playlist || '—'} • {s.album_count} album • {s.track_count} lagu
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                        <a
                          href={`/app?buyer=${r.id}`}
                          className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5"
                          title="Masuk ke panel buyer ini"
                        >
                          <ExternalLink size={13} /> Buka panel
                        </a>
                        <select
                          value={r.panel ?? 'panel1'}
                          onChange={(e) => changePanel(r, e.target.value as BotPanel)}
                          disabled={busyId === r.id}
                          title="Panel bot untuk buyer ini"
                          className="input px-2 py-1.5 text-[12px]"
                        >
                          <option value="panel1">Panel 1</option>
                          <option value="panel2">Panel 2</option>
                        </select>
                        {busyId === r.id ? (
                          <Loader2 size={16} className="animate-spin" style={{ color: 'var(--ink-faint)' }} />
                        ) : (
                          <>
                            {r.status !== 'approved' && (
                              <button onClick={() => setStatus(r, 'approved')} className="btn-primary px-3 py-1.5 text-[12.5px] flex items-center gap-1.5">
                                <ShieldCheck size={13} /> Setujui
                              </button>
                            )}
                            {r.status !== 'rejected' && (
                              <button onClick={() => setStatus(r, 'rejected')} className="btn-ghost px-3 py-1.5 text-[12.5px] flex items-center gap-1.5" style={{ color: '#e05a5a' }}>
                                <XCircle size={13} /> Tolak
                              </button>
                            )}
                            <button onClick={() => deleteBuyer(r)} className="btn-ghost px-2.5 py-1.5 text-[12.5px] flex items-center gap-1.5" style={{ color: '#e05a5a' }} title="Hapus buyer">
                              <Trash2 size={13} /> Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <aside>
            <h2 className="font-display font-semibold text-sm flex items-center gap-2 mb-4">
              <Activity size={16} color="#3b9cff" /> Aktivitas semua buyer
            </h2>
            {activity.length === 0 ? (
              <p className="text-[13px]" style={{ color: 'var(--ink-faint)' }}>Belum ada aktivitas.</p>
            ) : (
              <ul className="space-y-0 max-h-[70vh] overflow-y-auto pr-2">
                {activity.map((a, i) => (
                  <li key={a.id} className="relative pl-5 pb-4" style={{ borderLeft: i < activity.length - 1 ? '1px solid var(--line)' : 'none', marginLeft: 5 }}>
                    <span className="absolute w-1.5 h-1.5 rounded-full" style={{ background: a.actor === 'admin' ? '#e0a83a' : '#3b9cff', left: -3.5, top: 5 }} />
                    <p className="text-[12.5px] leading-snug">{a.message}</p>
                    <p className="text-[11px] mt-0.5 font-mono-ui truncate" style={{ color: 'var(--ink-faint)' }}>
                      {a.buyer_email ?? a.actor} • {timeAgo(a.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
