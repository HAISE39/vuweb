// Data contoh khusus preview desain (bukan data produksi).

export const buyerId = 'buyer-haise';

export const buyerRow = {
  id: buyerId,
  email: 'haise39@gmail.com',
  display_name: 'HAISE39',
  imvu_id: 'HAISE39',
  status: 'approved',
  plan_label: 'Pro',
  plan: 'pro',
  expired_at: new Date(Date.now() + 18 * 86400000).toISOString(),
  max_rooms: 5,
  rejected_reason: null,
  panel: 'panel1',
  approved_at: new Date(Date.now() - 40 * 86400000).toISOString(),
  created_at: new Date(Date.now() - 42 * 86400000).toISOString(),
  updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  room_count: 3,
};

const room1 = 'room-1-uuid';
const room2 = 'room-2-uuid';
const room3 = 'room-3-uuid';

export const rooms = [
  {
    id: room1, buyer_id: buyerId, label: 'Kelvin Lounge', imvu_room_id: '4957721-1',
    stream_url: 'https://stream.vellixao.my.id/4957721-1.mp3', playlist_enabled: true,
    active_playlist_id: 'pl-lofi', welcome_message: null,
    created_at: new Date(Date.now() - 40 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: room2, buyer_id: buyerId, label: 'Chill Corner', imvu_room_id: '4957722-1',
    stream_url: 'https://stream.vellixao.my.id/4957722-1.mp3', playlist_enabled: false,
    active_playlist_id: 'pl-chill', welcome_message: null,
    created_at: new Date(Date.now() - 28 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 5 * 3600000).toISOString(),
  },
  {
    id: room3, buyer_id: buyerId, label: 'Karaoke Night', imvu_room_id: '4957723-1',
    stream_url: 'https://stream.vellixao.my.id/4957723-1.mp3', playlist_enabled: true,
    active_playlist_id: 'pl-pop', welcome_message: null,
    created_at: new Date(Date.now() - 12 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 7200000).toISOString(),
  },
];

export const playlists = [
  { id: 'pl-lofi', room_id: room1, name: 'Lofi Malam', created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
  { id: 'pl-pop', room_id: room1, name: 'Pop Request', created_at: new Date(Date.now() - 20 * 86400000).toISOString() },
  { id: 'pl-chill', room_id: room1, name: 'Chill Vibes', created_at: new Date(Date.now() - 10 * 86400000).toISOString() },
  { id: 'pl-corner', room_id: room2, name: 'Acoustic Santai', created_at: new Date(Date.now() - 9 * 86400000).toISOString() },
  { id: 'pl-karaoke', room_id: room3, name: 'Karaoke Hits', created_at: new Date(Date.now() - 6 * 86400000).toISOString() },
];

type TrackSeed = { id: string; playlist_id: string; room_id: string; title: string; video: string; by: string; position: number };

const seeds: TrackSeed[] = [
  { id: 't1', playlist_id: 'pl-lofi', room_id: room1, title: 'lofi hip hop radio — beats to relax/study to', video: 'jfKfPfyJRdk', by: 'HAISE39', position: 0 },
  { id: 't2', playlist_id: 'pl-lofi', room_id: room1, title: 'Coffee Shop Vibes — Relaxing Jazz Instrumental', video: '35x4bB4R28g', by: 'HAISE39', position: 1 },
  { id: 't3', playlist_id: 'pl-lofi', room_id: room1, title: 'Rainy Night in Tokyo — Lo-Fi Chill Mix', video: 'lTRiuFIWV54', by: 'L14NN', position: 2 },
  { id: 't4', playlist_id: 'pl-lofi', room_id: room1, title: 'Midnight Study Session — Deep Focus Beats', video: '7NOSDKb0HlU', by: 'HAISE39', position: 3 },
  { id: 't5', playlist_id: 'pl-pop', room_id: room1, title: 'Blinding Lights', video: '4NRXx6U8ABQ', by: 'HAISE39', position: 0 },
  { id: 't6', playlist_id: 'pl-pop', room_id: room1, title: 'As It Was', video: 'HD6PVHaXzXg', by: 'L14NN', position: 1 },
  { id: 't7', playlist_id: 'pl-chill', room_id: room1, title: 'Sunset Drive — Chillwave Mix', video: 'DWcJFNfaw9c', by: 'HAISE39', position: 0 },
  { id: 't8', playlist_id: 'pl-corner', room_id: room2, title: 'Acoustic Morning', video: '5qap5aO4i9A', by: 'HAISE39', position: 0 },
  { id: 't9', playlist_id: 'pl-karaoke', room_id: room3, title: 'Karaoke Night Starter', video: '21X5lGlDOfg', by: 'HAISE39', position: 0 },
];

export const tracks = seeds.map((s) => ({
  id: s.id,
  room_id: s.room_id,
  playlist_id: s.playlist_id,
  title: s.title,
  youtube_url: `https://www.youtube.com/watch?v=${s.video}`,
  added_by: s.by,
  position: s.position,
  created_at: new Date(Date.now() - (10 + s.position) * 3600000).toISOString(),
}));

export const customLinks = [
  { id: 'link-1', buyer_id: buyerId, room_id: room1, name: 'haise', panel: 'panel1', created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
];

export const activity = [
  { id: 'a1', buyer_id: buyerId, room_id: room1, actor: 'admin', message: 'Masa aktif bot diperpanjang 30 hari (Paket Pro).', created_at: new Date(Date.now() - 25 * 60000).toISOString() },
  { id: 'a2', buyer_id: buyerId, room_id: room1, actor: 'HAISE39', message: 'Album diputar: Lofi Malam di Kelvin Lounge.', created_at: new Date(Date.now() - 95 * 60000).toISOString() },
  { id: 'a3', buyer_id: buyerId, room_id: room3, actor: 'HAISE39', message: 'Lagu ditambahkan ke Karaoke Night / Karaoke Hits: Karaoke Night Starter', created_at: new Date(Date.now() - 3 * 3600000).toISOString() },
  { id: 'a4', buyer_id: buyerId, room_id: room2, actor: 'HAISE39', message: 'Room baru didaftarkan: Chill Corner (4957722-1)', created_at: new Date(Date.now() - 28 * 86400000).toISOString() },
  { id: 'a5', buyer_id: buyerId, room_id: room1, actor: 'admin', message: 'Nama link radio dibuat: haise.vellixao.my.id untuk Kelvin Lounge.', created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
];

/* ---------------- Admin fixtures ---------------- */
const now = Date.now();
const adminSeed = [
  { id: buyerId, email: 'haise39@gmail.com', display_name: 'HAISE39', imvu_id: 'HAISE39', status: 'approved', plan: 'pro', expired_at: new Date(now + 18 * 86400000).toISOString(), max_rooms: 5, rejected_reason: null, approved_at: new Date(now - 40 * 86400000).toISOString(), created_at: new Date(now - 42 * 86400000).toISOString(), panel: 'panel1', room_count: 3 },
  { id: 'buyer-2', email: 'rizky.pratama@gmail.com', display_name: 'Rizky Pratama', imvu_id: 'RIZKY21', status: 'pending', plan: 'basic', expired_at: null, max_rooms: 3, rejected_reason: null, approved_at: null, created_at: new Date(now - 2 * 3600000).toISOString(), panel: 'panel1', room_count: 0 },
  { id: 'buyer-3', email: 'nabila.putri@gmail.com', display_name: 'Nabila Putri', imvu_id: 'NBLAA', status: 'pending', plan: 'basic', expired_at: null, max_rooms: 3, rejected_reason: null, approved_at: null, created_at: new Date(now - 7 * 3600000).toISOString(), panel: 'panel2', room_count: 0 },
  { id: 'buyer-4', email: 'devan.xyz@gmail.com', display_name: 'Devan', imvu_id: 'DEVANX', status: 'approved', plan: 'basic', expired_at: new Date(now + 4 * 86400000).toISOString(), max_rooms: 3, rejected_reason: null, approved_at: new Date(now - 20 * 86400000).toISOString(), created_at: new Date(now - 22 * 86400000).toISOString(), panel: 'panel2', room_count: 1 },
  { id: 'buyer-5', email: 'salsa.ayy@gmail.com', display_name: 'Salsa Ayy', imvu_id: 'SALSA_99', status: 'rejected', plan: 'basic', expired_at: null, max_rooms: 3, rejected_reason: 'ID IMVU tidak terdaftar di room buyer.', approved_at: null, created_at: new Date(now - 3 * 86400000).toISOString(), panel: 'panel1', room_count: 0 },
];

export const adminBuyers = [...adminSeed];

export const adminSlots = [
  { buyer_id: buyerId, room_id: room1, label: 'Kelvin Lounge', imvu_room_id: '4957721-1', playlist_enabled: true, active_playlist: 'Lofi Malam', album_count: 3, track_count: 4 },
  { buyer_id: buyerId, room_id: room2, label: 'Chill Corner', imvu_room_id: '4957722-1', playlist_enabled: false, active_playlist: 'Acoustic Santai', album_count: 1, track_count: 1 },
  { buyer_id: buyerId, room_id: room3, label: 'Karaoke Night', imvu_room_id: '4957723-1', playlist_enabled: true, active_playlist: 'Karaoke Hits', album_count: 1, track_count: 1 },
  { buyer_id: 'buyer-4', room_id: 'room-4-uuid', label: 'Devan Room', imvu_room_id: '5102233-1', playlist_enabled: true, active_playlist: 'Default', album_count: 1, track_count: 2 },
];

export const adminActivity = [
  { id: 'aa1', buyer_email: 'nabila.putri@gmail.com', actor: 'buyer', message: 'Pendaftaran baru: NBLAA (Nabila Putri).', created_at: new Date(now - 7 * 3600000).toISOString() },
  { id: 'aa2', buyer_email: 'rizky.pratama@gmail.com', actor: 'buyer', message: 'Pendaftaran baru: RIZKY21 (Rizky Pratama).', created_at: new Date(now - 2 * 3600000).toISOString() },
  { id: 'aa3', buyer_email: 'haise39@gmail.com', actor: 'admin', message: 'Masa aktif bot diperpanjang 30 hari (Paket Pro).', created_at: new Date(now - 25 * 60000).toISOString() },
  { id: 'aa4', buyer_email: 'haise39@gmail.com', actor: 'buyer', message: 'Album diputar: Lofi Malam di Kelvin Lounge.', created_at: new Date(now - 95 * 60000).toISOString() },
  { id: 'aa5', buyer_email: 'salsa.ayy@gmail.com', actor: 'admin', message: 'Pendaftaran SALSA_99 ditolak: ID IMVU tidak terdaftar di room buyer.', created_at: new Date(now - 3 * 86400000).toISOString() },
  { id: 'aa6', buyer_email: 'devan.xyz@gmail.com', actor: 'buyer', message: 'Room baru didaftarkan: Devan Room (5102233-1)', created_at: new Date(now - 4 * 86400000).toISOString() },
];

export const adminLinks: Record<string, { id: string; buyer_id: string; room_id: string | null; name: string; panel: string; created_at: string }> = {
  [buyerId]: { id: 'link-1', buyer_id: buyerId, room_id: room1, name: 'haise', panel: 'panel1', created_at: new Date(now - 30 * 86400000).toISOString() },
  'buyer-4': { id: 'link-4', buyer_id: 'buyer-4', room_id: 'room-4-uuid', name: 'devan', panel: 'panel2', created_at: new Date(now - 18 * 86400000).toISOString() },
};

export const roomMediaFixtures: Record<string, { id: string; name: string; image: string; owner: string; occupancy: number; capacity: number }> = {
  '4957721-1': { id: '4957721-1', name: 'Kelvin Lounge', image: '/preview/room-1.png', owner: 'HAISE39', occupancy: 12, capacity: 20 },
  '4957722-1': { id: '4957722-1', name: 'Chill Corner', image: '/preview/room-2.png', owner: 'HAISE39', occupancy: 5, capacity: 15 },
  '4957723-1': { id: '4957723-1', name: 'Karaoke Night', image: '/preview/room-3.png', owner: 'L14NN', occupancy: 8, capacity: 16 },
};

export const userMediaFixture = {
  username: 'haise39', displayName: 'HAISE39', image: '/preview/avatar.png', online: true, cid: 'preview',
};
