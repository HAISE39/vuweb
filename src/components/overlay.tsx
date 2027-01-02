import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { CloseButton } from './ui';

/* ------------------------------------------------------------------ */
/* Bottom sheet — slide up, backdrop, drag-to-dismiss, Esc to close.   */
/* ------------------------------------------------------------------ */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ start: 0, y: 0, id: -1, active: false });

  useEffect(() => {
    if (open) {
      setDragY(0);
      setDragging(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { start: e.clientY, y: 0, id: e.pointerId, active: true };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active || d.id !== e.pointerId) return;
    d.y = Math.max(0, e.clientY - d.start);
    setDragY(d.y);
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active || d.id !== e.pointerId) return;
    d.active = false;
    setDragging(false);
    if (d.y > 110) onClose();
    else setDragY(0);
  };

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-backdrop" aria-label="Tutup" onClick={onClose} />
      <div
        className="sheet-panel"
        data-dragging={dragging}
        style={{ ['--sheet-drag' as string]: `${dragY}px` }}
      >
        <div
          className="sheet-grip-zone"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <span className="sheet-grip" aria-hidden />
        </div>
        <div className="sheet-head">
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-[17px] tracking-tight truncate">{title}</h2>
            {subtitle && <p className="text-[11.5px] text-faint truncate mt-0.5">{subtitle}</p>}
          </div>
          <CloseButton onClick={onClose} />
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Centered dialog                                                     */
/* ------------------------------------------------------------------ */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-root" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="sheet-backdrop" aria-label="Tutup" onClick={onClose} />
      <div className="dialog-panel">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h2 id={titleId} className="font-display font-semibold text-[17px] tracking-tight text-balance">
            {title}
          </h2>
          <CloseButton onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <div className="text-[13.5px] leading-relaxed text-dim text-pretty">{body}</div>
      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
        <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost px-4 py-2.5 text-[13px]">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`${destructive ? 'btn-danger' : 'btn-primary'} px-4 py-2.5 text-[13px]`}
        >
          {busy && <Loader2 size={14} className="spin" />}
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

export function PromptDialog({
  open,
  title,
  description,
  label,
  initialValue = '',
  placeholder,
  hint,
  prefix,
  suffix,
  maxLength,
  busy = false,
  error,
  submitLabel = 'Simpan',
  cancelLabel = 'Batal',
  allowEmpty = false,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  label: string;
  initialValue?: string;
  placeholder?: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
  maxLength?: number;
  busy?: boolean;
  error?: string;
  submitLabel?: string;
  cancelLabel?: string;
  allowEmpty?: boolean;
  onClose: () => void;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || (!allowEmpty && !value.trim())) return;
          onSubmit(value.trim());
        }}
        className="space-y-4"
      >
        {description && <div className="text-[13px] leading-relaxed text-dim text-pretty">{description}</div>}
        <div>
          <label className="block text-[12.5px] text-dim mb-1.5">{label}</label>
          <div className="input flex items-center px-3.5 py-2.5 focus-within:border-brand/75">
            {prefix && <span className="text-[12.5px] text-faint shrink-0 mr-1">{prefix}</span>}
            <input
              className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-faint"
              placeholder={placeholder}
              value={value}
              maxLength={maxLength}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
              autoCapitalize="off"
              autoCorrect="off"
            />
            {suffix && <span className="text-[12px] text-faint shrink-0 ml-1 font-mono">{suffix}</span>}
          </div>
          {hint && <p className="mt-1.5 text-[11.5px] text-faint">{hint}</p>}
        </div>
        {error && (
          <p className="rounded-xl px-3 py-2 text-[12.5px]" style={{ background: 'rgb(255 77 94 / 0.1)', color: 'rgb(var(--c-danger))' }}>
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button type="button" onClick={onClose} disabled={busy} className="btn-ghost px-4 py-2.5 text-[13px]">
            {cancelLabel}
          </button>
          <button type="submit" disabled={busy || (!allowEmpty && !value.trim())} className="btn-primary px-4 py-2.5 text-[13px]">
            {busy && <Loader2 size={14} className="spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
