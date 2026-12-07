import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calendar, Check, Clock3, Copy, Filter, LogOut, Menu, RotateCcw, Search, Shield, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import AppSidebar from './AppSidebar.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { getGuildEvents } from '../lib/api.js';
import { useDebouncedValue } from '../lib/smartSearch.js';
import { formatDashboardTimestamp } from '../lib/formatters.js';
import { getDashboardCopy } from '../dashboardCopy.js';

const PAGE_LIMITS = [25, 50, 100];
const MAX_PAGE = 50;
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;

function toApiTimestamp(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

const eventNames = {
  'appeal_accepted': ['Appeal accepted', 'تم قبول الاستئناف'],
  'appeal_submitted': ['Appeal submitted', 'تم تقديم استئناف'],
  'antinuke.bot_review_decision': ['Bot review decision', 'قرار مراجعة بوت'],
  'antinuke.breach': ['Anti-Nuke breach', 'تجاوز حماية مكافحة التخريب'],
  'antinuke.config_changed': ['Anti-Nuke settings changed', 'تغيير إعدادات مكافحة التخريب'],
  'antinuke.dangerous_permission': ['Dangerous permission granted', 'منح صلاحية خطرة'],
  'antinuke.rogue_bot': ['Unauthorized bot detected', 'اكتشاف بوت غير مصرح به'],
  'antinuke.whitelist_changed': ['Whitelist changed', 'تغيير قائمة السماح'],
  'backup.restore_completed': ['Backup restore completed', 'اكتملت استعادة نسخة احتياطية'],
  'ai_guard.scam_detected': ['AI Shield blocked a scam', 'حجب الحماية الذكي رسالة احتيالية'],
  'link_policy.all_links_blocked': ['All-links policy blocked a link', 'تم حظر رابط عبر سياسة حظر جميع الروابط'],
  'link_policy.blacklisted_link_blocked': ['Blacklisted link blocked', 'تم حظر رابط من القائمة السوداء'],
  'links.malicious_url': ['Malicious link blocked', 'تم حظر رابط ضار'],
  'lockdown_partially_restored': ['Lockdown partially lifted', 'رُفع الإغلاق جزئيًا'],
  'lockdown_started': ['Emergency lockdown started', 'بدأ الإغلاق الطارئ'],
  'member.verification_completed': ['Member verification completed', 'اكتمل تحقق العضو'],
  'verification.panel_published': ['Verification panel published', 'تم نشر لوحة التحقق'],
  'verification.strict_role_policy_enabled': ['Strict role policy enabled', 'تم تفعيل سياسة الأدوار الصارمة']
};

function resolveEventMeta(event, language, t, copy) {
  const severity = ['critical', 'warning', 'info'].includes(event?.severity) ? event.severity : 'info';
  const Icon = severity === 'critical' ? AlertTriangle : severity === 'warning' ? ShieldAlert : Check;
  const severityText = severity === 'critical' ? t.critical : severity === 'warning' ? t.warning : t.severityInfo;
  const rawType = typeof event?.type === 'string' ? event.type : '';
  const eventType = eventNames[rawType]?.[language === 'ar' ? 1 : 0] || (rawType ? rawType.replace(/[._-]/g, ' ') : t.unknownEventType);
  const iconMeaning = severity === 'critical' ? copy.criticalIconMeaning : severity === 'warning' ? copy.warningIconMeaning : copy.infoIconMeaning;
  const toneClass = severity === 'critical' ? 'is-critical' : severity === 'warning' ? 'is-warning' : 'is-info';
  return { severity, Icon, severityText, rawType, eventType, iconMeaning, toneClass };
}

export default function GuildEventsPage({ t, language, guild, user, siteAdmin, onNavigate, onSwitchServer, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const copy = getDashboardCopy(language);
  const [filterInput, setFilterInput] = useState({ severity: '', type: '', from: '', to: '' });
  const [filters, setFilters] = useState({ severity: '', type: '', from: '', to: '' });
  const debouncedType = useDebouncedValue(filterInput.type, 350);
  const [filterError, setFilterError] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [limit, setLimit] = useState(25);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [state, setState] = useState('loading');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get('event'));
  const [copiedId, setCopiedId] = useState(false);
  const handledExpiry = useRef(false);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') setRefreshToken((value) => value + 1);
    };
    const timer = window.setInterval(refreshIfVisible, 30_000);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const previousResult = result;
    setState(previousResult ? 'loading-page' : 'loading');
    getGuildEvents(guild.id, { page, limit, ...filters }, controller.signal).then((data) => {
      setResult(data);
      setState('ready');
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      if (['GUILD_NOT_AVAILABLE', 'GUILD_ACCESS_DENIED'].includes(error.message)) {
        setResult(null);
        setState('denied');
        return;
      }
      setState(previousResult ? 'page-error' : 'error');
    });
    return () => controller.abort();
  }, [filters, guild.id, limit, onSessionExpired, page, refreshToken]);

  useEffect(() => {
    const trimmed = debouncedType.trim();
    if (trimmed === filters.type) return;
    setPage(1);
    setResult(null);
    setFilters((current) => ({ ...current, type: trimmed }));
  }, [debouncedType, filters.type]);

  const pageNumber = Number.isInteger(result?.page) ? result.page : page;
  const hasMore = result?.hasMore === true && pageNumber < MAX_PAGE;
  const items = Array.isArray(result?.items) ? result.items : [];
  const loading = state === 'loading' || state === 'loading-page';

  useEffect(() => {
    if (!items.length) {
      if (state === 'ready') setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((item) => item.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId, state]);

  const selectedEvent = useMemo(
    () => items.find((item) => item.id === selectedId) || items[0] || null,
    [items, selectedId]
  );

  const severityCounts = useMemo(() => {
    const counts = { total: items.length, info: 0, warning: 0, critical: 0 };
    items.forEach((item) => {
      if (item.severity === 'critical') counts.critical += 1;
      else if (item.severity === 'warning') counts.warning += 1;
      else counts.info += 1;
    });
    return counts;
  }, [items]);

  const selectSeverityQuick = (severityValue) => {
    setFilterError('');
    setFilterInput((prev) => ({ ...prev, severity: severityValue }));
    setFilters((prev) => ({ ...prev, severity: severityValue }));
    setPage(1);
    setResult(null);
    setRefreshToken((value) => value + 1);
  };

  const applyFilters = (event) => {
    event.preventDefault();
    const from = filterInput.from ? new Date(filterInput.from).getTime() : null;
    const to = filterInput.to ? new Date(filterInput.to).getTime() : null;
    if ((from !== null && !Number.isFinite(from)) || (to !== null && !Number.isFinite(to))) {
      setFilterError(t.invalidDateFilter);
      return;
    }
    if (from !== null && to !== null && from > to) {
      setFilterError(t.dateOrderError);
      return;
    }
    if (from !== null && to !== null && to - from > MAX_RANGE_MS) {
      setFilterError(t.dateRangeError);
      return;
    }
    setFilterError('');
    setResult(null);
    setPage(1);
    setFilters({ severity: filterInput.severity, type: filterInput.type.trim(), from: toApiTimestamp(filterInput.from), to: toApiTimestamp(filterInput.to) });
    setRefreshToken((value) => value + 1);
  };

  const resetFilters = () => {
    const emptyFilters = { severity: '', type: '', from: '', to: '' };
    setFilterInput(emptyFilters);
    setFilters(emptyFilters);
    setFilterError('');
    setResult(null);
    setPage(1);
    setRefreshToken((value) => value + 1);
  };

  const handleCopyId = (value) => {
    if (!value || !navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(() => {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    }).catch(() => {});
  };

  const hasActiveFilters = Boolean(filters.severity || filters.type || filters.from || filters.to);
  const selectedMeta = selectedEvent ? resolveEventMeta(selectedEvent, language, t, copy) : null;

  return (
    <div className={`dashboard-shell${language === 'ar' ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <AppSidebar t={t} guild={guild} user={user} siteAdmin={siteAdmin} selectedPage="events" mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSwitchServer={() => { setMobileMenuOpen(false); onSwitchServer(); }} onSignOut={onSignOut} authBusy={authBusy} />
      {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => { setMobileMenuOpen(false); document.querySelector('.mobile-menu')?.focus(); }} />}
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" type="button" aria-label={mobileMenuOpen ? t.closeMenu : t.menu} aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
          <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{guild.name}</span><span className="breadcrumb-separator">/</span><strong>{t.events}</strong></nav>
          <div className="topbar-actions live-topbar-actions">
            <UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} />
            <div className="language-toggle" role="group" aria-label={t.language}><button type="button" aria-pressed={language === 'en'} onClick={() => onLanguageToggle('en')}>EN</button><button type="button" aria-pressed={language === 'ar'} onClick={() => onLanguageToggle('ar')}>عربي</button></div>
            <ThemeToggle language={language} />
            <button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={authBusy ? t.signingOut : t.signOut}><LogOut size={15} aria-hidden="true" /></button>
          </div>
        </header>

        <main className="page-content live-events-page">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" />ARGUS AUDIT STREAM</div><h1>{t.events}</h1><p>{guild.name} · {t.eventsSubtitle}</p></div>
            <div className="heading-actions"><span className="connection-badge"><span className="status-indicator muted" />{language === 'ar' ? 'تحديث تلقائي كل 30 ثانية' : 'Auto-updates every 30 seconds'}</span></div>
          </div>

          <form className="events-command-bar panel smoked-glass-panel" onSubmit={applyFilters}>
            <div className="events-command-row">
              <div className="events-severity-pills" role="group" aria-label={t.severityFilter}>
                <button type="button" className={`events-sev-pill${filters.severity === '' ? ' is-active' : ''}`} onClick={() => selectSeverityQuick('')}>
                  <span>{t.allSeverities}</span>
                  <strong>{severityCounts.total}</strong>
                </button>
                <button type="button" className={`events-sev-pill is-critical${filters.severity === 'critical' ? ' is-active' : ''}`} onClick={() => selectSeverityQuick('critical')}>
                  <AlertTriangle size={13} aria-hidden="true" />
                  <span>{t.critical}</span>
                  <strong>{severityCounts.critical}</strong>
                </button>
                <button type="button" className={`events-sev-pill is-warning${filters.severity === 'warning' ? ' is-active' : ''}`} onClick={() => selectSeverityQuick('warning')}>
                  <ShieldAlert size={13} aria-hidden="true" />
                  <span>{t.warning}</span>
                  <strong>{severityCounts.warning}</strong>
                </button>
                <button type="button" className={`events-sev-pill is-info${filters.severity === 'info' ? ' is-active' : ''}`} onClick={() => selectSeverityQuick('info')}>
                  <Check size={13} aria-hidden="true" />
                  <span>{t.severityInfo}</span>
                  <strong>{severityCounts.info}</strong>
                </button>
              </div>

              <div className="events-command-controls">
                <div className="events-type-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="text"
                    dir="ltr"
                    maxLength="100"
                    pattern="[a-z][a-z0-9_.-]{0,99}"
                    aria-label={t.eventType}
                    value={filterInput.type}
                    onChange={(event) => setFilterInput((value) => ({ ...value, type: event.target.value }))}
                    placeholder={t.eventTypePlaceholder}
                  />
                </div>
                <button
                  type="button"
                  className={`events-advanced-toggle${advancedOpen ? ' is-open' : ''}`}
                  aria-expanded={advancedOpen}
                  onClick={() => setAdvancedOpen((open) => !open)}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>{language === 'ar' ? 'نطاق الوقت' : 'Time range'}</span>
                </button>
                <button className="events-apply-btn" type="submit">
                  <Filter size={14} aria-hidden="true" />
                  <span>{t.applyFilters}</span>
                </button>
                {hasActiveFilters && (
                  <button className="events-reset-btn" type="button" onClick={resetFilters} title={t.resetFilters} aria-label={t.resetFilters}>
                    <RotateCcw size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {advancedOpen && (
              <div className="events-advanced-drawer">
                <label>
                  <span><Calendar size={12} aria-hidden="true" />{t.fromTime}</span>
                  <input type="datetime-local" value={filterInput.from} onChange={(event) => setFilterInput((value) => ({ ...value, from: event.target.value }))} />
                </label>
                <label>
                  <span><Calendar size={12} aria-hidden="true" />{t.toTime}</span>
                  <input type="datetime-local" value={filterInput.to} onChange={(event) => setFilterInput((value) => ({ ...value, to: event.target.value }))} />
                </label>
                <label>
                  <span>{t.rowsPerPage}</span>
                  <select value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); setResult(null); }} aria-label={t.rowsPerPage}>
                    {PAGE_LIMITS.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
              </div>
            )}
          </form>

          {filterError && <p className="live-error-state" role="alert">{filterError}</p>}

          {state === 'loading' && <ContentSkeleton variant="list" label={t.loadingEvents} />}
          {state === 'loading-page' && <p className="live-stale-state" role="status">{t.loadingEventPage}</p>}
          {state === 'error' && <div className="live-error-state" role="alert"><p>{t.eventsUnavailable}</p><button className="tracking-reset-button" type="button" onClick={() => setRefreshToken((value) => value + 1)}>{t.retry}</button></div>}
          {state === 'page-error' && <div className="live-error-state" role="alert"><p>{t.eventPageUnavailable}</p><button className="tracking-reset-button" type="button" onClick={() => setRefreshToken((value) => value + 1)}>{t.retry}</button></div>}
          {state === 'denied' && <div className="tracking-empty panel smoked-glass-panel" role="alert"><Shield size={20} aria-hidden="true" /><h2>{t.eventsDeniedTitle}</h2><p>{t.eventsDeniedDescription}</p><button className="tracking-reset-button" type="button" onClick={() => onNavigate('/guilds')}>{t.switchServer}</button></div>}

          {state === 'ready' && items.length === 0 && <div className="tracking-empty panel smoked-glass-panel"><Clock3 size={20} aria-hidden="true" /><h2>{t.noEventsFound}</h2><p>{hasActiveFilters ? t.noEventsMatch : t.noSecurityEvents}</p><button className="tracking-reset-button" type="button" onClick={resetFilters}>{t.resetFilters}</button></div>}

          {result && items.length > 0 && (
            <section className="events-audit-workspace" aria-labelledby="security-events-heading">
              <div className="events-timeline-column panel smoked-glass-panel">
                <div className="events-column-header">
                  <div>
                    <h2 id="security-events-heading">{t.eventLog}</h2>
                    <p>{t.eventsUtc}</p>
                  </div>
                  <span className="events-count-badge">{items.length}</span>
                </div>

                <ol className="events-timeline-rail">
                  {items.map((event) => {
                    const meta = resolveEventMeta(event, language, t, copy);
                    const ItemIcon = meta.Icon;
                    const isSelected = selectedEvent?.id === event.id;
                    return (
                      <li key={event.id} className={`events-rail-item ${meta.toneClass}${isSelected ? ' is-selected' : ''}`}>
                        <button type="button" className="events-rail-button" onClick={() => { setSelectedId(event.id); setCopiedId(false); }}>
                          <span className={`events-rail-node ${meta.toneClass}`} aria-hidden="true">
                            <ItemIcon size={13} strokeWidth={2} />
                          </span>
                          <span className="events-rail-content">
                            <span className="events-rail-top">
                              <strong>{meta.eventType}</strong>
                              <span className={`events-mini-tag ${meta.toneClass}`}>{meta.severityText}</span>
                            </span>
                            <span className="events-rail-summary">{typeof event.summary === 'string' ? event.summary : t.eventSummaryUnavailable}</span>
                            <time dateTime={event.createdAt}>{formatDashboardTimestamp(event.createdAt, language, t.timestampInvalid)}</time>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {selectedEvent && selectedMeta && (
                <aside className="events-inspector-pane panel smoked-glass-panel" aria-label={copy.eventDetails}>
                  <div className={`events-inspector-banner ${selectedMeta.toneClass}`}>
                    <span className={`events-inspector-icon ${selectedMeta.toneClass}`}>
                      <selectedMeta.Icon size={20} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="events-inspector-head-copy">
                      <span className={`events-mini-tag ${selectedMeta.toneClass}`}>{selectedMeta.severityText}</span>
                      <h3>{selectedMeta.eventType}</h3>
                    </div>
                  </div>

                  <p className="events-inspector-meaning">{selectedMeta.iconMeaning}</p>

                  <div className="events-inspector-summary-box">
                    <span>{copy.eventSummary}</span>
                    <p>{typeof selectedEvent.summary === 'string' ? selectedEvent.summary : t.eventSummaryUnavailable}</p>
                  </div>

                  <dl className="events-inspector-dossier">
                    <div>
                      <dt>{t.eventType}</dt>
                      <dd><code dir="ltr">{selectedMeta.rawType || t.unknownEventType}</code></dd>
                    </div>
                    <div>
                      <dt>{copy.eventTime}</dt>
                      <dd><time dateTime={selectedEvent.createdAt}>{formatDashboardTimestamp(selectedEvent.createdAt, language, t.timestampInvalid)}</time></dd>
                    </div>
                    <div className="is-full">
                      <dt>{copy.eventIdentifier}</dt>
                      <dd className="events-id-row">
                        <code dir="ltr">{typeof selectedEvent.id === 'string' ? selectedEvent.id : t.notAvailable}</code>
                        {typeof selectedEvent.id === 'string' && (
                          <button type="button" className="events-copy-btn" onClick={() => handleCopyId(selectedEvent.id)} aria-label="Copy event ID">
                            {copiedId ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                            <span>{copiedId ? (language === 'ar' ? 'تم النسخ' : 'Copied') : (language === 'ar' ? 'نسخ' : 'Copy')}</span>
                          </button>
                        )}
                      </dd>
                    </div>
                  </dl>
                </aside>
              )}
            </section>
          )}

          {result && (pageNumber > 1 || hasMore) && <nav className="tracking-pagination" aria-label={t.eventsPagination}><button type="button" className="tracking-reset-button" disabled={pageNumber <= 1 || loading} onClick={() => { setPage(Math.max(1, pageNumber - 1)); setRefreshToken((value) => value + 1); }}>{t.previousPage}</button><span>{t.pageOf(pageNumber)}</span><button type="button" className="tracking-reset-button" disabled={!hasMore || loading} onClick={() => { setPage(Math.min(MAX_PAGE, pageNumber + 1)); setRefreshToken((value) => value + 1); }}>{t.nextPage}</button></nav>}

          <footer className="page-footer"><span><Shield size={14} aria-hidden="true" />{t.safeEventProjection}</span><span>ARGUS SECURITY · {new Date().getUTCFullYear()}</span></footer>
        </main>
      </div>
    </div>
  );
}
