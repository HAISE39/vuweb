import { useEffect, useState } from 'react';
import {
  Plus, Loader2, Link2, ChevronRight, Instagram, LogOut, Clock, ShieldCheck,
} from 'lucide-react';
import type { ActivityEntry, BotPanel, BotRoom, Buyer, CustomLink } from '@/lib/types';
import type { ImvuUserMedia } from '@/lib/imvuMedia';
import { BottomSheet } from '@/components/overlay';
import { timeAgo } from '@/components/ui';
import { INSTAGRAM_URL } from '@/lib/site';

/* ------------------------------------------------------------------ */
export function AddRoomSheet({
  open,
  onClose,
  onSubmit,
  roomsCount,
  maxRooms,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (label: string, roomId: string) => Promise<string | null>;
  roomsCount: number;
  maxRooms: number;
}) {
  const [label, setLabel] = useState('');
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLabel('');
    setRoomId('');
    setError('');
    setAdding(false);
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    setError('');
    setAdding(true);
    const err = await onSubmit(label, roomId);
    setAdding(false);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Tambah room" subtitle={`${roomsCount}/${maxRooms} slot terpakai`}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="room-label" className="mb-1.5 block text-[12.5px] text-dim">Nama panggilan (opsional)</label>
          <input
            id="room-label"
            className="input px-3.5 py-3 text-sm"
            placeholder="room1"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="room-id" className="mb-1.5 block text-[12.5px] text-dim">ID room IMVU atau link room</label>
          <input
            id="room-id"
            className="input px-3.5 py-3 font-mono text-sm"
            placeholder="123456-1"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            autoCapitalize="off"
            autoCorrect="off"
          />
          <p className="mt-1.5 text-[11.5px] text-faint">Boleh tempel link room IMVU, ID-nya diambil otomatis.</p>
        </div>
        {error && (
          <p className="rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{error}</p>
        )}
        <button type="submit" disabled={adding} className="btn-primary w-full px-5 py-3 text-sm">
          {adding ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
          {adding ? 'Menyimpan...' : 'Daftarkan room'}
        </button>
        <p className="text-center text-[12px] text-faint">
          Sisa slot: {Math.max(0, maxRooms - roomsCount)} dari {maxRooms} room.
        </p>
      </form>
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ */
export function LinkSheet({
  open,
  onClose,
  rooms,
  defaultRoomId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  rooms: BotRoom[];
  defaultRoomId: string;
  onSubmit: (name: string, roomId: string) => Promise<string | null>;
  }) {
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setError('');
    setSaving(false);
    setRoomId(defaultRoomId || rooms[0]?.id || '');
  }, [open, defaultRoomId, rooms]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    const err = await onSubmit(name, roomId);
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Atur nama link radio">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[13px] leading-relaxed text-dim text-pretty">
          Buat nama link radio kamu sendiri. Nama ini dipakai di radio IMVU dan <b className="text-ink">tidak bisa diganti</b> setelah dibuat.
        </p>
        {rooms.length > 1 && (
          <div>
            <label htmlFor="link-room" className="mb-1.5 block text-[12.5px] text-dim">Untuk room</label>
            <select
              id="link-room"
              className="input px-3.5 py-3 text-sm"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.label} ({r.imvu_room_id})</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="link-name" className="mb-1.5 block text-[12.5px] text-dim">Nama link</label>
          <div className="input flex items-center px-3 py-2.5">
            <input
              id="link-name"
              className="min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none"
              placeholder="nama-kamu"
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase())}
              autoCapitalize="off"
              autoCorrect="off"
              autoFocus
            />
            <span className="ml-1 shrink-0 font-mono text-[11px] text-faint">.vellixao.my.id</span>
          </div>
        </div>
        {error && (
          <p className="rounded-xl px-3 py-2.5 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{error}</p>
        )}
        <button type="submit" disabled={saving || !name.trim()} className="btn-primary w-full px-5 py-3 text-sm">
          {saving ? <Loader2 size={15} className="spin" /> : <Link2 size={15} />}
          {saving ? 'Menyimpan...' : 'Simpan nama radio'}
        </button>
        <p className="text-center text-[11.5px] leading-relaxed text-faint">
          3-30 karakter: huruf kecil, angka, atau tanda -. Nama tidak bisa diubah setelah dibuat.
        </p>
      </form>
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ */
export function NotificationsSheet({
  open,
  onClose,
  activity,
}: {
  open: boolean;
  onClose: () => void;
  activity: ActivityEntry[];
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Notifikasi" subtitle={`${activity.length} aktivitas terbaru`}>
      {activity.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-line/80 py-8 text-center">
          <p className="text-[13px] text-faint">Belum ada notifikasi.</p>
        </div>
      ) : (
        <ol className="relative ml-1.5 border-l border-line pl-5">
          {activity.map((a) => (
            <li key={a.id} className="relative pb-5 last:pb-0">
              <span
                className="absolute -left-[27px] top-1 h-2.5 w-2.5 rounded-full border-2"
                style={{
                  background: a.actor === 'admin' ? 'rgb(var(--c-accent))' : 'rgb(var(--c-brand))',
                  borderColor: 'rgb(var(--c-surface))',
                  boxShadow: a.actor === 'admin' ? '0 0 10px rgb(212 255 79 / 0.7)' : '0 0 10px rgb(176 108 255 / 0.7)',
                }}
                aria-hidden
              />
              <p className="text-[13px] leading-snug text-pretty">{a.message}</p>
              <p className="mt-1 truncate font-mono text-[11px] text-faint">{a.actor} • {timeAgo(a.created_at)}</p>
            </li>
          ))}
        </ol>
      )}
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ */
export function ProfileSheet({
  open,
  onClose,
  buyer,
  displayName,
  profileMedia,
  expiry,
  roomsCount,
  customLink,
  buyerPanel,
  planName,
  isAdminView,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  buyer: Buyer;
  displayName: string;
  profileMedia: ImvuUserMedia | null;
  expiry: { expired: boolean; remaining: string; dateText: string };
  roomsCount: number;
  customLink: CustomLink | null;
  buyerPanel: BotPanel;
  planName: string;
  isAdminView: boolean;
  onSignOut: () => void;
}) {
  const maxRooms = buyer.max_rooms;
  const details = [
    { label: 'ID IMVU', value: buyer.imvu_id || '—' },
    { label: 'Email Google', value: buyer.email || '—' },
    { label: 'Panel', value: buyerPanel === 'panel2' ? 'Panel 2' : 'Panel 1' },
    { label: 'Paket', value: planName },
    { label: 'Expired', value: expiry.dateText || 'Tanpa batas' },
    { label: 'Room dipakai', value: `${roomsCount}/${maxRooms}` },
    { label: 'Nama radio', value: customLink ? customLink.name : '—' },
  ];

  return (
    <BottomSheet open={open} onClose={onClose} title="Profil">
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <span
            className="relative inline-flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full"
            style={{ background: 'rgb(var(--c-raised))', border: '2px solid rgb(176 108 255 / 0.5)', boxShadow: '0 0 40px -10px rgb(176 108 255 / 0.7)' }}
          >
            {profileMedia?.image ? (
              <img src={profileMedia.image} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-2xl font-bold text-dim">{displayName.slice(0, 2).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold tracking-tight">{profileMedia?.displayName || displayName}</p>
            <p className="truncate font-mono text-[12.5px] text-dim">@{buyer.imvu_id || '—'}</p>
          </div>
          {profileMedia && (
            <span
              className="badge"
              style={profileMedia.online
                ? { background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))', border: '1px solid rgb(212 255 79 / 0.3)' }
                : { background: 'rgb(7_5_12 / 0.5)', color: 'rgb(var(--c-faint))', border: '1px solid rgb(var(--c-line))' }}
            >
              <span className={`lamp ${profileMedia.online ? 'lamp-pulse' : 'lamp-off'}`} />
              {profileMedia.online ? 'Online di IMVU' : 'Offline di IMVU'}
            </span>
          )}
        </div>

        <div
          className="flex items-start gap-3 rounded-[18px] border p-4"
          style={expiry.expired
            ? { background: 'rgb(255 77 94 / 0.08)', borderColor: 'rgb(255 77 94 / 0.35)' }
            : { background: 'rgb(176 108 255 / 0.09)', borderColor: 'rgb(176 108 255 / 0.35)' }}
        >
          <Clock size={17} className="mt-0.5 shrink-0" style={{ color: expiry.expired ? 'rgb(var(--c-danger))' : 'rgb(var(--c-accent))' }} />
          <div className="min-w-0">
            <p className="mb-0.5 text-[10.5px] uppercase tracking-[0.14em] text-faint">Masa aktif bot</p>
            <p className="text-[13.5px] font-medium" style={{ color: expiry.expired ? 'rgb(var(--c-danger))' : 'rgb(var(--c-ink))' }}>
              {expiry.expired ? 'Sudah expired' : expiry.remaining}
            </p>
            {expiry.dateText && (
              <p className="mt-0.5 text-[11.5px] text-faint">
                {expiry.expired ? 'Berakhir ' : 'Berakhir pada '}{expiry.dateText}
              </p>
            )}
          </div>
        </div>

        <p className="text-[12px] leading-relaxed text-dim text-pretty">
          Masa aktif bot diatur admin sesuai paket kamu. Bot mengirim pengingat lewat DM IMVU dan lonceng notifikasi di panel ini
          saat masa aktif tinggal <b className="text-ink">7 hari</b>, <b className="text-ink">1 hari</b>, dan saat <b className="text-ink">sudah habis</b> (0 hari).
          Kalau masa aktif habis, bot keluar dari room kamu sampai diperpanjang.
        </p>

        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="card card-hover flex items-center gap-3 p-3.5"
          style={{ borderColor: 'rgb(176 108 255 / 0.4)', background: 'linear-gradient(135deg, rgb(176 108 255 / 0.18), rgb(176 108 255 / 0.03))' }}
        >
          <span
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
            style={{ background: 'linear-gradient(140deg, #c895ff, #7a3ed6)', color: '#160b27', boxShadow: '0 10px 24px -12px rgb(176 108 255 / 0.9)' }}
          >
            <Instagram size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium">Hubungi admin untuk perpanjang masa aktif</span>
            <span className="mt-0.5 block font-mono text-[11.5px] text-dim">@vellix_cc • Instagram</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-faint" />
        </a>

        <dl className="grid grid-cols-2 gap-2.5">
          {details.map((item) => (
            <div key={item.label} className="min-w-0 rounded-[14px] border border-line bg-[rgb(7_5_12/0.45)] p-3">
              <dt className="mb-0.5 text-[10.5px] uppercase tracking-[0.12em] text-faint">{item.label}</dt>
              <dd className="truncate font-mono text-[12.5px]">{item.value}</dd>
            </div>
          ))}
        </dl>

        {!isAdminView && (
          <>
            <div className="flex items-center gap-2 rounded-[14px] border border-line/70 bg-[rgb(7_5_12/0.35)] px-3.5 py-2.5 text-[11.5px] text-faint">
              <ShieldCheck size={13} className="text-accent" /> Akun terhubung dengan Google. Keluar kapan pun kamu mau.
            </div>
            <button onClick={onSignOut} className="btn-danger w-full px-4 py-3 text-[13px]">
              <LogOut size={14} /> Keluar dari akun
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
