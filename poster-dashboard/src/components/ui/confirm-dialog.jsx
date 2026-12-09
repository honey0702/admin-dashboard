import { AlertTriangle } from 'lucide-react';
import { Dialog } from './dialog';
import { Button } from './button';

/** Clear confirmation for destructive actions. Esc / backdrop cancel. */
export function ConfirmDialog({ open, onCancel, onConfirm, title, message, confirmLabel = 'Confirm', cancelLabel = 'Keep it', tone = 'danger', loading = false }) {
  return (
    <Dialog
      open={open}
      onClose={loading ? () => {} : onCancel}
      title={title}
      size="sm"
      layerClassName="z-[120]" /* confirmations stack above any sheet that opened them */
      footer={(
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} autoFocus>{confirmLabel}</Button>
        </div>
      )}
    >
      <div className="flex items-start gap-3">
        {tone === 'danger' && (
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle size={17} strokeWidth={2} /></span>
        )}
        <p className="t-body text-ink-2">{message}</p>
      </div>
    </Dialog>
  );
}
