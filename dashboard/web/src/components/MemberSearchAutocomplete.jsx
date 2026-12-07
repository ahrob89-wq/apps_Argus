import { useEffect, useRef, useState } from 'react';
import { Loader2, Search, UserRound, X } from 'lucide-react';
import { useSmartMemberSearch } from '../lib/smartSearch.js';

export default function MemberSearchAutocomplete({
  guildId,
  value,
  onChange,
  onSelect,
  onSubmitRaw,
  placeholder,
  ariaLabel,
  disabled = false,
  excludeIds = [],
  language = 'ar',
  clearLabel = 'Clear'
}) {
  const [internalValue, setInternalValue] = useState('');
  const currentValue = value !== undefined ? value : internalValue;
  const setValue = (nextValue) => {
    if (value === undefined) setInternalValue(nextValue);
    onChange?.(nextValue);
  };
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef(null);
  const excludedSet = new Set(excludeIds);

  const { results, loading } = useSmartMemberSearch({
    guildId,
    query: currentValue,
    limit: 25,
    debounceMs: 340,
    enabled: !disabled && Boolean(currentValue?.trim())
  });

  const visibleResults = results.filter((member) => !excludedSet.has(member.id)).slice(0, 12);

  useEffect(() => {
    setActiveIndex(-1);
  }, [currentValue, visibleResults.length]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const chooseMember = (member) => {
    setOpen(false);
    setActiveIndex(-1);
    onSelect?.(member);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      if (visibleResults.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1) % visibleResults.length);
    } else if (event.key === 'ArrowUp') {
      if (visibleResults.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? visibleResults.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      if (open && activeIndex >= 0 && visibleResults[activeIndex]) {
        event.preventDefault();
        chooseMember(visibleResults[activeIndex]);
      } else if (onSubmitRaw) {
        event.preventDefault();
        setOpen(false);
        onSubmitRaw(currentValue);
      }
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const showDropdown = open && Boolean(currentValue?.trim()) && !disabled;

  return (
    <div className="argus-member-autocomplete" ref={wrapRef}>
      <div className="argus-autocomplete-input-wrap">
        <Search size={14} className="argus-autocomplete-icon" aria-hidden="true" />
        <input
          type="text"
          value={currentValue}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          onFocus={() => {
            if (currentValue?.trim()) setOpen(true);
          }}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {loading && <Loader2 size={14} className="argus-autocomplete-spinner spin" aria-hidden="true" />}
        {!loading && currentValue && !disabled && (
          <button
            type="button"
            className="argus-autocomplete-clear"
            aria-label={clearLabel}
            onClick={() => {
              setValue('');
              setOpen(false);
            }}
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="argus-autocomplete-menu" role="listbox">
          {loading && visibleResults.length === 0 ? (
            <div className="argus-autocomplete-empty">
              {language === 'ar' ? 'جارٍ البحث عن الأعضاء…' : 'Searching server members…'}
            </div>
          ) : visibleResults.length === 0 ? (
            <div className="argus-autocomplete-empty">
              {language === 'ar' ? 'لا يوجد أعضاء مطابقون.' : 'No matching members found.'}
            </div>
          ) : (
            visibleResults.map((member, index) => (
              <button
                key={member.id}
                type="button"
                role="option"
                aria-selected={activeIndex === index}
                className={`argus-autocomplete-item${activeIndex === index ? ' is-active' : ''}`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  chooseMember(member);
                }}
              >
                <span className="argus-autocomplete-avatar">
                  {member.avatarUrl ? (
                    <img src={member.avatarUrl} alt="" loading="lazy" />
                  ) : (
                    <UserRound size={15} aria-hidden="true" />
                  )}
                </span>
                <span className="argus-autocomplete-meta">
                  <strong>{member.displayName || member.username}</strong>
                  <small dir="ltr">@{member.username} · {member.id}</small>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
