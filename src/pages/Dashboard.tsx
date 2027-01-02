import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Plus, Trash2, Radio, ListMusic, LogOut, Copy, Check, Activity, X, Loader2,
  Link2, ChevronRight, Lock, RefreshCw, ListChecks,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import {
  supabase, MAX_ROOMS, buildStreamUrl, buildCustomLinkUrl, CUSTOM_NAME_RE, CUSTOM_NAME_RESERVED,
} from '@/lib/supabase';
import type { BotRoom, PlaylistTrack, ActivityEntry, CustomLink } from '@/lib/types';
import { BottomSheet, EmptyState, PullToRefresh, Spinner, VellixMark, timeAgo } from '@/components/ui';

export default function Dashboard() {
  const { buyer, user, signOut } = useAuth();
  const [rooms, setRooms] = useState<BotRoom[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [trackCounts, setTrackCounts] = useState<Record<string, number>>({});
  const [customLink, setCustomLink] = useState<CustomLink | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [tracks, setTracks] = useState<PlaylistTrack[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);

  const [showAddRoom, setShowAddRoom] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newRoomId, setNewRoomId] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  const [songInput, setSongInput] = useState('');
  const [songError, setSongError] = useState('');
  const [addingSong, setAddingSong] = useState(false);

  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [copied, setCopied] = useState<string | null>(null);

  const buyerPanel = buyer?.panel ?? 'panel1';

  const loadTracks = useCallback(async (roomId: string | null) => {
    if (!roomId) { setTracks([]); return; }
    setTracksLoading(true);
    const { data, error } = await supabase
      .from('playlist_tracks')
      .select('*')
      .eq('room_id', roomId)
      .order('position', { ascending: true });
    if (!error) setTracks((data as PlaylistTrack[]) ?? []);
    setTracksLoading(false);
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [roomsRes, activityRes, linkRes] = await Promise.all([
      supabase.from('bot_rooms').select('*').eq('buyer_id', user.id).order('created_at'),
      supabase.from('activity_log').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false }).limit(30),
      supabase.from('custom_links').select('*').eq('buyer_id', user.id).maybeSingle(),
    ]);
    if (!roomsRes.error) {
      const fetched = (roomsRes.data as BotRoom[]) ?? [];
      setRooms(fetched);
      // Perbaiki link stream lama yang formatnya masih salah / panelnya berubah.
      for (const room of fetched) {
        const fixed = buildStreamUrl(room.imvu_room_id, buyerPanel);
        if (room.stream_url !== fixed) {
          await supabase.from('bot_rooms').update({ stream_url: fixed }).eq('id', room.id);
        }
      }
      const ids = fetched.map((r) => r.id);
      if (ids.length > 0) {
        const { data: allTracks } = await supabase.from('playlist_tracks').select('room_id').in('room_id', ids);
        const counts: Record<string, number> = {};
        for (const t of (allTracks as { room_id: string }[]) ?? []) {
          counts[t.room_id] = (counts[t.room_id] ?? 0) + 1;
        }
        setTrackCounts(counts);
      } else {
        setTrackCounts({});
      }
    }
    if (!activityRes.error) setActivity((activityRes.data as ActivityEntry[]) ?? []);
    if (!linkRes.error) setCustomLink((linkRes.data as CustomLink) ?? null);
    setLoading(false);
  }, [user, buyerPanel]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') loadAll();
    }, 15000);
    return () => clearInterval(poll);
  }, [loadAll]);

  useEffect(() => {
    if (!activeRoom) { setTracks([]); return; }
    loadTracks(activeRoom);
  }, [activeRoom, loadTracks]);

  const refreshAll = useCallback(async () => {
    await loadAll();
    if (activeRoom) await loadTracks(activeRoom);
  }, [loadAll, loadTracks, activeRoom]);

  const activeRoomData = useMemo(() => rooms.find((r) => r.id === activeRoom) ?? null, [rooms, activeRoom]);
  const totalTracks = useMemo(() => Object.values(trackCounts).reduce((a, b) => a + b, 0), [trackCounts]);

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    const rawInput = newRoomId.trim();
    const urlMatch = rawInput.match(/\/rooms?\/(?:room-)?([0-9]+(?:-[0-9]+)?)/i);
    const roomId = urlMatch ? urlMatch[1] : rawInput;
    if (!roomId) return setAddError('ID room IMVU wajib diisi (contoh: 123456-1).');
    if (!/^[0-9]+(-[0-9]+)?$/.test(roomId)) return setAddError('Format ID room: angka, boleh dengan strip. Contoh: 123456-1');
    setAddError('');
    setAdding(true);

    const { error: err } = await supabase.from('bot_rooms').insert({
      buyer_id: user!.id,
      label: label || `room${rooms.length + 1}`,
      imvu_room_id: roomId,
      stream_url: buildStreamUrl(roomId, buyerPanel),
    });
    if (err) {
      setAdding(false);
      const maxRooms = buyer?.max_rooms ?? MAX_ROOMS;
      const msg = err.message || '';
      let reason = msg ? 'Gagal menambah room: ' + msg : 'Gagal menambah room. Coba lagi.';
      if (rooms.length >= maxRooms) {
        reason = `Batas room tercapai (maks ${maxRooms}).`;
      } else if (/row-level security/i.test(msg)) {
        reason = 'Ditolak database. Pastikan buyer sudah disetujui admin dan semua file SQL migrasi sudah dijalankan di Supabase.';
      } else if (/does not exist|could not find the table|schema cache/i.test(msg)) {
        reason = 'Tabel database belum lengkap. Jalankan semua file SQL migrasi di Supabase dulu.';
      }
      setAddError(reason);
      return;
    }
    await supabase.from('activity_log').insert({
      buyer_id: user!.id,
      actor: buyer?.imvu_id ?? 'buyer',
      message: `Room baru didaftarkan: ${label || `room${rooms.length + 1}`} (${roomId})`,
    });
    setNewLabel(''); setNewRoomId(''); setAddError(''); setShowAddRoom(false); setAdding(false);
    loadAll();
  };

  const removeRoom = async (room: BotRoom) => {
    const linked = customLink?.room_id === room.id;
    const text = linked
      ? `Hapus room "${room.label}"? Playlist dan nama link custom kamu juga ikut terhapus, dan nama itu tidak bisa dipakai lagi.`
      : `Hapus room "${room.label}"? Playlist-nya juga ikut terhapus.`;
    if (!window.confirm(text)) return;
    await supabase.from('bot_rooms').delete().eq('id', room.id);
    await supabase.from('activity_log').insert({
      buyer_id: user!.id,
      actor: buyer?.imvu_id ?? 'buyer',
      message: `Room dihapus: ${room.label} (${room.imvu_room_id})`,
    });
    if (activeRoom === room.id) setActiveRoom(null);
    loadAll();
  };

  const togglePlaylist = async (room: BotRoom) => {
    await supabase.from('bot_rooms').update({ playlist_enabled: !room.playlist_enabled }).eq('id', room.id);
    loadAll();
  };

  const addSong = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = songInput.trim();
    if (!input || !activeRoom) return;
    setSongError(''); setAddingSong(true);

    let title = input;
    let url = input;
    const ytMatch = input.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
    if (ytMatch) {
      title = `YouTube: ${ytMatch[1]}`;
    } else if (!/^https?:\/\//.test(input)) {
      title = input;
      url = `yt:${input}`;
    }

    const maxPos = tracks.length > 0 ? Math.max(...tracks.map((t) => t.position)) : -1;
    const { error: err } = await supabase.from('playlist_tracks').insert({
      room_id: activeRoom,
      title,
      youtube_url: url,
      added_by: buyer?.imvu_id ?? '',
      position: maxPos + 1,
    });
    setAddingSong(false);
    if (err) return setSongError('Gagal menambah lagu: ' + (err.message || 'Coba lagi.'));
    setSongInput('');
    await loadTracks(activeRoom);
    const room = rooms.find((r) => r.id === activeRoom);
    if (room) {
      await supabase.from('activity_log').insert({
        buyer_id: user!.id, room_id: room.id, actor: buyer?.imvu_id ?? 'buyer',
        message: `Lagu ditambahkan ke ${room.label}: ${title}`,
      });
      setActivity((prev) => [{ id: `tmp-${Date.now()}`, buyer_id: user!.id, room_id: room.id, actor: 'me', message: `Lagu ditambahkan ke ${room.label}: ${title}`, created_at: new Date().toISOString() }, ...prev]);
      setTrackCounts((prev) => ({ ...prev, [room.id]: (prev[room.id] ?? 0) + 1 }));
    }
  };

  const removeSong = async (track: PlaylistTrack) => {
    await supabase.from('playlist_tracks').delete().eq('id', track.id);
    setTracks((prev) => prev.filter((t) => t.id !== track.id));
    setTrackCounts((prev) => (activeRoom ? { ...prev, [activeRoom]: Math.max(0, (prev[activeRoom] ?? 1) - 1) } : prev));
  };

  const createName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const name = nameInput.trim().toLowerCase();
    if (!CUSTOM_NAME_RE.test(name) || CUSTOM_NAME_RESERVED.includes(name)) {
      return setNameError('Nama 3-30 karakter: huruf kecil, angka, atau tanda -. Contoh: haise');
    }
    setNameError('');
    setSavingName(true);
    const { error: err } = await supabase.from('custom_links').insert({
      buyer_id: user!.id,
      room_id: activeRoom,
      name,
      panel: buyerPanel,
    });
    setSavingName(false);
    if (err) {
      if (/duplicate key|unique/i.test(err.message)) setNameError('Nama itu sudah dipakai. Coba nama lain.');
      else if (/row-level security|permission/i.test(err.message)) setNameError('Database menolak. Pastikan file SQL migrasi custom_links sudah dijalankan di Supabase.');
      else setNameError('Gagal menyimpan nama: ' + (err.message || 'Coba lagi.'));
      return;
    }
    setNameInput('');
    const room = rooms.find((r) => r.id === activeRoom);
    await supabase.from('activity_log').insert({
      buyer_id: user!.id, room_id: activeRoom, actor: buyer?.imvu_id ?? 'buyer',
      message: `Link custom dibuat: ${name}.vellixao.my.id untuk ${room?.label ?? 'room'}.`,
    });
    loadAll();
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      window.prompt('Salin link ini:', text);
    }
  };

  if (!buyer) return <Spinner label="Memuat dashboard..." />;
  if (loading) return <Spinner label="Memuat room kamu..." />;

  const maxRooms = buyer.max_rooms;
  const atLimit = rooms.length >= maxRooms;
  const customRoom = customLink ? rooms.find((r) => r.id === customLink.room_id) ?? null : null;
  const customUrl = customLink ? buildCustomLinkUrl(customLink.name, customRoom?.imvu_room_id) : '';

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* sticky header */}
      <header className="sticky top-0 z-40 header-blur" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <VellixMark size={28} />
            <span className="font-display font-bold tracking-wide text-[15px] sm:text-base">VELLIX</span>
            <span className="badge hidden sm:inline-flex" style={{ background: 'rgba(45,212,167,0.1)', color: '#2dd4a7' }}>
              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: '#2dd4a7' }} /> {buyer.plan_label}
            </span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12.5px] hidden md:block font-mono-ui truncate" style={{ color: 'var(--ink-dim)' }}>{buyer.imvu_id}</span>
            <button
              onClick={signOut}
              className="btn-ghost px-2.5 h-9 inline-flex items-center gap-1.5 text-[12.5px]"
              aria-label="Keluar"
            >
              <LogOut size={14} /> <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <PullToRefresh onRefresh={refreshAll}>
        <main className="max-w-5xl mx-auto px-4 sm:px-5 pt-4 sm:pt-7 pb-28">
          {/* greeting */}
          <section className="card grid-tex p-4 sm:p-5 mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] truncate" style={{ color: 'var(--ink-faint)' }}>
                Halo, {buyer.display_name || buyer.imvu_id}
              </p>
              <h1 className="font-display font-semibold text-[16px] sm:text-lg mt-0.5 leading-snug">
                {rooms.length === 0
                  ? 'Daftarkan room pertamamu.'
                  : `Bot jaga ${rooms.length} dari ${maxRooms} room kamu.`}
              </h1>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 badge shrink-0" style={{ background: 'rgba(45,212,167,0.1)', color: '#2dd4a7' }}>
              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: '#2dd4a7' }} /> Panel {buyerPanel === 'panel2' ? '2' : '1'}
            </div>
          </section>

          {/* stats */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-6">
            {[
              { label: 'Room aktif', value: `${rooms.length}/${maxRooms}`, icon: Radio },
              { label: 'Lagu playlist', value: String(totalTracks), icon: ListChecks },
              { label: 'Link custom', value: customLink ? customLink.name : '—', icon: Link2 },
              { label: 'ID IMVU', value: buyer.imvu_id ?? '—', icon: Activity },
            ].map((s) => (
              <div key={s.label} className="card p-3.5 sm:p-4 flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wide mb-1" style={{ color: 'var(--ink-faint)' }}>{s.label}</p>
                  <p className="font-display font-semibold text-[15px] sm:text-base truncate font-mono-ui">{s.value}</p>
                </div>
                <s.icon size={15} color="#2dd4a7" className="shrink-0 mt-0.5 opacity-80" />
              </div>
            ))}
          </section>

          {/* rooms */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-[15px] sm:text-base flex items-center gap-2">
                <Radio size={17} color="#2dd4a7" /> Room kamu
              </h2>
              <button
                onClick={() => { setAddError(''); setShowAddRoom(true); }}
                disabled={atLimit}
                className="btn-ghost px-3 py-1.5 text-[12.5px] hidden sm:inline-flex items-center gap-1.5"
              >
                <Plus size={14} /> Tambah room
              </button>
            </div>

            {rooms.length === 0 ? (
              <EmptyState
                icon={<Radio size={20} />}
                title="Belum ada room"
                body="Daftarkan room IMVU pertamamu. Bot akan stay di sana dan memutar playlist yang kamu atur di sini."
                action={
                  <button onClick={() => { setAddError(''); setShowAddRoom(true); }} className="btn-primary px-5 py-2.5 text-sm flex items-center gap-1.5">
                    <Plus size={15} /> Tambah room pertama
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => { setSongError(''); setNameError(''); setActiveRoom(room.id); }}
                    className="card card-hover p-4 text-left w-full flex items-center gap-3"
                  >
                    <span
                      className="inline-flex items-center justify-center w-10 h-10 rounded-xl shrink-0"
                      style={{ background: room.playlist_enabled ? 'rgba(45,212,167,0.12)' : 'var(--bg-hover)' }}
                    >
                      <Radio size={17} color={room.playlist_enabled ? '#2dd4a7' : 'var(--ink-faint)'} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-display font-semibold text-[14.5px] truncate">{room.label}</span>
                        <span className="badge shrink-0" style={{ background: 'var(--bg)', color: room.playlist_enabled ? '#2dd4a7' : 'var(--ink-faint)', border: '1px solid var(--line)' }}>
                          {room.playlist_enabled ? 'ON' : 'OFF'}
                        </span>
                      </span>
                      <span className="block text-[12px] font-mono-ui truncate mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                        {room.imvu_room_id} • {trackCounts[room.id] ?? 0} lagu
                      </span>
                    </span>
                    <ChevronRight size={17} style={{ color: 'var(--ink-faint)' }} className="shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* activity */}
          <section className="mt-8">
            <h2 className="font-display font-semibold text-[15px] sm:text-base flex items-center gap-2 mb-3">
              <Activity size={17} color="#2dd4a7" /> Aktivitas terakhir
            </h2>
            {activity.length === 0 ? (
              <p className="text-[13px] card p-5" style={{ color: 'var(--ink-faint)' }}>Belum ada aktivitas tercatat.</p>
            ) : (
              <ul className="card p-4 sm:p-5 space-y-0">
                {activity.map((a, i) => (
                  <li key={a.id} className="relative pl-6 pb-4 last:pb-0" style={{ borderLeft: i < activity.length - 1 ? '1px solid var(--line)' : 'none', marginLeft: 6 }}>
                    <span className="absolute w-2 h-2 rounded-full" style={{ background: a.actor === 'admin' ? '#e0a83a' : '#2dd4a7', left: -4.5, top: 5 }} />
                    <p className="text-[13px] leading-snug">{a.message}</p>
                    <p className="text-[11.5px] mt-0.5 font-mono-ui" style={{ color: 'var(--ink-faint)' }}>
                      {a.actor} • {timeAgo(a.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      </PullToRefresh>

      {/* floating action button */}
      {!atLimit && (
        <button
          type="button"
          className="fab"
          onClick={() => { setAddError(''); setShowAddRoom(true); }}
          aria-label="Tambah room"
          title={atLimit ? `Batas ${maxRooms} room tercapai` : 'Tambah room'}
        >
          <Plus size={24} strokeWidth={2.4} />
        </button>
      )}

      {/* bottom sheet: tambah room */}
      <BottomSheet open={showAddRoom} onClose={() => setShowAddRoom(false)} title="Tambah room">
        <form onSubmit={addRoom} className="space-y-3">
          <div>
            <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>Nama panggilan (opsional)</label>
            <input
              className="input w-full px-3.5 py-2.5 text-sm"
              placeholder="room1"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>ID room IMVU atau link room</label>
            <input
              className="input w-full px-3.5 py-2.5 text-sm font-mono-ui"
              placeholder="123456-1"
              value={newRoomId}
              onChange={(e) => setNewRoomId(e.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
            />
          </div>
          {addError && (
            <p className="text-[13px] px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{addError}</p>
          )}
          <button type="submit" disabled={adding} className="btn-primary w-full px-5 py-2.5 text-sm flex items-center justify-center gap-2">
            {adding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            {adding ? 'Menyimpan...' : 'Daftarkan room'}
          </button>
          <p className="text-[12px] text-center" style={{ color: 'var(--ink-faint)' }}>
            Sisa slot: {Math.max(0, maxRooms - rooms.length)} dari {maxRooms} room.
          </p>
        </form>
      </BottomSheet>

      {/* bottom sheet: detail room */}
      <BottomSheet open={Boolean(activeRoomData)} onClose={() => setActiveRoom(null)} title={activeRoomData ? activeRoomData.label : 'Room'}>
        {activeRoomData && (
          <div className="space-y-5">
            {/* stream link */}
            <div className="rounded-xl p-3.5" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--ink-faint)' }}>Link stream room</span>
                <button
                  onClick={() => copyText(buildStreamUrl(activeRoomData.imvu_room_id, buyerPanel), activeRoomData.id)}
                  className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5"
                >
                  {copied === activeRoomData.id ? <Check size={13} color="#2dd4a7" /> : <Copy size={13} />}
                  {copied === activeRoomData.id ? 'Tersalin' : 'Salin'}
                </button>
              </div>
              <p className="text-[12px] font-mono-ui break-all leading-relaxed" style={{ color: 'var(--ink-dim)' }}>
                {buildStreamUrl(activeRoomData.imvu_room_id, buyerPanel)}
              </p>
            </div>

            {/* playlist switch */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13.5px] font-medium">Playlist otomatis</p>
                <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Putar playlist saat tidak ada request.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activeRoomData.playlist_enabled}
                aria-label="Playlist otomatis"
                className="switch"
                data-on={activeRoomData.playlist_enabled}
                onClick={() => togglePlaylist(activeRoomData)}
              />
            </div>

            {/* custom name */}
            <div className="rounded-xl p-3.5" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Link2 size={14} color="#2dd4a7" />
                <span className="text-[13px] font-medium">Nama link custom</span>
                <span className="text-[11px] ml-auto" style={{ color: 'var(--ink-faint)' }}>sekali buat, terkunci</span>
              </div>
              {buyerPanel === 'panel2' ? (
                <p className="text-[12.5px]" style={{ color: 'var(--ink-faint)' }}>
                  Nama link custom hanya tersedia untuk Panel 1.
                </p>
              ) : customLink ? (
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] font-mono-ui break-all flex-1 leading-relaxed" style={{ color: '#2dd4a7' }}>
                      {customUrl}
                    </p>
                    <button
                      onClick={() => copyText(customUrl, 'custom')}
                      className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5 shrink-0"
                    >
                      {copied === 'custom' ? <Check size={13} color="#2dd4a7" /> : <Copy size={13} />}
                      {copied === 'custom' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                  <p className="mt-2 text-[12px] flex items-center gap-1.5" style={{ color: 'var(--ink-faint)' }}>
                    <Lock size={12} /> Nama "{customLink.name}" tidak bisa diganti lagi.
                    {customRoom && customRoom.id !== activeRoomData.id ? ` Link ini untuk room ${customRoom.label}.` : ''}
                  </p>
                </div>
              ) : (
                <form onSubmit={createName} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 flex items-center input px-3 py-2 min-w-0">
                      <input
                        className="bg-transparent outline-none text-[13px] font-mono-ui min-w-0 flex-1"
                        placeholder="nama-kamu"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value.toLowerCase())}
                        autoCapitalize="off"
                        autoCorrect="off"
                      />
                      <span className="text-[11.5px] font-mono-ui shrink-0 ml-1" style={{ color: 'var(--ink-faint)' }}>.vellixao.my.id</span>
                    </div>
                    <button type="submit" disabled={savingName || !nameInput.trim()} className="btn-primary px-3.5 py-2 text-[12.5px] shrink-0 inline-flex items-center gap-1.5">
                      {savingName ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Buat
                    </button>
                  </div>
                  {nameError && (
                    <p className="text-[12.5px] px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{nameError}</p>
                  )}
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>
                    Link langsung aktif: https://nama.vellixao.my.id/{activeRoomData.imvu_room_id}.mp3. Nama tidak bisa diubah setelah dibuat.
                  </p>
                </form>
              )}
            </div>

            {/* playlist */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-display font-semibold text-[14px] flex items-center gap-2">
                  <ListMusic size={15} color="#2dd4a7" /> Playlist
                </h3>
                <span className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>{tracks.length} lagu</span>
              </div>
              <form onSubmit={addSong} className="flex gap-2 mb-3">
                <input
                  className="input flex-1 min-w-0 px-3.5 py-2.5 text-sm"
                  placeholder="Judul lagu atau link YouTube"
                  value={songInput}
                  onChange={(e) => setSongInput(e.target.value)}
                />
                <button type="submit" disabled={addingSong || !songInput.trim()} className="btn-primary px-3.5 py-2.5 text-[13px] flex items-center gap-1.5 shrink-0">
                  {addingSong ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Tambah
                </button>
              </form>
              {songError && (
                <p className="text-[12.5px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{songError}</p>
              )}
              {tracksLoading ? (
                <Spinner label="Memuat lagu..." />
              ) : tracks.length === 0 ? (
                <p className="text-[13px] py-5 text-center rounded-xl" style={{ color: 'var(--ink-faint)', background: 'var(--bg)' }}>
                  Playlist kosong. Bot memutar lagu dari sini kalau tidak ada yang request.
                </p>
              ) : (
                <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                  {tracks.map((t, i) => (
                    <li key={t.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: 'var(--bg)' }}>
                      <span className="font-mono-ui text-[12px] w-5 text-right shrink-0" style={{ color: 'var(--ink-faint)' }}>{i + 1}</span>
                      <span className="text-[13px] flex-1 truncate">{t.title}</span>
                      <button
                        onClick={() => removeSong(t)}
                        className="p-1.5 rounded shrink-0"
                        style={{ color: 'var(--ink-faint)' }}
                        title="Hapus dari playlist"
                        aria-label={`Hapus ${t.title}`}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {!activeRoomData.playlist_enabled && (
                <p className="mt-2.5 text-[12px]" style={{ color: 'var(--ink-faint)' }}>
                  Playlist sedang OFF. Nyalakan sakelar di atas agar lagu di sini diputar bot.
                </p>
              )}
            </div>

            <button
              onClick={() => removeRoom(activeRoomData)}
              className="btn-ghost w-full px-4 py-2.5 text-[13px] flex items-center justify-center gap-2"
              style={{ color: '#e05a5a' }}
            >
              <Trash2 size={14} /> Hapus room
            </button>
            <button
              onClick={refreshAll}
              className="btn-ghost w-full px-4 py-2.5 text-[13px] flex items-center justify-center gap-2"
              style={{ color: 'var(--ink-dim)' }}
            >
              <RefreshCw size={14} /> Segarkan data
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
