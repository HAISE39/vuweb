import { Clock, Link2, Radio, ShieldCheck, SlidersHorizontal, XCircle } from 'lucide-react';
import type { AdminBuyerRow, AdminSlotRow, CustomLink } from '@/lib/types';
import { StatusBadge } from '@/components/ui';

export function initialsOf(row: AdminBuyerRow): string {
  const source = row.display_name || row.email || '?';
  return source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('') || '?';
}

export function formatAdminDate(iso: string | null): string {
  if (!iso) return 'tanpa batas';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'tanpa batas';
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function AdminBuyerCard({
  row,
  slots,
  link,
  busy,
  onApprove,
  onReject,
  onManage,
}: {
  row: AdminBuyerRow;
  slots: AdminSlotRow[];
  link?: CustomLink;
  busy: boolean;
  onApprove: (row: AdminBuyerRow) => void;
  onReject: (row: AdminBuyerRow) => void;
  onManage: (row: AdminBuyerRow) => void;
}) {
  const expired = row.expired_at ? new Date(row.expired_at).getTime() < Date.now() : false;
  return (
    <article className="card card-hover p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3 sm:gap-4">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] font-display text-[14px] font-bold"
          style={{
            background: 'linear-gradient(150deg, rgb(176 108 255 / 0.35), rgb(176 108 255 / 0.06))',
            border: '1px solid rgb(176 108 255 / 0.35)',
            color: '#f2e9ff',
          }}
        >
          {initialsOf(row)}
        </span>

        <div className="min-w-0 flex-1 basis-[240px]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="max-w-full truncate font-display text-[15.5px] font-semibold tracking-tight">
              {row.display_name || row.email}
            </h3>
            <StatusBadge status={row.status} />
          </div>
          <p className="mt-0.5 truncate font-mono text-[11.5px] text-faint">{row.email}</p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="badge border border-line bg-[rgb(7_5_12/0.45)] font-mono text-[11px] text-dim">
              ID {row.imvu_id ?? '—'}
            </span>
            <span className="badge border border-line bg-[rgb(7_5_12/0.45)] text-dim">
              <Radio size={11} className="text-accent" /> {row.room_count}/{row.max_rooms} room
            </span>
            <span className="badge border border-line bg-[rgb(7_5_12/0.45)] text-dim">
              Panel {row.panel === 'panel2' ? '2' : '1'}
            </span>
            <span
              className="badge border text-[11px]"
              style={expired
                ? { borderColor: 'rgb(255 77 94 / 0.35)', background: 'rgb(255 77 94 / 0.08)', color: 'rgb(var(--c-danger))' }
                : { borderColor: 'rgb(var(--c-line))', background: 'rgb(7 5 12 / 0.45)', color: 'rgb(var(--c-dim))' }}
            >
              <Clock size={11} /> {row.plan === 'pro' ? 'Pro' : 'Basic'} · {formatAdminDate(row.expired_at)}
            </span>
          </div>

          <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-dim">
            <Link2 size={12} className="shrink-0 text-accent" />
            {link ? (
              <span className="font-mono text-[11.5px]">{link.name}.vellixao.my.id</span>
            ) : (
              <span className="text-faint">Belum ada nama link radio</span>
            )}
            {slots.length > 0 && (
              <span className="text-faint">· {slots.length} slot room terdaftar</span>
            )}
          </p>

          {row.status === 'rejected' && row.rejected_reason && (
            <p className="mt-1.5 text-[12px] text-danger">Alasan: {row.rejected_reason}</p>
          )}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:max-w-[300px] sm:justify-end">
          {row.status !== 'approved' && (
            <button
              type="button"
              onClick={() => onApprove(row)}
              disabled={busy}
              className="btn-primary flex-1 px-3 py-2 text-[12.5px] sm:flex-none"
            >
              <ShieldCheck size={13} /> Setujui
            </button>
          )}
          {row.status !== 'rejected' && (
            <button
              type="button"
              onClick={() => onReject(row)}
              disabled={busy}
              className="btn-danger flex-1 px-3 py-2 text-[12.5px] sm:flex-none"
            >
              <XCircle size={13} /> Tolak
            </button>
          )}
          <button
            type="button"
            onClick={() => onManage(row)}
            className="btn-soft flex-1 px-3 py-2 text-[12.5px] sm:flex-none"
            aria-label={`Kelola buyer ${row.display_name || row.email}`}
          >
            <SlidersHorizontal size={13} /> Kelola
          </button>
        </div>
      </div>
    </article>
  );
}
