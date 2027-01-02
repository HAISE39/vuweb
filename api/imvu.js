// Ambil gambar room dan foto profil IMVU lewat server (Vercel function).
// Sumber: REST API publik IMVU (https://api.imvu.com) yang bisa dipanggil tanpa login.
// - ?room=<imvu_room_id>  -> nama room, gambar room, pemilik, jumlah orang
// - ?user=<username>      -> foto profil, nama tampilan, status online

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TTL_MS = 10 * 60 * 1000;
const cache = new Map();

function cached(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function store(key, value) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) {
    const first = cache.keys().next().value;
    cache.delete(first);
  }
  return value;
}

function imageUrl(value) {
  let url = String(value || '').trim();
  if (!url) return '';
  if (url.startsWith('//')) url = `https:${url}`;
  if (/^http:\/\//i.test(url)) url = `https://${url.slice(7)}`;
  if (!/^https:\/\//i.test(url)) return '';
  return url;
}

// Gambar room bisa ada di beberapa field berbeda. Ambil yang pertama terisi.
const ROOM_IMAGE_FIELDS = ['image_url', 'themed_image_url', 'thumbnail_url', 'thumb_url', 'image', 'picture_url'];

function pickRoomImage(info) {
  for (const field of ROOM_IMAGE_FIELDS) {
    const url = imageUrl(info?.[field]);
    if (url) return url;
  }
  return '';
}

async function fetchJson(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function roomIdFromInput(value) {
  const text = String(value || '').trim();
  const match = text.match(/([0-9]+(?:-[0-9]+)?)/);
  return match ? match[1] : '';
}

async function lookupRoom(input) {
  const roomId = roomIdFromInput(input);
  if (!roomId) return null;
  const key = `room:${roomId}`;
  const hit = cached(key);
  if (hit) return hit;
  const data = await fetchJson(`https://api.imvu.com/room/room-${roomId}`);
  const nodes = data?.denormalized || {};
  const nodeKey = Object.keys(nodes).find((k) => /\/room\/room-[^/]+$/i.test(k));
  const info = nodeKey ? nodes[nodeKey]?.data || {} : {};
  const image = pickRoomImage(info);
  const result = {
    id: roomId,
    name: String(info.name || ''),
    image,
    owner: String(info.owner_avatarname || ''),
    occupancy: Number(info.occupancy) || 0,
    capacity: Number(info.capacity) || 0,
  };
  return store(key, result);
}

async function lookupUser(input) {
  const username = String(input || '').trim().slice(0, 60);
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(username)) return null;
  const key = `user:${username.toLowerCase()}`;
  const hit = cached(key);
  if (hit) return hit;
  const data = await fetchJson(`https://api.imvu.com/user?username=${encodeURIComponent(username)}`);
  const nodes = data?.denormalized || {};
  const nodeKey =
    Object.keys(nodes).find((k) => /\/user\/user-[^/]+$/i.test(k) && String(nodes[k]?.data?.username || '').toLowerCase() === username.toLowerCase()) ||
    Object.keys(nodes).find((k) => /\/user\/user-[^/]+$/i.test(k));
  const info = nodeKey ? nodes[nodeKey]?.data || {} : {};
  const result = {
    username: String(info.username || username),
    displayName: String(info.display_name || ''),
    image: imageUrl(info.thumbnail_url),
    online: Boolean(info.online),
    cid: String(info.legacy_cid || ''),
  };
  return store(key, result);
}

export default async function handler(req, res) {
  const room = typeof req.query?.room === 'string' ? req.query.room : '';
  const user = typeof req.query?.user === 'string' ? req.query.user : '';
  if (!room && !user) {
    res.status(400).json({ error: 'parameter kosong' });
    return;
  }
  try {
    if (user) {
      const result = await lookupUser(user);
      if (!result) {
        res.status(404).json({ error: 'user tidak ditemukan', user: null });
        return;
      }
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=1800');
      res.status(200).json({ user: result });
      return;
    }
    const result = await lookupRoom(room);
    if (!result) {
      res.status(404).json({ error: 'room tidak ditemukan', room: null });
      return;
    }
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    res.status(200).json({ room: result });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ error: 'gagal mengambil data IMVU', room: null, user: null });
  }
}
