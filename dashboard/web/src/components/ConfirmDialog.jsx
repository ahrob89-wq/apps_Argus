import { useEffect, useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';

let enqueueDialog = null;

/**
 * Open a themed in-app confirmation modal and resolve with true (confirmed) or false (cancelled).
 */
export function argusConfirm({
  message,
  title = '',
  confirmLabel = '',
  cancelLabel = '',
  danger = false
}) {
  if (typeof enqueueDialog !== 'function') {
    return Promise.resolve(window.confirm(message));
  }
  return new Promise((resolve) => {
    enqueueDialog({ message, title, confirmLabel, cancelLabel, danger, resolve });
  });
}

export default function ConfirmDialog() {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    enqueueDialog = (nextDialog) => {
      setDialog((prev) => {
        if (prev?.resolve) prev.resolve(false);
        return nextDialog;
      });
    };
    return () => {
      enqueueDialog = null;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        dialog.resolve(false);
        setDialog(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog]);

  if (!dialog) return null;

  const isArabic = document.documentElement.lang === 'ar' || document.documentElement.dir === 'rtl';
  const title = dialog.title || (isArabic ? 'تأكيد الإجراء' : 'Confirm action');
  const confirmLabel = dialog.confirmLabel || (isArabic ? 'تأكيد' : 'Confirm');
  const cancelLabel = dialog.cancelLabel || (isArabic ? 'إلغاء' : 'Cancel');

  const close = (result) => {
    dialog.resolve(result);
    setDialog(null);
  };

  return (
    <div
      className="argus-confirm-backdrop"
      role="presentation"
      dir={isArabic ? 'rtl' : 'ltr'}
      onClick={(event) => {
        if (event.target === event.currentTarget) close(false);
      }}
    >
      <div className="argus-confirm-dialog panel" role="alertdialog" aria-modal="true" aria-labelledby="argus-confirm-title">
        <header className="argus-confirm-header">
          <span className={`argus-confirm-icon${dialog.danger ? ' is-danger' : ''}`} aria-hidden="true">
            {dialog.danger ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}
          </span>
          <h2 id="argus-confirm-title">{title}</h2>
          <button
            type="button"
            className="argus-confirm-close"
            aria-label={cancelLabel}
            onClick={() => close(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <p className="argus-confirm-message" dir="auto">{dialog.message}</p>
        <footer className="argus-confirm-actions">
          <button type="button" className="argus-confirm-cancel" onClick={() => close(false)}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`argus-confirm-submit${dialog.danger ? ' is-danger' : ''}`}
            onClick={() => close(true)}
            autoFocus
          >
            {confirmLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}
