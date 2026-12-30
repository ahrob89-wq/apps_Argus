import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { getLanguageMeta, SUPPORTED_LANGUAGES } from '../lib/languages.js';

export default function LanguageToggle({ language, onChange, ariaLabel = 'Language', variant = 'dashboard' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const current = getLanguageMeta(language);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (code) => {
    setOpen(false);
    if (code !== current.code) {
      onChange?.(code);
    }
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={wrapRef}
      className={`lang-pill-wrap${variant === 'landing' ? ' is-landing' : ''}${open ? ' is-open' : ''}`}
    >
      <button
        ref={triggerRef}
        type="button"
        className="lang-pill-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${ariaLabel}: ${current.label}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Globe size={14} className="lang-pill-globe" aria-hidden="true" />
        <span className="lang-pill-code">{current.short}</span>
        <ChevronDown size={13} className="lang-pill-caret" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={listId}
          className="lang-popover"
          role="listbox"
          aria-label={ariaLabel}
        >
          {SUPPORTED_LANGUAGES.map((item) => {
            const active = item.code === current.code;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                className={`lang-popover-option${active ? ' is-active' : ''}`}
                onClick={() => handleSelect(item.code)}
              >
                <span className="lang-popover-name">{item.label}</span>
                <span className="lang-popover-meta">
                  <span className="lang-popover-code">{item.short}</span>
                  <span className="lang-popover-dot" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
