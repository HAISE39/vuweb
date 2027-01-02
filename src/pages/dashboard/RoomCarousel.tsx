import { useRef } from 'react';
import { ChevronLeft, ChevronRight, ListMusic, Radio } from 'lucide-react';
import type { BotRoom } from '@/lib/types';
import type { ImvuRoomMedia } from '@/lib/imvuMedia';
import { RoomCover } from './RoomCover';

export function RoomCarousel({
  rooms,
  roomMedia,
  trackCounts,
  index,
  onIndexChange,
  onOpen,
  onMediaError,
}: {
  rooms: BotRoom[];
  roomMedia: Record<string, ImvuRoomMedia | null>;
  trackCounts: Record<string, number>;
  index: number;
  onIndexChange: (next: number) => void;
  onOpen: (room: BotRoom) => void;
  onMediaError: (room: BotRoom) => void;
}) {
  const swipe = useRef({ x: 0, y: 0, swiped: false, id: -1 });

  const go = (delta: number) => onIndexChange(Math.min(rooms.length - 1, Math.max(0, index + delta)));

  return (
    <div className="select-none">
      <div
        className="relative h-[332px] sm:h-[372px]"
        style={{ perspective: '1200px' }}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY, swiped: false, id: e.pointerId };
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          if (start.id !== e.pointerId) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
            start.swiped = true;
            go(dx < 0 ? 1 : -1);
            window.setTimeout(() => { swipe.current.swiped = false; }, 80);
          }
          start.id = -1;
        }}
        onPointerCancel={() => { swipe.current.id = -1; }}
      >
        {rooms.map((room, i) => {
          const offset = i - index;
          const abs = Math.abs(offset);
          const visible = abs <= 2;
          const media = roomMedia[room.id];
          const isActive = offset === 0;
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => {
                if (swipe.current.swiped) return;
                if (!isActive) { onIndexChange(i); return; }
                onOpen(room);
              }}
              aria-label={`Room ${room.label} (${room.imvu_room_id})${isActive ? ', buka detail room' : ', ketuk untuk pilih'}`}
              className="absolute left-1/2 top-1/2 w-[76%] max-w-[300px] text-left outline-none"
              style={{
                height: '100%',
                transform: `translate(-50%, -50%) translateX(${offset * 58}%) translateZ(${-abs * 170}px) rotateY(${offset * -26}deg) scale(${1 - abs * 0.055})`,
                opacity: visible ? (isActive ? 1 : 0.55 - (abs - 1) * 0.2) : 0,
                pointerEvents: visible ? 'auto' : 'none',
                zIndex: 20 - abs,
                transition: 'transform 420ms cubic-bezier(0.22, 0.8, 0.36, 1), opacity 320ms ease',
              }}
            >
              <span
                className="relative block h-full overflow-hidden rounded-[26px] border"
                style={{
                  borderColor: isActive ? 'rgb(176 108 255 / 0.55)' : 'rgb(var(--c-line))',
                  background: 'rgb(var(--c-surface))',
                  boxShadow: isActive
                    ? '0 34px 60px -30px rgb(176 108 255 / 0.7), 0 0 0 1px rgb(176 108 255 / 0.16), inset 0 1px 0 rgb(255 255 255 / 0.08)'
                    : '0 20px 40px -30px rgb(0 0 0 / 0.95)',
                  transition: 'border-color 300ms ease, box-shadow 300ms ease',
                }}
              >
                <RoomCover
                  image={media?.image}
                  alt={media?.name || room.label}
                  className="absolute inset-0 h-full w-full"
                  iconSize={34}
                  onError={() => onMediaError(room)}
                />
                <span
                  aria-hidden
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(180deg, rgb(10 8 17 / 0.1) 0%, rgb(10 8 17 / 0.12) 42%, rgb(10 8 17 / 0.92) 100%)' }}
                />

                {/* top chips */}
                <span className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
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
                <span
                  className="badge absolute right-3.5 top-3.5"
                  style={{ background: 'rgb(10 8 17 / 0.66)', color: 'rgb(var(--c-dim))', border: '1px solid rgb(var(--c-line-strong))', backdropFilter: 'blur(10px)' }}
                >
                  <ListMusic size={12} /> {trackCounts[room.id] ?? 0} lagu
                </span>

                {/* bottom info */}
                <span className="absolute inset-x-4 bottom-4 block">
                  <span className="block font-display text-[20px] font-bold leading-tight tracking-tight text-ink truncate">{room.label}</span>
                  <span className="mt-1 flex items-center gap-2 text-[11.5px] text-dim">
                    <Radio size={12} className="shrink-0 text-accent" />
                    <span className="truncate font-mono">ID {room.imvu_room_id}</span>
                  </span>
                  {media?.name && media.name !== room.label ? (
                    <span className="mt-0.5 block truncate text-[11.5px] text-faint">{media.name}</span>
                  ) : null}
                  {isActive && (
                    <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1.5 text-[11.5px] font-medium text-ink ring-1 ring-white/10">
                      Buka room
                      <ChevronRight size={13} className="text-accent" />
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {rooms.length > 1 && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={index === 0}
            className="btn-ghost h-10 w-10 !rounded-full disabled:opacity-30"
            aria-label="Room sebelumnya"
          >
            <ChevronLeft size={17} />
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih room">
            {rooms.map((room, i) => (
              <button
                key={room.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Lihat room ${room.label}`}
                onClick={() => onIndexChange(i)}
                className="rounded-full transition-all duration-300"
                style={{
                  width: i === index ? 22 : 7,
                  height: 7,
                  background: i === index ? 'rgb(var(--c-accent))' : 'rgb(var(--c-line-strong))',
                  boxShadow: i === index ? '0 0 12px rgb(var(--c-accent) / 0.7)' : undefined,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => go(1)}
            disabled={index >= rooms.length - 1}
            className="btn-ghost h-10 w-10 !rounded-full disabled:opacity-30"
            aria-label="Room berikutnya"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
