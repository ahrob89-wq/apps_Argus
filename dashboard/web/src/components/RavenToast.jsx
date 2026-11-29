import { useEffect, useState } from 'react';
import { AlertCircle, Check, Sparkles, X } from 'lucide-react';
import ArgusMark from './ArgusMark.jsx';

const EVENT_NAME = 'argus:raven-toast';

export function showRavenToast(message, tone = 'info', duration = 4000) {
  if (!message || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, {
    detail: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      message: String(message),
      tone,
      duration
    }
  }));
}

export default function RavenToast() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const onToast = (event) => {
      const detail = event.detail;
      if (!detail?.message) return;
      setToasts((current) => [...current.slice(-2), detail]);
    };
    window.addEventListener(EVENT_NAME, onToast);
    return () => window.removeEventListener(EVENT_NAME, onToast);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return undefined;
    const timers = toasts.map((toast) => window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== toast.id));
    }, toast.duration || 4000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [toasts]);

  if (toasts.length === 0) return null;

  const dismiss = (id) => setToasts((current) => current.filter((item) => item.id !== id));

  return (
    <aside className="raven-toast-stack" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => {
        const tone = ['success', 'error', 'info'].includes(toast.tone) ? toast.tone : 'info';
        const Icon = tone === 'success' ? Check : tone === 'error' ? AlertCircle : Sparkles;
        return (
          <div key={toast.id} className={`raven-toast-item tone-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
            <div className="raven-cloud-wrap">
              <div className="raven-cloud-bubble">
                <span className="raven-cloud-icon"><Icon size={14} aria-hidden="true" /></span>
                <p className="raven-cloud-text">{toast.message}</p>
                <button
                  type="button"
                  className="raven-cloud-close"
                  aria-label="Close"
                  onClick={() => dismiss(toast.id)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
                <span
                  className="raven-cloud-progress"
                  style={{ '--toast-duration': `${toast.duration || 4000}ms` }}
                  aria-hidden="true"
                />
              </div>
              <span className="raven-cloud-puff raven-cloud-puff-lg" aria-hidden="true" />
              <span className="raven-cloud-puff raven-cloud-puff-sm" aria-hidden="true" />
            </div>
            <div className="raven-toast-bird" aria-hidden="true">
              <ArgusMark size={24} />
            </div>
          </div>
        );
      })}
    </aside>
  );
}
