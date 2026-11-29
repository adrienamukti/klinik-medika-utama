import { useEffect, useRef, useId } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Dialog konfirmasi bersama: pakai untuk tindakan penting di seluruh modul klinik. */
export default function ConfirmDialog({
  open, title, description, confirmLabel, cancelLabel = 'Batal', danger = false,
  loading = false, onConfirm, onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocused.current = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!loading) onCancel();
      }
      if (event.key === 'Tab') {
        const root = document.getElementById(titleId)?.closest('[role="alertdialog"]');
        if (!root) return;
        const focusables = [...root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
        if (focusables.length < 2) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      lastFocused.current?.focus();
    };
  }, [open, loading, onCancel, titleId]);

  if (!open) return null;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4">
    <section role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}
      className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-2xl sm:p-6">
      <div className="flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${danger ? 'bg-amber-50 text-amber-700' : 'bg-teal-50 text-primary'}`}>
          {danger ? <AlertTriangle size={22}/> : <CheckCircle2 size={22}/>}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-bold text-ink">{title}</h2>
          <p id={descriptionId} className="mt-2 text-sm leading-6 text-muted">{description}</p>
        </div>
        <button type="button" className="icon-button shrink-0" aria-label="Tutup konfirmasi"
          disabled={loading} onClick={onCancel}><X size={18}/></button>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button ref={cancelRef} type="button" className="clinic-button-secondary" disabled={loading} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={danger ? 'clinic-button-danger' : 'clinic-button'} disabled={loading} onClick={onConfirm}>
          {loading ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </section>
  </div>;
}
