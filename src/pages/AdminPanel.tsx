import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ShieldCheck, Loader2, Activity, Users, Search, RefreshCw, LayoutDashboard, Clock, Radio,
  LogOut, ArrowRight, Info,
} from 'lucide-react';
import { supabase, authRedirectUrl } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { AdminBuyerRow, AdminActivityRow, AdminSlotRow, BotPanel, BuyerPlan, CustomLink } from '@/lib/types';
import { BottomNav } from '@/components/mobile';
import { ConfirmDialog, Dialog, PromptDialog } from '@/components/overlay';
import { EmptyState, Spinner, VellixMark, timeAgo } from '@/components/ui';
import { AdminBuyerCard, initialsOf } from './admin/AdminBuyerCard';
import { AdminBuyerSheet } from './admin/AdminBuyerSheet';

type Section = 'overview' | 'buyers' | 'activity';
type Filter = 'all' | 'pending' | 'approved' | 'rejected';

export default function AdminPanel() {
  const { user, signOut } = useAuth();
  const [rows, setRows] = useState<AdminBuyerRow[]>([]);
  const [activity, setActivity] = useState<AdminActivityRow[]>([]);
  const [slots, setSlots] = useState<AdminSlotRow[]>([]);
  const [links, setLinks] = useState<Record<string, CustomLink>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [section, setSection] = useState<Section>('overview');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBuyerRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminBuyerRow | null>(null);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectError, setRejectError] = useState('');
  const [linkTarget, setLinkTarget] = useState<AdminBuyerRow | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const poll = setInterval(load, 20000);
    return () => clearInterval(poll);
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const updateStatus = async (row: AdminBuyerRow, status: 'approved' | 'rejected', reason: string | null): Promise<string | null> => {
    const { error } = await supabase.rpc('admin_update_buyer_status', {
      p_buyer_id: row.id,
      p_status: status,
      p_reason: reason,
    });
    if (error) {
      return /column .*panel.* does not exist/i.test(error.message)
        ? 'Kolom panel belum ada di database. Jalankan file SQL migrasi 20270102120000_fix_buyers_panel_column.sql di Supabase SQL Editor.'
        : 'Gagal memperbarui status: ' + error.message;
    }
    return null;
  };

  const approveBuyer = async (row: AdminBuyerRow) => {
    setBusyId(row.id);
    const err = await updateStatus(row, 'approved', null);
    setBusyId(null);
    if (err) setNotice(err);
    load();
  };

  const submitReject = async (reason: string) => {
    if (!rejectTarget || rejectBusy) return;
    setRejectBusy(true);
    setRejectError('');
    const err = await updateStatus(rejectTarget, 'rejected', reason || null);
    setRejectBusy(false);
    if (err) {
      setRejectError(err);
      return;
    }
    setRejectTarget(null);
    load();
  };

  const changePanel = async (row: AdminBuyerRow, panel: BotPanel) => {
    setBusyId(row.id);
    const { error } = await supabase.rpc('admin_update_buyer_status', {
      p_buyer_id: row.id,
      p_status: row.status,
      p_reason: null,
      p_panel: panel,
    });
    setBusyId(null);
    if (error) {
      setNotice(
        /does not exist|invalid panel|parameter/i.test(error.message)
          ? 'Fitur pilih panel belum ada di database. Jalankan file SQL migrasi add_buyer_panel dulu.'
          : 'Gagal mengubah panel buyer: ' + error.message
      );
    }
    load();
  };

  const savePlan = async (row: AdminBuyerRow, plan: BuyerPlan, expiredIso: string | null): Promise<string | null> => {
    const { error } = await supabase.rpc('admin_update_buyer_plan', {
      p_buyer_id: row.id,
      p_plan: plan,
      p_expired_at: expiredIso,
    });
    if (error) {
      return /does not exist/i.test(error.message)
        ? 'Fitur paket & expired belum ada di database. Jalankan file SQL 20270102130000_add_buyer_expiry_and_plan.sql di Supabase SQL Editor.'
        : 'Gagal menyimpan paket: ' + error.message;
    }
    load();
    return null;
  };

  const submitLinkName = async (nameRaw: string) => {
    if (!linkTarget || linkBusy) return;
    const name = nameRaw.trim().toLowerCase();
    if (!name) return;
    setLinkBusy(true);
    setLinkError('');
    const { error } = await supabase.rpc('admin_update_custom_link', { p_buyer_id: linkTarget.id, p_name: name });
    setLinkBusy(false);
    if (error) {
      setLinkError(
        /name taken/i.test(error.message)
          ? 'Nama itu sudah dipakai buyer lain.'
          : /invalid name/i.test(error.message)
            ? 'Nama tidak valid. Pakai 3-30 karakter: huruf kecil, angka, atau tanda -.'
            : /does not exist/i.test(error.message)
              ? 'Fungsi admin belum ada. Jalankan migrasi SQL terbaru dulu.'
              : 'Gagal mengganti nama link: ' + error.message
      );
      return;
    }
    setLinkTarget(null);
    load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    const { error } = await supabase.rpc('admin_delete_buyer', { p_buyer_id: deleteTarget.id });
    setDeleteBusy(false);
    setDeleteTarget(null);
    if (error) {
      setNotice(
        /does not exist/i.test(error.message)
          ? 'Fungsi hapus belum ada di database. Jalankan file SQL migrasi admin_delete_buyer dulu.'
          : 'Gagal menghapus buyer: ' + error.message
      );
    }
    if (selectedBuyerId === deleteTarget.id) setSelectedBuyerId(null);
    load();
  };

  const pending = useMemo(() => rows.filter((r) => r.status === 'pending'), [rows]);
  const approvedCount = useMemo(() => rows.filter((r) => r.status === 'approved').length, [rows]);
  const rejectedCount = useMemo(() => rows.filter((r) => r.status === 'rejected').length, [rows]);
  const totalTracks = useMemo(() => slots.reduce((a, s) => a + (s.track_count ?? 0), 0), [slots]);
  const totalAlbums = useMemo(() => slots.reduce((a, s) => a + (s.album_count ?? 0), 0), [slots]);
  const buyerEmail = useCallback((id: string) => rows.find((r) => r.id === id)?.email ?? '—', [rows]);

  const counts = {
    all: rows.length,
    pending: pending.length,
    approved: approvedCount,
    rejected: rejectedCount,
  };

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (filter !== 'all' && r.status !== filter) return false;
        if (search) {
          const q = search.toLowerCase();
          return r.email.toLowerCase().includes(q) || (r.imvu_id ?? '').toLowerCase().includes(q) || (r.display_name ?? '').toLowerCase().includes(q);
        }
        return true;
      }),
    [rows, filter, search]
  );

  const selectedBuyer = useMemo(() => rows.find((r) => r.id === selectedBuyerId) ?? null, [rows, selectedBuyerId]);
  const selectedSlots = useMemo(
    () => (selectedBuyer ? slots.filter((s) => s.buyer_id === selectedBuyer.id) : []),
    [slots, selectedBuyer]
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Memeriksa akses..." />
      </div>
    );
  }

  if (denied || !user) {
    return (
      <div className="grid-tex flex min-h-screen items-center justify-center px-4 sm:px-6">
        <div className="card animate-rise relative w-full max-w-sm overflow-hidden p-8 text-center">
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgb(176 108 255 / 0.25), transparent 68%)' }} />
          <VellixMark size={40} />
          <p className="chrome-text mt-5 font-display text-5xl font-extrabold tracking-tight">404</p>
          <p className="mx-auto mt-2 max-w-[240px] text-[13.5px] leading-relaxed text-dim text-pretty">
            Halaman tidak ditemukan atau kamu tidak punya akses ke sini.
          </p>
          <a href="/" className="btn-ghost mt-6 w-full px-4 py-2.5 text-[13px]">
            Kembali ke beranda
          </a>
          {!user && (
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: { redirectTo: authRedirectUrl('/adm') },
                });
              }}
              className="mt-3 text-[11px] text-faint underline-offset-2 hover:underline"
            >
              masuk
            </button>
          )}
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'overview' as Section, label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'buyers' as Section, label: 'Buyer', icon: Users, badge: pending.length },
    { id: 'activity' as Section, label: 'Aktivitas', icon: Activity },
  ];

  const sectionMeta: Record<Section, { title: string; sub: string }> = {
    overview: { title: 'Ringkasan', sub: 'Kondisi panel VELLIXAO hari ini' },
    buyers: { title: 'Buyer', sub: 'Kelola akses, paket, dan masa aktif' },
    activity: { title: 'Aktivitas', sub: 'Semua langkah buyer dan admin' },
  };

  return (
    <div className="min-h-screen">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[266px] flex-col border-r border-line/80 bg-surface/60 p-5 backdrop-blur-xl lg:flex">
        <a href="/" className="flex items-center gap-2.5 px-1" aria-label="VELLIXAO — beranda">
          <VellixMark size={36} />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[17px] font-extrabold tracking-tight">VELLIXAO</span>
            <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-faint">Admin control</span>
          </span>
        </a>

        <nav className="mt-7 flex flex-col gap-1" aria-label="Navigasi admin">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className="flex items-center gap-3 rounded-[14px] px-3.5 py-3 text-[13.5px] font-medium transition-all"
                style={active
                  ? { background: 'linear-gradient(90deg, rgb(176 108 255 / 0.28), rgb(176 108 255 / 0.08))', color: 'rgb(var(--c-ink))', boxShadow: 'inset 0 0 0 1px rgb(176 108 255 / 0.4)' }
                  : { color: 'rgb(var(--c-dim))' }}
              >
                <Icon size={17} className={active ? 'text-accent' : ''} />
                {item.label}
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="ml-auto rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold" style={{ background: 'rgb(var(--c-accent))', color: '#161407' }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-[18px] border border-line/80 bg-[rgb(7_5_12/0.45)] p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand/35 bg-brand/15 font-display text-[12px] font-bold text-ink">
                {initialsOf({ display_name: user.email ?? 'A', email: user.email ?? '' } as AdminBuyerRow)}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.12em] text-faint">Masuk sebagai</p>
                <p className="truncate text-[12px]">{user.email}</p>
              </div>
            </div>
            <button type="button" onClick={signOut} className="btn-ghost mt-3 w-full px-3 py-2 text-[12px]">
              <LogOut size={13} /> Keluar
            </button>
          </div>
          <a href="/" className="flex items-center justify-between rounded-[14px] px-3 py-2 text-[12px] text-faint transition-colors hover:bg-white/5 hover:text-ink">
            Lihat halaman publik <ArrowRight size={13} />
          </a>
        </div>
      </aside>

      <div className="lg:pl-[266px]">
        {/* ---------- Topbar ---------- */}
        <header className="site-header sticky top-0 z-30" data-scrolled="true">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="lg:hidden"><VellixMark size={32} /></span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-[16px] font-bold tracking-tight sm:text-[18px]">{sectionMeta[section].title}</h1>
                <p className="truncate text-[11px] text-faint sm:text-[11.5px]">{sectionMeta[section].sub}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {pending.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setSection('buyers'); setFilter('pending'); }}
                  className="badge hidden sm:inline-flex"
                  style={{ background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.3)' }}
                  title="Lihat buyer yang menunggu"
                >
                  <Clock size={12} /> {pending.length} menunggu
                </button>
              )}
              <button type="button" onClick={refresh} className="btn-ghost h-10 w-10 !rounded-full" aria-label="Segarkan data" title="Segarkan data">
                <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
              </button>
              <button type="button" onClick={signOut} className="btn-ghost h-10 w-10 !rounded-full lg:hidden" aria-label="Keluar" title="Keluar">
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 sm:px-6 lg:pb-14">
          {/* ================= OVERVIEW ================= */}
          {section === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 xl:grid-cols-4">
                {[
                  { label: 'Total buyer', value: rows.length, sub: 'akun Google terdaftar', icon: Users, highlight: false },
                  { label: 'Menunggu', value: pending.length, sub: pending.length > 0 ? 'perlu ditinjau' : 'tidak ada antrean', icon: Clock, highlight: pending.length > 0 },
                  { label: 'Disetujui', value: approvedCount, sub: `${rejectedCount} ditolak`, icon: ShieldCheck, highlight: false },
                  { label: 'Room aktif', value: slots.length, sub: `${totalAlbums} album · ${totalTracks} lagu`, icon: Radio, highlight: false },
                ].map((k, i) => (
                  <div
                    key={k.label}
                    className="card card-hover rise relative overflow-hidden p-4 sm:p-5"
                    style={{ animationDelay: `${i * 50}ms`, ...(k.highlight ? { borderColor: 'rgb(212 255 79 / 0.35)' } : {}) }}
                  >
                    {k.highlight && <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full" style={{ background: 'radial-gradient(circle, rgb(212 255 79 / 0.18), transparent 68%)' }} />}
                    <div className="relative flex items-start justify-between gap-2">
                      <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">{k.label}</p>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] border border-brand/30 bg-brand/10">
                        <k.icon size={14} className="text-accent" />
                      </span>
                    </div>
                    <p className="chrome-text relative mt-3 font-display text-[2rem] font-extrabold leading-none tracking-tight sm:text-[2.4rem]">{k.value}</p>
                    <p className="relative mt-2 truncate text-[11.5px] text-faint">{k.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
                <div className="min-w-0 space-y-5">
                  {/* Pending queue */}
                  <section className="card p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
                        <Clock size={15} className="text-accent" /> Perlu ditinjau
                        {pending.length > 0 && (
                          <span className="badge" style={{ background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.3)' }}>{pending.length}</span>
                        )}
                      </h2>
                      <button
                        type="button"
                        onClick={() => { setSection('buyers'); setFilter('all'); }}
                        className="text-[12px] font-medium text-dim transition-colors hover:text-ink"
                      >
                        Semua buyer
                      </button>
                    </div>

                    {pending.length === 0 ? (
                      <div className="flex items-center gap-3 rounded-[16px] border border-dashed border-line/80 bg-[rgb(7_5_12/0.35)] px-4 py-5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand/10">
                          <CheckMark />
                        </span>
                        <p className="text-[12.5px] leading-relaxed text-dim">Tidak ada pendaftar yang menunggu. Antrean konfirmasi sedang bersih.</p>
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {pending.map((r) => (
                          <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-[rgb(7_5_12/0.4)] p-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-brand/35 bg-brand/15 font-display text-[12.5px] font-bold">
                              {initialsOf(r)}
                            </span>
                            <div className="min-w-0 flex-1 basis-[180px]">
                              <p className="truncate text-[13.5px] font-medium">{r.display_name || r.email}</p>
                              <p className="truncate font-mono text-[11px] text-faint">{r.email} · ID {r.imvu_id ?? '—'}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button type="button" onClick={() => approveBuyer(r)} disabled={busyId === r.id} className="btn-primary px-3 py-2 text-[12px]">
                                {busyId === r.id ? <Loader2 size={12} className="spin" /> : <ShieldCheck size={13} />} Setujui
                              </button>
                              <button type="button" onClick={() => setSelectedBuyerId(r.id)} className="btn-ghost px-3 py-2 text-[12px]">
                                Detail
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Slot room table */}
                  <section className="card p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
                        <Radio size={15} className="text-accent" /> Slot room terdaftar
                      </h2>
                      <span className="font-mono text-[11px] text-faint">{slots.length} room · {totalTracks} lagu</span>
                    </div>
                    {slots.length === 0 ? (
                      <p className="rounded-[16px] border border-dashed border-line/80 py-5 text-center text-[12.5px] text-faint">
                        Belum ada room yang didaftarkan buyer.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-[16px] border border-line/80">
                        <table className="w-full min-w-[720px] border-collapse text-left text-[12px]">
                          <thead>
                            <tr className="border-b border-line/80 bg-white/[0.03] text-[10.5px] uppercase tracking-[0.1em] text-faint">
                              <th scope="col" className="px-3.5 py-2.5 font-medium">Room</th>
                              <th scope="col" className="px-3.5 py-2.5 font-medium">Buyer</th>
                              <th scope="col" className="px-3.5 py-2.5 font-medium">ID IMVU</th>
                              <th scope="col" className="px-3.5 py-2.5 font-medium">Playlist</th>
                              <th scope="col" className="px-3.5 py-2.5 font-medium">Album aktif</th>
                              <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Lagu</th>
                            </tr>
                          </thead>
                          <tbody>
                            {slots.map((s) => (
                              <tr key={s.room_id} className="border-t border-line/60 first:border-t-0">
                                <td className="whitespace-nowrap px-3.5 py-3 font-medium">{s.label || 'room'}</td>
                                <td className="max-w-[180px] truncate px-3.5 py-3 font-mono text-[11px] text-dim">{buyerEmail(s.buyer_id)}</td>
                                <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11.5px] text-dim">{s.imvu_room_id}</td>
                                <td className="whitespace-nowrap px-3.5 py-3">
                                  <span className="badge" style={s.playlist_enabled
                                    ? { background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))' }
                                    : { background: 'rgb(255 255 255 / 0.04)', color: 'rgb(var(--c-faint))' }}>
                                    <span className={`lamp ${s.playlist_enabled ? 'lamp-pulse' : 'lamp-off'}`} /> {s.playlist_enabled ? 'ON' : 'OFF'}
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-3.5 py-3 text-dim">{s.active_playlist || '—'}</td>
                                <td className="whitespace-nowrap px-3.5 py-3 text-right font-mono text-[11.5px] text-dim tabular-nums">{s.track_count}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>

                {/* Activity preview */}
                <aside className="card min-w-0 p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
                      <Activity size={15} className="text-accent" /> Aktivitas terbaru
                    </h2>
                    {activity.length > 0 && (
                      <button type="button" onClick={() => setSection('activity')} className="text-[12px] font-medium text-dim transition-colors hover:text-ink">
                        Semua
                      </button>
                    )}
                  </div>
                  {activity.length === 0 ? (
                    <p className="text-[12.5px] text-faint">Belum ada aktivitas.</p>
                  ) : (
                    <ActivityList items={activity.slice(0, 7)} />
                  )}
                </aside>
              </div>
            </div>
          )}

          {/* ================= BUYERS ================= */}
          {section === 'buyers' && (
            <div>
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
                  {([
                    ['all', 'Semua'],
                    ['pending', 'Menunggu'],
                    ['approved', 'Disetujui'],
                    ['rejected', 'Ditolak'],
                  ] as const).map(([f, label]) => {
                    const active = filter === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFilter(f)}
                        aria-pressed={active}
                        className="flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-medium transition-all"
                        style={active
                          ? { background: 'linear-gradient(90deg, rgb(176 108 255 / 0.3), rgb(176 108 255 / 0.12))', borderColor: 'rgb(176 108 255 / 0.5)', color: 'rgb(var(--c-ink))' }
                          : { borderColor: 'rgb(var(--c-line))', color: 'rgb(var(--c-dim))' }}
                      >
                        {label}
                        <span className="rounded-full bg-black/25 px-1.5 py-0.5 font-mono text-[10px]" style={{ color: active ? 'rgb(var(--c-accent))' : 'rgb(var(--c-faint))' }}>
                          {counts[f]}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="input flex items-center gap-2 px-3.5 py-2.5 lg:w-72">
                  <Search size={15} className="shrink-0 text-faint" />
                  <input
                    className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-faint"
                    placeholder="Cari email, nama, atau ID IMVU"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Cari buyer"
                  />
                </div>
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={<Users size={20} />}
                  title="Tidak ada buyer yang cocok"
                  body={search ? 'Coba kata kunci lain, atau hapus filter pencarian.' : 'Belum ada buyer di kategori ini.'}
                  action={
                    (search || filter !== 'all') ? (
                      <button type="button" onClick={() => { setSearch(''); setFilter('all'); }} className="btn-ghost px-4 py-2.5 text-[12.5px]">
                        Reset filter
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filtered.map((r, i) => (
                    <div key={r.id} className="rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                      <AdminBuyerCard
                        row={r}
                        slots={slots.filter((s) => s.buyer_id === r.id)}
                        link={links[r.id]}
                        busy={busyId === r.id}
                        onApprove={approveBuyer}
                        onReject={(row) => { setRejectError(''); setRejectTarget(row); }}
                        onManage={(row) => setSelectedBuyerId(row.id)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= ACTIVITY ================= */}
          {section === 'activity' && (
            <section className="card p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold tracking-tight">
                  <Activity size={16} className="text-accent" /> Riwayat aktivitas
                </h2>
                <span className="font-mono text-[11px] text-faint">{activity.length} entri terbaru</span>
              </div>
              {activity.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-faint">Belum ada aktivitas.</p>
              ) : (
                <ActivityList items={activity} />
              )}
            </section>
          )}
        </main>
      </div>

      {/* ---------- Mobile bottom navigation ---------- */}
      <BottomNav
        className="lg:hidden"
        label="Navigasi admin"
        items={[
          { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
          { id: 'buyers', label: 'Buyer', icon: Users, badge: pending.length },
          { id: 'activity', label: 'Aktivitas', icon: Activity },
        ]}
        active={section}
        onChange={(id) => setSection(id as Section)}
      />

      {/* ---------- Sheets & dialogs ---------- */}
      <AdminBuyerSheet
        row={selectedBuyer}
        slots={selectedSlots}
        link={selectedBuyer ? links[selectedBuyer.id] : undefined}
        busy={Boolean(selectedBuyer && busyId === selectedBuyer.id)}
        onClose={() => setSelectedBuyerId(null)}
        onApprove={(row) => approveBuyer(row)}
        onReject={(row) => { setRejectError(''); setRejectTarget(row); }}
        onChangePanel={changePanel}
        onSavePlan={savePlan}
        onEditLink={(row) => { setLinkError(''); setLinkTarget(row); }}
        onDelete={(row) => setDeleteTarget(row)}
      />

      <PromptDialog
        open={Boolean(rejectTarget)}
        title="Tolak buyer ini?"
        description={<><b className="text-ink">{rejectTarget?.display_name || rejectTarget?.email}</b> tidak akan bisa masuk ke dashboard. Alasan boleh dikosongkan.</>}
        label="Alasan penolakan (opsional)"
        placeholder="contoh: ID IMVU tidak terdaftar"
        allowEmpty
        busy={rejectBusy}
        error={rejectError}
        submitLabel="Tolak buyer"
        onClose={() => { setRejectTarget(null); setRejectError(''); }}
        onSubmit={submitReject}
      />

      {/** link target uses current name as initial value */}
      <PromptDialog
        key={linkTarget?.id ?? 'none'}
        open={Boolean(linkTarget)}
        title="Ubah nama link radio"
        description={<>Ganti nama link untuk <b className="text-ink">{linkTarget?.email}</b>. Link lama akan ikut berubah.</>}
        label="Nama link radio"
        initialValue={linkTarget ? links[linkTarget.id]?.name ?? '' : ''}
        placeholder="nama-kamu"
        suffix=".vellixao.my.id"
        hint="3-30 karakter: huruf kecil, angka, atau tanda -."
        busy={linkBusy}
        error={linkError}
        submitLabel="Simpan nama"
        onClose={() => { setLinkTarget(null); setLinkError(''); }}
        onSubmit={submitLinkName}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus buyer secara permanen?"
        body={<>Buyer <b className="text-ink">{deleteTarget?.email}</b> beserta semua room, playlist, dan riwayatnya akan terhapus. Tindakan ini tidak bisa dibatalkan.</>}
        confirmLabel="Hapus permanen"
        destructive
        busy={deleteBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <Dialog open={Boolean(notice)} onClose={() => setNotice(null)} title="Ada yang perlu dicek">
        <div className="flex items-start gap-3">
          <Info size={17} className="mt-0.5 shrink-0 text-accent" />
          <p className="text-[13px] leading-relaxed text-dim text-pretty">{notice}</p>
        </div>
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={() => setNotice(null)} className="btn-primary px-4 py-2.5 text-[13px]">Mengerti</button>
        </div>
      </Dialog>
    </div>
  );
}

function CheckMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--c-accent))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ActivityList({ items }: { items: AdminActivityRow[] }) {
  return (
    <ol className="relative ml-1 border-l border-line pl-5">
      {items.map((a) => (
        <li key={a.id} className="relative pb-4 last:pb-0">
          <span
            className="absolute -left-[25px] top-1 h-2 w-2 rounded-full"
            style={{
              background: a.actor === 'admin' ? 'rgb(var(--c-accent))' : 'rgb(var(--c-brand))',
              boxShadow: a.actor === 'admin' ? '0 0 9px rgb(212 255 79 / 0.7)' : '0 0 9px rgb(176 108 255 / 0.7)',
            }}
            aria-hidden
          />
          <p className="text-[12.5px] leading-snug text-pretty">{a.message}</p>
          <p className="mt-0.5 truncate font-mono text-[10.5px] text-faint">
            {a.buyer_email ?? a.actor} • {timeAgo(a.created_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}
