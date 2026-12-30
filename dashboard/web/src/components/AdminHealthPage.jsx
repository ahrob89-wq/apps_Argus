import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Clock3, Database, LogOut, Menu, RefreshCw, Shield, ShieldAlert, Wifi, Zap } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppSidebar from './AppSidebar.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { getSiteHealth } from '../lib/api.js';
import { formatDashboardTimestamp } from '../lib/formatters.js';
import { getDashboardCopy } from '../dashboardCopy.js';

function resolveServiceState(item, bot = false) {
  const status = ['available', 'connected', 'unavailable'].includes(item?.status) ? item.status : 'unknown';
  const botStatus = ['online', 'offline'].includes(item?.status) ? item.status : status;
  const activeKey = bot ? botStatus : status;
  const tone = ['available', 'connected', 'online'].includes(activeKey)
    ? 'green'
    : ['unavailable', 'offline'].includes(activeKey)
      ? 'red'
      : 'neutral';
  return { status, botStatus, tone, healthy: tone === 'green' };
}

function StatusCard({ icon: Icon, label, item, historyDots = [], t, copy, language, bot = false }) {
  const { status, botStatus, tone } = resolveServiceState(item, bot);
  const text = bot && botStatus === 'online' ? t.botOnline
    : bot && botStatus === 'offline' ? t.botOffline
      : bot && botStatus === 'unknown' ? t.botUnknown
        : status === 'available' ? t.available : status === 'connected' ? t.connected : status === 'unavailable' ? t.unavailable : t.runtimeUnknown;
  const description = bot
    ? botStatus === 'online' ? t.botOnline
      : botStatus === 'offline' ? item?.lastHeartbeatAt ? `${t.lastHeartbeat}: ${formatDashboardTimestamp(item.lastHeartbeatAt, language, t.timestampInvalid)} · ${t.botHeartbeatStale}` : t.botHeartbeatMissing
        : t.botHeartbeatUnknown
    : item?.reason === 'The dashboard API cannot observe the bot gateway directly.' ? copy.gatewayHealthUnknown
      : typeof item?.reason === 'string' ? item.reason : t.healthSourceDetail;

  const diagnosticTip = tone === 'red'
    ? (language === 'ar' ? 'يحتاج إلى فحص فوري للخدمة أو إعادة التشغيل.' : 'Requires immediate service check or restart.')
    : tone === 'neutral'
      ? (language === 'ar' ? 'الواجهة لا ترى هذه الخدمة مباشرة؛ راجع البوت عند الحاجة.' : 'Not directly observable from the web API; verify on the bot host if needed.')
      : (language === 'ar' ? 'يعمل بشكل طبيعي ومستقر.' : 'Operating normally.');

  return (
    <article className={`health-status-card is-${tone}`}>
      <div className="health-status-head">
        <span className="health-status-icon"><Icon size={17} aria-hidden="true" /></span>
        <div className="health-status-title-wrap">
          <h2>{label}</h2>
          <p>{description}</p>
        </div>
        <span className={`health-status-pill ${tone}`}><span className="status-indicator" />{text}</span>
      </div>
      <div className="health-status-foot">
        <small className="health-status-tip">{diagnosticTip}</small>
        {historyDots.length > 0 && (
          <div className="health-history-dots" aria-hidden="true">
            {historyDots.map((dotTone, idx) => (
              <span key={idx} className={`health-history-dot is-${dotTone}`} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export default function AdminHealthPage({ t, language, user, onNavigate, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const copy = getDashboardCopy(language);
  const ar = language === 'ar';
  const [result, setResult] = useState(null);
  const [state, setState] = useState('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const [samples, setSamples] = useState([]);
  const handledExpiry = useRef(false);

  const triggerRefresh = useCallback(() => {
    setRefreshing(true);
    setReload((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const startedAt = performance.now();
    getSiteHealth(controller.signal).then((data) => {
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
      setResult(data);
      setState('ready');
      setRefreshing(false);

      const services = [
        resolveServiceState(data?.api),
        resolveServiceState(data?.database),
        resolveServiceState(data?.bot, true),
        resolveServiceState(data?.discordGateway)
      ];
      const healthyCount = services.filter((s) => s.healthy).length;
      const nowLabel = new Date().toLocaleTimeString(ar ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });

      setSamples((prev) => [
        ...prev.slice(-11),
        {
          time: nowLabel,
          latencyMs,
          healthyCount,
          tones: services.map((s) => s.tone)
        }
      ]);
    }).catch((error) => {
      if (controller.signal.aborted) return;
      setRefreshing(false);
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(error.message) && !handledExpiry.current) {
        handledExpiry.current = true;
        onSessionExpired();
        return;
      }
      setState('error');
    });
    return () => controller.abort();
  }, [onSessionExpired, reload, ar]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') setReload((value) => value + 1);
    };
    const timer = window.setInterval(refreshIfVisible, 30_000);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [autoRefresh]);

  const metrics = useMemo(() => {
    const services = result ? [
      resolveServiceState(result.api),
      resolveServiceState(result.database),
      resolveServiceState(result.bot, true),
      resolveServiceState(result.discordGateway)
    ] : [];
    const onlineCount = services.filter((s) => s.healthy).length;
    const downCount = services.filter((s) => s.tone === 'red').length;
    const totalCount = 4;
    const scorePct = Math.round((onlineCount / totalCount) * 100);
    const latestLatency = samples.length ? samples[samples.length - 1].latencyMs : 0;
    const avgLatency = samples.length
      ? Math.round(samples.reduce((sum, item) => sum + item.latencyMs, 0) / samples.length)
      : 0;

    return {
      onlineCount,
      downCount,
      totalCount,
      scorePct,
      latestLatency,
      avgLatency
    };
  }, [result, samples]);

  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference - (metrics.scorePct / 100) * ringCircumference;

  return (
    <div className={`dashboard-shell${ar ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
      <AppSidebar t={t} user={user} selectedPage="siteHealth" adminMode siteAdmin mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSignOut={onSignOut} authBusy={authBusy} />
      {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => setMobileMenuOpen(false)} />}
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" type="button" aria-label={mobileMenuOpen ? t.closeMenu : t.menu} aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
          <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{copy.siteAdministration}</span><span className="breadcrumb-separator">/</span><strong>{copy.siteHealth}</strong></nav>
          <div className="topbar-actions live-topbar-actions">
            <UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} />
            <LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={t.language} />
            <ThemeToggle language={language} />
            <button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={authBusy ? t.signingOut : t.signOut}><LogOut size={15} aria-hidden="true" /></button>
          </div>
        </header>

        <main className="page-content live-read-page admin-health-page">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" />ARGUS ADMINISTRATION</div>
              <h1>{copy.siteHealth}</h1>
              <p>{copy.siteHealthSubtitle}</p>
            </div>
            <div className="heading-actions health-toolbar-actions">
              <button
                type="button"
                className={`connection-badge health-auto-btn${autoRefresh ? ' is-on' : ''}`}
                onClick={() => setAutoRefresh((prev) => !prev)}
              >
                <span className={`status-indicator ${autoRefresh ? 'online' : 'muted'}`} />
                {ar
                  ? (autoRefresh ? 'تحديث تلقائي كل 30ث' : 'التحديث التلقائي متوقف')
                  : (autoRefresh ? 'Auto-refresh 30s' : 'Auto-refresh paused')}
              </button>
              <button
                type="button"
                className="refresh-button"
                onClick={triggerRefresh}
                disabled={refreshing}
              >
                <RefreshCw size={14} className={refreshing ? 'is-spinning' : ''} aria-hidden="true" />
                <span>{ar ? (refreshing ? 'جارٍ الفحص…' : 'فحص الآن') : (refreshing ? 'Checking…' : 'Check now')}</span>
              </button>
            </div>
          </div>

          {state === 'loading' && <ContentSkeleton variant="panel" label={t.loadingPage(copy.siteHealth)} />}
          {state === 'error' && !result && (
            <div className="live-error-state" role="alert">
              <p>{t.pageUnavailable}</p>
              <button className="tracking-reset-button" type="button" onClick={triggerRefresh}>{t.retry}</button>
            </div>
          )}
          {state === 'error' && result && <p className="live-stale-state" role="status">{t.staleData}</p>}

          {result && (
            <div className="health-dashboard-stack">
              <section className="health-overview-grid">
                <article className="panel health-score-panel">
                  <div className="health-ring-wrap" aria-hidden="true">
                    <svg className="health-ring-svg" viewBox="0 0 88 88">
                      <circle className="health-ring-track" cx="44" cy="44" r="36" />
                      <circle
                        className={`health-ring-fill${metrics.downCount > 0 ? ' is-warn' : ''}`}
                        cx="44"
                        cy="44"
                        r="36"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="health-ring-value">{metrics.scorePct}%</span>
                  </div>
                  <div className="health-score-copy">
                    <span className="health-score-eyebrow">{ar ? 'جاهزية النظام' : 'SYSTEM READINESS'}</span>
                    <h2>
                      {metrics.downCount > 0
                        ? (ar ? 'يوجد عطل في إحدى الخدمات' : 'Service degradation detected')
                        : metrics.onlineCount === 4
                          ? (ar ? 'جميع الخدمات تعمل بكفاءة' : 'All systems operational')
                          : (ar ? 'الخدمات الأساسية متصلة' : 'Core services operational')}
                    </h2>
                    <p>
                      {result.generatedAt
                        ? `${t.generatedAt}: ${formatDashboardTimestamp(result.generatedAt, language, t.timestampInvalid)}`
                        : t.healthSourceDetail}
                    </p>
                  </div>
                </article>

                <div className="health-kpi-strip">
                  <article className="panel health-kpi-card">
                    <span className="health-kpi-icon"><Wifi size={16} aria-hidden="true" /></span>
                    <small>{ar ? 'الخدمات النشطة' : 'Active Services'}</small>
                    <strong>{metrics.onlineCount} / {metrics.totalCount}</strong>
                  </article>
                  <article className="panel health-kpi-card">
                    <span className="health-kpi-icon"><Zap size={16} aria-hidden="true" /></span>
                    <small>{ar ? 'زمن الاستجابة الحالي' : 'Current Latency'}</small>
                    <strong>{metrics.latestLatency} ms</strong>
                  </article>
                  <article className="panel health-kpi-card">
                    <span className="health-kpi-icon"><Clock3 size={16} aria-hidden="true" /></span>
                    <small>{ar ? 'متوسط الاستجابة' : 'Average Latency'}</small>
                    <strong>{metrics.avgLatency} ms</strong>
                  </article>
                </div>
              </section>

              <section className="panel health-chart-panel">
                <div className="read-section-heading">
                  <div>
                    <h2>{ar ? 'مراقبة سرعة استجابة الواجهة (API Latency)' : 'Live API Response Latency'}</h2>
                    <p>{ar ? 'رسم حي لزمن الاستجابة بالملي ثانية خلال الفحوصات الأخيرة في هذه الجلسة.' : 'Real-time round-trip response time (ms) across recent health checks in this session.'}</p>
                  </div>
                  <span className="health-chart-badge">{samples.length} {ar ? 'فحوصات' : 'checks'}</span>
                </div>
                <div className="health-chart-box">
                  <ResponsiveContainer width="100%" height={210}>
                    <AreaChart data={samples} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="healthLatencyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--gold)" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="var(--gold)" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="time" stroke="var(--chart-text)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="var(--chart-text)" fontSize={11} tickLine={false} axisLine={false} unit="ms" />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          borderRadius: '10px',
                          color: 'var(--text)',
                          fontSize: '12px'
                        }}
                        formatter={(value) => [`${value} ms`, ar ? 'زمن الاستجابة' : 'Latency']}
                      />
                      <Area
                        type="monotone"
                        dataKey="latencyMs"
                        stroke="var(--gold)"
                        strokeWidth={2.2}
                        fill="url(#healthLatencyGrad)"
                        activeDot={{ r: 5, fill: 'var(--gold)' }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="read-info-card panel">
                <div className="read-section-heading">
                  <div>
                    <h2>{t.systemHealth}</h2>
                    <p>{ar ? 'تفاصيل كل خدمة مع سجل الفحوصات الأخيرة وإرشادات التشخيص.' : 'Per-service status, recent check history dots, and diagnostic guidance.'}</p>
                  </div>
                  <Activity size={17} aria-hidden="true" />
                </div>
                <div className="health-status-list">
                  <StatusCard icon={Activity} label={t.apiStatus} item={result.api} historyDots={samples.map((s) => s.tones[0])} t={t} copy={copy} language={language} />
                  <StatusCard icon={Database} label={t.database} item={result.database} historyDots={samples.map((s) => s.tones[1])} t={t} copy={copy} language={language} />
                  <StatusCard icon={ShieldAlert} label={t.botStatus} item={result.bot} historyDots={samples.map((s) => s.tones[2])} t={t} copy={copy} language={language} bot />
                  <StatusCard icon={Activity} label={t.gatewayStatus} item={result.discordGateway} historyDots={samples.map((s) => s.tones[3])} t={t} copy={copy} language={language} />
                </div>
              </section>
            </div>
          )}

          <footer className="page-footer">
            <span><Shield size={14} aria-hidden="true" />{copy.adminHealthNote}</span>
            <span>ARGUS SECURITY · {new Date().getUTCFullYear()}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
