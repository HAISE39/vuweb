import { useEffect, useState } from 'react';
import {
  ExternalLink, ShieldCheck, XCircle, Loader2, Clock, Link2, Pencil, Trash2, Radio, Save,
} from 'lucide-react';
import type { AdminBuyerRow, AdminSlotRow, BotPanel, BuyerPlan, CustomLink } from '@/lib/types';
import { PANEL_LABELS } from '@/lib/supabase';
import { BottomSheet } from '@/components/overlay';
import { StatusBadge } from '@/components/ui';
import { initialsOf } from './AdminBuyerCard';

export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminBuyerSheet({
  row,
  slots,
  link,
  busy,
  onClose,
  onApprove,
  onReject,
  onChangePanel,
  onSavePlan,
  onEditLink,
  onDelete,
}: {
  row: AdminBuyerRow | null;
  slots: AdminSlotRow[];
  link?: CustomLink;
  busy: boolean;
  onClose: () => void;
  onApprove: (row: AdminBuyerRow) => void;
  onReject: (row: AdminBuyerRow) => void;
  onChangePanel: (row: AdminBuyerRow, panel: BotPanel) => void;
  onSavePlan: (row: AdminBuyerRow, plan: BuyerPlan, expiredIso: string | null) => Promise<string | null>;
  onEditLink: (row: AdminBuyerRow) => void;
  onDelete: (row: AdminBuyerRow) => void;
}) {
  const [plan, setPlan] = useState<BuyerPlan>('basic');
  const [expiry, setExpiry] = useState('');
  const [saving, setSaving] = useState(false);
  const [planError, setPlanError] = useState('');

  useEffect(() => {
    if (!row) return;
    setPlan(row.plan ?? 'basic');
    setExpiry(toLocalInput(row.expired_at));
    setPlanError('');
    setSaving(false);
  }, [row]);

  const submitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!row || saving) return;
    setPlanError('');
    setSaving(true);
    const expiredIso = expiry ? new Date(expiry).toISOString() : null;
    const err = await onSavePlan(row, plan, expiredIso);
    setSaving(false);
    if (err) setPlanError(err);
  };

  return (
    <BottomSheet
      open={Boolean(row)}
      onClose={onClose}
      title={row ? (row.display_name || row.email) : 'Buyer'}
      subtitle={row ? `${row.email} · ${row.room_count}/${row.max_rooms} room` : undefined}
    >
      {row && (
        <div className="space-y-4">
          {/* Identity */}
          <div className="flex items-center gap-3 rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] font-display text-[15px] font-bold"
              style={{ background: 'linear-gradient(150deg, rgb(176 108 255 / 0.35), rgb(176 108 255 / 0.06))', border: '1px solid rgb(176 108 255 / 0.35)', color: '#f2e9ff' }}
            >
              {initialsOf(row)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-semibold tracking-tight">{row.display_name || row.email}</p>
              <p className="truncate font-mono text-[11.5px] text-faint">{row.email}</p>
            </div>
            <StatusBadge status={row.status} />
          </div>

          {/* Quick actions */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <a href={`/app?buyer=${row.id}`} className="btn-ghost px-3 py-3 text-[12.5px]">
              <ExternalLink size={14} /> Buka panel
            </a>
            {row.status !== 'approved' && (
              <button type="button" onClick={() => onApprove(row)} disabled={busy} className="btn-primary px-3 py-3 text-[12.5px]">
                <ShieldCheck size={14} /> Setujui
              </button>
            )}
            {row.status !== 'rejected' && (
              <button type="button" onClick={() => onReject(row)} disabled={busy} className="btn-danger px-3 py-3 text-[12.5px]">
                <XCircle size={14} /> {row.status === 'approved' ? 'Cabut' : 'Tolak'}
              </button>
            )}
            <button type="button" onClick={() => onDelete(row)} disabled={busy} className="btn-danger px-3 py-3 text-[12.5px]">
              <Trash2 size={14} /> Hapus
            </button>
          </div>

          {row.status === 'rejected' && row.rejected_reason && (
            <p className="rounded-[14px] px-3.5 py-2.5 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.08)', color: 'rgb(var(--c-danger))' }}>
              Alasan penolakan: {row.rejected_reason}
            </p>
          )}

          {/* Panel bot */}
          <div className="rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
            <label htmlFor="admin-panel" className="mb-1.5 block text-[12.5px] font-medium text-dim">Panel bot</label>
            <select
              id="admin-panel"
              value={row.panel ?? 'panel1'}
              onChange={(e) => onChangePanel(row, e.target.value as BotPanel)}
              disabled={busy}
              className="input px-3.5 py-2.5 text-[13px]"
            >
              <option value="panel1">{PANEL_LABELS.panel1}</option>
              <option value="panel2">{PANEL_LABELS.panel2}</option>
            </select>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
              Menentukan alamat stream bot dan ketersediaan nama link radio untuk buyer ini.
            </p>
          </div>

          {/* Paket & expired */}
          <form onSubmit={submitPlan} className="space-y-3 rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
            <p className="flex items-center gap-2 text-[12.5px] font-medium text-dim">
              <Clock size={13} className="text-accent" /> Paket & masa aktif bot
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-plan" className="mb-1 block text-[11.5px] text-faint">Paket</label>
                <select
                  id="admin-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as BuyerPlan)}
                  disabled={busy || saving}
                  className="input px-3 py-2.5 text-[13px]"
                >
                  <option value="basic">Basic</option>
                  <option value="pro">Pro</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-expiry" className="mb-1 block text-[11.5px] text-faint">Expired (kosong = tanpa batas)</label>
                <input
                  id="admin-expiry"
                  type="datetime-local"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  disabled={busy || saving}
                  className="input px-3 py-2.5 text-[13px]"
                />
              </div>
            </div>
            {expiry && (
              <button type="button" onClick={() => setExpiry('')} disabled={busy || saving} className="text-[11.5px] text-faint underline-offset-2 hover:text-ink hover:underline">
                Kosongkan tanggal expired
              </button>
            )}
            {planError && (
              <p className="rounded-xl px-3 py-2 text-[12.5px] leading-relaxed" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>{planError}</p>
            )}
            <button type="submit" disabled={busy || saving} className="btn-primary w-full px-4 py-3 text-[13px]">
              {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
              {saving ? 'Menyimpan...' : 'Simpan paket & masa aktif'}
            </button>
          </form>

          {/* Link radio */}
          <div className="flex items-center gap-3 rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-brand/35 bg-brand/15">
              <Link2 size={16} className="text-accent" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase tracking-[0.12em] text-faint">Nama link radio</p>
              {link ? (
                <p className="truncate font-mono text-[12.5px]">{link.name}.vellixao.my.id</p>
              ) : (
                <p className="text-[12.5px] text-faint">Belum ada nama link radio</p>
              )}
            </div>
            {link && (
              <button type="button" onClick={() => onEditLink(row)} disabled={busy} className="btn-ghost shrink-0 px-3 py-2 text-[12px]">
                <Pencil size={12} /> Ubah nama
              </button>
            )}
          </div>

          {/* Slot room */}
          <div className="rounded-[18px] border border-line bg-[rgb(7_5_12/0.45)] p-4">
            <p className="mb-3 flex items-center gap-2 text-[12.5px] font-medium text-dim">
              <Radio size={13} className="text-accent" /> Slot room ({slots.length})
            </p>
            {slots.length === 0 ? (
              <p className="text-[12.5px] text-faint">Buyer ini belum mendaftarkan room.</p>
            ) : (
              <div className="overflow-x-auto rounded-[14px] border border-line/80">
                <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-line/80 bg-white/[0.03] text-[10.5px] uppercase tracking-[0.1em] text-faint">
                      <th scope="col" className="px-3 py-2.5 font-medium">Room</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">ID IMVU</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Playlist</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Album aktif</th>
                      <th scope="col" className="px-3 py-2.5 font-medium text-right">Lagu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slots.map((s) => (
                      <tr key={s.room_id} className="border-t border-line/60 first:border-t-0">
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">{s.label || 'room'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11.5px] text-dim">{s.imvu_room_id}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="badge" style={s.playlist_enabled
                            ? { background: 'rgb(212 255 79 / 0.1)', color: 'rgb(var(--c-accent))' }
                            : { background: 'rgb(255 255 255 / 0.04)', color: 'rgb(var(--c-faint))' }}>
                            <span className={`lamp ${s.playlist_enabled ? 'lamp-pulse' : 'lamp-off'}`} /> {s.playlist_enabled ? 'ON' : 'OFF'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-dim">{s.active_playlist || '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] text-dim tabular-nums">{s.track_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
