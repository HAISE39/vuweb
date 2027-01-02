import { useEffect, useState } from 'react';
import {
  Copy, Check, Link2, Lock, Loader2, Radio, ListMusic, RefreshCw, Trash2, Users, Music2,
} from 'lucide-react';
import type { BotPanel, BotRoom, CustomLink, Playlist, PlaylistTrack } from '@/lib/types';
import type { ImvuRoomMedia } from '@/lib/imvuMedia';
import { buildStreamUrl } from '@/lib/supabase';
import { BottomSheet } from '@/components/overlay';
import { RoomCover } from './RoomCover';
import { PlaylistManager } from './PlaylistManager';

type Tab = 'room' | 'album';

export function RoomSheet({
  room,
  media,
  buyerPanel,
  customLink,
  customRoom,
  customUrl,
  isAdminView,
  copied,
  playlists,
  tracks,
  tracksLoading,
  activePlaylist,
  addTarget,
  targetTracks,
  onClose,
  onCopy,
  onTogglePlaylist,
  onOpenLinkPrompt,
  onAdminRenameLink,
  onRequestDeleteRoom,
  onRefresh,
  onSelectTarget,
  onCreateAlbum,
  onPlayAlbum,
  onRequestDeleteAlbum,
  onInsertTrack,
  onRemoveTrack,
  onPersistOrder,
}: {
  room: BotRoom | null;
  media: ImvuRoomMedia | null;
  buyerPanel: BotPanel;
  customLink: CustomLink | null;
  customRoom: BotRoom | null;
  customUrl: string;
  isAdminView: boolean;
  copied: string | null;
  playlists: Playlist[];
  tracks: PlaylistTrack[];
  tracksLoading: boolean;
  activePlaylist: Playlist | null;
  addTarget: Playlist | null;
  targetTracks: PlaylistTrack[];
  onClose: () => void;
  onCopy: (text: string, key: string) => void;
  onTogglePlaylist: (room: BotRoom) => void;
  onOpenLinkPrompt: (roomId: string) => void;
  onAdminRenameLink: (name: string) => Promise<string | null>;
  onRequestDeleteRoom: (room: BotRoom) => void;
  onRefresh: () => void | Promise<void>;
  onSelectTarget: (id: string) => void;
  onCreateAlbum: (name: string) => Promise<string | null>;
  onPlayAlbum: (p: Playlist) => void;
  onRequestDeleteAlbum: (p: Playlist) => void;
  onInsertTrack: (title: string, url: string) => Promise<string | null>;
  onRemoveTrack: (t: PlaylistTrack) => void;
  onPersistOrder: (ids: string[]) => void;
}) {
  const [tab, setTab] = useState<Tab>('album');
  const [refreshing, setRefreshing] = useState(false);
  const [adminLinkInput, setAdminLinkInput] = useState('');
  const [adminLinkError, setAdminLinkError] = useState('');
  const [savingAdminLink, setSavingAdminLink] = useState(false);

  useEffect(() => {
    setTab('album');
    setAdminLinkError('');
  }, [room?.id]);

  useEffect(() => {
    if (customLink) setAdminLinkInput(customLink.name);
  }, [customLink]);

  const panel1Available = buyerPanel === 'panel1';

  const submitAdminRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = adminLinkInput.trim().toLowerCase();
    setAdminLinkError('');
    setSavingAdminLink(true);
    const err = await onAdminRenameLink(name);
    setSavingAdminLink(false);
    if (err) setAdminLinkError(err);
  };

  return (
    <BottomSheet
      open={Boolean(room)}
      onClose={onClose}
      title={room ? room.label : 'Room'}
      subtitle={room ? `Room ${room.imvu_room_id}` : undefined}
    >
      {room && (
        <div className="space-y-4">
          {/* Cover banner */}
          <div className="relative h-32 overflow-hidden rounded-[20px] border border-line sm:h-40">
            <RoomCover image={media?.image} alt={media?.name || room.label} className="absolute inset-0 h-full w-full" iconSize={30} />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(10 8 17 / 0.05) 0%, rgb(10 8 17 / 0.25) 45%, rgb(10 8 17 / 0.92) 100%)' }} />
            <span className="absolute left-3 top-3 flex items-center gap-1.5">
              <span
                className="badge"
                style={{
                  background: 'rgb(10 8 17 / 0.66)',
                  color: room.playlist_enabled ? 'rgb(var(--c-accent))' : 'rgb(var(--c-dim))',
                  border: `1px solid ${room.playlist_enabled ? 'rgb(212 255 79 / 0.35)' : 'rgb(var(--c-line-strong))'}`,
                  backdropFilter: 'blur(10px)',
                }}
              >
                <span className={`lamp ${room.playlist_enabled ? 'lamp-pulse' : 'lamp-off'}`} />
                {room.playlist_enabled ? 'ON AIR' : 'OFF'}
              </span>
            </span>
            <div className="absolute inset-x-4 bottom-3">
              <p className="truncate font-display text-[17px] font-semibold tracking-tight">{media?.name || room.label}</p>
              <p className="mt-0.5 flex items-center gap-2 truncate font-mono text-[11px] text-dim">
                <span>{room.imvu_room_id}</span>
                {media && media.capacity > 0 && (
                  <span className="inline-flex items-center gap-1"><Users size={11} /> {media.occupancy}/{media.capacity}</span>
                )}
                {media?.owner && <span className="truncate">owner {media.owner}</span>}
              </p>
            </div>
          </div>

          {/* Segmented tabs */}
          <div className="flex gap-1 rounded-[16px] border border-line bg-[rgb(7_5_12/0.5)] p-1" role="tablist" aria-label="Detail room">
            {([
              { id: 'album' as Tab, label: 'Album & Lagu', icon: ListMusic, count: playlists.length },
              { id: 'room' as Tab, label: 'Info Room', icon: Radio, count: null },
            ]).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-[12px] px-3 py-2.5 text-[12.5px] font-semibold transition-all"
                  style={active
                    ? { background: 'linear-gradient(180deg, rgb(176 108 255 / 0.32), rgb(176 108 255 / 0.14))', color: 'rgb(var(--c-ink))', boxShadow: 'inset 0 0 0 1px rgb(176 108 255 / 0.4)' }
                    : { color: 'rgb(var(--c-dim))' }}
                >
                  <Icon size={14} className={active ? 'text-accent' : ''} />
                  {t.label}
                  {t.count !== null && t.count > 0 && (
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-dim">{t.count}</span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === 'album' ? (
            <PlaylistManager
              playlists={playlists}
              tracks={tracks}
              loading={tracksLoading}
              activePlaylist={activePlaylist}
              addTarget={addTarget}
              targetTracks={targetTracks}
              onSelectTarget={onSelectTarget}
              onCreateAlbum={onCreateAlbum}
              onPlayAlbum={onPlayAlbum}
              onRequestDeleteAlbum={onRequestDeleteAlbum}
              onInsertTrack={onInsertTrack}
              onRemoveTrack={onRemoveTrack}
              onPersistOrder={onPersistOrder}
            />
          ) : (
            <div className="space-y-4">
              {!room.playlist_enabled && (
                <p className="rounded-[14px] border border-line/80 bg-[rgb(7_5_12/0.45)] px-3.5 py-2.5 text-[12px] leading-relaxed text-dim">
                  Playlist sedang OFF. Nyalakan sakelar di bawah agar album yang diputar berbunyi saat tidak ada request.
                </p>
              )}

              {/* stream link */}
              <div className="rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[12px] font-medium text-dim">
                    <Music2 size={13} className="text-accent" /> Link stream room
                  </span>
                  <button
                    onClick={() => onCopy(buildStreamUrl(room.imvu_room_id, buyerPanel), room.id)}
                    className="btn-ghost px-2.5 py-1.5 text-[12px]"
                  >
                    {copied === room.id ? <Check size={13} className="text-accent" /> : <Copy size={13} />}
                    {copied === room.id ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
                <p className="break-all rounded-[12px] border border-line/70 bg-black/30 px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-dim">
                  {buildStreamUrl(room.imvu_room_id, buyerPanel)}
                </p>
                <p className="mt-2 text-[11.5px] text-faint">Tempel link ini di pengaturan radio room IMVU kamu.</p>
              </div>

              {/* autoplay switch */}
              <div className="flex items-center justify-between gap-3 rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium">Playlist otomatis</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-faint">Putar album yang dipilih saat tidak ada request.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={room.playlist_enabled}
                  aria-label="Playlist otomatis"
                  className="switch"
                  data-on={room.playlist_enabled}
                  onClick={() => onTogglePlaylist(room)}
                />
              </div>

              {/* radio link name */}
              <div className="rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Link2 size={14} className="text-accent" />
                  <span className="text-[13px] font-medium">Nama link radio</span>
                  <span className="ml-auto text-[11px] text-faint">
                    {isAdminView ? 'admin bisa ubah' : 'sekali buat, terkunci'}
                  </span>
                </div>

                {!panel1Available ? (
                  <p className="text-[12.5px] text-faint">Nama link radio hanya tersedia untuk Panel 1.</p>
                ) : customLink ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <p className="flex-1 break-all font-mono text-[12px] leading-relaxed text-accent">{customUrl}</p>
                      <button onClick={() => onCopy(customUrl, 'custom')} className="btn-ghost shrink-0 px-2.5 py-1.5 text-[12px]">
                        {copied === 'custom' ? <Check size={13} className="text-accent" /> : <Copy size={13} />}
                        {copied === 'custom' ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
                    {!isAdminView && (
                      <p className="flex flex-wrap items-center gap-1.5 text-[12px] leading-relaxed text-faint">
                        <Lock size={12} /> Nama &ldquo;{customLink.name}&rdquo; tidak bisa diganti lagi.
                        {customRoom && customRoom.id !== room.id ? ` Link ini untuk room ${customRoom.label}.` : ''}
                      </p>
                    )}
                    {isAdminView && (
                      <form onSubmit={submitAdminRename} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="input flex min-w-0 flex-1 items-center px-3 py-2">
                            <input
                              className="min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none"
                              placeholder="nama-baru"
                              value={adminLinkInput}
                              onChange={(e) => setAdminLinkInput(e.target.value.toLowerCase())}
                              autoCapitalize="off"
                              autoCorrect="off"
                              aria-label="Nama link radio baru"
                            />
                            <span className="ml-1 shrink-0 font-mono text-[11px] text-faint">.vellixao.my.id</span>
                          </div>
                          <button type="submit" disabled={savingAdminLink || !adminLinkInput.trim()} className="btn-primary shrink-0 px-3.5 py-2 text-[12.5px]">
                            {savingAdminLink ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Simpan
                          </button>
                        </div>
                        {adminLinkError && (
                          <p className="rounded-xl px-3 py-2 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{adminLinkError}</p>
                        )}
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[12.5px] text-faint">Belum ada nama link radio.</p>
                    <button
                      type="button"
                      onClick={() => onOpenLinkPrompt(room.id)}
                      className="btn-primary px-3.5 py-2 text-[12.5px]"
                    >
                      <Link2 size={13} /> Atur nama link radio
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  onClick={async () => {
                    setRefreshing(true);
                    try { await onRefresh(); } finally { setRefreshing(false); }
                  }}
                  className="btn-ghost px-4 py-3 text-[13px]"
                >
                  <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> Segarkan data
                </button>
                <button
                  onClick={() => onRequestDeleteRoom(room)}
                  className="btn-danger px-4 py-3 text-[13px]"
                >
                  <Trash2 size={14} /> Hapus room
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
