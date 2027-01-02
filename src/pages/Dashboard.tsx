import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Radio, ListMusic, LogOut, Copy, Check, Activity, X, Loader2, Music2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase, MAX_ROOMS, buildStreamUrl } from '@/lib/supabase';
import type { BotRoom, PlaylistTrack, ActivityEntry } from '@/lib/types';
import { EmptyState, Spinner, VellixMark, timeAgo } from '@/components/ui';

export default function Dashboard() {
  const { buyer, user, signOut } = useAuth();
  const [rooms, setRooms] = useState<BotRoom[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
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
  const [copied, setCopied] = useState<string | null>(null);

  const buyerPanel = buyer?.panel ?? 'panel1';

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [roomsRes, activityRes] = await Promise.all([
      supabase.from('bot_rooms').select('*').eq('buyer_id', user.id).order('created_at'),
      supabase.from('activity_log').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false }).limit(30),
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
    }
    if (!activityRes.error) setActivity((activityRes.data as ActivityEntry[]) ?? []);
    setLoading(false);
  }, [user, buyerPanel]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    const poll = setInterval(loadAll, 15000);
    return () => clearInterval(poll);
  }, [loadAll]);

  useEffect(() => {
    if (!activeRoom) { setTracks([]); return; }
    setTracksLoading(true);
    supabase
      .from('playlist_tracks')
      .select('*')
      .eq('room_id', activeRoom)
      .order('position', { ascending: true })
      .then(({ data, error }) => {
        if (!error) setTracks((data as PlaylistTrack[]) ?? []);
        setTracksLoading(false);
      });
  }, [activeRoom]);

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
    setNewLabel(''); setNewRoomId(''); setShowAddRoom(false); setAdding(false);
    loadAll();
  };

  const removeRoom = async (room: BotRoom) => {
    if (!window.confirm(`Hapus room "${room.label}"? Playlist-nya juga ikut terhapus.`)) return;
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
    if (err) return setSongError('Gagal menambah lagu. Coba lagi.');
    setSongInput('');
    const { data } = await supabase.from('playlist_tracks').select('*').eq('room_id', activeRoom).order('position');
    if (!data) return;
    setTracks(data as PlaylistTrack[]);
    const room = rooms.find((r) => r.id === activeRoom);
    if (room) {
      await supabase.from('activity_log').insert({
        buyer_id: user!.id, room_id: room.id, actor: buyer?.imvu_id ?? 'buyer',
        message: `Lagu ditambahkan ke ${room.label}: ${title}`,
      });
      setActivity((prev) => [{ id: `tmp-${Date.now()}`, buyer_id: user!.id, room_id: room.id, actor: 'me', message: `Lagu ditambahkan ke ${room.label}: ${title}`, created_at: new Date().toISOString() }, ...prev]);
    }
  };

  const removeSong = async (track: PlaylistTrack) => {
    await supabase.from('playlist_tracks').delete().eq('id', track.id);
    setTracks((prev) => prev.filter((t) => t.id !== track.id));
  };

  const copyStream = async (room: BotRoom) => {
    await navigator.clipboard.writeText(buildStreamUrl(room.imvu_room_id, buyerPanel));
    setCopied(room.id);
    setTimeout(() => setCopied(null), 1500);
  };

  if (!buyer) return <Spinner label="Memuat dashboard..." />;
  if (loading) return <Spinner label="Memuat room kamu..." />;

  const activeRoomData = rooms.find((r) => r.id === activeRoom) ?? null;

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* header */}
      <header className="sticky top-0 z-40" style={{ background: 'rgba(11,14,19,0.9)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <VellixMark />
            <span className="font-display font-bold tracking-wide">VELLIX</span>
            <span className="badge ml-2 hidden md:inline-flex" style={{ background: 'rgba(45,212,167,0.1)', color: '#2dd4a7' }}>
              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: '#2dd4a7' }} /> {buyer.plan_label}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="text-[13px] hidden md:block font-mono-ui" style={{ color: 'var(--ink-dim)' }}>{buyer.imvu_id}</span>
            <button onClick={signOut} className="btn-ghost px-3 py-1.5 text-[12.5px] flex items-center gap-1.5">
              <LogOut size={13} /> <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-5 py-6 sm:py-8">
        {/* welcome strip */}
        <div className="card grid-tex p-4 sm:p-5 mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Halo, {buyer.display_name || buyer.imvu_id}</p>
            <p className="font-display font-semibold text-[15px] sm:text-base mt-0.5">Bot siap stay di {buyer.max_rooms} room kamu.</p>
          </div>
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl shrink-0" style={{ background: 'rgba(45,212,167,0.12)' }}>
            <Music2 size={20} color="#2dd4a7" />
          </span>
        </div>

        {/* stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 mb-7 sm:mb-8">
          {[
            { label: 'Room aktif', value: `${rooms.length} / ${buyer.max_rooms}` },
            { label: 'Total lagu playlist', value: tracks.length ? String(tracks.length) : '—' },
            { label: 'Status bot', value: 'Standby' },
            { label: 'ID IMVU', value: buyer.imvu_id ?? '' },
          ].map((s) => (
            <div key={s.label} className="card p-4">
              <p className="text-[11.5px] uppercase tracking-wide mb-1" style={{ color: 'var(--ink-faint)' }}>{s.label}</p>
              <p className="font-display font-semibold text-lg truncate">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* rooms */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4 gap-2">
              <h2 className="font-display font-semibold text-base sm:text-lg flex items-center gap-2">
                <Radio size={18} color="#2dd4a7" /> Room kamu
              </h2>
              <button
                onClick={() => setShowAddRoom(true)}
                disabled={rooms.length >= buyer.max_rooms}
                className="btn-primary px-3.5 py-2 text-[13px] flex items-center gap-1.5"
              >
                <Plus size={15} /> Tambah room
              </button>
            </div>

            {showAddRoom && (
              <form onSubmit={addRoom} className="card p-5 mb-4 rise">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-semibold text-sm">Room baru</h3>
                  <button type="button" onClick={() => setShowAddRoom(false)} style={{ color: 'var(--ink-faint)' }}><X size={16} /></button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>Nama panggilan (opsional)</label>
                    <input className="input w-full px-3 py-2 text-sm" placeholder="room1" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>ID room IMVU</label>
                    <input className="input w-full px-3 py-2 text-sm font-mono-ui" placeholder="123456-1" value={newRoomId} onChange={(e) => setNewRoomId(e.target.value)} />
                  </div>
                </div>
                {addError && <p className="text-[13px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{addError}</p>}
                <button type="submit" disabled={adding} className="btn-primary w-full sm:w-auto px-5 py-2 text-sm flex items-center justify-center gap-2">
                  {adding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  {adding ? 'Menyimpan...' : 'Daftarkan room'}
                </button>
              </form>
            )}

            {rooms.length === 0 && !showAddRoom ? (
              <EmptyState
                icon={<Radio size={20} />}
                title="Belum ada room"
                body="Daftarkan room IMVU pertamamu. Bot akan stay di sana dan memutar playlist yang kamu atur di sini."
                action={
                  <button onClick={() => setShowAddRoom(true)} className="btn-primary px-5 py-2 text-sm flex items-center gap-1.5">
                    <Plus size={15} /> Tambah room pertama
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {rooms.map((room) => (
                  <div
                    key={room.id}
                    className="card card-hover p-4 cursor-pointer"
                    style={activeRoom === room.id ? { borderColor: 'var(--accent-dim)' } : undefined}
                    onClick={() => setActiveRoom(activeRoom === room.id ? null : room.id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-display font-semibold text-[15px]">{room.label}</span>
                          <span className="badge" style={{ background: 'var(--bg)', color: 'var(--ink-faint)', border: '1px solid var(--line)' }}>
                            <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: room.playlist_enabled ? '#2dd4a7' : 'var(--ink-faint)' }} />
                            {room.playlist_enabled ? 'playlist ON' : 'playlist OFF'}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-mono-ui truncate" style={{ color: 'var(--ink-faint)' }}>ID room: {room.imvu_room_id}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 sm:flex-wrap sm:justify-end" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => copyStream(room)}
                          title="Salin link stream"
                          className="btn-ghost px-2.5 py-1.5 text-[12px] flex items-center gap-1 min-h-[32px]"
                        >
                          {copied === room.id ? <Check size={13} color="#2dd4a7" /> : <Copy size={13} />}
                          <span className="hidden min-[420px]:inline">{copied === room.id ? 'Tersalin' : 'Stream'}</span>
                          <span className="min-[420px]:hidden">Link</span>
                        </button>
                        <button onClick={() => togglePlaylist(room)} className="btn-ghost px-2.5 py-1.5 text-[12px] min-h-[32px]">
                          {room.playlist_enabled ? 'Matikan' : 'Nyalakan'}
                        </button>
                        <button onClick={() => removeRoom(room)} title="Hapus room" className="btn-ghost px-2.5 py-1.5 min-h-[32px]" style={{ color: '#e05a5a' }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* playlist editor */}
            {activeRoomData && (
              <div className="card p-5 mt-6 rise">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-semibold text-sm flex items-center gap-2">
                    <ListMusic size={16} color="#2dd4a7" /> Playlist — {activeRoomData.label}
                  </h3>
                  <span className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>{tracks.length} lagu</span>
                </div>

                <form onSubmit={addSong} className="flex gap-2 mb-4">
                  <input
                    className="input flex-1 px-3.5 py-2 text-sm"
                    placeholder="Judul lagu atau link YouTube"
                    value={songInput}
                    onChange={(e) => setSongInput(e.target.value)}
                  />
                  <button type="submit" disabled={addingSong || !songInput.trim()} className="btn-primary px-4 py-2 text-sm flex items-center gap-1.5">
                    {addingSong ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Tambah
                  </button>
                </form>
                {songError && <p className="text-[13px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{songError}</p>}

                {tracksLoading ? (
                  <Spinner label="Memuat lagu..." />
                ) : tracks.length === 0 ? (
                  <p className="text-[13px] py-6 text-center" style={{ color: 'var(--ink-faint)' }}>
                    Playlist kosong. Tambah judul lagu — bot akan memutarnya kalau tidak ada yang request.
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                    {tracks.map((t, i) => (
                      <li key={t.id} className="flex items-center gap-3 px-3 py-2 rounded-lg group" style={{ background: 'var(--bg)' }}>
                        <span className="font-mono-ui text-[12px] w-6 text-right" style={{ color: 'var(--ink-faint)' }}>{i + 1}</span>
                        <span className="text-[13.5px] flex-1 truncate">{t.title}</span>
                        <button
                          onClick={() => removeSong(t)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded"
                          style={{ color: 'var(--ink-faint)' }}
                          title="Hapus dari playlist"
                        >
                          <X size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* activity */}
          <aside>
            <h2 className="font-display font-semibold text-lg flex items-center gap-2 mb-4">
              <Activity size={18} color="#2dd4a7" /> Aktivitas
            </h2>
            {activity.length === 0 ? (
              <p className="text-[13px]" style={{ color: 'var(--ink-faint)' }}>Belum ada aktivitas tercatat.</p>
            ) : (
              <ul className="space-y-0">
                {activity.map((a, i) => (
                  <li key={a.id} className="relative pl-6 pb-5" style={{ borderLeft: i < activity.length - 1 ? '1px solid var(--line)' : 'none', marginLeft: 6 }}>
                    <span
                      className="absolute w-2 h-2 rounded-full pulse-dot"
                      style={{ background: a.actor === 'admin' ? '#e0a83a' : '#2dd4a7', left: -4.5, top: 5 }}
                    />
                    <p className="text-[13px] leading-snug">{a.message}</p>
                    <p className="text-[11.5px] mt-1 font-mono-ui" style={{ color: 'var(--ink-faint)' }}>
                      {a.actor} • {timeAgo(a.created_at)}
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
