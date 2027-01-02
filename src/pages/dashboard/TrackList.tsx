import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GripVertical, Music2, Trash2 } from 'lucide-react';
import type { PlaylistTrack } from '@/lib/types';
import { youtubeIdFromText } from '@/lib/youtubeSearch';

function thumbFor(track: PlaylistTrack): string | null {
  const id = youtubeIdFromText(track.youtube_url || '');
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

function sourceLabel(track: PlaylistTrack): string {
  const url = track.youtube_url || '';
  if (youtubeIdFromText(url)) return 'YouTube';
  if (/^yt:/i.test(url)) return 'Judul';
  if (/^https?:\/\//i.test(url)) return 'Link';
  return 'Lagu';
}

const SWIPE_OPEN = 88;

function TrackRow({
  track,
  index,
  dragging,
  onRequestDelete,
  onGripDown,
  onGripMove,
  onGripUp,
}: {
  track: PlaylistTrack;
  index: number;
  dragging: boolean;
  onRequestDelete: (track: PlaylistTrack) => void;
  onGripDown: (e: React.PointerEvent<HTMLButtonElement>, id: string) => void;
  onGripMove: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onGripUp: (e: React.PointerEvent<HTMLButtonElement>) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [thumbFailed, setThumbFailed] = useState(false);
  const lastOffset = useRef(0);
  const gesture = useRef({ x: 0, y: 0, base: 0, dir: null as 'h' | 'v' | null, id: -1 });

  const thumb = thumbFailed ? null : thumbFor(track);

  const moveTo = (value: number) => {
    lastOffset.current = value;
    setOffset(value);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
    moveTo(Math.max(-SWIPE_OPEN, Math.min(0, g.base + dx)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (g.id !== e.pointerId) return;
    const dir = g.dir;
    g.id = -1;
    g.dir = null;
    setAnimate(true);
    if (dir === 'h') moveTo(lastOffset.current < -SWIPE_OPEN / 2 ? -SWIPE_OPEN : 0);
    else moveTo(0);
  };

  const revealed = offset < -8;

  return (
    <li data-track-id={track.id} className="relative overflow-hidden rounded-[16px]" style={{ background: 'rgb(var(--c-danger))' }}>
      <div
        className="absolute inset-y-0 right-0 flex items-stretch justify-end"
        style={{ width: SWIPE_OPEN, background: 'linear-gradient(90deg, rgb(255 77 94 / 0.65), rgb(var(--c-danger)))' }}
        aria-hidden={!revealed}
      >
        <button
          type="button"
          tabIndex={revealed ? 0 : -1}
          onClick={() => {
            setAnimate(true);
            moveTo(0);
            onRequestDelete(track);
          }}
          className="flex w-full flex-col items-center justify-center gap-1 text-white"
          aria-label={`Hapus ${track.title} dari album`}
          title="Hapus dari album"
        >
          <Trash2 size={17} />
          <span className="text-[10px] font-semibold">Hapus</span>
        </button>
      </div>

      <div
        className="track-row relative flex items-center gap-2 rounded-[16px] border border-line bg-surface py-2 pl-1.5 pr-2.5"
        data-dragging={dragging}
        data-flip="true"
        style={{
          transform: `translateX(${offset}px)`,
          transition: animate ? 'transform 200ms cubic-bezier(0.22, 0.8, 0.36, 1)' : 'none',
          touchAction: 'pan-y',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <button
          type="button"
          className="drag-handle flex h-11 w-7 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-white/5 hover:text-ink"
          aria-label={`Geser untuk memindah urutan ${track.title}`}
          title="Geser untuk ubah urutan"
          onPointerDown={(e) => onGripDown(e, track.id)}
          onPointerMove={onGripMove}
          onPointerUp={onGripUp}
          onPointerCancel={onGripUp}
        >
          <GripVertical size={16} />
        </button>

        <span className="w-4 shrink-0 text-right font-mono text-[11px] tabular-nums text-faint" aria-hidden>{index + 1}</span>

        <span
          className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line"
          style={{ background: 'linear-gradient(150deg, rgb(176 108 255 / 0.24), rgb(10 8 17 / 0.7))' }}
        >
          {thumb ? (
            <img
              src={thumb}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
              draggable={false}
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <Music2 size={16} className="text-accent" />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium leading-snug text-ink">{track.title}</span>
          <span className="mt-0.5 block truncate font-mono text-[10.5px] text-faint">
            {track.added_by ? `oleh ${track.added_by}` : 'tanpa penanda'} · {sourceLabel(track)}
          </span>
        </span>
      </div>
    </li>
  );
}

export function TrackList({
  tracks,
  onPersistOrder,
  onRequestDelete,
}: {
  tracks: PlaylistTrack[];
  onPersistOrder: (orderedIds: string[]) => void;
  onRequestDelete: (track: PlaylistTrack) => void;
}) {
  const [order, setOrder] = useState<PlaylistTrack[]>(tracks);
  const [dragId, setDragId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const flipRef = useRef<Map<string, DOMRect> | null>(null);
  const dragRef = useRef<{ id: string; from: number; current: number; rects: { top: number; bottom: number }[]; changed: boolean } | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;
  const dragIdRef = useRef<string | null>(null);
  dragIdRef.current = dragId;

  useEffect(() => {
    setOrder(tracks);
  }, [tracks]);

  // FLIP: animasikan perpindahan posisi baris saat urutan berubah.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const els = Array.from(list.querySelectorAll<HTMLElement>('[data-track-id]'));
    els.forEach((el) => {
      el.style.transition = 'none';
      el.style.transform = '';
    });
    const nextRects = new Map<string, DOMRect>();
    els.forEach((el) => nextRects.set(el.dataset.trackId!, el.getBoundingClientRect()));
    const prev = flipRef.current;
    if (prev) {
      els.forEach((el) => {
        const id = el.dataset.trackId!;
        const before = prev.get(id);
        const after = nextRects.get(id);
        if (!before || !after || id === dragIdRef.current) return;
        const delta = before.top - after.top;
        if (Math.abs(delta) < 1) return;
        el.style.transition = 'none';
        el.style.transform = `translateY(${delta}px)`;
        requestAnimationFrame(() => {
          el.style.transition = 'transform 190ms cubic-bezier(0.22, 0.8, 0.36, 1)';
          el.style.transform = '';
        });
      });
    }
    flipRef.current = nextRects;
  }, [order]);

  const onGripDown = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    const list = listRef.current;
    if (!list) return;
    const rects = Array.from(list.children).map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    });
    const from = orderRef.current.findIndex((t) => t.id === id);
    if (from < 0) return;
    dragRef.current = { id, from, current: from, rects, changed: false };
    setDragId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onGripMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.rects.length === 0) return;
    const y = e.clientY;
    let target = d.rects.findIndex((r) => y >= r.top && y <= r.bottom);
    if (target === -1) target = y < d.rects[0].top ? 0 : d.rects.length - 1;
    if (target === d.current) return;
    const from = d.current;
    d.current = target;
    d.changed = true;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const onGripUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragId(null);
    if (!d || !d.changed) return;
    onPersistOrder(orderRef.current.map((t) => t.id));
  };

  return (
    <ul ref={listRef} className="space-y-1.5" aria-label="Daftar lagu di album">
      {order.map((t, i) => (
        <TrackRow
          key={t.id}
          track={t}
          index={i}
          dragging={dragId === t.id}
          onRequestDelete={onRequestDelete}
          onGripDown={onGripDown}
          onGripMove={onGripMove}
          onGripUp={onGripUp}
        />
      ))}
    </ul>
  );
}
