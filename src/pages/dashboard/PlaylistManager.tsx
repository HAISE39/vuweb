import { useEffect, useState } from 'react';
import {
  Disc3, Loader2, Plus, Play, Trash2, Search, Music2, Check, ListMusic,
} from 'lucide-react';
import type { Playlist, PlaylistTrack } from '@/lib/types';
import {
  searchYouTube, fetchYouTubePreview, youtubeIdFromText, formatDuration, formatViews, type YtVideo,
} from '@/lib/youtubeSearch';
import { Spinner } from '@/components/ui';
import { ConfirmDialog } from '@/components/overlay';
import { TrackList } from './TrackList';

export function PlaylistManager({
  playlists,
  tracks,
  loading,
  activePlaylist,
  addTarget,
  targetTracks,
  onSelectTarget,
  onCreateAlbum,
  onPlayAlbum,
  onRequestDeleteAlbum,
  onInsertTrack,
  onRemoveTrack,
  onPersistOrder,
}: {
  playlists: Playlist[];
  tracks: PlaylistTrack[];
  loading: boolean;
  activePlaylist: Playlist | null;
  addTarget: Playlist | null;
  targetTracks: PlaylistTrack[];
  onSelectTarget: (id: string) => void;
  onCreateAlbum: (name: string) => Promise<string | null>;
  onPlayAlbum: (p: Playlist) => void;
  onRequestDeleteAlbum: (p: Playlist) => void;
  onInsertTrack: (title: string, url: string) => Promise<string | null>;
  onRemoveTrack: (t: PlaylistTrack) => void;
  onPersistOrder: (orderedIds: string[]) => void;
}) {
  const [albumInput, setAlbumInput] = useState('');
  const [albumError, setAlbumError] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  const [songInput, setSongInput] = useState('');
  const [songError, setSongError] = useState('');
  const [addingSong, setAddingSong] = useState(false);
  const [ytResults, setYtResults] = useState<YtVideo[]>([]);
  const [ytPreview, setYtPreview] = useState<YtVideo | null>(null);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytError, setYtError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<PlaylistTrack | null>(null);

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

  const submitAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = albumInput.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!name) return setAlbumError('Nama album wajib diisi (maks 24 karakter).');
    setAlbumError('');
    setCreatingAlbum(true);
    const err = await onCreateAlbum(name);
    setCreatingAlbum(false);
    if (err) return setAlbumError(err);
    setAlbumInput('');
  };

  const submitSong = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = songInput.trim();
    if (!input || addingSong || !addTarget) return;
    setAddingSong(true);
    setSongError('');
    const videoId = youtubeIdFromText(input);
    let err: string | null;
    if (videoId) {
      const v = ytPreview && ytPreview.id === videoId ? ytPreview : null;
      err = await onInsertTrack(v ? v.title : `YouTube: ${videoId}`, `https://www.youtube.com/watch?v=${videoId}`);
    } else if (/^https?:\/\//i.test(input)) {
      err = await onInsertTrack(input, input);
    } else {
      err = await onInsertTrack(input, `yt:${input}`);
    }
    setAddingSong(false);
    if (err) {
      setSongError(err);
      return;
    }
    setSongInput('');
    setYtResults([]);
    setYtPreview(null);
    setYtError('');
  };

  const addYouTubeVideo = async (v: YtVideo) => {
    if (addingSong || !addTarget) return;
    setAddingSong(true);
    setSongError('');
    const err = await onInsertTrack(v.title, v.url);
    setAddingSong(false);
    if (err) setSongError(err);
  };

  if (loading) return <Spinner label="Memuat album..." />;

  return (
    <div className="space-y-4">
      {/* ---------- Album rack ---------- */}
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
            <ListMusic size={16} className="text-accent" /> Album / Playlist
          </h3>
          <span className="font-mono text-[11px] text-faint">
            {playlists.length} album · {tracks.length} lagu
          </span>
        </div>

        {playlists.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-line-strong/70 bg-[rgb(7_5_12/0.45)] p-5 text-center">
            <Disc3 size={22} className="mx-auto mb-2 text-accent opacity-90" />
            <p className="mb-1 text-[14px] font-medium">Belum ada album</p>
            <p className="mx-auto mb-4 max-w-xs text-[12.5px] leading-relaxed text-faint text-pretty">
              Buat album dulu (misalnya nama kategori musik). Setelah itu baru bisa menambah lagu.
            </p>
          </div>
        ) : (
          <div className="no-scrollbar -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1.5" role="list">
            {playlists.map((p) => {
              const isActive = activePlaylist?.id === p.id;
              const isTarget = addTarget?.id === p.id;
              const count = tracks.filter((t) => t.playlist_id === p.id).length;
              return (
                <div
                  key={p.id}
                  role="listitem"
                  className="w-[178px] shrink-0 snap-start rounded-[20px] border p-3 transition-colors"
                  style={{
                    background: isTarget
                      ? 'linear-gradient(180deg, rgb(176 108 255 / 0.18), rgb(var(--c-surface)))'
                      : 'rgb(var(--c-surface))',
                    borderColor: isTarget ? 'rgb(176 108 255 / 0.55)' : 'rgb(var(--c-line))',
                    boxShadow: isTarget ? '0 18px 34px -24px rgb(176 108 255 / 0.75)' : undefined,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTarget(p.id)}
                    aria-pressed={isTarget}
                    className="block w-full text-left"
                    title={`Pilih album ${p.name} untuk lagu baru`}
                  >
                    <span className="flex items-center justify-between">
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                        style={{
                          background: isActive
                            ? 'conic-gradient(from 210deg, rgb(var(--c-accent)), #2a1c3f 40%, rgb(var(--c-accent)) 75%, #2a1c3f)'
                            : 'rgb(var(--c-raised))',
                          border: '1px solid rgb(var(--c-line-strong))',
                          boxShadow: isActive ? '0 0 18px -4px rgb(212 255 79 / 0.7)' : undefined,
                        }}
                      >
                        <Disc3 size={17} className={isActive ? 'disc-spin text-[#161407]' : 'text-faint'} />
                      </span>
                      {isActive ? (
                        <span className="badge" style={{ background: 'rgb(212 255 79 / 0.12)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.3)' }}>
                          Diputar
                        </span>
                      ) : (
                        <span className="font-mono text-[10.5px] text-faint">{count} lagu</span>
                      )}
                    </span>
                    <span className="mt-2.5 block truncate font-display text-[14.5px] font-semibold tracking-tight">{p.name}</span>
                    <span className="mt-0.5 block font-mono text-[10.5px] text-faint">
                      {isActive ? `${count} lagu sedang diputar` : 'Ketuk untuk pilih'}
                    </span>
                  </button>

                  <span className="mt-3 flex items-center gap-1.5">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onPlayAlbum(p)}
                        className="btn-primary flex-1 px-2.5 py-2 text-[11.5px]"
                        title={`Putar album ${p.name}`}
                      >
                        <Play size={12} /> Putar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRequestDeleteAlbum(p)}
                      className="btn-ghost ml-auto h-8 w-8 !rounded-[10px] text-faint hover:!border-danger/50 hover:!text-danger"
                      aria-label={`Hapus album ${p.name}`}
                      title="Hapus album"
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={submitAlbum} className="mt-3 flex gap-2">
          <input
            className="input min-w-0 flex-1 px-3.5 py-2.5 text-[13px]"
            placeholder={playlists.length === 0 ? 'Nama album, contoh: Pop' : 'Nama album baru (maks 24 huruf)'}
            value={albumInput}
            onChange={(e) => setAlbumInput(e.target.value)}
            maxLength={24}
            aria-label="Nama album baru"
          />
          <button type="submit" disabled={creatingAlbum || !albumInput.trim()} className={`${playlists.length === 0 ? 'btn-primary' : 'btn-ghost'} shrink-0 px-3.5 py-2.5 text-[12.5px]`}>
            {creatingAlbum ? <Loader2 size={13} className="spin" /> : <Plus size={13} />}
            {playlists.length === 0 ? 'Buat album' : 'Album'}
          </button>
        </form>
        {albumError && (
          <p className="mt-2 rounded-xl px-3 py-2 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{albumError}</p>
        )}
      </div>

      {playlists.length > 0 && !activePlaylist && (
        <p className="rounded-[14px] border border-line/80 bg-[rgb(7_5_12/0.45)] px-3.5 py-2.5 text-[12.5px] text-dim">
          Pilih album lalu tekan tombol <b className="text-ink">Putar</b> agar bot memutar album itu.
        </p>
      )}

      {playlists.length > 0 && addTarget && (
        <>
          {/* ---------- Add song ---------- */}
          <div className="rounded-[20px] border border-line bg-[rgb(7_5_12/0.4)] p-3.5">
            <div className="mb-2.5 flex items-center gap-2">
              <Music2 size={14} className="shrink-0 text-accent" />
              <p className="text-[12.5px] text-dim">
                Tambah lagu ke <b className="text-ink">{addTarget.name}</b>
              </p>
            </div>
            <form onSubmit={submitSong}>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                  <input
                    className="input py-3 pl-10 pr-3 text-[13px]"
                    placeholder="Cari judul lagu atau tempel link YouTube"
                    value={songInput}
                    onChange={(e) => setSongInput(e.target.value)}
                    autoCapitalize="off"
                    autoCorrect="off"
                    aria-label="Cari judul lagu atau tempel link YouTube"
                  />
                </div>
                <button type="submit" disabled={addingSong || !songInput.trim()} className="btn-primary shrink-0 px-3.5 py-3 text-[12.5px]" title="Tambah langsung sebagai teks/link">
                  {addingSong ? <Loader2 size={14} className="spin" /> : <Plus size={14} />} Tambah
                </button>
              </div>
            </form>
            {songError && (
              <p className="mt-2.5 rounded-xl px-3 py-2 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{songError}</p>
            )}
          </div>

          {ytSearching && (
            <div className="flex items-center gap-2 px-1 text-[12.5px] text-faint" role="status">
              <Loader2 size={13} className="spin" /> Mencari di YouTube...
            </div>
          )}
          {!ytSearching && ytError && (
            <p className="rounded-xl border border-line/80 bg-[rgb(7_5_12/0.45)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-dim">{ytError}</p>
          )}

          {ytPreview && (
            <div className="rounded-[18px] border border-brand/35 bg-brand/[0.07] p-3">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Link YouTube terdeteksi</p>
              <div className="flex items-center gap-3">
                <div className="relative h-[60px] w-[104px] shrink-0 overflow-hidden rounded-[12px] bg-black">
                  <img src={ytPreview.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[13px] font-medium leading-snug">{ytPreview.title}</p>
                  <p className="mt-0.5 truncate text-[11.5px] text-faint">{ytPreview.uploader}</p>
                </div>
                <button
                  type="button"
                  disabled={addingSong}
                  onClick={() => addYouTubeVideo(ytPreview)}
                  className="btn-primary shrink-0 px-3 py-2 text-[12px]"
                >
                  {addingSong ? <Loader2 size={12} className="spin" /> : <Plus size={12} />} Tambah
                </button>
              </div>
            </div>
          )}

          {!ytSearching && ytResults.length > 0 && (
            <div className="overflow-hidden rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)]">
              <p className="px-3.5 pb-1.5 pt-3 text-[11.5px] text-faint">
                Hasil YouTube — pilih lagu untuk masuk ke album &ldquo;{addTarget.name}&rdquo;
              </p>
              <ul className="max-h-[380px] overflow-y-auto">
                {ytResults.map((v) => {
                  const already = targetTracks.some((t) => t.youtube_url === v.url);
                  return (
                    <li key={v.id} className="border-t border-line/60 first:border-t-0">
                      <button
                        type="button"
                        disabled={addingSong}
                        onClick={() => addYouTubeVideo(v)}
                        className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.04] disabled:opacity-60"
                        title={already ? 'Sudah ada di album ini' : `Tambah ke ${addTarget.name}`}
                      >
                        <span className="relative h-[58px] w-[100px] shrink-0 overflow-hidden rounded-[10px] bg-black">
                          <img src={v.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" />
                          {v.duration > 0 && (
                            <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 font-mono text-[10px] text-white">
                              {formatDuration(v.duration)}
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block text-[13px] font-medium leading-snug">{v.title}</span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-dim">{v.uploader}</span>
                          {v.views > 0 && <span className="block truncate text-[11px] text-faint">{formatViews(v.views)}</span>}
                        </span>
                        <span
                          className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium"
                          style={already
                            ? { background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))' }
                            : { background: 'rgb(255 255 255 / 0.05)', color: 'rgb(var(--c-dim))', border: '1px solid rgb(var(--c-line-strong))' }}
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

          {/* ---------- Tracks ---------- */}
          <div>
            {targetTracks.length === 0 ? (
              <p className="rounded-[18px] border border-dashed border-line/80 py-5 text-center text-[13px] text-faint">
                Album &ldquo;{addTarget.name}&rdquo; masih kosong. Cari lagu di atas untuk menambah.
              </p>
            ) : (
              <>
                <p className="mb-2 flex items-center gap-2 px-0.5 text-[11.5px] leading-snug text-faint">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-dim" aria-hidden>
                    <span className="block h-2.5 w-0.5 rounded bg-current" />
                    <span className="block h-2.5 w-0.5 rounded bg-current ml-0.5" />
                  </span>
                  Tahan titik lalu geser untuk ubah urutan. Geser lagu ke kiri untuk tombol hapus.
                </p>
                <TrackList
                  tracks={targetTracks}
                  onPersistOrder={onPersistOrder}
                  onRequestDelete={(t) => setPendingDelete(t)}
                />
              </>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus lagu dari album?"
        body={
          <>
            <b className="text-ink">{pendingDelete?.title}</b> akan dihapus dari album ini. Urutan lagu lain menyesuaikan otomatis.
          </>
        }
        confirmLabel="Hapus lagu"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) onRemoveTrack(pendingDelete);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
