// Pencarian video YouTube langsung dari browser (tanpa API key).
// Memakai instance Piped publik yang mengizinkan CORS, dengan beberapa cadangan.

export interface YtVideo {
  id: string;
  title: string;
  uploader: string;
  duration: number; // detik, 0 jika tidak diketahui
  views: number; // 0 jika tidak diketahui
  thumbnail: string;
  url: string; // https://www.youtube.com/watch?v=...
}

const PIPED_APIS = [
  'https://pipedapi.ducks.party',
  'https://api.piped.private.coffee',
];

export function youtubeIdFromText(text: string): string | null {
  const m = text.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

function thumbFor(id: string) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

interface PipedItem {
  url?: string;
  type?: string;
  title?: string;
  uploaderName?: string;
  duration?: number;
  views?: number;
  isShort?: boolean;
}

async function fetchJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

interface ApiVideo {
  id?: string;
  title?: string;
  uploader?: string;
  duration?: number;
  views?: number;
}

function mapApiVideos(items: ApiVideo[]): YtVideo[] {
  const out: YtVideo[] = [];
  for (const it of items) {
    if (!it.id || !it.title) continue;
    out.push({
      id: it.id,
      title: it.title,
      uploader: it.uploader ?? '',
      duration: Number(it.duration) || 0,
      views: Number(it.views) || 0,
      thumbnail: thumbFor(it.id),
      url: `https://www.youtube.com/watch?v=${it.id}`,
    });
  }
  return out;
}

export async function searchYouTube(query: string): Promise<YtVideo[]> {
  const q = query.trim();
  if (!q) return [];
  // 1) Lewat server website sendiri (paling stabil, tanpa masalah CORS).
  try {
    const data = (await fetchJson(`/api/ytsearch?q=${encodeURIComponent(q)}`, 12000)) as { videos?: ApiVideo[] };
    const videos = mapApiVideos(data.videos ?? []);
    if (videos.length > 0) return videos;
  } catch {
    // coba cara cadangan di browser
  }
  // 2) Langsung ke instance Piped publik dari browser.
  let lastError: unknown = null;
  for (const base of PIPED_APIS) {
    try {
      const data = (await fetchJson(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`)) as { items?: PipedItem[] };
      const items = (data.items ?? []).filter((it) => it.type === 'stream' && !it.isShort && typeof it.url === 'string');
      const videos: YtVideo[] = [];
      for (const it of items) {
        const id = youtubeIdFromText(it.url ?? '');
        if (!id || !it.title) continue;
        videos.push({
          id,
          title: it.title,
          uploader: it.uploaderName ?? '',
          duration: Number(it.duration) || 0,
          views: Number(it.views) || 0,
          thumbnail: thumbFor(id),
          url: `https://www.youtube.com/watch?v=${id}`,
        });
        if (videos.length >= 12) break;
      }
      if (videos.length > 0) return videos;
      lastError = new Error('empty');
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error && lastError.message !== 'empty' ? lastError : new Error('no results');
}

export async function fetchYouTubePreview(id: string): Promise<YtVideo | null> {
  const url = `https://www.youtube.com/watch?v=${id}`;
  try {
    const data = (await fetchJson(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, 6000)) as {
      title?: string;
      author_name?: string;
    };
    if (!data.title) return null;
    return {
      id,
      title: data.title,
      uploader: data.author_name ?? '',
      duration: 0,
      views: 0,
      thumbnail: thumbFor(id),
      url,
    };
  } catch {
    // coba cadangan
  }
  try {
    const data = (await fetchJson(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, 6000)) as {
      title?: string;
      author_name?: string;
    };
    if (!data.title) return null;
    return {
      id,
      title: data.title,
      uploader: data.author_name ?? '',
      duration: 0,
      views: 0,
      thumbnail: thumbFor(id),
      url,
    };
  } catch {
    return null;
  }
}

export function formatDuration(sec: number) {
  if (!sec || sec < 0) return '';
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

export function formatViews(n: number) {
  if (!n) return '';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace('.0', '').replace('.', ',')} M tayangan`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.0', '').replace('.', ',')} jt tayangan`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.0', '').replace('.', ',')} rb tayangan`;
  return `${n} tayangan`;
}
