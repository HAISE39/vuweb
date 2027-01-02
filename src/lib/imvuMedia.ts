// Data tampilan IMVU (gambar room + foto profil) lewat /api/imvu.
// Hasil disimpan sementara di browser supaya tidak memanggil server berulang.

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
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

async function fetchCached<T>(key: string, url: string): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T | null>;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      return (data?.[key.startsWith('room:') ? 'room' : 'user'] as T | null) ?? null;
    })
    .catch(() => null);
  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function getImvuRoomMedia(imvuRoomId: string): Promise<ImvuRoomMedia | null> {
  const id = String(imvuRoomId || '').trim();
  if (!id) return Promise.resolve(null);
  return fetchCached<ImvuRoomMedia>(`room:${id}`, `/api/imvu?room=${encodeURIComponent(id)}`);
}

export function getImvuUserMedia(username: string): Promise<ImvuUserMedia | null> {
  const name = String(username || '').trim();
  if (!name) return Promise.resolve(null);
  return fetchCached<ImvuUserMedia>(`user:${name.toLowerCase()}`, `/api/imvu?user=${encodeURIComponent(name)}`);
}
