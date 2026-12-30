import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, Archive, ArrowUpRight, Check, CircleAlert, Gauge, HelpCircle, Link2, LogOut, Menu, Shield, ShieldAlert, Ticket, Users, Wrench } from 'lucide-react';
import AppSidebar from './AppSidebar.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { argusConfirm } from './ConfirmDialog.jsx';
import { showRavenToast } from './RavenToast.jsx';
import { getCachedGuildOverview, getGuildOverview, postGuildAction } from '../lib/api.js';
import { formatDashboardTimestamp } from '../lib/formatters.js';
import { localizeEventSummary, localizeEventType } from '../lib/eventLocalization.js';
import { getEffectiveGuildPlan, getPlanInfo, redeemPromoCodeForGuild } from '../lib/plans.js';
import PlanUpgradeBanner, { PlanBadge } from './PlanUpgradeBanner.jsx';

const SecurityActivityChart = lazy(() => import('./SecurityActivityChart.jsx'));
const SeverityBreakdownChart = lazy(() => import('./SeverityBreakdownChart.jsx'));
const BACKUP_AUTO_SCHEDULES = ['daily', 'weekly', 'monthly', 'yearly'];

function statusText(status, t) {
  if (status === true || status === 'connected' || status === 'available') return t.connected;
  if (status === false || status === 'disabled') return t.disabled;
  if (status === 'enabled') return t.enabled;
  if (status === 'auto_scheduled') return t.backupAutoStatus;
  if (status === 'on_demand') return t.onDemand;
  if (status === 'unavailable') return t.unavailable;
  if (status === 'checking') return t.connecting;
  return t.runtimeUnknown;
}

function statusTone(status) {
  if (status === true || status === 'connected' || status === 'available' || status === 'enabled' || status === 'auto_scheduled') return 'green';
  if (status === false || status === 'disabled' || status === 'unavailable') return 'amber';
  if (status === 'on_demand') return 'blue';
  return 'blue';
}

function botStatusText(status, t) {
  if (status === 'online') return t.botOnline;
  if (status === 'offline') return t.botOffline;
  return t.botUnknown;
}

function botStatusTone(status) {
  if (status === 'online') return 'green';
  if (status === 'offline') return 'red';
  return 'blue';
}

function Metric({ icon: Icon, tone, label, value, detail, index = 0 }) {
  return (
    <article className={`telemetry-cell telemetry-${tone}`} style={{ '--cell-index': index }}>
      <div className="telemetry-cell-top">
        <h3>{label}</h3>
        <span className="telemetry-icon"><Icon size={17} strokeWidth={1.9} aria-hidden="true" /></span>
      </div>
      <div className="telemetry-value-row">
        <span className="telemetry-pulse-dot" aria-hidden="true" />
        <strong>{value}</strong>
      </div>
      <p className="telemetry-detail">{detail}</p>
    </article>
  );
}

function StatusRow({ icon: Icon, label, detail, status, t }) {
  const tone = statusTone(status);
  return (
    <li>
      <span className={`posture-icon ${tone}`}><Icon size={16} aria-hidden="true" /></span>
      <span className="posture-copy"><strong>{label}</strong><small>{detail}</small></span>
      <span className={`status-pill ${tone}`}><span className="status-indicator" />{statusText(status, t)}</span>
    </li>
  );
}

function featureStatus(enabled, protection, botStatus) {
  if (protection?.guildEnabled === false || protection?.maintenanceMode === true || enabled === false) return 'disabled';
  if (enabled !== true) return 'runtime_unknown';
  if (botStatus === 'offline') return 'unavailable';
  return botStatus === 'online' ? 'enabled' : 'runtime_unknown';
}

function featureDetail(enabled, protection, botStatus, detail, t) {
  if (protection?.maintenanceMode === true) return t.maintenanceDetail;
  if (protection?.guildEnabled === false) return t.serverBotDisabledDetail;
  if (enabled === false) return t.featureDisabledDetail;
  if (enabled !== true) return t.controlUnknownDetail;
  if (botStatus === 'offline') return t.botOffline;
  if (botStatus !== 'online') return t.controlUnknownDetail;
  return detail;
}

function ProtectionPanel({ protection, botStatus, t }) {
  const serverStatus = protection?.maintenanceMode === true || protection?.guildEnabled === false
    ? 'disabled'
    : botStatus === 'offline' ? 'unavailable' : botStatus === 'online' ? 'enabled' : 'runtime_unknown';
  const backupStatus = featureStatus(protection?.backupsEnabled, protection, botStatus);
  const backupSchedule = protection?.backupsAutoSchedule;
  const hasAutomaticBackups = backupStatus === 'enabled' && BACKUP_AUTO_SCHEDULES.includes(backupSchedule);
  const backupDetail = hasAutomaticBackups
    ? t.backupAutoDetails[backupSchedule]
    : featureDetail(protection?.backupsEnabled, protection, botStatus, t.backupDetail, t);
  return (
    <section className="panel posture-panel live-posture-panel" aria-labelledby="live-posture-heading">
      <div className="panel-heading"><div><h2 id="live-posture-heading">{t.posture}</h2><p>{t.protection}</p></div></div>
      <ul className="posture-list">
        <StatusRow icon={Activity} label={t.argusServerStatus} detail={featureDetail(protection?.guildEnabled, protection, botStatus, t.serverEnabledDetail, t)} status={serverStatus} t={t} />
        <StatusRow icon={ShieldAlert} label={t.antiNukeStatus} detail={featureDetail(protection?.antiNukeEnabled, protection, botStatus, t.antinukeDetail, t)} status={featureStatus(protection?.antiNukeEnabled, protection, botStatus)} t={t} />
        <StatusRow icon={Gauge} label={t.raidStatus} detail={featureDetail(protection?.raidProtectionEnabled, protection, botStatus, t.raidDetail, t)} status={featureStatus(protection?.raidProtectionEnabled, protection, botStatus)} t={t} />
        <StatusRow icon={Link2} label={t.linkScanningStatus} detail={featureDetail(protection?.linkScanningEnabled, protection, botStatus, t.linkScanningDetail, t)} status={featureStatus(protection?.linkScanningEnabled, protection, botStatus)} t={t} />
        <StatusRow icon={Archive} label={t.backupStatus} detail={backupDetail} status={hasAutomaticBackups ? 'auto_scheduled' : backupStatus === 'enabled' ? 'on_demand' : backupStatus} t={t} />
      </ul>
    </section>
  );
}

function RecentEvent({ event, language, t, onOpen, viewLabel }) {
  const severity = event.severity === 'critical' ? 'urgent' : event.severity === 'warning' ? 'review' : 'info';
  const Icon = severity === 'urgent' ? AlertTriangle : severity === 'review' ? ShieldAlert : Check;
  const severityLabel = event.severity === 'critical' ? t.critical : event.severity === 'warning' ? t.warning : t.severityInfo;
  const type = localizeEventType(event.type, language, t.recentEvents);
  const summary = localizeEventSummary(event.summary, language, '');
  return (
    <li className="event-item live-event-item">
      <time dateTime={event.createdAt}>{formatDashboardTimestamp(event.createdAt, language, t.timestampInvalid)}</time>
      <span className={`event-icon event-${severity}`}><Icon size={15} aria-hidden="true" /></span>
      <div className="event-copy">
        <div><h3>{type}</h3><span className={`event-tag ${severity}`}>{severityLabel}</span></div>
        <p title={summary}>{summary}</p>
      </div>
      <button className="live-event-action" type="button" onClick={() => onOpen(event.id)} aria-label={`${viewLabel}: ${type}`}>
        <span>{viewLabel}</span>
        <ArrowUpRight size={14} aria-hidden="true" />
      </button>
    </li>
  );
}

export default function GuildOverviewPage({ t, language, guild, user, siteAdmin, onNavigate, onSwitchServer, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const initialCached = getCachedGuildOverview(guild.id);
  const [overview, setOverview] = useState(initialCached);
  const [overviewState, setOverviewState] = useState(initialCached ? 'refreshing' : 'loading');
  const [refreshToken, setRefreshToken] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [planOverrideTick, setPlanOverrideTick] = useState(0);
  const handledExpiry = useRef(false);

  const canRunSetup = guild?.owner === true || guild?.administrator === true ||
    (Array.isArray(guild?.dashboardPermissions) && guild.dashboardPermissions.includes('settings.manage'));

  const handleRunServerSetup = async () => {
    if (setupBusy) return;
    const confirmed = await argusConfirm({
      message: language === 'ar'
        ? 'سيقوم Argus بإنشاء أو ربط فئة (⚙️ Argus System)، قنوات السجلات والتنبيهات والتتبع والاستئنافات، ورتب الحماية والعزل تلقائيًا في هذا السيرفر. هل تريد المتابعة؟'
        : 'Argus will automatically create or link the (⚙️ Argus System) category, security/alert/tracking/appeal channels, and protection/quarantine roles in this server. Continue?'
    });
    if (!confirmed) return;
    setSetupBusy(true);
    try {
      const response = await postGuildAction(guild.id, { action: 'server-setup' });
      const msg = response?.partial
        ? (language === 'ar' ? 'تم تجهيز السيرفر مع بعض الملاحظات البسيطة.' : 'Server setup completed with minor warnings.')
        : (language === 'ar' ? 'تم تجهيز السيرفر وربط القنوات والرتب بنجاح!' : 'Server setup completed and linked successfully!');
      showRavenToast(msg, response?.partial ? 'info' : 'success');
      setRefreshToken((v) => v + 1);
    } catch (error) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      const errMsg = error.message === 'BOT_PERMISSION_MISSING'
        ? (language === 'ar' ? 'البوت يحتاج صلاحية Manage Channels و Manage Roles لتجهيز السيرفر.' : 'Argus needs Manage Channels and Manage Roles permissions.')
        : (language === 'ar' ? `تعذر تجهيز السيرفر (${error.message}).` : `Server setup failed (${error.message}).`);
      showRavenToast(errMsg, 'error', 5000);
    } finally {
      setSetupBusy(false);
    }
  };
  const lastData = useRef({ overview: initialCached });
  lastData.current = { overview };

  const refresh = useCallback(() => setRefreshToken((value) => value + 1), []);

  useEffect(() => {
    const cached = getCachedGuildOverview(guild.id);
    if (cached) {
      setOverview(cached);
      setOverviewState('refreshing');
    } else {
      setOverview(null);
      setOverviewState('loading');
    }
  }, [guild.id]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = window.setInterval(refreshIfVisible, 30_000);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    const previous = lastData.current;
    setOverviewState(previous.overview ? 'refreshing' : 'loading');

    const load = (request, setData, setState, previousData) => request(guild.id, controller.signal)
      .then((data) => {
        setData(data);
        setState('ready');
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
          handledExpiry.current = true;
          onSessionExpired();
        }
        setState(previousData ? 'stale' : 'error');
      });

    load(getGuildOverview, setOverview, setOverviewState, previous.overview);
    return () => controller.abort();
  }, [guild.id, onSessionExpired, refreshToken]);

  const summary = overview?.summary;
  const protection = summary?.protection;
  const bot = summary?.bot;
  const botStatus = bot?.status;
  const protectionStatus = protection?.maintenanceMode === true || protection?.guildEnabled === false
    ? 'disabled'
    : botStatus === 'offline' ? 'unavailable' : botStatus === 'online' ? 'enabled' : 'runtime_unknown';
  const heartbeatDetail = bot?.lastHeartbeatAt
    ? `${t.lastHeartbeat}: ${formatDashboardTimestamp(bot.lastHeartbeatAt, language, t.timestampInvalid)}${botStatus === 'offline' ? ` · ${t.botHeartbeatStale}` : ''}`
    : botStatus === 'offline' ? t.botHeartbeatMissing : t.botHeartbeatUnknown;
  const recentEvents = Array.isArray(overview?.recentEvents) ? overview.recentEvents : [];
  const statusLabel = (value) => value === true ? t.enabled : value === false ? t.disabled : t.notConfigured;

  return (
    <div className={`dashboard-shell${language === 'ar' ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <AppSidebar t={t} guild={guild} user={user} botStatus={botStatus} siteAdmin={siteAdmin} selectedPage="overview" mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSwitchServer={() => { setMobileMenuOpen(false); onSwitchServer(); }} onSignOut={onSignOut} authBusy={authBusy} />
      {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => { setMobileMenuOpen(false); document.querySelector('.mobile-menu')?.focus(); }} />}
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" type="button" aria-label={mobileMenuOpen ? t.closeMenu : t.menu} aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
          <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{guild.name}</span><span className="breadcrumb-separator">/</span><strong>{t.overview}</strong></nav>
          <div className="topbar-actions live-topbar-actions">
            <UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} />
            <LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={t.language} />
            <ThemeToggle language={language} />
            <button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={authBusy ? t.signingOut : t.signOut}><LogOut size={15} aria-hidden="true" /></button>
          </div>
        </header>

        <main className="page-content live-overview">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" />ARGUS COMMAND CENTER</div><h1>{t.securityOverview}</h1><p>{guild.name} · {t.liveSubtitle}</p></div>
            <div className="heading-actions">
              <PlanBadge plan={getEffectiveGuildPlan(guild?.id, guild?.plan).tier} language={language} onClick={() => onNavigate('/plans')} />
              {canRunSetup && (
                <button
                  type="button"
                  className="refresh-button"
                  onClick={handleRunServerSetup}
                  disabled={setupBusy}
                  title={language === 'ar' ? 'تشغيل أمر التجهيز التلقائي (/argus-setup) للسيرفر' : 'Run automatic server setup (/argus-setup)'}
                >
                  <Wrench size={14} className={setupBusy ? 'spin' : ''} aria-hidden="true" />
                  <span>{setupBusy ? (language === 'ar' ? 'جارٍ التجهيز…' : 'Setting up…') : (language === 'ar' ? 'تجهيز السيرفر' : 'Setup server')}</span>
                </button>
              )}
              <span className={`connection-badge ${botStatus === 'online' ? 'connected' : botStatus === 'offline' ? 'unavailable' : 'checking'}`}>
                <span className={`status-indicator ${botStatus || 'muted'}`} />
                {botStatusText(botStatus, t)}
              </span>
            </div>
          </div>

          {overview?.generatedAt && (
            <div className="live-data-window">
              <span>{t.generatedAt}: <time dateTime={overview.generatedAt}>{formatDashboardTimestamp(overview.generatedAt, language, t.timestampInvalid)}</time></span>
            </div>
          )}
          {(() => {
            void planOverrideTick;
            const effective = getEffectiveGuildPlan(guild?.id, guild?.plan);
            const tier = effective.tier;
            const info = getPlanInfo(tier, language);
            const target = tier === 'basic' ? 'pro' : 'max';
            const ar = language === 'ar';
            return (
              <div className="guild-plan-strip">
                {tier !== 'max' && (
                  <PlanUpgradeBanner
                    compact
                    currentPlan={tier}
                    targetPlan={target}
                    language={language}
                    onNavigate={onNavigate}
                    title={ar
                      ? `السيرفر على خطة ${info.name}${effective.expiresAt ? ` (ينتهي ${formatDashboardTimestamp(effective.expiresAt, language, t.timestampInvalid)})` : ''} — ${target === 'pro' ? 'افتح العزل الذكي و AI و 25 MB للنسخ (حتى سيرفرين)' : 'احصل على AI مفتوح ونسخ تلقائي وحزمة 5 سيرفرات'}`
                      : `Server is on ${info.name} — ${target === 'pro' ? 'Unlock Quarantine, Gemini AI & 25 MB (up to 2 servers)' : 'Unlock unlimited AI, auto-backups & 5-server bundle'}`}
                    description={ar
                      ? (target === 'pro' ? 'ترفع Pro مساحة النسخ إلى 25 MB وتفتح الاستعادة الجزئية وفك اختصارات الروابط لسيرفرين.' : 'تغطي Max حتى 5 سيرفرات باشتراك واحد مع 100 MB وسجل 90 يوماً.')
                      : (target === 'pro' ? 'Pro upgrades backup storage to 25 MB, adds Partial Restore, and covers up to 2 servers.' : 'Max covers up to 5 servers under one plan with 100 MB storage and 90-day logs.')}
                  />
                )}
                <form
                  className="guild-redeem-bar panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const result = redeemPromoCodeForGuild(redeemCodeInput, guild?.id);
                    if (!result.ok) {
                      showRavenToast(ar ? 'الكود غير صالح أو منتهي الصلاحية.' : 'Invalid or expired code.', { type: 'error' });
                      return;
                    }
                    if (result.type === 'discount') {
                      showRavenToast(
                        ar ? `تم التحقق من كود الخصم (${result.promo.discountPercent}%). انتقل لصفحة الخطط لتطبيقه.` : `Promo verified (${result.promo.discountPercent}% off). Open /plans to apply it.`,
                        { type: 'info' }
                      );
                      return;
                    }
                    setRedeemCodeInput('');
                    setPlanOverrideTick((n) => n + 1);
                    showRavenToast(
                      ar ? `تم تفعيل خطة ${result.targetTier.toUpperCase()} لهذا السيرفر بنجاح!` : `${result.targetTier.toUpperCase()} plan activated for this server!`,
                      { type: 'success' }
                    );
                  }}
                >
                  <Ticket size={15} aria-hidden="true" />
                  <input
                    dir="ltr"
                    type="text"
                    value={redeemCodeInput}
                    onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                    placeholder={ar ? 'تفعيل كود هدية أو اشتراك (مثال: ARGUS-PRO-XXXX)' : 'Redeem a gift or license key…'}
                  />
                  <button type="submit" className="tracking-reset-button" disabled={!redeemCodeInput.trim()}>
                    {ar ? 'تفعيل الكود' : 'Redeem'}
                  </button>
                </form>
              </div>
            );
          })()}
          {overviewState === 'error' && <p className="live-error-state" role="alert">{t.overviewUnavailable}</p>}
          {overviewState === 'stale' && <p className="live-stale-state" role="status">{t.staleData}</p>}
          {overviewState === 'loading' && <ContentSkeleton variant="overview" label={t.loadingOverview} />}

          {overview && (
            <>
              <section className="summary-section" aria-labelledby="live-summary-heading">
                <div className="section-heading"><h2 id="live-summary-heading">{t.summary}</h2></div>
                <div className="summary-telemetry-strip">
                  <Metric index={0} icon={Shield} tone={statusTone(protectionStatus)} label={t.protection} value={statusText(protectionStatus, t)} detail={protection?.maintenanceMode === true ? t.maintenanceDetail : protection?.guildEnabled === false ? t.serverBotDisabledDetail : botStatus === 'offline' ? t.botOffline : botStatus === 'online' ? t.serverEnabledDetail : t.controlUnknownDetail} />
                  <Metric index={1} icon={Users} tone="neutral" label={t.activeTracked} value={Number.isInteger(summary?.activeTrackedMembers) ? summary.activeTrackedMembers : '—'} detail={summary?.activeTrackedMembers === 0 ? (language === 'ar' ? 'لا توجد حسابات مشبوهة' : 'No suspicious accounts') : t.activeTrackedDetail} />
                  <Metric index={2} icon={CircleAlert} tone={summary?.securityAlertsToday?.total > 0 ? 'alert' : 'green'} label={t.alerts} value={Number.isInteger(summary?.securityAlertsToday?.total) ? summary.securityAlertsToday.total : '—'} detail={summary?.securityAlertsToday?.total === 0 ? (language === 'ar' ? 'السيرفر آمن تماماً' : 'All clear · no incidents') : `${t.critical}: ${Number.isInteger(summary?.securityAlertsToday?.critical) ? summary.securityAlertsToday.critical : 0}`} />
                  <Metric index={3} icon={ShieldAlert} tone={protection?.antiNuke ? 'green' : 'neutral'} label={language === 'ar' ? 'مكافحة التخريب' : 'Anti-Nuke Defense'} value={protection?.antiNuke ? (language === 'ar' ? 'نشط ومفعّل' : 'Armed & Active') : (language === 'ar' ? 'قيد المراقبة' : 'Monitoring')} detail={language === 'ar' ? 'حماية من الحذف الجماعي والتعديل' : 'Guards mass deletion and dangerous edits'} />
                </div>
              </section>

              {overview.activity?.available === true && (
                <section className="panel security-analytics-panel" aria-labelledby="security-analytics-heading">
                  <div className="panel-heading security-analytics-heading">
                    <div><h2 id="security-analytics-heading">{t.securityAnalytics}</h2><p>{t.securityAnalyticsDetail}</p></div>
                  </div>
                  <div className="security-analytics-grid">
                    <Suspense fallback={<ContentSkeleton variant="chart" label={t.loadingOverview} />}>
                      <SecurityActivityChart activity={overview.activity} language={language} t={t} />
                    </Suspense>
                    <Suspense fallback={<ContentSkeleton variant="chart" label={t.loadingOverview} />}>
                      <SeverityBreakdownChart activity={overview.activity} language={language} t={t} />
                    </Suspense>
                  </div>
                  <table className="sr-only">
                    <caption>{t.analyticsDataTable}</caption>
                    <thead><tr><th scope="col">{t.date}</th><th scope="col">{t.eventCount}</th><th scope="col">{t.critical}</th><th scope="col">{t.warning}</th><th scope="col">{t.severityInfo}</th></tr></thead>
                    <tbody>{overview.activity.days.map((day) => <tr key={day.date}><th scope="row">{day.date}</th><td>{day.total}</td><td>{day.critical}</td><td>{day.warning}</td><td>{day.info}</td></tr>)}</tbody>
                  </table>
                </section>
              )}

              <div className="activity-grid live-overview-grid">
                <ProtectionPanel protection={protection} botStatus={botStatus} t={t} />

                <section className="panel events-panel live-events-panel" aria-labelledby="live-events-heading">
                  <div className="panel-heading"><div><h2 id="live-events-heading">{t.recentEvents}</h2><p>{t.eventsUtc}</p></div><span className="live-event-count">{recentEvents.length}</span></div>
                  {recentEvents.length ? (
                    <ol className="event-list">
                      {recentEvents.map((event) => (
                        <RecentEvent
                          key={event.id}
                          event={event}
                          language={language}
                          t={t}
                          viewLabel={language === 'ar' ? 'عرض الحدث' : 'View event'}
                          onOpen={(eventId) => onNavigate(`/guilds/${guild.id}/events?event=${encodeURIComponent(eventId)}`)}
                        />
                      ))}
                    </ol>
                  ) : <p className="live-empty-events">{t.noEvents}</p>}
                </section>
              </div>
              {overview.activity?.available !== true && <p className="live-activity-note"><span><Gauge size={15} aria-hidden="true" /></span><span><strong>{t.activityUnavailable}</strong><small>{t.activityUnavailableDetail}</small></span></p>}
            </>
          )}


          <footer className="page-footer"><span><Shield size={14} aria-hidden="true" />{t.liveSubtitle}</span><span>ARGUS SECURITY · {new Date().getUTCFullYear()}</span></footer>
        </main>
      </div>
    </div>
  );
}
