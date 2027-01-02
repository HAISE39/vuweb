// Pencarian YouTube lewat server (Vercel function), tanpa API key.
// Dicoba berurutan: halaman hasil YouTube -> API internal YouTube -> instance Piped publik.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PIPED_APIS = ['https://pipedapi.ducks.party', 'https://api.piped.private.coffee'];
const MAX_RESULTS = 12;

function thumbFor(id) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

function textOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.simpleText) return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r) => r.text || '').join('');
  return '';
}

function durationOf(node) {
  const text = textOf(node);
  if (!text) return 0;
  // Format durasi bisa "3:59" atau "3.59" (tergantung bahasa halaman).
  const sep = text.includes(':') ? ':' : '.';
  const parts = text.split(sep).map((n) => parseInt(n, 10));
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function viewsOf(node) {
  const text = textOf(node);
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return 0;
  // "1,2 jt" / "1.5 jt" / "1,2 rb" tidak dipakai di sini; yang diambil angka mentah.
  return parseInt(digits, 10);
}

function collectVideoRenderers(data) {
  const out = [];
  const stack = [data];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (node.videoRenderer) out.push(node.videoRenderer);
    for (const key in node) {
      if (key !== 'videoRenderer') stack.push(node[key]);
    }
  }
  return out;
}

function mapRenderers(renderers) {
  const videos = [];
  for (const v of renderers) {
    const id = v && typeof v.videoId === 'string' ? v.videoId : '';
    const title = textOf(v && v.title);
    if (!/^[\w-]{11}$/.test(id) || !title) continue;
    const duration = durationOf(v.lengthText || v.thumbnailOverlays);
    // Lewati siaran live (tidak ada durasi) karena tidak bisa diputar bot.
    if (!duration) continue;
    videos.push({
      id,
      title,
      uploader: textOf(v.ownerText || v.longBylineText),
      duration,
      views: viewsOf(v.viewCountText || v.shortViewCountText),
      thumbnail: thumbFor(id),
      url: `https://www.youtube.com/watch?v=${id}`,
    });
    if (videos.length >= MAX_RESULTS) break;
  }
  return videos;
}

async function fetchText(url, options, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function searchViaYouTubeHtml(q) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=id&gl=ID`;
  const html = await fetchText(url, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.5' },
  }, 8000);
  const m = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
  if (!m) return [];
  const data = JSON.parse(m[1]);
  return mapRenderers(collectVideoRenderers(data));
}

async function searchViaInnertube(q) {
  const body = JSON.stringify({
    context: {
      client: {
        clientName: 'WEB',
        clientVersion: '2.20241201.00.00',
        hl: 'id',
        gl: 'ID',
      },
    },
    query: q,
  });
  const text = await fetchText('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': UA,
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.5',
    },
    body,
  }, 8000);
  const data = JSON.parse(text);
  return mapRenderers(collectVideoRenderers(data));
}

function idFromPipedUrl(url) {
  const m = String(url || '').match(/(?:v=|\/)([\w-]{11})(?:[&?]|$)/);
  return m ? m[1] : '';
}

async function searchViaPiped(q) {
  for (const base of PIPED_APIS) {
    try {
      const text = await fetchText(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`, {
        headers: { 'User-Agent': UA },
      }, 8000);
      const data = JSON.parse(text);
      const videos = [];
      for (const it of data.items || []) {
        if (it.type !== 'stream' || it.isShort) continue;
        const id = idFromPipedUrl(it.url);
        if (!id || !it.title) continue;
        videos.push({
          id,
          title: it.title,
          uploader: it.uploaderName || '',
          duration: Number(it.duration) || 0,
          views: Number(it.views) || 0,
          thumbnail: thumbFor(id),
          url: `https://www.youtube.com/watch?v=${id}`,
        });
        if (videos.length >= MAX_RESULTS) break;
      }
      if (videos.length) return videos;
    } catch {
      // lanjut ke cadangan
    }
  }
  return [];
}

export default async function handler(req, res) {
  const q = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 200) : '';
  if (!q) {
    res.status(400).json({ error: 'query kosong', videos: [] });
    return;
  }
  const methods = [searchViaYouTubeHtml, searchViaInnertube, searchViaPiped];
  for (const fn of methods) {
    try {
      const videos = await fn(q);
      if (videos.length) {
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
        res.status(200).json({ videos });
        return;
      }
    } catch {
      // coba cara berikutnya
    }
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ error: 'tidak ada hasil', videos: [] });
}
