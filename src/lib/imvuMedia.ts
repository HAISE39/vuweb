// Data tampilan IMVU (gambar room + foto profil) lewat /api/imvu.
// Hasil sukses disimpan sementara di browser supaya tidak memanggil server berulang.
// Hasil gagal / kosong tidak disimpan, jadi bisa dicoba lagi.

export interface ImvuRoomMedia {
  id: string;
  name: string;
  image: string;
  owner: string;
  occupancy: number;
  capacity: number;
}

export interface ImvuUserMedia {
  username: string;
  displayName: string;
  image: string;
  online: boolean;
  cid: string;
}

const TTL_MS = 60 * 1000;

interface CacheEntry {
  at: number;
  promise: Promise<unknown>;
}

const cache = new Map<string, CacheEntry>();

async function fetchCached<T>(key: string, url: string, fresh = false): Promise<T | null> {
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T | null>;

  const field = key.startsWith('room:') ? 'room' : 'user';
  // Saat mencoba ulang, tambahkan penanda agar cache browser/CDN dilewati.
  const target = fresh ? `${url}${url.includes('?') ? '&' : '?'}fresh=${Date.now()}` : url;

  const promise = fetch(target, { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      const value = ((data?.[field] as T | null) ?? null) as T | null;
      if (!value) cache.delete(key);
      return value;
    })
    .catch(() => null);

  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function getImvuRoomMedia(imvuRoomId: string, fresh = false): Promise<ImvuRoomMedia | null> {
  const id = String(imvuRoomId || '').trim();
  if (!id) return Promise.resolve(null);
  return fetchCached<ImvuRoomMedia>(`room:${id}`, `/api/imvu?room=${encodeURIComponent(id)}`, fresh);
}

export function getImvuUserMedia(username: string): Promise<ImvuUserMedia | null> {
  const name = String(username || '').trim();
  if (!name) return Promise.resolve(null);
  return fetchCached<ImvuUserMedia>(`user:${name.toLowerCase()}`, `/api/imvu?user=${encodeURIComponent(name)}`);
}
