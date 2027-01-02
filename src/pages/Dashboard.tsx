import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Plus, Copy, Check, Bell, LogOut, Link2, ChevronRight, Clock, Radio, Activity,
  ListChecks, ArrowLeft, ShieldCheck, Play, Home, UserRound, ArrowUpRight, Sparkles,
} from 'lucide-react';
import { getImvuRoomMedia, getImvuUserMedia, type ImvuRoomMedia, type ImvuUserMedia } from '@/lib/imvuMedia';
import { useAuth } from '@/lib/auth';
import {
  supabase, MAX_ROOMS, buildStreamUrl, buildCustomLinkUrl, CUSTOM_NAME_RE, CUSTOM_NAME_RESERVED, ADMIN_EMAIL,
} from '@/lib/supabase';
import type { Buyer, BotRoom, Playlist, PlaylistTrack, ActivityEntry, CustomLink } from '@/lib/types';
import { useScrolled } from '@/lib/hooks';
import { INSTAGRAM_URL } from '@/lib/site';
import { BottomNav, Fab, PullToRefresh } from '@/components/mobile';
import { ConfirmDialog } from '@/components/overlay';
import { EmptyState, EqualizerBars, Spinner, VellixMark, timeAgo } from '@/components/ui';
import { RoomCarousel } from './dashboard/RoomCarousel';
import { RoomSheet } from './dashboard/RoomSheet';
import { AddRoomSheet, LinkSheet, NotificationsSheet, ProfileSheet } from './dashboard/DashboardSheets';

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
  const scrolled = useScrolled(10);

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
  const [addTargetId, setAddTargetId] = useState('');
  const [roomCarousel, setRoomCarousel] = useState(0);

  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showLinkPrompt, setShowLinkPrompt] = useState(false);
  const [linkPromptDone, setLinkPromptDone] = useState(false);
  const [linkRoomId, setLinkRoomId] = useState('');

  const [copied, setCopied] = useState<string | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<BotRoom | null>(null);
  const [albumToDelete, setAlbumToDelete] = useState<Playlist | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [roomMedia, setRoomMedia] = useState<Record<string, ImvuRoomMedia | null>>({});
  const [profileMedia, setProfileMedia] = useState<ImvuUserMedia | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const [activeNav, setActiveNav] = useState<'home' | 'rooms'>('home');
  const roomsRef = useRef<HTMLElement>(null);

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

  const retryRoomMedia = useCallback((room: BotRoom) => {
    const tries = roomMediaRetries.current[room.id] ?? 0;
    if (tries >= 3) return;
    roomMediaRetries.current[room.id] = tries + 1;
    window.clearTimeout(roomMediaTimers.current[room.id]);
    roomMediaTimers.current[room.id] = window.setTimeout(() => loadRoomMedia(room, true), 1500 * (tries + 1));
  }, [loadRoomMedia]);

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

  // Bottom nav section tracking (hanya untuk mobile).
  useEffect(() => {
    const el = roomsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setActiveNav(entry.isIntersecting ? 'rooms' : 'home');
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loading, rooms.length]);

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

  // Album tujuan untuk lagu baru. Default: album yang sedang diputar.
  const addTarget = useMemo(
    () => playlists.find((p) => p.id === addTargetId) ?? activePlaylist ?? playlists[0] ?? null,
    [playlists, addTargetId, activePlaylist]
  );
  const targetTracks = useMemo(
    () => (addTarget ? tracks.filter((t) => t.playlist_id === addTarget.id) : []),
    [tracks, addTarget]
  );

  const openRoom = (room: BotRoom) => {
    setAddTargetId('');
    setActiveRoom(room.id);
  };

  const addRoom = async (labelRaw: string, rawInput: string): Promise<string | null> => {
    if (!targetBuyer) return 'Data buyer belum siap. Coba lagi.';
    const label = labelRaw.trim();
    const input = rawInput.trim();
    const urlMatch = input.match(/\/rooms?\/(?:room-)?([0-9]+(?:-[0-9]+)?)/i);
    const roomId = urlMatch ? urlMatch[1] : input;
    if (!roomId) return 'ID room IMVU wajib diisi (contoh: 123456-1).';
    if (!/^[0-9]+(-[0-9]+)?$/.test(roomId)) return 'Format ID room: angka, boleh dengan strip. Contoh: 123456-1';

    const { error: err } = await supabase.from('bot_rooms').insert({
      buyer_id: targetBuyer.id,
      label: label || `room${rooms.length + 1}`,
      imvu_room_id: roomId,
      stream_url: buildStreamUrl(roomId, buyerPanel),
    });
    if (err) {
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
      return reason;
    }
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id,
      actor,
      message: `Room baru didaftarkan: ${label || `room${rooms.length + 1}`} (${roomId})`,
    });
    loadAll();
    return null;
  };

  const confirmRemoveRoom = async () => {
    if (!roomToDelete || !targetBuyer) return;
    setDeleting(true);
    const room = roomToDelete;
    await supabase.from('bot_rooms').delete().eq('id', room.id);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id,
      actor,
      message: `Room dihapus: ${room.label} (${room.imvu_room_id})`,
    });
    if (activeRoom === room.id) setActiveRoom(null);
    setDeleting(false);
    setRoomToDelete(null);
    loadAll();
  };

  const togglePlaylist = async (room: BotRoom) => {
    await supabase.from('bot_rooms').update({ playlist_enabled: !room.playlist_enabled }).eq('id', room.id);
    loadAll();
  };

  const createAlbum = async (name: string): Promise<string | null> => {
    if (!activeRoom) return 'Room belum dipilih.';
    const { data: created, error: err } = await supabase
      .from('playlists')
      .insert({ room_id: activeRoom, name })
      .select('*')
      .single();
    if (err || !created) {
      if (/duplicate key|unique/i.test(err?.message || '')) return 'Nama album itu sudah ada di room ini.';
      if (/does not exist|could not find the table|schema cache/i.test(err?.message || '')) return 'Tabel album belum ada. Jalankan file SQL migrasi playlists dulu di Supabase.';
      if (/row-level security|permission/i.test(err?.message || '')) return 'Database menolak. Pastikan migrasi playlists sudah dijalankan di Supabase.';
      return 'Gagal membuat album: ' + (err?.message || 'Coba lagi.');
    }

    // Album baru langsung dipilih supaya bisa langsung ditambah lagu.
    const playlist = created as Playlist;
    await supabase.from('bot_rooms').update({ active_playlist_id: playlist.id }).eq('id', activeRoom);
    setAddTargetId(playlist.id);
    if (targetBuyer) {
      await supabase.from('activity_log').insert({
        buyer_id: targetBuyer.id, room_id: activeRoom, actor,
        message: `Album baru dibuat: ${playlist.name} di ${activeRoomData?.label ?? 'room'}.`,
      });
    }
    await loadAll();
    await loadRoomContent(activeRoom);
    return null;
  };

  const playAlbum = async (playlist: Playlist) => {
    if (!activeRoom || !targetBuyer) return;
    await supabase.from('bot_rooms').update({ active_playlist_id: playlist.id }).eq('id', activeRoom);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id, room_id: activeRoom, actor,
      message: `Album diputar: ${playlist.name} di ${activeRoomData?.label ?? 'room'}.`,
    });
    await loadAll();
    await loadRoomContent(activeRoom);
  };

  const confirmRemoveAlbum = async () => {
    if (!albumToDelete) return;
    setDeleting(true);
    await supabase.from('playlists').delete().eq('id', albumToDelete.id);
    setDeleting(false);
    setAlbumToDelete(null);
    await loadAll();
    if (activeRoom) await loadRoomContent(activeRoom);
  };

  const insertTrack = async (title: string, url: string): Promise<string | null> => {
    if (!activeRoom || !addTarget || !targetBuyer) return 'Pilih album tujuan dulu.';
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
    if (err) return 'Gagal menambah lagu: ' + (err.message || 'Coba lagi.');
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
    return null;
  };

  const removeSong = async (track: PlaylistTrack) => {
    await supabase.from('playlist_tracks').delete().eq('id', track.id);
    setTracks((prev) => prev.filter((t) => t.id !== track.id));
    setTrackCounts((prev) => (activeRoom ? { ...prev, [activeRoom]: Math.max(0, (prev[activeRoom] ?? 1) - 1) } : prev));
  };

  // Urutan lagu di album: simpan urutan baru di memori lalu tulis posisi baru ke database.
  const applyTrackOrder = (ordered: PlaylistTrack[]) => {
    const orderedIds = ordered.map((t) => t.id);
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

  const persistOrder = async (orderedIds: string[]) => {
    const byId = new Map(targetTracks.map((t) => [t.id, t]));
    const ordered = orderedIds.map((id) => byId.get(id)).filter((t): t is PlaylistTrack => Boolean(t));
    applyTrackOrder(ordered);
    await Promise.all(
      orderedIds.map((id, i) => supabase.from('playlist_tracks').update({ position: i }).eq('id', id))
    );
  };

  const createName = async (nameRaw: string, roomId: string): Promise<string | null> => {
    if (!targetBuyer) return 'Data buyer belum siap. Coba lagi.';
    if (!roomId) return 'Tambah room dulu sebelum membuat nama link radio.';
    const name = nameRaw.trim().toLowerCase();
    if (!CUSTOM_NAME_RE.test(name) || CUSTOM_NAME_RESERVED.includes(name)) {
      return 'Nama 3-30 karakter: huruf kecil, angka, atau tanda -. Contoh: haise';
    }
    const { error: err } = await supabase.from('custom_links').insert({
      buyer_id: targetBuyer.id,
      room_id: roomId,
      name,
      panel: buyerPanel,
    });
    if (err) {
      if (/duplicate key|unique/i.test(err.message)) return 'Nama itu sudah dipakai. Coba nama lain.';
      if (/row-level security|permission/i.test(err.message)) return 'Database menolak. Pastikan file SQL migrasi custom_links sudah dijalankan di Supabase.';
      return 'Gagal menyimpan nama: ' + (err.message || 'Coba lagi.');
    }
    const room = rooms.find((r) => r.id === roomId);
    await supabase.from('activity_log').insert({
      buyer_id: targetBuyer.id, room_id: roomId, actor,
      message: `Nama link radio dibuat: ${name}.vellixao.my.id untuk ${room?.label ?? 'room'}.`,
    });
    setShowLinkPrompt(false);
    await loadAll();
    return null;
  };

  const adminRenameLink = async (nameRaw: string): Promise<string | null> => {
    if (!targetBuyer) return 'Data buyer belum siap.';
    const name = nameRaw.trim().toLowerCase();
    if (!CUSTOM_NAME_RE.test(name) || CUSTOM_NAME_RESERVED.includes(name)) {
      return 'Nama 3-30 karakter: huruf kecil, angka, atau tanda -. Contoh: haise';
    }
    const { error: err } = await supabase.rpc('admin_update_custom_link', {
      p_buyer_id: targetBuyer.id,
      p_name: name,
    });
    if (err) {
      if (/name taken/i.test(err.message)) return 'Nama itu sudah dipakai buyer lain.';
      if (/does not exist/i.test(err.message)) return 'Fungsi admin belum ada. Jalankan migrasi playlists/album & admin tools dulu.';
      return 'Gagal mengganti nama: ' + err.message;
    }
    await loadAll();
    return null;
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
        <div className="flex min-h-screen items-center justify-center px-5">
          <div className="card w-full max-w-sm p-8 text-center">
            <p className="mb-2 font-display text-lg font-bold">Buyer tidak ditemukan</p>
            <a href="/adm" className="btn-primary inline-flex px-4 py-2.5 text-sm">Kembali ke admin</a>
          </div>
        </div>
      );
    }
    return <Spinner label="Memuat dashboard..." />;
  }
  if (loading) return <Spinner label="Memuat room kamu..." />;

  const maxRooms = targetBuyer.max_rooms ?? MAX_ROOMS;
  const atLimit = rooms.length >= maxRooms;
  const customRoom = customLink ? rooms.find((r) => r.id === customLink.room_id) ?? null : null;
  const customUrl = customLink ? buildCustomLinkUrl(customLink.name, customRoom?.imvu_room_id) : '';
  const displayName = targetBuyer.imvu_id || targetBuyer.display_name || 'Panel';
  const panel1Available = buyerPanel === 'panel1';
  const planName = targetBuyer.plan === 'pro' ? 'Pro' : 'Basic';
  const expiry = formatExpiry(targetBuyer.expired_at);
  const featuredRoom = rooms[roomCarousel] ?? null;
  const featuredMedia = featuredRoom ? roomMedia[featuredRoom.id] ?? null : null;

  const stats = [
    { label: 'Room aktif', value: `${rooms.length}/${maxRooms}`, icon: Radio },
    { label: 'Lagu album', value: String(totalTracks), icon: ListChecks },
    { label: 'Nama radio', value: customLink ? customLink.name : '—', icon: Link2 },
  ];

  return (
    <div className="min-h-screen">
      {/* ---------- Sticky header ---------- */}
      <header className="site-header sticky top-0 z-40" data-scrolled={scrolled}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <VellixMark size={34} />
            <div className="min-w-0">
              <p className="font-display text-[15px] font-extrabold leading-none tracking-tight">VELLIXAO</p>
              <p className="mt-1 truncate text-[10px] font-medium uppercase tracking-[0.16em] text-faint">
                {isAdminView ? 'Mode admin' : `Paket ${planName} · Panel ${buyerPanel === 'panel2' ? '2' : '1'}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={openNotifications}
              className="btn-ghost relative h-10 w-10 !rounded-full"
              aria-label={`Notifikasi${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
              title="Notifikasi"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold" style={{ background: 'rgb(var(--c-accent))', color: '#161407', boxShadow: '0 0 12px rgb(212 255 79 / 0.6)' }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 rounded-full border border-line-strong bg-white/[0.03] p-1 transition-colors hover:border-brand/55 sm:pr-3"
              aria-label="Buka profil"
              title="Profil"
            >
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full" style={{ background: 'rgb(var(--c-raised))' }}>
                {profileMedia?.image ? (
                  <img src={profileMedia.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-[11px] font-semibold text-dim">{displayName.slice(0, 2).toUpperCase()}</span>
                )}
              </span>
              <span className="hidden max-w-[110px] truncate text-[12.5px] font-medium sm:block">{displayName}</span>
            </button>

            {isAdminView ? (
              <a href="/adm" className="btn-ghost h-10 px-3 text-[12.5px]" aria-label="Kembali ke admin">
                <ArrowLeft size={14} /> <span className="hidden sm:inline">Admin</span>
              </a>
            ) : (
              <button onClick={signOut} className="btn-ghost hidden h-10 w-10 !rounded-full md:inline-flex" aria-label="Keluar" title="Keluar">
                <LogOut size={15} />
              </button>
            )}
          </div>
        </div>
      </header>

      <PullToRefresh onRefresh={refreshAll}>
        <main className="mx-auto max-w-6xl px-4 pb-36 pt-4 sm:px-6 sm:pt-6 md:pb-24">
          {/* ---------- Banners ---------- */}
          {isAdminView && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[18px] border p-3.5" style={{ borderColor: 'rgb(212 255 79 / 0.35)', background: 'rgb(212 255 79 / 0.06)' }}>
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
              <p className="text-[12.5px] leading-snug text-dim">
                Mode admin: kamu membuka panel milik <span className="font-mono text-accent">{targetBuyer.imvu_id || targetBuyer.email}</span>.
                Semua perubahan tercatat atas nama admin.
              </p>
            </div>
          )}

          {expiry.expired && (
            <div className="mb-4 flex items-start gap-2.5 rounded-[18px] border p-3.5" style={{ borderColor: 'rgb(255 77 94 / 0.4)', background: 'rgb(255 77 94 / 0.08)' }}>
              <Clock size={16} className="mt-0.5 shrink-0 text-danger" />
              <p className="text-[12.5px] leading-snug text-dim">
                Masa aktif bot sudah habis{expiry.dateText ? ` (${expiry.dateText})` : ''}. Bot keluar dari room kamu sampai diperpanjang.{' '}
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
                  Hubungi admin di Instagram @vellix_cc
                </a>.
              </p>
            </div>
          )}

          {/* ---------- Hero deck (signature) ---------- */}
          <section className="relative mb-7">
            <div className="grid-tex relative overflow-hidden rounded-[30px] border border-line-strong/70">
              {featuredRoom && (
                <img
                  src={featuredMedia?.image || '/room-placeholder.png'}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 h-full w-full object-cover opacity-40"
                />
              )}
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(100deg, rgb(10 8 17 / 0.95) 0%, rgb(10 8 17 / 0.78) 46%, rgb(10 8 17 / 0.3) 100%)' }}
              />

              <div className="relative flex flex-col gap-7 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 max-w-xl">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span
                      className="badge"
                      style={{
                        background: 'rgb(10 8 17 / 0.55)',
                        color: featuredRoom?.playlist_enabled ? 'rgb(var(--c-accent))' : 'rgb(var(--c-dim))',
                        border: `1px solid ${featuredRoom?.playlist_enabled ? 'rgb(212 255 79 / 0.35)' : 'rgb(var(--c-line-strong))'}`,
                      }}
                    >
                      <span className={`lamp ${featuredRoom?.playlist_enabled ? 'lamp-pulse' : 'lamp-off'}`} />
                      {featuredRoom ? (featuredRoom.playlist_enabled ? 'ON AIR' : 'SIAGA') : 'BELUM ADA ROOM'}
                    </span>
                    <span className="badge border border-line-strong bg-[rgb(10_8_17/0.55)] text-dim">
                      Panel {buyerPanel === 'panel2' ? '2' : '1'}
                    </span>
                    {featuredRoom && (
                      <span className="badge border border-line-strong bg-[rgb(10_8_17/0.55)] text-dim">
                        ID {featuredRoom.imvu_room_id}
                      </span>
                    )}
                  </div>

                  <p className="kicker mb-2">Panel milik {displayName}</p>
                  <h1 className="font-display text-[1.75rem] font-extrabold leading-[1.05] tracking-tight sm:text-[2.4rem] text-balance">
                    {rooms.length === 0 ? (
                      'Daftarkan room pertamamu.'
                    ) : (
                      <>Bot jaga <span className="chrome-text">{rooms.length} dari {maxRooms}</span> room kamu.</>
                    )}
                  </h1>
                  <p className="mt-3 max-w-md text-[13px] leading-relaxed text-dim text-pretty">
                    {rooms.length === 0
                      ? 'Begitu room terdaftar, bot langsung stay di sana dan siap memutar lagu dari album yang kamu susun.'
                      : featuredRoom
                        ? `Room terdepan: ${featuredRoom.label}. Ketuk untuk atur album, link stream, dan playlist otomatis.`
                        : ''}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {featuredRoom ? (
                      <button type="button" onClick={() => openRoom(featuredRoom)} className="btn-primary px-4 py-2.5 text-[13px]">
                        <Play size={14} /> Kelola {featuredRoom.label}
                      </button>
                    ) : (
                      <button type="button" onClick={() => setShowAddRoom(true)} className="btn-primary px-4 py-2.5 text-[13px]">
                        <Plus size={15} /> Tambah room pertama
                      </button>
                    )}
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRoomCarousel((i) => (i + 1) % rooms.length)}
                        className="btn-ghost px-4 py-2.5 text-[13px]"
                      >
                        Room berikutnya <ChevronRight size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Console chip (desktop) */}
                <div className="hidden items-center gap-3 rounded-[22px] border border-white/10 bg-black/30 px-4 py-3 backdrop-blur-md lg:flex">
                  <span
                    className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                    style={{ background: 'conic-gradient(from 210deg, rgb(var(--c-brand)), #2a1c3f 35%, rgb(var(--c-brand)) 70%, #2a1c3f)', boxShadow: '0 0 22px -6px rgb(var(--c-brand) / 0.9)' }}
                  >
                    <span className="h-3 w-3 rounded-full border border-white/50 bg-bg" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-faint">Sedang siaran</p>
                    <p className="max-w-[150px] truncate font-display text-[14px] font-semibold">{featuredRoom ? featuredRoom.label : '—'}</p>
                  </div>
                  <EqualizerBars bars={4} playing={Boolean(featuredRoom?.playlist_enabled)} />
                </div>
              </div>
            </div>

            {/* Overlapping stat rail */}
            <div className="relative z-10 -mt-5 mx-3 grid grid-cols-3 gap-1.5 rounded-[22px] border border-line-strong/60 bg-surface/90 p-1.5 shadow-2xl backdrop-blur-xl sm:mx-6">
              {stats.map((s) => (
                <div key={s.label} className="flex min-w-0 flex-col gap-1 rounded-[16px] bg-[rgb(7_5_12/0.45)] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3">
                  <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-brand/30 bg-brand/10 sm:inline-flex">
                    <s.icon size={15} className="text-accent" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[16px] font-bold leading-none tracking-tight sm:text-[17px]">{s.value}</span>
                    <span className="mt-1 block text-[9.5px] uppercase leading-[1.25] tracking-[0.06em] text-faint sm:text-[10px] sm:tracking-[0.12em]">{s.label}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* ---------- Main grid ---------- */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:items-start">
            {/* Rooms */}
            <section ref={roomsRef} id="rooms" className="min-w-0 scroll-mt-24">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="kicker mb-1.5">Siaran</p>
                  <h2 className="font-display text-[1.35rem] font-bold tracking-tight sm:text-[1.5rem]">Room kamu</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddRoom(true)}
                  disabled={atLimit}
                  className="btn-ghost hidden px-3.5 py-2.5 text-[12.5px] sm:inline-flex"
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
                    <button type="button" onClick={() => setShowAddRoom(true)} className="btn-primary px-5 py-3 text-sm">
                      <Plus size={15} /> Tambah room pertama
                    </button>
                  }
                />
              ) : (
                <div className="rounded-[28px] border border-line/80 bg-surface/40 p-2 sm:p-3">
                  <RoomCarousel
                    rooms={rooms}
                    roomMedia={roomMedia}
                    trackCounts={trackCounts}
                    index={roomCarousel}
                    onIndexChange={setRoomCarousel}
                    onOpen={openRoom}
                    onMediaError={retryRoomMedia}
                  />
                  <p className="mt-1.5 px-2 text-center text-[11.5px] text-faint">
                    Geser kartu atau tekan panah. Ketuk kartu tengah untuk kelola room.
                  </p>
                </div>
              )}
            </section>

            {/* Side column */}
            <div className="min-w-0 space-y-5">
              {/* radio link */}
              {panel1Available ? (
                customLink ? (
                  <div className="card relative overflow-hidden p-4 sm:p-5">
                    <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full" style={{ background: 'radial-gradient(circle, rgb(176 108 255 / 0.25), transparent 68%)' }} />
                    <div className="relative mb-3 flex items-center justify-between gap-2">
                      <p className="kicker flex items-center gap-2"><Link2 size={12} /> Nama link radio</p>
                      <span className="badge border border-line-strong bg-[rgb(7_5_12/0.45)] text-faint">Panel 1</span>
                    </div>
                    <p className="relative break-all font-display text-[1.3rem] font-bold leading-tight tracking-tight">
                      {customLink.name}<span className="text-dim">.vellixao.my.id</span>
                    </p>
                    <p className="relative mt-1 break-all font-mono text-[11.5px] text-faint">
                      {customUrl.replace('https://', '')}
                    </p>
                    <div className="relative mt-4 flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-[11.5px] text-faint">
                        {customRoom ? `Untuk room ${customRoom.label}` : 'Link radio aktif'}
                      </p>
                      <button type="button" onClick={() => copyText(customUrl, 'custom')} className="btn-soft px-3 py-2 text-[12px]">
                        {copied === 'custom' ? <Check size={13} /> : <Copy size={13} />}
                        {copied === 'custom' ? 'Tersalin' : 'Salin link'}
                      </button>
                    </div>
                  </div>
                ) : rooms.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => { setLinkRoomId(rooms[0].id); setShowLinkPrompt(true); }}
                    className="card card-hover relative w-full overflow-hidden p-4 text-left sm:p-5"
                    style={{ borderColor: 'rgb(176 108 255 / 0.4)' }}
                  >
                    <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[14px] border border-brand/35 bg-brand/15">
                      <Link2 size={17} className="text-accent" />
                    </span>
                    <span className="block font-display text-[16px] font-semibold tracking-tight">Atur nama link radio kamu</span>
                    <span className="mt-1 block max-w-xs text-[12.5px] leading-relaxed text-faint">
                      Belum diatur. Buat nama sekali, lalu pasang link-nya di radio IMVU.
                    </span>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent">
                      Atur sekarang <ArrowUpRight size={14} />
                    </span>
                  </button>
                ) : (
                  <div className="card flex items-start gap-3 p-4 sm:p-5">
                    <Sparkles size={16} className="mt-0.5 shrink-0 text-accent" />
                    <p className="text-[12.5px] leading-relaxed text-dim">
                      Tambah room dulu, lalu kamu bisa membuat nama link radio sendiri untuk dipasang di IMVU.
                    </p>
                  </div>
                )
              ) : (
                <div className="card flex items-start gap-3 p-4 sm:p-5">
                  <Link2 size={16} className="mt-0.5 shrink-0 text-accent" />
                  <p className="text-[12.5px] leading-relaxed text-dim">
                    Nama link radio hanya tersedia untuk Panel 1. Panel kamu sekarang Panel 2 — link stream room tetap bisa disalin dari detail room.
                  </p>
                </div>
              )}

              {/* activity */}
              <div className="card p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
                    <Activity size={15} className="text-accent" /> Aktivitas terbaru
                  </h2>
                  {activity.length > 0 && (
                    <button type="button" onClick={openNotifications} className="text-[12px] font-medium text-dim transition-colors hover:text-ink">
                      Semua
                    </button>
                  )}
                </div>
                {activity.length === 0 ? (
                  <p className="text-[12.5px] leading-relaxed text-faint">
                    Belum ada aktivitas. Tambah room atau putar album untuk melihat riwayatnya di sini.
                  </p>
                ) : (
                  <ol className="relative ml-1 border-l border-line pl-5">
                    {activity.slice(0, 3).map((a) => (
                      <li key={a.id} className="relative pb-4 last:pb-0">
                        <span
                          className="absolute -left-[25px] top-1 h-2 w-2 rounded-full"
                          style={{
                            background: a.actor === 'admin' ? 'rgb(var(--c-accent))' : 'rgb(var(--c-brand))',
                            boxShadow: a.actor === 'admin' ? '0 0 9px rgb(212 255 79 / 0.7)' : '0 0 9px rgb(176 108 255 / 0.7)',
                          }}
                          aria-hidden
                        />
                        <p className="line-clamp-2 text-[12.5px] leading-snug text-pretty">{a.message}</p>
                        <p className="mt-0.5 truncate font-mono text-[10.5px] text-faint">{a.actor} • {timeAgo(a.created_at)}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </main>
      </PullToRefresh>

      {!atLimit && (
        <Fab icon={Plus} label="Tambah room" hint={`Tambah room (${rooms.length}/${maxRooms})`} onClick={() => setShowAddRoom(true)} />
      )}

      <BottomNav
        items={[
          { id: 'home', label: 'Beranda', icon: Home },
          { id: 'rooms', label: 'Room', icon: Radio },
          { id: 'notif', label: 'Notif', icon: Bell, badge: unreadCount },
          { id: 'profile', label: 'Profil', icon: UserRound },
        ]}
        active={activeNav}
        onChange={(id) => {
          if (id === 'home') {
            setActiveNav('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (id === 'rooms') {
            setActiveNav('rooms');
            if (rooms.length === 0) setShowAddRoom(true);
            else roomsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (id === 'notif') {
            openNotifications();
          } else if (id === 'profile') {
            setProfileOpen(true);
          }
        }}
      />

      {/* ---------- Sheets ---------- */}
      <RoomSheet
        room={activeRoomData}
        media={activeRoomMedia}
        buyerPanel={buyerPanel}
        customLink={customLink}
        customRoom={customRoom}
        customUrl={customUrl}
        isAdminView={isAdminView}
        copied={copied}
        playlists={playlists}
        tracks={tracks}
        tracksLoading={tracksLoading}
        activePlaylist={activePlaylist}
        addTarget={addTarget}
        targetTracks={targetTracks}
        onClose={() => setActiveRoom(null)}
        onCopy={copyText}
        onTogglePlaylist={togglePlaylist}
        onOpenLinkPrompt={(roomId) => { setLinkRoomId(roomId); setShowLinkPrompt(true); }}
        onAdminRenameLink={adminRenameLink}
        onRequestDeleteRoom={(room) => setRoomToDelete(room)}
        onRefresh={refreshAll}
        onSelectTarget={setAddTargetId}
        onCreateAlbum={createAlbum}
        onPlayAlbum={playAlbum}
        onRequestDeleteAlbum={(p) => setAlbumToDelete(p)}
        onInsertTrack={insertTrack}
        onRemoveTrack={removeSong}
        onPersistOrder={persistOrder}
      />

      <AddRoomSheet
        open={showAddRoom}
        onClose={() => setShowAddRoom(false)}
        onSubmit={addRoom}
        roomsCount={rooms.length}
        maxRooms={maxRooms}
      />

      <LinkSheet
        open={showLinkPrompt}
        onClose={() => setShowLinkPrompt(false)}
        rooms={rooms}
        defaultRoomId={linkRoomId}
        onSubmit={createName}
      />

      <NotificationsSheet open={notifOpen} onClose={() => setNotifOpen(false)} activity={activity} />

      <ProfileSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        buyer={targetBuyer}
        displayName={displayName}
        profileMedia={profileMedia}
        expiry={expiry}
        roomsCount={rooms.length}
        customLink={customLink}
        buyerPanel={buyerPanel}
        planName={planName}
        isAdminView={isAdminView}
        onSignOut={signOut}
      />

      {/* ---------- Confirm dialogs ---------- */}
      <ConfirmDialog
        open={Boolean(roomToDelete)}
        title="Hapus room ini?"
        body={
          roomToDelete && customLink?.room_id === roomToDelete.id ? (
            <>Room <b className="text-ink">{roomToDelete.label}</b> akan dihapus bersama album dan lagunya. Nama link radio <b className="text-ink">{customLink.name}</b> juga ikut terhapus dan tidak bisa dipakai lagi.</>
          ) : (
            <>Room <b className="text-ink">{roomToDelete?.label}</b> ({roomToDelete?.imvu_room_id}) akan dihapus. Semua album dan lagunya juga ikut terhapus.</>
          )
        }
        confirmLabel="Hapus room"
        destructive
        busy={deleting}
        onCancel={() => setRoomToDelete(null)}
        onConfirm={confirmRemoveRoom}
      />

      <ConfirmDialog
        open={Boolean(albumToDelete)}
        title="Hapus album ini?"
        body={<>Album <b className="text-ink">{albumToDelete?.name}</b> beserta semua lagunya akan dihapus.</>}
        confirmLabel="Hapus album"
        destructive
        busy={deleting}
        onCancel={() => setAlbumToDelete(null)}
        onConfirm={confirmRemoveAlbum}
      />
    </div>
  );
}
