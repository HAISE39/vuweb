import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Plus, Trash2, Radio, ListMusic, LogOut, Copy, Check, Activity, Loader2,
  Link2, ChevronRight, ChevronLeft, Lock, RefreshCw, ListChecks, Play, ArrowLeft, ShieldCheck, Disc3, Search, Music2, Bell, Clock,
  GripVertical, Instagram,
} from 'lucide-react';
import { getImvuRoomMedia, getImvuUserMedia, type ImvuRoomMedia, type ImvuUserMedia } from '@/lib/imvuMedia';
import {
  searchYouTube, fetchYouTubePreview, youtubeIdFromText, formatDuration, formatViews, type YtVideo,
} from '@/lib/youtubeSearch';
import { useAuth } from '@/lib/auth';
import {
  supabase, MAX_ROOMS, buildStreamUrl, buildCustomLinkUrl, CUSTOM_NAME_RE, CUSTOM_NAME_RESERVED, ADMIN_EMAIL,
} from '@/lib/supabase';
import type { Buyer, BotRoom, Playlist, PlaylistTrack, ActivityEntry, CustomLink } from '@/lib/types';
import { BottomSheet, EmptyState, PullToRefresh, Spinner, VellixMark, timeAgo } from '@/components/ui';

const INSTAGRAM_URL = 'https://www.instagram.com/vellix_cc';

/** Baris lagu di album: geser ikon titik untuk pindah urutan, geser ke kiri untuk hapus. */
function TrackItem({
  track, index, dragging, onGripDown, onGripMove, onGripUp, onDelete,
}: {
  track: PlaylistTrack;
  index: number;
  dragging: boolean;
  onGripDown: (e: React.PointerEvent<HTMLButtonElement>, index: number) => void;
  onGripMove: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onGripUp: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onDelete: (track: PlaylistTrack) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(true);
  const lastOffset = useRef(0);
  const gesture = useRef({ x: 0, y: 0, base: 0, dir: null as 'h' | 'v' | null, id: -1 });
  const OPEN = 84;

  const moveTo = (value: number) => {
    lastOffset.current = value;
    setOffset(value);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    gesture.current = { x: e.clientX, y: e.clientY, base: lastOffset.current, dir: null, id: e.pointerId };
    setAnimate(false);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.dir) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    }
    if (g.dir !== 'h') return;
    moveTo(Math.max(-OPEN, Math.min(0, g.base + dx)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (g.id !== e.pointerId) return;
    const dir = g.dir;
    g.id = -1;
    g.dir = null;
    setAnimate(true);
    if (dir === 'h') moveTo(lastOffset.current < -OPEN / 2 ? -OPEN : 0);
    else moveTo(0);
  };

  return (
    <li
      className="relative rounded-lg overflow-hidden"
      style={{ background: 'var(--danger)', opacity: dragging ? 0.6 : 1, boxShadow: dragging ? '0 0 0 1px rgba(59,156,255,0.5)' : undefined }}
    >
      <button
        type="button"
        onClick={() => { setAnimate(true); moveTo(0); onDelete(track); }}
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-0.5 text-white"
        style={{ width: OPEN }}
        aria-label={`Hapus ${track.title}`}
        title="Hapus dari album"
      >
        <Trash2 size={16} />
        <span className="text-[10px] font-medium">Hapus</span>
      </button>
      <div
        className="relative flex items-center gap-2 px-2.5 py-2"
        style={{
          background: 'var(--bg)',
          transform: `translateX(${offset}px)`,
          transition: animate ? 'transform 180ms ease' : 'none',
          touchAction: 'pan-y',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <button
          type="button"
          className="p-1 -ml-1 rounded touch-none shrink-0 cursor-grab active:cursor-grabbing"
          style={{ color: 'var(--ink-faint)', touchAction: 'none' }}
          aria-label={`Geser untuk memindah urutan ${track.title}`}
          title="Geser untuk ubah urutan"
          onPointerDown={(e) => onGripDown(e, index)}
          onPointerMove={onGripMove}
          onPointerUp={onGripUp}
          onPointerCancel={onGripUp}
        >
          <GripVertical size={15} />
        </button>
        <span className="font-mono-ui text-[12px] w-5 text-right shrink-0" style={{ color: 'var(--ink-faint)' }}>{index + 1}</span>
        <span className="text-[13px] flex-1 truncate">{track.title}</span>
      </div>
    </li>
  );
}

function formatExpiry(iso: string | null | undefined) {
  if (!iso) return { expired: false, remaining: 'Tanpa batas waktu', dateText: '' };
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return { expired: false, remaining: 'Tanpa batas waktu', dateText: '' };
  const dateText = new Date(end).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const diff = end - Date.now();
  if (diff <= 0) return { expired: true, remaining: 'Sudah expired', dateText };
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  let remaining: string;
  if (days > 0) remaining = `Sisa ${days} hari ${hours} jam`;
  else if (hours > 0) remaining = `Sisa ${hours} jam ${minutes} menit`;
  else remaining = `Sisa ${Math.max(1, minutes)} menit`;
  return { expired: false, remaining, dateText };
}

export default function Dashboard() {
  const { buyer, user, signOut } = useAuth();

  // Admin bisa membuka panel buyer lewat /app?buyer=<id> (dari halaman /adm).
  const adminViewId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const id = new URLSearchParams(window.location.search).get('buyer');
    if (!id) return null;
    return user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() ? id : null;
  }, [user]);
  const isAdminView = Boolean(adminViewId);
  const [viewBuyer, setViewBuyer] = useState<Buyer | null>(null);

  const [rooms, setRooms] = useState<BotRoom[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [trackCounts, setTrackCounts] = useState<Record<string, number>>({});
  const [customLink, setCustomLink] = useState<CustomLink | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [tracks, setTracks] = useState<PlaylistTrack[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const trackListRef = useRef<HTMLUListElement>(null);
  const trackDragRef = useRef<{ from: number; current: number; rects: { top: number; bottom: number }[] } | null>(null);
  const trackOrderRef = useRef<string[]>([]);
  const [roomCarousel, setRoomCarousel] = useState(0);
  const carouselSwipe = useRef({ x: 0, y: 0, swiped: false });

  const [showAddRoom, setShowAddRoom] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newRoomId, setNewRoomId] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  const [songInput, setSongInput] = useState('');
  const [songError, setSongError] = useState('');
  const [addingSong, setAddingSong] = useState(false);
  const [addTargetId, setAddTargetId] = useState('');
  const [ytResults, setYtResults] = useState<YtVideo[]>([]);
  const [ytPreview, setYtPreview] = useState<YtVideo | null>(null);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytError, setYtError] = useState('');

  const [albumInput, setAlbumInput] = useState('');
  const [albumError, setAlbumError] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [showLinkPrompt, setShowLinkPrompt] = useState(false);
  const [linkPromptDone, setLinkPromptDone] = useState(false);
  const [linkRoomId, setLinkRoomId] = useState('');

  const [adminLinkInput, setAdminLinkInput] = useState('');
  const [adminLinkError, setAdminLinkError] = useState('');
  const [savingAdminLink, setSavingAdminLink] = useState(false);

  const [copied, setCopied] = useState<string | null>(null);

  const [roomMedia, setRoomMedia] = useState<Record<string, ImvuRoomMedia | null>>({});
  const [profileMedia, setProfileMedia] = useState<ImvuUserMedia | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);

  const targetBuyer = isAdminView ? viewBuyer : buyer;
  const targetBuyerId = targetBuyer?.id ?? null;
  const buyerPanel = targetBuyer?.panel ?? 'panel1';
  const actor = isAdminView ? 'admin' : targetBuyer?.imvu_id ?? 'buyer';

  useEffect(() => {
    if (!adminViewId) { setViewBuyer(null); return; }
    supabase.from('buyers').select('*').eq('id', adminViewId).maybeSingle().then(({ data, error }) => {
      if (!error) setViewBuyer((data as Buyer) ?? null);
      if (!data && !error) setLoading(false);
    });
  }, [adminViewId]);

  useEffect(() => {
    if (customLink) setAdminLinkInput(customLink.name);
  }, [customLink]);

  // Gambar room IMVU (diambil sekali per room, dicoba ulang kalau gagal/kosong).
  const requestedRoomMedia = useRef<Set<string>>(new Set());
  const roomMediaRetries = useRef<Record<string, number>>({});
  const roomMediaTimers = useRef<Record<string, number>>({});
  const loadRoomMedia = useCallback((room: BotRoom, fresh = false) => {
    getImvuRoomMedia(room.imvu_room_id, fresh).then((media) => {
      if (media?.image) {
        roomMediaRetries.current[room.id] = 0;
        setRoomMedia((prev) => ({ ...prev, [room.id]: media }));
        return;
      }
      setRoomMedia((prev) => ({ ...prev, [room.id]: media ?? prev[room.id] ?? null }));
      const tries = roomMediaRetries.current[room.id] ?? 0;
      if (tries < 3) {
        roomMediaRetries.current[room.id] = tries + 1;
        window.clearTimeout(roomMediaTimers.current[room.id]);
        roomMediaTimers.current[room.id] = window.setTimeout(() => loadRoomMedia(room, true), 4000 * (tries + 1));
      }
    });
  }, []);

  useEffect(() => {
    for (const r of rooms) {
      const key = `${r.id}:${r.imvu_room_id}`;
      if (requestedRoomMedia.current.has(key)) continue;
      requestedRoomMedia.current.add(key);
      loadRoomMedia(r);
    }
  }, [rooms, loadRoomMedia]);

  useEffect(() => () => {
    for (const timer of Object.values(roomMediaTimers.current)) window.clearTimeout(timer);
  }, []);

  // Foto profil IMVU real-time milik buyer.
  useEffect(() => {
    const imvuId = targetBuyer?.imvu_id;
    setProfileMedia(null);
    if (!imvuId) return;
    let cancelled = false;
    getImvuUserMedia(imvuId).then((media) => {
      if (!cancelled) setProfileMedia(media);
    });
    return () => { cancelled = true; };
  }, [targetBuyer?.imvu_id]);

  // Waktu notifikasi terakhir dibaca (disimpan di browser per buyer).
  useEffect(() => {
    if (!targetBuyerId) { setSeenAt(0); return; }
    try {
      setSeenAt(Number(localStorage.getItem(`vellix_notif_seen_${targetBuyerId}`) || 0) || 0);
    } catch {
      setSeenAt(0);
    }
  }, [targetBuyerId]);

  const loadRoomContent = useCallback(async (roomId: string | null) => {
    if (!roomId) { setPlaylists([]); setTracks([]); return; }
    setTracksLoading(true);
    const [playlistsRes, tracksRes] = await Promise.all([
      supabase.from('playlists').select('*').eq('room_id', roomId).order('created_at', { ascending: true }),
      supabase.from('playlist_tracks').select('*').eq('room_id', roomId).order('position', { ascending: true }),
    ]);
    if (!playlistsRes.error) setPlaylists((playlistsRes.data as Playlist[]) ?? []);
    if (!tracksRes.error) setTracks((tracksRes.data as PlaylistTrack[]) ?? []);
    setTracksLoading(false);
  }, []);

  const loadAll = useCallback(async () => {
    if (!targetBuyerId) return;
    const [roomsRes, activityRes, linkRes] = await Promise.all([
      supabase.from('bot_rooms').select('*').eq('buyer_id', targetBuyerId).order('created_at'),
      supabase.from('activity_log').select('*').eq('buyer_id', targetBuyerId).order('created_at', { ascending: false }).limit(30),
      supabase.from('custom_links').select('*').eq('buyer_id', targetBuyerId).maybeSingle(),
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
    } else {
      // Tabel album belum ada (migrasi belum dijalankan).
      setRooms([]);
    }
    if (!activityRes.error) setActivity((activityRes.data as ActivityEntry[]) ?? []);
    if (!linkRes.error) setCustomLink((linkRes.data as CustomLink) ?? null);
    setLoading(false);
  }, [targetBuyerId, buyerPanel]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    setRoomCarousel((i) => Math.min(Math.max(0, i), Math.max(0, rooms.length - 1)));
  }, [rooms.length]);

  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') loadAll();
    }, 15000);
    return () => clearInterval(poll);
  }, [loadAll]);

  useEffect(() => {
    if (!activeRoom) { setPlaylists([]); setTracks([]); return; }
    loadRoomContent(activeRoom);
  }, [activeRoom, loadRoomContent]);

  // Buyer yang baru disetujui langsung diminta mengatur nama link radio.
  useEffect(() => {
    if (loading || isAdminView || linkPromptDone) return;
    if (!targetBuyer || targetBuyer.panel !== 'panel1') return;
    if (customLink || rooms.length === 0) return;
    setLinkPromptDone(true);
    setLinkRoomId(rooms[0].id);
    setShowLinkPrompt(true);
  }, [loading, isAdminView, linkPromptDone, targetBuyer, customLink, rooms]);

  const refreshAll = useCallback(async () => {
    await loadAll();
    if (activeRoom) await loadRoomContent(activeRoom);
  }, [loadAll, loadRoomContent, activeRoom]);

  const activeRoomData = useMemo(() => rooms.find((r) => r.id === activeRoom) ?? null, [rooms, activeRoom]);
  const activeRoomMedia = activeRoomData ? roomMedia[activeRoomData.id] ?? null : null;
  const totalTracks = useMemo(() => Object.values(trackCounts).reduce((a, b) => a + b, 0), [trackCounts]);
  const unreadCount = useMemo(
    () => activity.filter((a) => new Date(a.created_at).getTime() > seenAt).length,
    [activity, seenAt]
  );

  const openNotifications = () => {
    setNotifOpen(true);
    const now = Date.now();
    setSeenAt(now);
    if (targetBuyerId) {
      try {
        localStorage.setItem(`vellix_notif_seen_${targetBuyerId}`, String(now));
      } catch {
        // penyimpanan browser tidak tersedia
      }
    }
  };

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activeRoomData?.active_playlist_id) ?? null,
    [playlists, activeRoomData]
  );
  const activeTracks = useMemo(
    () => (activePlaylist ? tracks.filter((t) => t.playlist_id === activePlaylist.id) : []),
    [tracks, activePlaylist]
  );
  const playlistTrackCount = useCallback(
    (playlistId: string) => tracks.filter((t) => t.playlist_id === playlistId).length,
    [tracks]
  );

  // Album tujuan untuk lagu baru. Default: album yang sedang diputar.
  const addTarget = useMemo(
    () => playlists.find((p) => p.id === addTargetId) ?? activePlaylist ?? playlists[0] ?? null,
    [playlists, addTargetId, activePlaylist]
  );
  const addTargetTracks = useMemo(
    () => (addTarget ? tracks.filter((t) => t.playlist_id === addTarget.id) : []),
    [tracks, addTarget]
  );

  // Pencarian YouTube real-time saat mengetik (judul) atau tempel link.
  useEffect(() => {
    const q = songInput.trim();
    setSongError('');
    if (!q) {
      setYtResults([]); setYtPreview(null); setYtError(''); setYtSearching(false);
      return;
    }
    const videoId = youtubeIdFromText(q);
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setYtSearching(true);
      setYtError('');
      if (videoId) {
        setYtResults([]);
        const v = await fetchYouTubePreview(videoId);
        if (cancelled) return;
        setYtPreview(v);
        setYtSearching(false);
        return;
      }
      setYtPreview(null);
      if (q.length < 2 || /^https?:\/\//i.test(q)) {
        setYtResults([]); setYtSearching(false);
        return;
      }
      try {
        const res = await searchYouTube(q);
        if (cancelled) return;
        setYtResults(res);
        if (res.length === 0) setYtError('Lagu tidak ditemukan. Coba kata lain, atau tempel link YouTube.');
      } catch {
        if (cancelled) return;
        setYtResults([]);
        setYtError('Pencarian YouTube sedang tidak tersedia. Tempel link YouTube, atau tekan Tambah untuk menambah sebagai judul.');
      }
      if (!cancelled) setYtSearching(false);
    }, videoId ? 150 : 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [songInput]);

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBuyer) return;
    const label = newLabel.trim();
    const rawInput = newRoomId.trim();
    const urlMatch = rawInput.match(/\/rooms?\/(?:room-)?([0-9]+(?:-[0-9]+)?)/i);
    const roomId = urlMatch ? urlMatch[1] : rawInput;
    if (!roomId) return setAddError('ID room IMVU wajib diisi (contoh: 123456-1).');
    if (!/^[0-9]+(-[0-9]+)?$/.test(roomId)) return setAddError('Format ID room: angka, boleh dengan strip. Contoh: 123456-1');
    setAddError('');
    setAdding(true);

    const { error: err } = await supabase.from('bot_rooms').insert({
      buyer_id: targetBuyer.id,
      label: label || `room${rooms.length + 1}`,
      imvu_room_id: roomId,
      stream_url: buildStreamUrl(roomId, buyerPanel),
    });
    if (err) {
      setAdding(false);
      const maxRooms = targetBuyer.max_rooms ?? MAX_ROOMS;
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
      buyer_id: targetBuyer.id,
      actor,
      message: `Room baru didaftarkan: ${label || `room${rooms.length + 1}`} (${roomId})`,
    });
    setNewLabel(''); setNewRoomId(''); setAddError(''); setShowAddRoom(false); setAdding(false);
    loadAll();
  };

  const removeRoom = async (room: BotRoom) => {
    if (!targetBuyer) return;
    const linked = customLink?.room_id === room.id;
    const text = linked
      ? `Hapus room "${room.label}"? Album, lagu, dan nama link custom kamu juga ikut terhapus, dan nama itu tidak bisa dipakai lagi.`
      : `Hapus room "${room.label}"? Semua album dan lagunya juga ikut terhapus.`;
    if (!window.confirm(text)) return;
    await supabase.from('bot_rooms').delete().eq('id', room.id);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id,
      actor,
      message: `Room dihapus: ${room.label} (${room.imvu_room_id})`,
    });
    if (activeRoom === room.id) setActiveRoom(null);
    loadAll();
  };

  const togglePlaylist = async (room: BotRoom) => {
    await supabase.from('bot_rooms').update({ playlist_enabled: !room.playlist_enabled }).eq('id', room.id);
    loadAll();
  };

  const createAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const name = albumInput.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!name) return setAlbumError('Nama album wajib diisi (maks 24 karakter).');
    setAlbumError(''); setCreatingAlbum(true);

    const { data: created, error: err } = await supabase
      .from('playlists')
      .insert({ room_id: activeRoom, name })
      .select('*')
      .single();
    if (err || !created) {
      setCreatingAlbum(false);
      if (/duplicate key|unique/i.test(err?.message || '')) setAlbumError('Nama album itu sudah ada di room ini.');
      else if (/does not exist|could not find the table|schema cache/i.test(err?.message || '')) setAlbumError('Tabel album belum ada. Jalankan file SQL migrasi playlists dulu di Supabase.');
      else if (/row-level security|permission/i.test(err?.message || '')) setAlbumError('Database menolak. Pastikan migrasi playlists sudah dijalankan di Supabase.');
      else setAlbumError('Gagal membuat album: ' + (err?.message || 'Coba lagi.'));
      return;
    }

    // Album baru langsung dipilih supaya bisa langsung ditambah lagu.
    const playlist = created as Playlist;
    await supabase.from('bot_rooms').update({ active_playlist_id: playlist.id }).eq('id', activeRoom);
    if (targetBuyer) {
      await supabase.from('activity_log').insert({
        buyer_id: targetBuyer.id, room_id: activeRoom, actor,
        message: `Album baru dibuat: ${playlist.name} di ${activeRoomData?.label ?? 'room'}.`,
      });
    }
    setAlbumInput(''); setCreatingAlbum(false);
    await loadAll();
    await loadRoomContent(activeRoom);
  };

  const playAlbum = async (playlist: Playlist) => {
    if (!activeRoom || !targetBuyer) return;
    await supabase.from('bot_rooms').update({ active_playlist_id: playlist.id }).eq('id', activeRoom);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id, room_id: activeRoom, actor,
      message: `Album diputar: ${playlist.name} di ${activeRoomData?.label ?? 'room'}.`,
    });
    setSongError('');
    await loadAll();
    await loadRoomContent(activeRoom);
  };

  const removeAlbum = async (playlist: Playlist) => {
    if (!window.confirm(`Hapus album "${playlist.name}" beserta semua lagunya?`)) return;
    await supabase.from('playlists').delete().eq('id', playlist.id);
    await loadAll();
    if (activeRoom) await loadRoomContent(activeRoom);
  };

  const insertTrack = async (title: string, url: string) => {
    if (!activeRoom || !addTarget || !targetBuyer) return;
    setSongError(''); setAddingSong(true);

    const albumTracks = tracks.filter((t) => t.playlist_id === addTarget.id);
    const maxPos = albumTracks.length > 0 ? Math.max(...albumTracks.map((t) => t.position)) : -1;
    const { error: err } = await supabase.from('playlist_tracks').insert({
      room_id: activeRoom,
      playlist_id: addTarget.id,
      title,
      youtube_url: url,
      added_by: targetBuyer.imvu_id ?? '',
      position: maxPos + 1,
    });
    setAddingSong(false);
    if (err) return setSongError('Gagal menambah lagu: ' + (err.message || 'Coba lagi.'));
    setSongInput('');
    setYtResults([]);
    setYtPreview(null);
    setYtError('');
    await loadRoomContent(activeRoom);
    const room = rooms.find((r) => r.id === activeRoom);
    if (room) {
      await supabase.from('activity_log').insert({
        buyer_id: targetBuyer.id, room_id: room.id, actor,
        message: `Lagu ditambahkan ke ${room.label} / ${addTarget.name}: ${title}`,
      });
      setActivity((prev) => [{ id: `tmp-${Date.now()}`, buyer_id: targetBuyer.id, room_id: room.id, actor, message: `Lagu ditambahkan ke ${room.label} / ${addTarget.name}: ${title}`, created_at: new Date().toISOString() }, ...prev]);
      setTrackCounts((prev) => ({ ...prev, [room.id]: (prev[room.id] ?? 0) + 1 }));
    }
  };

  const addSong = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = songInput.trim();
    if (!input) return;
    const videoId = youtubeIdFromText(input);
    if (videoId) {
      const v = ytPreview && ytPreview.id === videoId ? ytPreview : null;
      await insertTrack(v ? v.title : `YouTube: ${videoId}`, `https://www.youtube.com/watch?v=${videoId}`);
    } else if (/^https?:\/\//i.test(input)) {
      await insertTrack(input, input);
    } else {
      await insertTrack(input, `yt:${input}`);
    }
  };

  const addYouTubeVideo = async (v: YtVideo) => {
    await insertTrack(v.title, v.url);
  };

  const removeSong = async (track: PlaylistTrack) => {
    await supabase.from('playlist_tracks').delete().eq('id', track.id);
    setTracks((prev) => prev.filter((t) => t.id !== track.id));
    setTrackCounts((prev) => (activeRoom ? { ...prev, [activeRoom]: Math.max(0, (prev[activeRoom] ?? 1) - 1) } : prev));
  };

  // Urutan lagu di album: simpan urutan baru di memori sambil digeser.
  const applyTrackOrder = (ordered: PlaylistTrack[]) => {
    const orderedIds = ordered.map((t) => t.id);
    trackOrderRef.current = orderedIds;
    const activeSet = new Set(orderedIds);
    setTracks((prev) => {
      const positionById = new Map(orderedIds.map((id, i) => [id, i]));
      const result: PlaylistTrack[] = [];
      let k = 0;
      for (const t of prev) {
        if (activeSet.has(t.id)) result.push(ordered[k++]);
        else result.push(t);
      }
      return result.map((t) => (positionById.has(t.id) ? { ...t, position: positionById.get(t.id)! } : t));
    });
  };

  const moveTrackTo = (to: number) => {
    const drag = trackDragRef.current;
    if (!drag || to === drag.current || to < 0 || to >= drag.rects.length) return;
    const order = [...trackOrderRef.current];
    const [moved] = order.splice(drag.current, 1);
    order.splice(to, 0, moved);
    drag.current = to;
    const byId = new Map(activeTracks.map((t) => [t.id, t]));
    applyTrackOrder(order.map((id) => byId.get(id)).filter((t): t is PlaylistTrack => Boolean(t)));
  };

  const onGripDown = (e: React.PointerEvent<HTMLButtonElement>, index: number) => {
    e.preventDefault();
    const list = trackListRef.current;
    if (!list) return;
    const rects = Array.from(list.children).map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    });
    trackOrderRef.current = activeTracks.map((t) => t.id);
    trackDragRef.current = { from: index, current: index, rects };
    setDragIndex(index);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onGripMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = trackDragRef.current;
    if (!drag || drag.rects.length === 0) return;
    const y = e.clientY;
    let target = drag.rects.findIndex((r) => y >= r.top && y <= r.bottom);
    if (target === -1) target = y < drag.rects[0].top ? 0 : drag.rects.length - 1;
    moveTrackTo(target);
  };

  const onGripUp = async () => {
    const drag = trackDragRef.current;
    trackDragRef.current = null;
    setDragIndex(null);
    if (!drag || drag.current === drag.from) return;
    const order = trackOrderRef.current;
    await Promise.all(
      order.map((id, i) => supabase.from('playlist_tracks').update({ position: i }).eq('id', id))
    );
  };

  const createName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBuyer) return;
    const roomId = linkRoomId || rooms[0]?.id || '';
    if (!roomId) return setNameError('Tambah room dulu sebelum membuat nama link radio.');
    const name = nameInput.trim().toLowerCase();
    if (!CUSTOM_NAME_RE.test(name) || CUSTOM_NAME_RESERVED.includes(name)) {
      return setNameError('Nama 3-30 karakter: huruf kecil, angka, atau tanda -. Contoh: haise');
    }
    setNameError('');
    setSavingName(true);
    const { error: err } = await supabase.from('custom_links').insert({
      buyer_id: targetBuyer.id,
      room_id: roomId,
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
    const room = rooms.find((r) => r.id === roomId);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id, room_id: roomId, actor,
      message: `Nama link radio dibuat: ${name}.vellixao.my.id untuk ${room?.label ?? 'room'}.`,
    });
    setShowLinkPrompt(false);
    await loadAll();
  };

  const adminRenameLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBuyer) return;
    const name = adminLinkInput.trim().toLowerCase();
    if (!CUSTOM_NAME_RE.test(name) || CUSTOM_NAME_RESERVED.includes(name)) {
      return setAdminLinkError('Nama 3-30 karakter: huruf kecil, angka, atau tanda -. Contoh: haise');
    }
    setAdminLinkError('');
    setSavingAdminLink(true);
    const { error: err } = await supabase.rpc('admin_update_custom_link', {
      p_buyer_id: targetBuyer.id,
      p_name: name,
    });
    setSavingAdminLink(false);
    if (err) {
      if (/name taken/i.test(err.message)) setAdminLinkError('Nama itu sudah dipakai buyer lain.');
      else if (/does not exist/i.test(err.message)) setAdminLinkError('Fungsi admin belum ada. Jalankan migrasi playlists/album & admin tools dulu.');
      else setAdminLinkError('Gagal mengganti nama: ' + err.message);
      return;
    }
    await loadAll();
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

  if (!targetBuyer) {
    if (isAdminView && !loading) {
      return (
        <div className="min-h-screen flex items-center justify-center px-5" style={{ background: 'var(--bg)' }}>
          <div className="card p-8 max-w-sm w-full text-center">
            <p className="font-display font-bold text-lg mb-2">Buyer tidak ditemukan</p>
            <a href="/adm" className="btn-primary px-4 py-2.5 text-sm inline-flex">Kembali ke admin</a>
          </div>
        </div>
      );
    }
    return <Spinner label="Memuat dashboard..." />;
  }
  if (loading) return <Spinner label="Memuat room kamu..." />;

  const maxRooms = targetBuyer.max_rooms;
  const atLimit = rooms.length >= maxRooms;
  const customRoom = customLink ? rooms.find((r) => r.id === customLink.room_id) ?? null : null;
  const customUrl = customLink ? buildCustomLinkUrl(customLink.name, customRoom?.imvu_room_id) : '';
  const displayName = targetBuyer.imvu_id || targetBuyer.display_name || 'Panel';
  const panel1Available = buyerPanel === 'panel1';
  const planName = targetBuyer.plan === 'pro' ? 'Pro' : 'Basic';
  const expiry = formatExpiry(targetBuyer.expired_at);

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* sticky header */}
      <header className="sticky top-0 z-40 header-blur" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <VellixMark size={28} />
            <div className="min-w-0">
              <span className="block font-display font-bold tracking-wide text-[15px] sm:text-base truncate leading-tight">
                {displayName}
              </span>
              <span className="block text-[10px] uppercase tracking-widest truncate" style={{ color: isAdminView ? '#e0a83a' : 'var(--ink-faint)' }}>
                {isAdminView ? 'VELLIX • Mode admin' : `VELLIX • Paket ${planName}`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={openNotifications}
              className="relative btn-ghost w-9 h-9 inline-flex items-center justify-center shrink-0"
              aria-label="Notifikasi"
              title="Notifikasi"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                  style={{ background: '#3b9cff', color: '#04182e' }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center"
              style={{ width: 34, height: 34, background: 'var(--bg-hover)', border: '1px solid var(--line-strong)' }}
              aria-label="Buka profil"
              title="Profil"
            >
              {profileMedia?.image ? (
                <img src={profileMedia.image} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[11.5px] font-semibold" style={{ color: 'var(--ink-dim)' }}>
                  {displayName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </button>
            {isAdminView ? (
              <a
                href="/adm"
                className="btn-ghost px-2.5 h-9 inline-flex items-center gap-1.5 text-[12.5px]"
                aria-label="Kembali ke admin"
              >
                <ArrowLeft size={14} /> <span className="hidden sm:inline">Kembali</span>
              </a>
            ) : (
              <>
                <span className="text-[12.5px] hidden lg:block font-mono-ui truncate" style={{ color: 'var(--ink-dim)' }}>{targetBuyer.imvu_id}</span>
                <button
                  onClick={signOut}
                  className="btn-ghost px-2.5 h-9 inline-flex items-center gap-1.5 text-[12.5px]"
                  aria-label="Keluar"
                >
                  <LogOut size={14} /> <span className="hidden sm:inline">Keluar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <PullToRefresh onRefresh={refreshAll}>
        <main className="max-w-5xl mx-auto px-4 sm:px-5 pt-4 sm:pt-7 pb-28">
          {isAdminView && (
            <div className="card p-3.5 mb-4 flex items-start gap-2.5" style={{ borderColor: 'rgba(224,168,58,0.4)', background: 'rgba(224,168,58,0.08)' }}>
              <ShieldCheck size={16} color="#e0a83a" className="shrink-0 mt-0.5" />
              <p className="text-[12.5px] leading-snug" style={{ color: 'var(--ink-dim)' }}>
                Mode admin: kamu membuka panel milik <span className="font-mono-ui" style={{ color: '#e0a83a' }}>{targetBuyer.imvu_id || targetBuyer.email}</span>.
                Semua perubahan tercatat atas nama admin.
              </p>
            </div>
          )}

          {expiry.expired && (
            <div className="card p-3.5 mb-4 flex items-start gap-2.5" style={{ borderColor: 'rgba(224,90,90,0.4)', background: 'rgba(224,90,90,0.08)' }}>
              <Clock size={16} color="#e05a5a" className="shrink-0 mt-0.5" />
              <p className="text-[12.5px] leading-snug" style={{ color: 'var(--ink-dim)' }}>
                Masa aktif bot sudah habis{expiry.dateText ? ` (${expiry.dateText})` : ''}. Bot keluar dari room kamu sampai diperpanjang.{' '}
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" style={{ color: '#3b9cff' }}>Hubungi admin di Instagram @vellix_cc</a>.
              </p>
            </div>
          )}

          {/* greeting */}
          <section className="card grid-tex p-4 sm:p-5 mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] truncate" style={{ color: 'var(--ink-faint)' }}>
                Panel milik {displayName}
              </p>
              <h1 className="font-display font-semibold text-[16px] sm:text-lg mt-0.5 leading-snug">
                {rooms.length === 0
                  ? 'Daftarkan room pertamamu.'
                  : `Bot jaga ${rooms.length} dari ${maxRooms} room kamu.`}
              </h1>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 badge shrink-0" style={{ background: 'rgba(59,156,255,0.1)', color: '#3b9cff' }}>
              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: '#3b9cff' }} /> Panel {buyerPanel === 'panel2' ? '2' : '1'}
            </div>
          </section>

          {/* stats */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-6">
            {[
              { label: 'Room aktif', value: `${rooms.length}/${maxRooms}`, icon: Radio },
              { label: 'Lagu playlist', value: String(totalTracks), icon: ListChecks },
              { label: 'Nama radio', value: customLink ? customLink.name : '—', icon: Link2 },
              { label: 'ID IMVU', value: targetBuyer.imvu_id ?? '—', icon: Activity },
            ].map((s) => (
              <div key={s.label} className="card p-3.5 sm:p-4 flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wide mb-1" style={{ color: 'var(--ink-faint)' }}>{s.label}</p>
                  <p className="font-display font-semibold text-[15px] sm:text-base truncate font-mono-ui">{s.value}</p>
                </div>
                <s.icon size={15} color="#3b9cff" className="shrink-0 mt-0.5 opacity-80" />
              </div>
            ))}
          </section>

          {panel1Available && !customLink && rooms.length > 0 && (
            <button
              type="button"
              onClick={() => { setNameError(''); setLinkRoomId(rooms[0].id); setShowLinkPrompt(true); }}
              className="card card-hover w-full p-4 mb-6 text-left flex items-center gap-3"
              style={{ borderColor: 'rgba(59,156,255,0.4)' }}
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0" style={{ background: 'rgba(59,156,255,0.12)' }}>
                <Link2 size={16} color="#3b9cff" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-semibold text-[14px]">Atur nama link radio kamu</span>
                <span className="block text-[12px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                  Belum diatur. Buat nama sekali, lalu pasang link-nya di radio IMVU.
                </span>
              </span>
              <ChevronRight size={17} style={{ color: 'var(--ink-faint)' }} className="shrink-0" />
            </button>
          )}

          {/* rooms */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-[15px] sm:text-base flex items-center gap-2">
                <Radio size={17} color="#3b9cff" /> Room kamu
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
                body="Daftarkan room IMVU pertamamu. Bot akan stay di sana dan memutar album yang kamu atur di sini."
                action={
                  <button onClick={() => { setAddError(''); setShowAddRoom(true); }} className="btn-primary px-5 py-2.5 text-sm flex items-center gap-1.5">
                    <Plus size={15} /> Tambah room pertama
                  </button>
                }
              />
            ) : (
              <div className="relative select-none">
                <div
                  className="relative h-[236px] sm:h-[272px]"
                  style={{ perspective: '1100px' }}
                  onPointerDown={(e) => { carouselSwipe.current = { x: e.clientX, y: e.clientY, swiped: false }; }}
                  onPointerUp={(e) => {
                    const start = carouselSwipe.current;
                    const dx = e.clientX - start.x;
                    const dy = e.clientY - start.y;
                    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                      start.swiped = true;
                      setRoomCarousel((i) => Math.min(rooms.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))));
                      setTimeout(() => { carouselSwipe.current.swiped = false; }, 60);
                    }
                  }}
                >
                  {rooms.map((room, i) => {
                    const offset = i - roomCarousel;
                    const abs = Math.abs(offset);
                    const visible = abs <= 2;
                    const media = roomMedia[room.id];
                    const openRoom = () => {
                      if (carouselSwipe.current.swiped) return;
                      if (offset !== 0) { setRoomCarousel(i); return; }
                      setSongError(''); setAlbumError(''); setNameError(''); setAdminLinkError(''); setActiveRoom(room.id);
                    };
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={openRoom}
                        aria-label={`Room ${room.label} (${room.imvu_room_id})${offset === 0 ? '' : ', geser untuk lihat'}`}
                        className="absolute left-1/2 top-1/2 w-[68%] max-w-[260px] text-left transition-all duration-300 ease-out"
                        style={{
                          transform: `translate(-50%, -50%) translateX(${offset * 60}%) translateZ(${-abs * 150}px) rotateY(${offset * -24}deg) scale(${1 - abs * 0.06})`,
                          opacity: visible ? 1 - abs * 0.3 : 0,
                          pointerEvents: visible ? 'auto' : 'none',
                          zIndex: 20 - abs,
                        }}
                      >
                        <span
                          className="card block overflow-hidden"
                          style={{
                            borderColor: offset === 0 ? 'rgba(59,156,255,0.5)' : 'var(--line)',
                            boxShadow: offset === 0 ? '0 26px 52px -26px rgba(59,156,255,0.6)' : undefined,
                          }}
                        >
                          <span className="relative block w-full h-[136px] sm:h-[164px] overflow-hidden" style={{ background: 'var(--bg-hover)' }}>
                            {media?.image ? (
                              <img
                                src={media.image}
                                alt={media.name || room.label}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                draggable={false}
                                onError={() => {
                                  // Gambar gagal dimuat (tautan kedaluwarsa/diblokir): coba ambil ulang.
                                  setRoomMedia((prev) => ({ ...prev, [room.id]: null }));
                                  const tries = roomMediaRetries.current[room.id] ?? 0;
                                  if (tries < 3) {
                                    roomMediaRetries.current[room.id] = tries + 1;
                                    loadRoomMedia(room, true);
                                  }
                                }}
                              />
                            ) : (
                              <span className="absolute inset-0 flex items-center justify-center">
                                <Radio size={26} color={room.playlist_enabled ? '#3b9cff' : 'var(--ink-faint)'} />
                              </span>
                            )}
                            <span
                              className="absolute inset-x-0 bottom-0 h-16 pointer-events-none"
                              style={{ background: 'linear-gradient(to top, rgba(9,12,17,0.9), transparent)' }}
                            />
                            <span
                              className="badge absolute top-2 left-2"
                              style={{ background: 'rgba(9,12,17,0.72)', color: room.playlist_enabled ? '#3b9cff' : 'var(--ink-faint)', border: '1px solid var(--line)' }}
                            >
                              <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: room.playlist_enabled ? '#3b9cff' : 'var(--ink-faint)' }} />
                              {room.playlist_enabled ? 'ON' : 'OFF'}
                            </span>
                            <span
                              className="badge absolute top-2 right-2"
                              style={{ background: 'rgba(9,12,17,0.72)', color: 'var(--ink-dim)', border: '1px solid var(--line)' }}
                            >
                              {trackCounts[room.id] ?? 0} lagu
                            </span>
                          </span>
                          <span className="block px-3.5 py-3">
                            <span className="block font-display font-semibold text-[14.5px] truncate">{room.label}</span>
                            <span className="block text-[11.5px] font-mono-ui truncate mt-0.5" style={{ color: 'var(--ink-dim)' }}>
                              ID room: {room.imvu_room_id}
                            </span>
                            {media?.name && (
                              <span className="block text-[11.5px] truncate mt-0.5" style={{ color: 'var(--ink-faint)' }}>{media.name}</span>
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {rooms.length > 1 && (
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => setRoomCarousel((i) => Math.max(0, i - 1))}
                      disabled={roomCarousel === 0}
                      className="btn-ghost w-9 h-9 inline-flex items-center justify-center disabled:opacity-35"
                      aria-label="Room sebelumnya"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <div className="flex items-center gap-1.5">
                      {rooms.map((room, i) => (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => setRoomCarousel(i)}
                          aria-label={`Lihat room ${room.label}`}
                          className="rounded-full transition-all"
                          style={{
                            width: i === roomCarousel ? 18 : 6,
                            height: 6,
                            background: i === roomCarousel ? '#3b9cff' : 'var(--line-strong)',
                          }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRoomCarousel((i) => Math.min(rooms.length - 1, i + 1))}
                      disabled={roomCarousel >= rooms.length - 1}
                      className="btn-ghost w-9 h-9 inline-flex items-center justify-center disabled:opacity-35"
                      aria-label="Room berikutnya"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
                <p className="text-[11.5px] text-center mt-2" style={{ color: 'var(--ink-faint)' }}>
                  Geser card atau tekan panah. Ketuk card tengah untuk buka room.
                </p>
              </div>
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

      {/* bottom sheet: atur nama link radio */}
      <BottomSheet open={showLinkPrompt} onClose={() => setShowLinkPrompt(false)} title="Atur nama link radio">
        <form onSubmit={createName} className="space-y-4">
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-dim)' }}>
            Buat nama link radio kamu sendiri. Nama ini dipakai di radio IMVU dan <b>tidak bisa diganti</b> setelah dibuat.
          </p>
          {rooms.length > 1 && (
            <div>
              <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>Untuk room</label>
              <select
                className="input w-full px-3.5 py-2.5 text-sm"
                value={linkRoomId}
                onChange={(e) => setLinkRoomId(e.target.value)}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.label} ({r.imvu_room_id})</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--ink-dim)' }}>Nama link</label>
            <div className="flex items-center input px-3 py-2">
              <input
                className="bg-transparent outline-none text-[13px] font-mono-ui min-w-0 flex-1"
                placeholder="nama-kamu"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value.toLowerCase())}
                autoCapitalize="off"
                autoCorrect="off"
                autoFocus
              />
              <span className="text-[11.5px] font-mono-ui shrink-0 ml-1" style={{ color: 'var(--ink-faint)' }}>.vellixao.my.id</span>
            </div>
          </div>
          {nameError && (
            <p className="text-[12.5px] px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{nameError}</p>
          )}
          <button type="submit" disabled={savingName || !nameInput.trim()} className="btn-primary w-full px-5 py-2.5 text-sm flex items-center justify-center gap-2">
            {savingName ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
            {savingName ? 'Menyimpan...' : 'Simpan nama radio'}
          </button>
          <p className="text-[11.5px] text-center" style={{ color: 'var(--ink-faint)' }}>
            3-30 karakter: huruf kecil, angka, atau tanda -. Nama tidak bisa diubah setelah dibuat.
          </p>
        </form>
      </BottomSheet>

      {/* bottom sheet: notifikasi */}
      <BottomSheet open={notifOpen} onClose={() => setNotifOpen(false)} title="Notifikasi">
        {activity.length === 0 ? (
          <p className="text-[13px] text-center py-6" style={{ color: 'var(--ink-faint)' }}>Belum ada notifikasi.</p>
        ) : (
          <ul className="space-y-0">
            {activity.map((a, i) => (
              <li key={a.id} className="relative pl-6 pb-4 last:pb-0" style={{ borderLeft: i < activity.length - 1 ? '1px solid var(--line)' : 'none', marginLeft: 6 }}>
                <span className="absolute w-2 h-2 rounded-full" style={{ background: a.actor === 'admin' ? '#e0a83a' : '#3b9cff', left: -4.5, top: 5 }} />
                <p className="text-[13px] leading-snug">{a.message}</p>
                <p className="text-[11.5px] mt-0.5 font-mono-ui" style={{ color: 'var(--ink-faint)' }}>
                  {a.actor} • {timeAgo(a.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>

      {/* bottom sheet: profil */}
      <BottomSheet open={profileOpen} onClose={() => setProfileOpen(false)} title="Profil">
        <div className="space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <span
              className="rounded-full overflow-hidden inline-flex items-center justify-center shrink-0"
              style={{ width: 96, height: 96, background: 'var(--bg-hover)', border: '2px solid rgba(59,156,255,0.45)' }}
            >
              {profileMedia?.image ? (
                <img src={profileMedia.image} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="font-display font-bold text-2xl" style={{ color: 'var(--ink-dim)' }}>
                  {displayName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </span>
            <div className="min-w-0">
              <p className="font-display font-semibold text-lg truncate">{profileMedia?.displayName || displayName}</p>
              <p className="text-[12.5px] font-mono-ui" style={{ color: 'var(--ink-dim)' }}>@{targetBuyer.imvu_id || '—'}</p>
            </div>
            {profileMedia && (
              <span
                className="badge"
                style={profileMedia.online
                  ? { background: 'rgba(59,156,255,0.12)', color: '#3b9cff' }
                  : { background: 'var(--bg)', color: 'var(--ink-faint)', border: '1px solid var(--line)' }}
              >
                <span className="pulse-dot w-1.5 h-1.5 rounded-full" style={{ background: profileMedia.online ? '#3b9cff' : 'var(--ink-faint)' }} />
                {profileMedia.online ? 'Online di IMVU' : 'Offline di IMVU'}
              </span>
            )}
          </div>

          <div
            className="rounded-xl p-3.5 flex items-start gap-3"
            style={expiry.expired
              ? { background: 'rgba(224,90,90,0.08)', border: '1px solid rgba(224,90,90,0.35)' }
              : { background: 'rgba(59,156,255,0.08)', border: '1px solid rgba(59,156,255,0.35)' }}
          >
            <Clock size={17} color={expiry.expired ? '#e05a5a' : '#3b9cff'} className="shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10.5px] uppercase tracking-wide mb-0.5" style={{ color: 'var(--ink-faint)' }}>Masa aktif bot</p>
              <p className="text-[13.5px] font-medium" style={{ color: expiry.expired ? '#e05a5a' : 'var(--ink)' }}>
                {expiry.expired ? 'Sudah expired' : expiry.remaining}
              </p>
              {expiry.dateText && (
                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                  {expiry.expired ? 'Berakhir ' : 'Berakhir pada '}{expiry.dateText}
                </p>
              )}
            </div>
          </div>

          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--ink-dim)' }}>
            Masa aktif bot diatur admin sesuai paket kamu. Bot mengirim pengingat lewat DM IMVU dan lonceng notifikasi di panel ini
            saat masa aktif tinggal <b>7 hari</b>, <b>1 hari</b>, dan saat <b>sudah habis</b> (0 hari).
            Kalau masa aktif habis, bot keluar dari room kamu sampai diperpanjang.
          </p>

          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="card card-hover p-3.5 flex items-center gap-3"
            style={{ borderColor: 'rgba(59,156,255,0.4)', background: 'linear-gradient(135deg, rgba(59,156,255,0.16), rgba(59,156,255,0.03))' }}
          >
            <span
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0"
              style={{ background: 'linear-gradient(135deg, #5cb0ff, #2578e8)', color: '#04182e', boxShadow: '0 10px 24px -12px rgba(59,156,255,0.8)' }}
            >
              <Instagram size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium">Hubungi admin untuk perpanjang masa aktif</span>
              <span className="block text-[11.5px] font-mono-ui mt-0.5" style={{ color: 'var(--ink-dim)' }}>@vellix_cc • Instagram</span>
            </span>
            <ChevronRight size={16} style={{ color: 'var(--ink-faint)' }} className="shrink-0" />
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'ID IMVU', value: targetBuyer.imvu_id || '—' },
              { label: 'Email Google', value: targetBuyer.email || '—' },
              { label: 'Panel', value: buyerPanel === 'panel2' ? 'Panel 2' : 'Panel 1' },
              { label: 'Paket', value: planName },
              { label: 'Expired', value: expiry.dateText || 'Tanpa batas' },
              { label: 'Room dipakai', value: `${rooms.length}/${maxRooms}` },
              { label: 'Nama radio', value: customLink ? customLink.name : '—' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl p-3 min-w-0" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
                <p className="text-[10.5px] uppercase tracking-wide mb-0.5" style={{ color: 'var(--ink-faint)' }}>{item.label}</p>
                <p className="text-[12.5px] font-mono-ui truncate">{item.value}</p>
              </div>
            ))}
          </div>

          {!isAdminView && (
            <button
              onClick={signOut}
              className="btn-ghost w-full px-4 py-2.5 text-[13px] flex items-center justify-center gap-2"
              style={{ color: '#e05a5a' }}
            >
              <LogOut size={14} /> Keluar
            </button>
          )}
        </div>
      </BottomSheet>

      {/* bottom sheet: detail room */}
      <BottomSheet open={Boolean(activeRoomData)} onClose={() => setActiveRoom(null)} title={activeRoomData ? activeRoomData.label : 'Room'}>
        {activeRoomData && (
          <div className="space-y-5">
            {/* foto room + info singkat */}
            {activeRoomMedia?.image && (
              <div className="relative rounded-xl overflow-hidden h-32 sm:h-40" style={{ border: '1px solid var(--line)' }}>
                <img src={activeRoomMedia.image} alt={activeRoomMedia.name || activeRoomData.label} className="w-full h-full object-cover" />
                <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(9,12,17,0.88), rgba(9,12,17,0.05) 65%)' }} />
                <div className="absolute bottom-2.5 left-3 right-3">
                  <p className="font-display font-semibold text-[15px] truncate">{activeRoomMedia.name || activeRoomData.label}</p>
                  <p className="text-[11.5px] font-mono-ui" style={{ color: 'var(--ink-dim)' }}>
                    {activeRoomData.imvu_room_id}
                    {activeRoomMedia.capacity > 0 ? ` • ${activeRoomMedia.occupancy}/${activeRoomMedia.capacity} orang` : ''}
                    {activeRoomMedia.owner ? ` • owner ${activeRoomMedia.owner}` : ''}
                  </p>
                </div>
              </div>
            )}

            {/* stream link */}
            <div className="rounded-xl p-3.5" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--ink-faint)' }}>Link stream room</span>
                <button
                  onClick={() => copyText(buildStreamUrl(activeRoomData.imvu_room_id, buyerPanel), activeRoomData.id)}
                  className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5"
                >
                  {copied === activeRoomData.id ? <Check size={13} color="#3b9cff" /> : <Copy size={13} />}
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
                <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Putar album yang dipilih saat tidak ada request.</p>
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
                <Link2 size={14} color="#3b9cff" />
                <span className="text-[13px] font-medium">Nama link radio</span>
                <span className="text-[11px] ml-auto" style={{ color: 'var(--ink-faint)' }}>
                  {isAdminView ? 'admin bisa ubah' : 'sekali buat, terkunci'}
                </span>
              </div>
              {!panel1Available ? (
                <p className="text-[12.5px]" style={{ color: 'var(--ink-faint)' }}>
                  Nama link radio hanya tersedia untuk Panel 1.
                </p>
              ) : customLink ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] font-mono-ui break-all flex-1 leading-relaxed" style={{ color: '#3b9cff' }}>
                      {customUrl}
                    </p>
                    <button
                      onClick={() => copyText(customUrl, 'custom')}
                      className="btn-ghost px-2.5 py-1.5 text-[12px] inline-flex items-center gap-1.5 shrink-0"
                    >
                      {copied === 'custom' ? <Check size={13} color="#3b9cff" /> : <Copy size={13} />}
                      {copied === 'custom' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                  {!isAdminView && (
                    <p className="text-[12px] flex items-center gap-1.5" style={{ color: 'var(--ink-faint)' }}>
                      <Lock size={12} /> Nama "{customLink.name}" tidak bisa diganti lagi.
                      {customRoom && customRoom.id !== activeRoomData.id ? ` Link ini untuk room ${customRoom.label}.` : ''}
                    </p>
                  )}
                  {isAdminView && (
                    <form onSubmit={adminRenameLink} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex items-center input px-3 py-2 min-w-0">
                          <input
                            className="bg-transparent outline-none text-[13px] font-mono-ui min-w-0 flex-1"
                            placeholder="nama-baru"
                            value={adminLinkInput}
                            onChange={(e) => setAdminLinkInput(e.target.value.toLowerCase())}
                            autoCapitalize="off"
                            autoCorrect="off"
                          />
                          <span className="text-[11.5px] font-mono-ui shrink-0 ml-1" style={{ color: 'var(--ink-faint)' }}>.vellixao.my.id</span>
                        </div>
                        <button type="submit" disabled={savingAdminLink || !adminLinkInput.trim()} className="btn-primary px-3.5 py-2 text-[12.5px] shrink-0 inline-flex items-center gap-1.5">
                          {savingAdminLink ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Simpan
                        </button>
                      </div>
                      {adminLinkError && (
                        <p className="text-[12.5px] px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{adminLinkError}</p>
                      )}
                    </form>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[12.5px]" style={{ color: 'var(--ink-faint)' }}>Belum ada nama link radio.</p>
                  <button
                    type="button"
                    onClick={() => { setNameError(''); setLinkRoomId(activeRoomData.id); setShowLinkPrompt(true); }}
                    className="btn-primary px-3.5 py-2 text-[12.5px] inline-flex items-center gap-1.5"
                  >
                    <Link2 size={13} /> Atur nama link radio
                  </button>
                </div>
              )}
            </div>

            {/* album & lagu */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-display font-semibold text-[14px] flex items-center gap-2">
                  <ListMusic size={15} color="#3b9cff" /> Album / Playlist
                </h3>
                <span className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>
                  {playlists.length} album • {activeTracks.length} lagu
                </span>
              </div>

              {tracksLoading ? (
                <Spinner label="Memuat album..." />
              ) : playlists.length === 0 ? (
                <div className="rounded-xl p-4 text-center" style={{ background: 'var(--bg)', border: '1px dashed var(--line)' }}>
                  <Disc3 size={22} color="#3b9cff" className="mx-auto mb-2 opacity-80" />
                  <p className="text-[13.5px] font-medium mb-1">Belum ada album</p>
                  <p className="text-[12.5px] mb-3" style={{ color: 'var(--ink-faint)' }}>
                    Buat album dulu (misalnya nama kategori musik). Setelah itu baru bisa menambah lagu.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2 mb-3">
                  {playlists.map((p) => {
                    const isActive = activePlaylist?.id === p.id;
                    const count = playlistTrackCount(p.id);
                    return (
                      <li
                        key={p.id}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                        style={{
                          background: isActive ? 'rgba(59,156,255,0.1)' : 'var(--bg)',
                          border: isActive ? '1px solid rgba(59,156,255,0.4)' : '1px solid var(--line)',
                        }}
                      >
                        <Disc3 size={15} color={isActive ? '#3b9cff' : 'var(--ink-faint)'} className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-medium truncate">{p.name}</p>
                          <p className="text-[11.5px] font-mono-ui" style={{ color: 'var(--ink-faint)' }}>
                            {count} lagu{isActive ? ' • sedang diputar' : ''}
                          </p>
                        </div>
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => playAlbum(p)}
                            className="btn-primary px-3 py-1.5 text-[12px] inline-flex items-center gap-1.5 shrink-0"
                            title={`Putar album ${p.name}`}
                          >
                            <Play size={12} /> Putar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAlbum(p)}
                          className="p-1.5 rounded shrink-0"
                          style={{ color: 'var(--ink-faint)' }}
                          title="Hapus album"
                          aria-label={`Hapus album ${p.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {playlists.length > 0 && (
                <form onSubmit={createAlbum} className="flex gap-2 mb-3">
                  <input
                    className="input flex-1 min-w-0 px-3.5 py-2 text-[13px]"
                    placeholder="Nama album baru (maks 24 huruf)"
                    value={albumInput}
                    onChange={(e) => setAlbumInput(e.target.value)}
                    maxLength={24}
                  />
                  <button type="submit" disabled={creatingAlbum || !albumInput.trim()} className="btn-ghost px-3.5 py-2 text-[12.5px] flex items-center gap-1.5 shrink-0">
                    {creatingAlbum ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Album
                  </button>
                </form>
              )}
              {playlists.length === 0 && (
                <form onSubmit={createAlbum} className="flex gap-2 mb-3">
                  <input
                    className="input flex-1 min-w-0 px-3.5 py-2.5 text-sm"
                    placeholder="Nama album, contoh: Pop"
                    value={albumInput}
                    onChange={(e) => setAlbumInput(e.target.value)}
                    maxLength={24}
                  />
                  <button type="submit" disabled={creatingAlbum || !albumInput.trim()} className="btn-primary px-3.5 py-2.5 text-[13px] flex items-center gap-1.5 shrink-0">
                    {creatingAlbum ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Buat album
                  </button>
                </form>
              )}
              {albumError && (
                <p className="text-[12.5px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{albumError}</p>
              )}

              {playlists.length > 0 && !activePlaylist && (
                <p className="text-[12.5px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'var(--bg)', color: 'var(--ink-dim)' }}>
                  Pilih album lalu tekan tombol <b>Putar</b> agar bot memutar album itu.
                </p>
              )}

              {playlists.length > 0 && addTarget && (
                <>
                  <div className="flex items-center gap-2 mb-2">
                    <Music2 size={14} color="#3b9cff" className="shrink-0" />
                    <label htmlFor="album-tujuan" className="text-[12.5px] shrink-0" style={{ color: 'var(--ink-dim)' }}>Tambah lagu ke album</label>
                    <select
                      id="album-tujuan"
                      className="input flex-1 min-w-0 px-2.5 py-1.5 text-[12.5px]"
                      value={addTarget.id}
                      onChange={(e) => setAddTargetId(e.target.value)}
                    >
                      {playlists.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}{activePlaylist?.id === p.id ? ' (sedang diputar)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <form onSubmit={addSong} className="mb-3">
                    <div className="flex gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search size={15} style={{ color: 'var(--ink-faint)', position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                        <input
                          className="input w-full pl-9 pr-3 py-2.5 text-sm"
                          placeholder="Cari judul lagu atau tempel link YouTube"
                          value={songInput}
                          onChange={(e) => setSongInput(e.target.value)}
                          autoCapitalize="off"
                          autoCorrect="off"
                        />
                      </div>
                      <button type="submit" disabled={addingSong || !songInput.trim()} className="btn-ghost px-3 py-2.5 text-[12.5px] flex items-center gap-1.5 shrink-0" title="Tambah langsung sebagai teks/link">
                        {addingSong ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Tambah
                      </button>
                    </div>
                  </form>
                  {songError && (
                    <p className="text-[12.5px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(224,90,90,0.1)', color: '#e05a5a' }}>{songError}</p>
                  )}

                  {/* hasil pencarian YouTube */}
                  {ytSearching && (
                    <div className="flex items-center gap-2 text-[12.5px] mb-3 px-1" style={{ color: 'var(--ink-faint)' }}>
                      <Loader2 size={13} className="animate-spin" /> Mencari di YouTube...
                    </div>
                  )}
                  {!ytSearching && ytError && (
                    <p className="text-[12px] mb-3 px-3 py-2 rounded-lg" style={{ background: 'var(--bg)', color: 'var(--ink-dim)' }}>{ytError}</p>
                  )}
                  {ytPreview && (
                    <div className="rounded-xl p-2.5 mb-3" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
                      <p className="text-[11.5px] mb-2" style={{ color: 'var(--ink-faint)' }}>Link YouTube terdeteksi</p>
                      <div className="flex items-center gap-3">
                        <div className="relative w-[104px] h-[58px] rounded-lg overflow-hidden shrink-0" style={{ background: '#000' }}>
                          <img src={ytPreview.thumbnail} alt={ytPreview.title} className="w-full h-full object-cover" loading="lazy" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium line-clamp-2 leading-snug">{ytPreview.title}</p>
                          <p className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--ink-faint)' }}>{ytPreview.uploader}</p>
                        </div>
                        <button
                          type="button"
                          disabled={addingSong}
                          onClick={() => addYouTubeVideo(ytPreview)}
                          className="btn-primary px-3 py-1.5 text-[12px] inline-flex items-center gap-1 shrink-0"
                        >
                          {addingSong ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Tambah
                        </button>
                      </div>
                    </div>
                  )}
                  {!ytSearching && ytResults.length > 0 && (
                    <div className="rounded-xl mb-3 overflow-hidden" style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}>
                      <p className="text-[11.5px] px-3 pt-2.5 pb-1.5" style={{ color: 'var(--ink-faint)' }}>Hasil YouTube — pilih lagu untuk masuk ke album "{addTarget.name}"</p>
                      <ul className="max-h-[420px] overflow-y-auto">
                        {ytResults.map((v) => {
                          const already = addTargetTracks.some((t) => t.youtube_url === v.url);
                          return (
                            <li key={v.id}>
                              <button
                                type="button"
                                disabled={addingSong}
                                onClick={() => addYouTubeVideo(v)}
                                className="w-full flex items-start gap-3 px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-60"
                                title={already ? 'Sudah ada di album ini' : `Tambah ke ${addTarget.name}`}
                              >
                                <div className="relative w-[112px] h-[63px] rounded-lg overflow-hidden shrink-0" style={{ background: '#000' }}>
                                  <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover" loading="lazy" />
                                  {v.duration > 0 && (
                                    <span className="absolute bottom-1 right-1 px-1 rounded text-[10px] font-mono-ui" style={{ background: 'rgba(0,0,0,0.82)', color: '#fff' }}>
                                      {formatDuration(v.duration)}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13px] font-medium leading-snug line-clamp-2">{v.title}</p>
                                  <p className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--ink-dim)' }}>{v.uploader}</p>
                                  {v.views > 0 && (
                                    <p className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>{formatViews(v.views)}</p>
                                  )}
                                </div>
                                <span
                                  className="shrink-0 mt-1 px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1"
                                  style={already
                                    ? { background: 'rgba(59,156,255,0.12)', color: '#3b9cff' }
                                    : { background: 'rgba(255,255,255,0.05)', color: 'var(--ink-dim)', border: '1px solid var(--line-strong)' }}
                                >
                                  {already ? <><Check size={11} /> Ada</> : <><Plus size={11} /> Pilih</>}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {activeTracks.length === 0 ? (
                    <p className="text-[13px] py-5 text-center rounded-xl" style={{ color: 'var(--ink-faint)', background: 'var(--bg)' }}>
                      Album "{addTarget.name}" masih kosong. Cari lagu di atas untuk menambah.
                    </p>
                  ) : (
                    <>
                      <p className="text-[11.5px] mb-1.5 px-0.5" style={{ color: 'var(--ink-faint)' }}>
                        Geser ikon titik untuk pindah urutan lagu. Geser lagu ke kiri lalu tekan ikon hapus untuk menghapus.
                      </p>
                      <ul ref={trackListRef} className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                        {activeTracks.map((t, i) => (
                          <TrackItem
                            key={t.id}
                            track={t}
                            index={i}
                            dragging={dragIndex === i}
                            onGripDown={onGripDown}
                            onGripMove={onGripMove}
                            onGripUp={onGripUp}
                            onDelete={removeSong}
                          />
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}

              {!activeRoomData.playlist_enabled && (
                <p className="mt-2.5 text-[12px]" style={{ color: 'var(--ink-faint)' }}>
                  Playlist sedang OFF. Nyalakan sakelar di atas agar album yang diputar tidak berbunyi.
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
