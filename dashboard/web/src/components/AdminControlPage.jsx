import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowUpRight, Bot, Check, CheckCircle2, ChevronDown, Copy, ExternalLink, Globe, Layers, LogOut, Menu, Power, RefreshCw, ScrollText, Server, Shield, SlidersHorizontal, Sparkles, Ticket, Trash2, Wrench } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppSidebar from './AppSidebar.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import UserProfileBadge from './UserProfileBadge.jsx';
import { ContentSkeleton } from './LoadingSkeleton.jsx';
import { getAdminControl, saveAdminControl } from '../lib/api.js';
import { formatDashboardTimestamp } from '../lib/formatters.js';
import { getDashboardCopy } from '../dashboardCopy.js';
import { DURATION_OPTIONS, PLAN_CATALOG, PLAN_IDS, generateRandomPromoCode, getEffectiveGuildPlan, readPromoCodes, savePromoCodes, setGuildPlanOverride } from '../lib/plans.js';

const features = [
  ['antiNuke', 'Anti-Nuke', 'مكافحة التخريب'], ['raidDefense', 'Raid defense', 'حماية الغارات'],
  ['tracking', 'Member tracking', 'تتبع الأعضاء'], ['linkScanning', 'Link scanning', 'فحص الروابط'],
  ['verification', 'Verification', 'التحقق'], ['backups', 'Backups', 'النسخ الاحتياطي'], ['alerts', 'Security alerts', 'التنبيهات الأمنية']
];

const WEB_MAINT_KEY = 'argus-web-maintenance';

function readWebMaintenance() {
  try {
    const raw = window.localStorage.getItem(WEB_MAINT_KEY);
    if (!raw) return { enabled: false, message: '', eta: '15m' };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      message: typeof parsed?.message === 'string' ? parsed.message : '',
      eta: typeof parsed?.eta === 'string' ? parsed.eta : '15m'
    };
  } catch {
    return { enabled: false, message: '', eta: '15m' };
  }
}

function MaintenanceIllustration({ botActive, webActive }) {
  const anyActive = botActive || webActive;
  return (
    <div className={`admin-maint-art${anyActive ? ' is-alert' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 220 150" fill="none">
        <defs>
          <radialGradient id="maintGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="110" cy="75" r="64" fill="url(#maintGlow)" />
        <circle cx="110" cy="75" r="52" stroke="var(--border)" strokeDasharray="4 5" strokeWidth="1.2" />
        <g className="admin-maint-gear-a">
          <circle cx="76" cy="58" r="18" stroke="var(--gold)" strokeWidth="1.6" strokeDasharray="6 4" />
          <circle cx="76" cy="58" r="7" fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.4" />
        </g>
        <g className="admin-maint-gear-b">
          <circle cx="144" cy="94" r="14" stroke="var(--muted)" strokeWidth="1.4" strokeDasharray="5 4" />
          <circle cx="144" cy="94" r="5" fill="var(--surface-2)" stroke="var(--muted)" strokeWidth="1.2" />
        </g>
        <path
          d="M110 34L142 48V74C142 96 128 113 110 120C92 113 78 96 78 74V48L110 34Z"
          fill="var(--surface-2)"
          stroke="var(--gold)"
          strokeWidth="1.7"
        />
        <path
          d="M101 76L107 82L120 68"
          stroke={anyActive ? 'var(--amber)' : 'var(--gold)'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export default function AdminControlPage({ section = 'overview', t, language, user, onNavigate, onSignOut, authBusy, onLanguageToggle, onSessionExpired }) {
  const ar = language === 'ar';
  const copy = getDashboardCopy(language);
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [serverPage, setServerPage] = useState(1);
  const [selected, setSelected] = useState('');
  const [expandedPlanGuildId, setExpandedPlanGuildId] = useState('');
  const [busy, setBusy] = useState(false);
  const [webMaint, setWebMaint] = useState(readWebMaintenance);
  const [maintScopeTab, setMaintScopeTab] = useState('bot');
  const [serverFilter, setServerFilter] = useState('all');
  const [copiedGuildId, setCopiedGuildId] = useState('');
  const [savingPlanKey, setSavingPlanKey] = useState('');
  const [promoCodes, setPromoCodes] = useState(readPromoCodes);
  const [codeMode, setCodeMode] = useState('random');
  const [codeInput, setCodeInput] = useState(() => generateRandomPromoCode('pro'));
  const [creatorName, setCreatorName] = useState('');
  const [discountPercent, setDiscountPercent] = useState(100);
  const [targetPlan, setTargetPlan] = useState('pro');
  const [codeDurationId, setCodeDurationId] = useState('1m');
  const [codeMaxUses, setCodeMaxUses] = useState(1);
  const [copiedCodeId, setCopiedCodeId] = useState('');
  const [codeFilter, setCodeFilter] = useState('all');
  const [codeSearch, setCodeSearch] = useState('');
  const [serverDurationPick, setServerDurationPick] = useState({});
  const [planLimitsDraft, setPlanLimitsDraft] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('argus-plan-limits-preview') || 'null');
      if (saved && typeof saved === 'object') return saved;
    } catch {
      // Fallback to defaults.
    }
    return {
      basic: { ...PLAN_CATALOG.basic.limits },
      pro: { ...PLAN_CATALOG.pro.limits },
      max: { ...PLAN_CATALOG.max.limits }
    };
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const handledExpiry = useRef(false);
  const labels = ar ? {
    subtitle: 'إدارة وضع التشغيل والخدمات والخطط لكل خوادم Argus.', global: 'تحكم عام', maintenance: 'وضع الصيانة',
    maintenanceHelp: 'يوقف ميزات البوت مع إبقاء البوت متصلًا وفحص الصحة ومسارات الاستعادة متاحة.', on: 'مفعل', off: 'متوقف',
    servers: 'الخوادم المسجلة', search: 'ابحث عن خادم بالاسم أو المعرف', plan: 'الخطة', enable: 'تفعيل Argus لهذا الخادم',
    overrides: 'الميزات لهذا الخادم', inherit: 'حسب الخطة', free: 'مجانية', paid: 'مدفوعة', audit: 'سجل التغييرات',
    noServers: 'لا توجد خوادم مطابقة.', loadError: 'تعذر تحميل إعدادات التحكم. تأكد من تطبيق ترحيل قاعدة البيانات ثم أعد المحاولة.',
    saved: 'تم حفظ التغيير.', confirmGlobal: 'تأكيد تغيير وضع الصيانة؟ قد تتوقف الحماية في جميع الخوادم.', all: 'كل الخوادم',
    refresh: 'تحديث', feature: 'الخدمة', value: 'الحالة', action: 'التغيير', emptyAudit: 'لا توجد تغييرات مسجلة بعد.',
    freeNote: 'الخطة الافتراضية الجديدة مجانية. الخطة المدفوعة تُعيّن يدويًا؛ لا توجد فوترة آلية.', planFeatures: 'ميزات الخطط الافتراضية', previous: 'السابق', next: 'التالي',
    sections: { overview: 'نظرة عامة', servers: 'الخوادم', plans: 'الخطط', services: 'الخدمات', maintenance: 'وضع الصيانة', audit: 'سجل التدقيق' },
    overviewSubtitle: 'حالة التشغيل وروابط مباشرة لإدارة أجزاء النظام.', currentState: 'حالة التشغيل', running: 'يعمل', maintenanceState: 'في وضع الصيانة',
    heartbeat: 'نبضة البوت', registered: 'إجمالي الخوادم المسجلة', servicesCount: 'الخدمات القابلة للتحكم', open: 'فتح الصفحة',
    deliveryApplied: 'أكد البوت تطبيق آخر إعدادات التحكم', deliveryPending: 'حُفظت الإعدادات لكن البوت لم يؤكد استلامها؛ سيواصل استخدام آخر إعدادات وصلته حتى يتصل.', deliveryUnconfigured: 'اتصال التحكم غير مضبوط. أضف رابط التحكم والرمز المشترك في إعدادات API والبوت.',
    heartbeatOffline: 'لا توجد نبضة حديثة من البوت؛ قد لا تصل التغييرات إلى عملية البوت الحالية.',
    planDescription: 'اربط كل خادم بالخطة المناسبة واضبط ميزات الخطط الافتراضية.', serverDescription: 'استعرض الخوادم المسجلة ومعرّفاتها وحالتها.', servicesDescription: 'خصص تشغيل Argus والخدمات لكل خادم بشكل مستقل.',
    auditDescription: 'آخر 30 تغييرًا مع هوية المسؤول ونطاق التغيير ووقته.', latestChanges: 'أحدث التغييرات', searchPage: 'بحث في جميع الخوادم بالاسم أو المعرف',
    planWarning: 'سيتم نقل هذه الميزة إلى الخطة المختارة وإيقافها في الخطة الأخرى، مما يؤثر على الخوادم التي ترث إعدادات الخطط.', confirmGuildDisable: 'سيتم إيقاف خدمات Argus في هذا الخادم. هل تريد المتابعة؟', confirmFeatureDisable: 'سيتم إيقاف هذه الخدمة لهذا الخادم. هل تريد المتابعة؟'
  } : {
    subtitle: 'Manage operating mode, services, and plans across every Argus server.', global: 'Global controls', maintenance: 'Maintenance mode',
    maintenanceHelp: 'Pauses bot features while keeping the bot connected, health checks, and recovery paths available.', on: 'Enabled', off: 'Disabled',
    servers: 'Registered servers', search: 'Search server name or ID', plan: 'Plan', enable: 'Enable Argus for this server',
    overrides: 'Features for this server', inherit: 'Use plan default', free: 'Free', paid: 'Paid', audit: 'Change history',
    noServers: 'No matching servers.', loadError: 'Could not load control settings. Apply the database migration, then retry.',
    saved: 'Change saved.', confirmGlobal: 'Confirm maintenance mode change? Protection may pause across all servers.', all: 'All servers',
    refresh: 'Refresh', feature: 'Service', value: 'State', action: 'Change', emptyAudit: 'No changes recorded yet.',
    freeNote: 'New servers default to Free. Paid plans are assigned manually; automated billing is not configured.', planFeatures: 'Plan feature defaults', previous: 'Previous', next: 'Next',
    sections: { overview: 'Overview', servers: 'Servers', plans: 'Plans', services: 'Services', maintenance: 'Maintenance', audit: 'Audit log' },
    overviewSubtitle: 'Operating status and direct paths to each control area.', currentState: 'Operating state', running: 'Running', maintenanceState: 'Maintenance mode',
    heartbeat: 'Bot heartbeat', registered: 'Registered servers', servicesCount: 'Configurable services', open: 'Open page',
    deliveryApplied: 'The bot confirmed the latest control settings', deliveryPending: 'Settings are saved, but the bot has not confirmed receipt; it keeps using its previous settings until it reconnects.', deliveryUnconfigured: 'Control delivery is not configured. Set the matching control URL and shared token in the API and bot environments.',
    heartbeatOffline: 'No recent bot heartbeat; changes may not reach the running bot process.',
    planDescription: 'Choose exactly one plan, Free or Paid, for each server.', serverDescription: 'Browse registered servers, their IDs, and their status.', servicesDescription: 'Control Argus and customize services for each server.',
    auditDescription: 'The latest 30 changes with the administrator, scope, and timestamp.', latestChanges: 'Latest changes', searchPage: 'Search all servers by name or ID',
    planWarning: 'This moves the feature to the selected plan and turns it off in the other plan, affecting servers that inherit those defaults.', confirmGuildDisable: 'Argus services will be paused in this server. Continue?', confirmFeatureDisable: 'This service will be paused for this server. Continue?'
  };

  useEffect(() => {
    const timer = window.setTimeout(() => { setServerPage(1); setSearch(query.trim()); }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const load = useCallback((signal) => getAdminControl(signal, serverPage, search), [search, serverPage]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((value) => {
      setData(value); setState('ready');
      setSelected((current) => value.guilds?.some((guild) => guild.guildId === current) ? current : value.guilds?.[0]?.guildId || '');
    }).catch((e) => {
      if (controller.signal.aborted) return;
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(e.message) && !handledExpiry.current) { handledExpiry.current = true; onSessionExpired(); return; }
      setError(labels.loadError); setState('error');
    });
    return () => controller.abort();
  }, [load, onSessionExpired, reload, serverPage]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setReload((value) => value + 1); };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  const selectedGuild = data?.guilds?.find((guild) => guild.guildId === selected);
  const visibleGuilds = useMemo(() => data?.guilds || [], [data]);
  const filteredServerList = useMemo(() => {
    return visibleGuilds.filter((guild) => {
      const isEnabled = guild.control?.enabled !== false;
      const isPaid = guild.control?.plan === 'paid';
      if (serverFilter === 'enabled') return isEnabled;
      if (serverFilter === 'disabled') return !isEnabled;
      if (serverFilter === 'paid') return isPaid;
      if (serverFilter === 'free') return !isPaid;
      return true;
    });
  }, [visibleGuilds, serverFilter]);
  const serverAuditRows = useMemo(() => {
    if (!selectedGuild || !Array.isArray(data?.audit)) return [];
    return data.audit.filter((entry) => entry.target_id === selectedGuild.guildId).slice(0, 5);
  }, [data, selectedGuild]);
  const overviewStats = useMemo(() => {
    const guilds = data?.guilds || [];
    const freePlan = data?.plans?.find((p) => p.plan === 'free')?.features || {};
    const paidPlan = data?.plans?.find((p) => p.plan === 'paid')?.features || {};
    let freeCount = 0;
    let paidCount = 0;
    let enabledCount = 0;
    let pausedCount = 0;

    guilds.forEach((guild) => {
      if (guild.control?.plan === 'paid') paidCount += 1;
      else freeCount += 1;
      if (guild.control?.enabled === false) pausedCount += 1;
      else enabledCount += 1;
    });

    const featureCoverage = features.map(([key, en, arLabel]) => {
      let onCount = 0;
      guilds.forEach((guild) => {
        if (guild.control?.enabled === false) return;
        const override = guild.control?.feature_overrides?.[key];
        if (typeof override === 'boolean') {
          if (override) onCount += 1;
          return;
        }
        const tier = guild.control?.feature_plans?.[key] || guild.control?.plan || 'free';
        const defaults = tier === 'paid' ? paidPlan : freePlan;
        if (defaults?.[key] !== false) onCount += 1;
      });
      return {
        key,
        name: ar ? arLabel : en,
        enabled: onCount,
        disabled: Math.max(0, guilds.length - onCount)
      };
    });

    const planDistribution = [
      { name: ar ? 'الخطة المجانية' : 'Free Plan', value: freeCount, color: '#64748b' },
      { name: ar ? 'الخطة المدفوعة' : 'Paid Plan', value: paidCount, color: 'var(--gold)' }
    ].filter((item) => item.value > 0);

    return {
      totalLoaded: guilds.length,
      freeCount,
      paidCount,
      enabledCount,
      pausedCount,
      featureCoverage,
      planDistribution
    };
  }, [data, ar]);

  async function save(change) {
    setBusy(true); setError('');
    try {
      await saveAdminControl(change);
      const fresh = await load(); setData(fresh); setState('ready');
    } catch (e) {
      if (['AUTHENTICATION_REQUIRED', 'SESSION_EXPIRED'].includes(e.message)) onSessionExpired();
      else setError(e.message === 'CONTROL_AUDIT_FAILED' ? (ar ? 'تم الحفظ لكن تعذر تأكيد سجل التدقيق. حدّث الصفحة قبل أي تغيير آخر.' : 'Saved, but audit confirmation failed. Refresh before making another change.') : (ar ? 'تعذر حفظ التغيير.' : 'The change could not be saved.'));
    } finally { setBusy(false); }
  }

  function toggleMaintenance() {
    if (!window.confirm(labels.confirmGlobal)) return;
    void save({ scope: 'global', targetId: 'global', changes: { maintenanceMode: !data.global?.maintenance_mode } });
  }

  function updateWebMaintenance(patch) {
    setWebMaint((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(WEB_MAINT_KEY, JSON.stringify(next));
      } catch {
        // Session state still updates.
      }
      return next;
    });
  }

  function effective(feature) {
    const override = selectedGuild?.control?.feature_overrides?.[feature];
    if (typeof override === 'boolean') return override;
    const selectedPlan = selectedGuild?.control?.feature_plans?.[feature] || selectedGuild?.control?.plan || 'free';
    return data?.plans?.find((plan) => plan.plan === selectedPlan)?.features?.[feature] !== false;
  }

  const sectionTitle = section === 'planFeatures' ? copy.sitePlanFeatures : section === 'codes' ? copy.siteCodes : labels.sections[section] || labels.sections.overview;
  const sectionPaths = { overview: '/admin/control', maintenance: '/admin/control/maintenance', servers: '/admin/control/servers', plans: '/admin/control/plans', planFeatures: '/admin/control/plan-features', codes: '/admin/control/codes', services: '/admin/control/services', audit: '/admin/control/audit' };
  const selectedAdminPage = ({ overview: 'siteControl', maintenance: 'siteMaintenance', servers: 'siteServers', plans: 'sitePlans', planFeatures: 'sitePlanFeatures', codes: 'siteCodes', services: 'siteServices', audit: 'siteAudit' })[section] || 'siteControl';

  const freeFeaturesMap = data?.plans?.find((entry) => entry.plan === 'free')?.features || {};
  const paidFeaturesMap = data?.plans?.find((entry) => entry.plan === 'paid')?.features || {};

  const assignFeatureTier = async (featureKey, targetTier, currentTier) => {
    if (busy || targetTier === currentTier) return;
    setSavingPlanKey(featureKey);
    try {
      if (targetTier === 'off') {
        if (currentTier === 'free' || currentTier === 'paid') {
          await save({ scope: 'plan', targetId: currentTier, changes: { exclusiveFeature: featureKey, enabled: false } });
        }
      } else {
        await save({ scope: 'plan', targetId: targetTier, changes: { exclusiveFeature: featureKey, enabled: true } });
      }
    } finally {
      setSavingPlanKey('');
    }
  };

  const planTierCounts = features.reduce((acc, [key]) => {
    const inPaid = paidFeaturesMap[key] === true;
    const inFree = freeFeaturesMap[key] !== false && !inPaid;
    if (inPaid) acc.paid += 1;
    else if (inFree) acc.free += 1;
    else acc.off += 1;
    return acc;
  }, { free: 0, paid: 0, off: 0 });

  const planMatrix = (section === 'planFeatures' || section === 'plans') && (
    <section className="admin-plan-matrix-wrap">
      <div className="admin-plan-summary-strip">
        <article className="panel admin-plan-stat">
          <small>{labels.free}</small>
          <strong>{planTierCounts.free} / {features.length}</strong>
        </article>
        <article className="panel admin-plan-stat is-paid">
          <small>{labels.paid}</small>
          <strong>{planTierCounts.paid} / {features.length}</strong>
        </article>
        <article className="panel admin-plan-stat is-off">
          <small>{ar ? 'معطّلة من الخطتين' : 'Disabled'}</small>
          <strong>{planTierCounts.off} / {features.length}</strong>
        </article>
      </div>

      <div className="panel admin-plan-matrix-card">
        <div className="read-section-heading">
          <div>
            <h2>{labels.planFeatures}</h2>
            <p>{ar ? 'اختر لكل ميزة خطة واحدة فقط (مجانية أو مدفوعة) أو عطّلها من الخطتين مباشرة.' : 'Assign each feature exclusively to Free, Paid, or Disabled.'}</p>
          </div>
          <Layers size={18} aria-hidden="true" />
        </div>

        <div className="admin-plan-matrix-list">
          {features.map(([key, en, arLabel]) => {
            const inPaid = paidFeaturesMap[key] === true;
            const inFree = freeFeaturesMap[key] !== false && !inPaid;
            const currentTier = inPaid ? 'paid' : inFree ? 'free' : 'off';
            const isSavingRow = savingPlanKey === key;

            return (
              <article key={key} className={`admin-plan-matrix-row is-${currentTier}`}>
                <div className="admin-plan-matrix-info">
                  <strong>{ar ? arLabel : en}</strong>
                  <small>
                    {currentTier === 'paid'
                      ? (ar ? 'متاحة في الخطة المدفوعة فقط' : 'Included in Paid plan only')
                      : currentTier === 'free'
                        ? (ar ? 'متاحة افتراضيًا في الخطة المجانية' : 'Included in Free plan by default')
                        : (ar ? 'معطّلة افتراضيًا في كلتا الخطتين' : 'Disabled in both plans')}
                  </small>
                </div>

                <div className="admin-plan-seg" role="group" aria-label={ar ? arLabel : en}>
                  {[
                    ['free', labels.free],
                    ['paid', labels.paid],
                    ['off', ar ? 'معطّلة' : 'Disabled']
                  ].map(([tierKey, tierLabel]) => {
                    const active = currentTier === tierKey;
                    return (
                      <button
                        key={tierKey}
                        type="button"
                        disabled={busy || isSavingRow}
                        aria-pressed={active}
                        className={`admin-plan-seg-btn is-${tierKey}${active ? ' is-active' : ''}`}
                        onClick={() => void assignFeatureTier(key, tierKey, currentTier)}
                      >
                        {isSavingRow && active ? '…' : tierLabel}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );

  const serverRows = <div className="admin-server-list" aria-label={labels.servers}>{visibleGuilds.map((guild) => { const enabled = guild.control?.enabled !== false; return <button key={guild.guildId} type="button" className={`admin-server-item${selected === guild.guildId ? ' selected' : ''}`} aria-pressed={selected === guild.guildId} onClick={() => setSelected(guild.guildId)}><span className="admin-server-icon"><Server size={17} /></span><span className="admin-server-copy"><strong>{guild.name}</strong><small>{guild.guildId}</small></span><span className="admin-server-meta"><small>{guild.control?.plan === 'paid' ? labels.paid : labels.free}</small><span className={`admin-server-state${enabled ? ' online' : ''}`}>{enabled ? labels.on : labels.off}</span></span></button>; })}</div>;

  const serverPlanRows = <div className="admin-server-plan-list">{visibleGuilds.map((guild) => {
    const expanded = expandedPlanGuildId === guild.guildId;
    const planKey = guild.control?.plan || 'free';
    const effectivePlan = getEffectiveGuildPlan(guild.guildId, planKey);
    const chosenDuration = serverDurationPick[guild.guildId] || effectivePlan.durationId || '1m';
    const planFeatures = data?.plans?.find((plan) => plan.plan === planKey)?.features;
    const applyGuildTier = (nextTier) => {
      setGuildPlanOverride(guild.guildId, nextTier, nextTier === 'basic' ? 'lifetime' : chosenDuration, 'admin');
      const backendPlan = nextTier === 'basic' ? 'free' : 'paid';
      void save({ scope: 'guild', targetId: guild.guildId, changes: { plan: backendPlan } });
    };
    return <article className={`admin-server-plan-row${expanded ? ' expanded' : ''}`} key={guild.guildId}>
      <span className="admin-server-copy">
        <strong>{guild.name}</strong>
        <small>
          {guild.guildId}
          {effectivePlan.expiresAt ? ` · ${ar ? 'ينتهي' : 'Expires'}: ${formatDashboardTimestamp(effectivePlan.expiresAt, language, t.timestampInvalid)}` : ''}
        </small>
      </span>
      <div className="admin-plan-controls-group">
        <fieldset className="admin-plan-choice is-three" disabled={busy}>
          <legend className="sr-only">{`${labels.plan}: ${guild.name}`}</legend>
          {[['basic', 'Basic'], ['pro', 'Pro'], ['max', 'Max']].map(([choice, title]) => (
            <label key={choice} className={effectivePlan.tier === choice ? 'selected' : ''}>
              <input type="radio" name={`server-plan-${guild.guildId}`} value={choice} checked={effectivePlan.tier === choice} onChange={() => applyGuildTier(choice)} />
              <span>{title}</span>
            </label>
          ))}
        </fieldset>
        <select
          aria-label={ar ? `مدة الاشتراك: ${guild.name}` : `Duration: ${guild.name}`}
          className="admin-duration-select"
          value={chosenDuration}
          disabled={busy || effectivePlan.tier === 'basic'}
          onChange={(e) => {
            const nextDur = e.target.value;
            setServerDurationPick((prev) => ({ ...prev, [guild.guildId]: nextDur }));
            if (effectivePlan.tier !== 'basic') {
              setGuildPlanOverride(guild.guildId, effectivePlan.tier, nextDur, 'admin');
            }
          }}
        >
          {DURATION_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>{ar ? opt.ar : opt.en}</option>
          ))}
        </select>
      </div>
      <button className="admin-plan-expand" type="button" aria-label={`${expanded ? (ar ? 'إغلاق ميزات' : 'Close features for') : (ar ? 'إدارة ميزات' : 'Manage features for')} ${guild.name}`} aria-expanded={expanded} aria-controls={`plan-features-${guild.guildId}`} onClick={() => setExpandedPlanGuildId((current) => current === guild.guildId ? '' : guild.guildId)}><ChevronDown size={17} aria-hidden="true" /></button>
      {expanded && <section className="admin-plan-guild-features" id={`plan-features-${guild.guildId}`}><header><strong>{ar ? 'ميزات هذا الخادم' : 'Features for this server'}</strong><small>{ar ? `الخطة الأساسية: ${planKey === 'paid' ? labels.paid : labels.free}. اختر لكل ميزة الخطة التي تُحتسب عليها.` : `Base plan: ${planKey === 'paid' ? labels.paid : labels.free}. Choose which plan each feature belongs to.`}</small></header>{features.map(([key, en, arLabel]) => {
        const selectedPlan = guild.control?.feature_plans?.[key] || planKey;
        const inherited = !guild.control?.feature_plans?.[key];
        const serviceOverride = guild.control?.feature_overrides?.[key];
        const featureEnabled = typeof serviceOverride === 'boolean' ? serviceOverride : (selectedPlan === 'paid' ? data?.plans?.find((plan) => plan.plan === 'paid')?.features : planFeatures)?.[key] !== false;
        return <div className="admin-plan-feature-row" key={key}><span><strong>{ar ? arLabel : en}</strong><small>{`${selectedPlan === 'paid' ? labels.paid : labels.free}${inherited ? (ar ? ' · حسب الخطة الأساسية' : ' · base plan') : ''} · ${featureEnabled ? labels.on : labels.off}`}</small></span><fieldset className="admin-feature-tier" disabled={busy || guild.control?.enabled === false}><legend className="sr-only">{`${ar ? arLabel : en}: ${labels.paid} / ${labels.free}`}</legend>{[['paid', labels.paid], ['free', labels.free]].map(([tier, title]) => <label className={selectedPlan === tier ? 'selected' : ''} key={tier}><input type="radio" name={`guild-feature-tier-${guild.guildId}-${key}`} value={tier} checked={selectedPlan === tier} onChange={() => void save({ scope: 'guild', targetId: guild.guildId, changes: { featurePlan: { key, plan: tier } } })} /><span>{title}</span></label>)}</fieldset></div>;
      })}</section>}
    </article>;
  })}</div>;

  const guildEditor = selectedGuild ? <section className="admin-guild-editor panel">
    <header className="admin-guild-title"><div><span className="eyebrow">{ar ? 'إعدادات الخادم' : 'SERVER SETTINGS'}</span><h2>{selectedGuild.name}</h2><code>{selectedGuild.guildId}</code></div><span className={`health-status-pill ${selectedGuild.control?.enabled === false ? 'neutral' : 'green'}`}>{selectedGuild.control?.enabled === false ? labels.off : labels.on}</span></header>
    <label className="admin-control-row"><span>{labels.enable}<small>{ar ? 'يوقف جميع خدمات Argus لهذا الخادم' : 'Pauses every Argus service for this server'}</small></span><input type="checkbox" checked={selectedGuild.control?.enabled !== false} disabled={busy} onChange={(e) => { if (!e.target.checked && !window.confirm(labels.confirmGuildDisable)) { e.target.checked = selectedGuild.control?.enabled !== false; return; } void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { enabled: e.target.checked } }); }} /></label>
    <div className="admin-feature-list"><div className="admin-list-heading"><div><h3>{labels.overrides}</h3><p>{ar ? 'اختر تخصيصًا لهذا السيرفر أو ارجع إلى الخطة.' : 'Choose a server override or return to the plan default.'}</p></div></div>{features.map(([key, en, arLabel]) => {
      const override = selectedGuild.control?.feature_overrides?.[key];
      return <label className="admin-control-row" key={key}><span>{ar ? arLabel : en}<small>{typeof override === 'boolean' ? (ar ? 'تخصيص خاص' : 'Server override') : labels.inherit}</small></span><select aria-label={ar ? arLabel : en} value={typeof override === 'boolean' ? String(override) : 'inherit'} disabled={busy || selectedGuild.control?.enabled === false} onChange={(e) => { const previous = typeof override === 'boolean' ? String(override) : 'inherit'; if (e.target.value === 'false' && !window.confirm(labels.confirmFeatureDisable)) { e.target.value = previous; return; } void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { feature: { key, value: e.target.value === 'inherit' ? null : e.target.value === 'true' } } }); }}><option value="inherit">{labels.inherit} ({effective(key) ? labels.on : labels.off})</option><option value="true">{labels.on}</option><option value="false">{labels.off}</option></select></label>;
    })}</div>
  </section> : <p className="live-empty-state">{labels.noServers}</p>;

  const auditList = data?.audit?.length ? <div className="admin-audit-list" role="table" aria-label={labels.audit}>{data.audit.map((entry) => <article className="admin-audit-row" role="row" key={entry.id}><span className="admin-audit-scope">{entry.scope}</span><strong>{entry.target_id}</strong><span>{entry.action} · {entry.actor_id}</span><time>{formatDashboardTimestamp(entry.created_at, language, t.timestampInvalid)}</time></article>)}</div> : <p className="live-empty-state">{labels.emptyAudit}</p>;

  return <div className={`dashboard-shell${ar ? ' rtl' : ''}${mobileMenuOpen ? ' mobile-nav-open' : ''}`}>
    <AppSidebar t={t} user={user} selectedPage={selectedAdminPage} adminMode siteAdmin mobileMenuOpen={mobileMenuOpen} onCloseMobileMenu={() => setMobileMenuOpen(false)} onNavigate={(path) => { setMobileMenuOpen(false); onNavigate(path); }} onSignOut={onSignOut} authBusy={authBusy} />
    {mobileMenuOpen && <button type="button" className="mobile-nav-backdrop" aria-label={t.closeMenu} onClick={() => setMobileMenuOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><button className="mobile-menu icon-button" type="button" aria-label={t.menu} aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={20} /></button>
        <nav className="breadcrumbs" aria-label={t.breadcrumb}><span>{copy.siteAdministration}</span><span className="breadcrumb-separator">/</span><strong>{copy.siteControl}</strong><span className="breadcrumb-separator">/</span><strong>{sectionTitle}</strong></nav>
        <div className="topbar-actions live-topbar-actions"><UserProfileBadge user={user} ariaLabel={t.account} onNavigate={onNavigate} /><LanguageToggle language={language} onChange={onLanguageToggle} ariaLabel={t.language} /><ThemeToggle language={language} /><button className="live-topbar-signout" type="button" onClick={onSignOut} disabled={authBusy} aria-label={t.signOut}><LogOut size={15} /></button></div>
      </header>
      <main className="page-content live-read-page">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />ARGUS ADMINISTRATION</div><h1>{sectionTitle}</h1><p>{section === 'overview' ? labels.overviewSubtitle : section === 'maintenance' ? (ar ? 'إدارة صيانة موقع الويب، البوت بالكامل، أو كل ميزة على حدة.' : 'Manage maintenance for the website, the Discord bot, or individual features.') : section === 'codes' ? (ar ? 'أنشئ أكواد هدايا عشوائية (100%) أو أكواد خصم مخصصة لصناع المحتوى ومتابعيهم.' : 'Create random gift keys (100%) or custom creator promo codes with flexible discounts and durations.') : section === 'services' ? labels.servicesDescription : section === 'servers' ? labels.serverDescription : section === 'plans' ? labels.planDescription : section === 'planFeatures' ? (ar ? 'اختر لكل ميزة خطة واحدة فقط: مجانية أو مدفوعة.' : 'Assign each feature to Free or Paid; never both.') : labels.auditDescription}</p></div><div className="heading-actions"><button className="tracking-reset-button" type="button" onClick={() => setReload((v) => v + 1)} disabled={busy}><RefreshCw size={15} /> {labels.refresh}</button></div></div>
        {state === 'loading' && <ContentSkeleton variant="overview" label={t.loadingPage(sectionTitle)} />}
        {error && <div className="live-error-state" role="alert"><p>{error}</p><button className="tracking-reset-button" type="button" onClick={() => setReload((v) => v + 1)}>{t.retry}</button></div>}
        {data && <>
          <p className={`admin-control-delivery ${data.botControlDelivery?.status === 'applied' ? 'applied' : 'pending'}`} role="status"><span className={`status-indicator ${data.botControlDelivery?.status === 'applied' ? 'online' : 'muted'}`} />{!data.botControlConfigured || data.botControlDelivery?.status === 'unconfigured' ? labels.deliveryUnconfigured : data.botControlDelivery?.status === 'applied' ? `${labels.deliveryApplied}${data.botControlDelivery.acknowledgedAt ? ` · ${formatDashboardTimestamp(data.botControlDelivery.acknowledgedAt, language, t.timestampInvalid)}` : ''}` : labels.deliveryPending}</p>
          {data.botHeartbeat?.status === 'offline' && <p className="live-stale-state" role="status">{labels.heartbeatOffline}</p>}
          {section === 'overview' && <>
            <section className="admin-control-hero panel">
              <div className="admin-control-hero-main">
                <div className="admin-control-status-row">
                  <span className={`health-status-pill ${data.botHeartbeat?.status === 'online' ? 'green' : 'red'}`}>
                    <span className="status-indicator" />
                    {ar ? `نبضة البوت: ${data.botHeartbeat?.status === 'online' ? 'يعمل' : 'غير متصل'}` : `Bot: ${data.botHeartbeat?.status === 'online' ? 'Online' : 'Offline'}`}
                  </span>
                  <span className={`health-status-pill ${data.global?.maintenance_mode ? 'red' : 'green'}`}>
                    <span className="status-indicator" />
                    {data.global?.maintenance_mode ? labels.maintenanceState : (ar ? 'التشغيل طبيعي' : 'Normal Operation')}
                  </span>
                </div>
                <h2>{ar ? 'مركز القيادة والتحكم بالبوت' : 'Argus Bot Command & Control'}</h2>
                <p>
                  {ar
                    ? `تُدير حاليًا ${data.serverPage?.total ?? 0} خوادم مسجلة (${overviewStats.enabledCount} نشط، ${overviewStats.pausedCount} متوقف) عبر ${features.length} وحدات حماية.`
                    : `Managing ${data.serverPage?.total ?? 0} registered servers (${overviewStats.enabledCount} active, ${overviewStats.pausedCount} paused) across ${features.length} security modules.`}
                </p>
                <div className="admin-quick-dock">
                  {[
                    ['maintenance', Wrench, labels.sections.maintenance],
                    ['servers', Server, labels.sections.servers],
                    ['plans', Layers, labels.sections.plans],
                    ['planFeatures', Layers, copy.sitePlanFeatures],
                    ['services', Bot, labels.sections.services],
                    ['audit', ScrollText, labels.sections.audit]
                  ].map(([key, Icon, title]) => (
                    <a
                      key={key}
                      className="admin-quick-pill"
                      href={sectionPaths[key]}
                      onClick={(event) => { event.preventDefault(); onNavigate(sectionPaths[key]); }}
                    >
                      <Icon size={14} aria-hidden="true" />
                      <span>{title}</span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="admin-control-quick-guild">
                <div className="admin-quick-guild-head">
                  <small>{ar ? 'تحكم سريع بخادم' : 'QUICK SERVER CONTROL'}</small>
                  <select
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                    aria-label={labels.servers}
                  >
                    {visibleGuilds.map((g) => (
                      <option key={g.guildId} value={g.guildId}>{g.name}</option>
                    ))}
                  </select>
                </div>
                {selectedGuild && (
                  <div className="admin-quick-guild-body">
                    <div className="admin-quick-guild-meta">
                      <strong>{selectedGuild.name}</strong>
                      <code>{selectedGuild.guildId}</code>
                    </div>
                    <div className="admin-quick-guild-actions">
                      <button
                        type="button"
                        className="tracking-reset-button"
                        disabled={busy}
                        onClick={() => {
                          const nextEnabled = selectedGuild.control?.enabled === false;
                          if (!nextEnabled && !window.confirm(labels.confirmGuildDisable)) return;
                          void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { enabled: nextEnabled } });
                        }}
                      >
                        {selectedGuild.control?.enabled === false ? (ar ? 'تفعيل الخادم' : 'Enable Server') : (ar ? 'إيقاف الخادم' : 'Pause Server')}
                      </button>
                      <button
                        type="button"
                        className="tracking-reset-button"
                        disabled={busy}
                        onClick={() => {
                          const nextPlan = selectedGuild.control?.plan === 'paid' ? 'free' : 'paid';
                          void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { plan: nextPlan } });
                        }}
                      >
                        {selectedGuild.control?.plan === 'paid' ? (ar ? 'تحويل لمجانية' : 'Switch to Free') : (ar ? 'ترقية لمدفوعة' : 'Upgrade to Paid')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="admin-charts-grid">
              <article className="panel admin-chart-card">
                <div className="read-section-heading">
                  <div>
                    <h2>{ar ? 'تغطية الميزات عبر الخوادم' : 'Feature Coverage Across Servers'}</h2>
                    <p>{ar ? 'عدد الخوادم المفعّلة فيها كل ميزة حاليًا مقابل المتوقفة.' : 'Servers with each protection enabled vs paused.'}</p>
                  </div>
                  <SlidersHorizontal size={17} aria-hidden="true" />
                </div>
                <div className="admin-chart-wrap">
                  <ResponsiveContainer width="100%" height={235}>
                    <BarChart data={overviewStats.featureCoverage} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                      <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" stroke="var(--chart-text)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} stroke="var(--chart-text)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          borderRadius: '10px',
                          color: 'var(--text)',
                          fontSize: '12px'
                        }}
                      />
                      <Bar dataKey="enabled" name={ar ? 'مفعّل' : 'Enabled'} fill="var(--gold)" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="disabled" name={ar ? 'متوقف' : 'Paused'} fill="rgba(148, 163, 184, 0.28)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="panel admin-chart-card">
                <div className="read-section-heading">
                  <div>
                    <h2>{ar ? 'توزيع خطط الخوادم' : 'Server Plan Distribution'}</h2>
                    <p>{ar ? 'نسبة الخوادم على الخطة المجانية مقابل المدفوعة.' : 'Share of servers on Free vs Paid plans.'}</p>
                  </div>
                  <Layers size={17} aria-hidden="true" />
                </div>
                <div className="admin-pie-wrap">
                  <ResponsiveContainer width="100%" height={185}>
                    <PieChart>
                      <Pie
                        data={overviewStats.planDistribution.length ? overviewStats.planDistribution : [{ name: ar ? 'لا توجد بيانات' : 'No data', value: 1, color: 'var(--border)' }]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={76}
                        paddingAngle={4}
                      >
                        {(overviewStats.planDistribution.length ? overviewStats.planDistribution : [{ color: 'var(--border)' }]).map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          borderRadius: '10px',
                          color: 'var(--text)',
                          fontSize: '12px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="admin-pie-legend">
                    <span><i style={{ background: '#64748b' }} />{labels.free}: <strong>{overviewStats.freeCount}</strong></span>
                    <span><i style={{ background: 'var(--gold)' }} />{labels.paid}: <strong>{overviewStats.paidCount}</strong></span>
                  </div>
                </div>
              </article>
            </section>

            <section className="read-info-card panel"><div className="read-section-heading"><div><h2>{labels.latestChanges}</h2><p>{data.audit?.length || 0} · {labels.auditDescription}</p></div><a className="tracking-reset-button" href={sectionPaths.audit} onClick={(e) => { e.preventDefault(); onNavigate(sectionPaths.audit); }}>{ar ? 'عرض السجل الكامل' : 'View full log'}</a></div>{data.audit?.length ? <div className="admin-audit-list">{data.audit.slice(0, 5).map((entry) => <article className="admin-audit-row compact" key={entry.id}><span className="admin-audit-scope">{entry.scope}</span><strong>{entry.target_id}</strong><span>{entry.action} · {entry.actor_id}</span><time>{formatDashboardTimestamp(entry.created_at, language, t.timestampInvalid)}</time></article>)}</div> : <p className="live-empty-state">{labels.emptyAudit}</p>}</section>
          </>}
          {section === 'maintenance' && (
            <section className="admin-maint-page">
              <div className="panel admin-maint-hero">
                <div className="admin-maint-hero-copy">
                  <span className="eyebrow">{ar ? 'مركز التحكم بالصيانة' : 'MAINTENANCE CONTROL CENTER'}</span>
                  <h2>{data.global?.maintenance_mode ? (ar ? 'البوت في وضع الصيانة حاليًا' : 'Bot is currently in maintenance mode') : webMaint.enabled ? (ar ? 'صيانة موقع الويب مفعّلة' : 'Website maintenance notice active') : (ar ? 'النظام يعمل بكامل طاقته' : 'All systems running normally')}</h2>
                  <p>{ar ? 'اختر نطاق الصيانة المطلوب: إيقاف البوت بالكامل، وضع لافتة صيانة لموقع الويب فقط، أو تعطيل ميزة معينة في خادم محدد دون التأثير على باقي الخدمات.' : 'Choose the exact scope: pause the Discord bot globally, show a website-only maintenance notice, or pause a single feature on a selected server.'}</p>
                  <div className="admin-maint-pills">
                    <span className={`health-status-pill ${data.global?.maintenance_mode ? 'red' : 'green'}`}>
                      <span className="status-indicator" />
                      {ar ? `البوت: ${data.global?.maintenance_mode ? 'صيانة' : 'يعمل'}` : `Bot: ${data.global?.maintenance_mode ? 'Maintenance' : 'Online'}`}
                    </span>
                    <span className={`health-status-pill ${webMaint.enabled ? 'red' : 'green'}`}>
                      <span className="status-indicator" />
                      {ar ? `الموقع: ${webMaint.enabled ? 'صيانة' : 'متاح'}` : `Website: ${webMaint.enabled ? 'Maintenance' : 'Live'}`}
                    </span>
                  </div>
                </div>
                <MaintenanceIllustration botActive={Boolean(data.global?.maintenance_mode)} webActive={webMaint.enabled} />
              </div>

              <div className="features-cat-bar admin-maint-tabs" role="tablist" aria-label={labels.maintenance}>
                {[
                  { id: 'bot', icon: Bot, label: ar ? 'صيانة البوت بالكامل' : 'Bot Maintenance' },
                  { id: 'web', icon: Globe, label: ar ? 'صيانة موقع الويب فقط' : 'Website Only' },
                  { id: 'feature', icon: SlidersHorizontal, label: ar ? 'صيانة ميزة معينة' : 'Specific Feature' }
                ].map(({ id, icon: TabIcon, label }) => {
                  const active = maintScopeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`features-cat-pill${active ? ' is-active' : ''}`}
                      onClick={() => setMaintScopeTab(id)}
                    >
                      <TabIcon size={15} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {maintScopeTab === 'bot' && (
                <section className="panel admin-maint-card">
                  <div className="read-section-heading">
                    <div>
                      <h2>{ar ? 'إيقاف/تشغيل ميزات البوت في Discord' : 'Global Discord Bot Maintenance'}</h2>
                      <p>{labels.maintenanceHelp}</p>
                    </div>
                    <Bot size={18} aria-hidden="true" />
                  </div>
                  <div className="admin-maint-action-row">
                    <div>
                      <strong>{data.global?.maintenance_mode ? labels.maintenanceState : labels.running}</strong>
                      <small>{data.global?.updated_at ? `${t.generatedAt}: ${formatDashboardTimestamp(data.global.updated_at, language, t.timestampInvalid)}` : labels.off}</small>
                    </div>
                    <button
                      type="button"
                      className={`landing-primary-button${data.global?.maintenance_mode ? ' is-danger' : ''}`}
                      onClick={toggleMaintenance}
                      disabled={busy}
                    >
                      {data.global?.maintenance_mode
                        ? (ar ? 'إنهاء وضع الصيانة وتشغيل البوت' : 'Exit maintenance & resume bot')
                        : (ar ? 'تفعيل وضع الصيانة للبوت' : 'Enable bot maintenance')}
                    </button>
                  </div>
                </section>
              )}

              {maintScopeTab === 'web' && (
                <section className="panel admin-maint-card">
                  <div className="read-section-heading">
                    <div>
                      <h2>{ar ? 'وضع صيانة موقع الويب فقط' : 'Website Dashboard Maintenance'}</h2>
                      <p>{ar ? 'يعرض إشعار صيانة للمستخدمين على صفحات الويب دون التأثير على عمل البوت داخل Discord.' : 'Displays a maintenance notice on the web dashboard without pausing the Discord bot.'}</p>
                    </div>
                    <Globe size={18} aria-hidden="true" />
                  </div>
                  <div className="admin-maint-web-form">
                    <label className="admin-control-row">
                      <span>
                        {ar ? 'تفعيل وضع صيانة الويب' : 'Enable website maintenance banner'}
                        <small>{ar ? 'يظهر للمتصفحين في هذا المتصفح ويمكنك تخصيص الرسالة' : 'Shows a customized maintenance notice for web visitors'}</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={webMaint.enabled}
                        onChange={(e) => updateWebMaintenance({ enabled: e.target.checked })}
                      />
                    </label>
                    <div className="admin-maint-inputs">
                      <label>
                        <small>{ar ? 'رسالة الصيانة' : 'Maintenance message'}</small>
                        <input
                          type="text"
                          value={webMaint.message}
                          onChange={(e) => updateWebMaintenance({ message: e.target.value })}
                          placeholder={ar ? 'نقوم بتحديث لوحة التحكم حاليًا وسنعود قريبًا…' : 'We are upgrading the dashboard and will be back shortly…'}
                        />
                      </label>
                      <label>
                        <small>{ar ? 'الوقت المتوقع للعودة' : 'Estimated return'}</small>
                        <input
                          type="text"
                          value={webMaint.eta}
                          onChange={(e) => updateWebMaintenance({ eta: e.target.value })}
                          placeholder={ar ? '15 دقيقة' : '15 minutes'}
                        />
                      </label>
                    </div>
                    <div className={`admin-maint-preview${webMaint.enabled ? ' is-live' : ''}`}>
                      <Wrench size={16} aria-hidden="true" />
                      <div>
                        <strong>{ar ? 'معاينة شريط الصيانة على الموقع' : 'Live Website Banner Preview'}</strong>
                        <p>{webMaint.message.trim() || (ar ? 'نقوم حاليًا بأعمال صيانة مجدولة على موقع الويب فقط. البوت يعمل بشكل طبيعي في Discord.' : 'Scheduled website maintenance is underway. The Discord bot remains fully operational.')} ({webMaint.eta || '15m'})</p>
                      </div>
                      <CheckCircle2 size={16} aria-hidden="true" />
                    </div>
                  </div>
                </section>
              )}

              {maintScopeTab === 'feature' && (
                <section className="panel admin-maint-card">
                  <div className="read-section-heading">
                    <div>
                      <h2>{ar ? 'صيانة ميزة معينة في خادم محدد' : 'Feature-Specific Maintenance'}</h2>
                      <p>{ar ? 'أوقف ميزة واحدة مؤقتًا للصيانة في خادم مختار مع بقاء باقي الميزات تعمل.' : 'Pause a single feature for maintenance on a selected server while other protections stay active.'}</p>
                    </div>
                    <SlidersHorizontal size={18} aria-hidden="true" />
                  </div>
                  <div className="admin-server-toolbar">
                    <label className="admin-search-field">
                      <span className="sr-only">{labels.searchPage}</span>
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.searchPage} aria-label={labels.searchPage} />
                    </label>
                    <select
                      className="admin-maint-guild-select"
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                      aria-label={labels.servers}
                    >
                      {visibleGuilds.map((guild) => (
                        <option key={guild.guildId} value={guild.guildId}>{guild.name} ({guild.guildId})</option>
                      ))}
                    </select>
                  </div>
                  {selectedGuild ? (
                    <div className="admin-maint-feature-grid">
                      {features.map(([key, en, arLabel]) => {
                        const isPaused = selectedGuild.control?.feature_overrides?.[key] === false;
                        return (
                          <article key={key} className={`admin-maint-feature-item${isPaused ? ' is-paused' : ''}`}>
                            <div>
                              <strong>{ar ? arLabel : en}</strong>
                              <small>{isPaused ? (ar ? 'متوقفة للصيانة' : 'Paused for maintenance') : (ar ? 'تعمل بشكل طبيعي' : 'Active')}</small>
                            </div>
                            <button
                              type="button"
                              className="tracking-reset-button"
                              disabled={busy || selectedGuild.control?.enabled === false}
                              onClick={() => {
                                if (!isPaused && !window.confirm(labels.confirmFeatureDisable)) return;
                                void save({
                                  scope: 'guild',
                                  targetId: selectedGuild.guildId,
                                  changes: { feature: { key, value: isPaused ? null : false } }
                                });
                              }}
                            >
                              {isPaused ? (ar ? 'إعادة التشغيل' : 'Restore') : (ar ? 'إيقاف للصيانة' : 'Pause')}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  ) : <p className="live-empty-state">{labels.noServers}</p>}
                </section>
              )}
            </section>
          )}
          {section === 'servers' && (
            <section className="admin-servers-page">
              <div className="admin-server-toolbar">
                <label className="admin-search-field">
                  <span className="sr-only">{labels.searchPage}</span>
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.searchPage} aria-label={labels.searchPage} />
                </label>
                <div className="admin-server-filter-chips" role="tablist" aria-label={labels.servers}>
                  {[
                    ['all', ar ? 'الكل' : 'All'],
                    ['enabled', ar ? 'مفعل' : 'Active'],
                    ['disabled', ar ? 'متوقف' : 'Paused'],
                    ['paid', labels.paid],
                    ['free', labels.free]
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={serverFilter === id}
                      className={`admin-filter-chip${serverFilter === id ? ' is-active' : ''}`}
                      onClick={() => setServerFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="admin-server-total">{filteredServerList.length} / {data.serverPage?.total ?? 0}</span>
              </div>

              <div className="admin-server-layout">
                <div className="admin-server-picker">
                  <div className="admin-server-list" aria-label={labels.servers}>
                    {filteredServerList.map((guild) => {
                      const enabled = guild.control?.enabled !== false;
                      const isPaid = guild.control?.plan === 'paid';
                      const initials = guild.name?.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'SV';
                      return (
                        <button
                          key={guild.guildId}
                          type="button"
                          className={`admin-server-item${selected === guild.guildId ? ' selected' : ''}`}
                          aria-pressed={selected === guild.guildId}
                          onClick={() => setSelected(guild.guildId)}
                        >
                          <span className="admin-server-avatar">{initials}</span>
                          <span className="admin-server-copy">
                            <strong>{guild.name}</strong>
                            <small>{guild.guildId}</small>
                          </span>
                          <span className="admin-server-meta">
                            <span className={`admin-plan-tag${isPaid ? ' is-paid' : ''}`}>{isPaid ? labels.paid : labels.free}</span>
                            <span className={`admin-server-state${enabled ? ' online' : ''}`}>{enabled ? labels.on : labels.off}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {!filteredServerList.length && <p className="live-empty-state">{labels.noServers}</p>}
                  {data.serverPage?.total > data.serverPage?.pageSize && (
                    <div className="admin-pagination">
                      <button className="tracking-reset-button" type="button" disabled={busy || serverPage <= 1} onClick={() => { setSelected(''); setServerPage((page) => Math.max(1, page - 1)); }}>{labels.previous}</button>
                      <span>{serverPage} / {Math.ceil(data.serverPage.total / data.serverPage.pageSize)}</span>
                      <button className="tracking-reset-button" type="button" disabled={busy || serverPage >= Math.ceil(data.serverPage.total / data.serverPage.pageSize)} onClick={() => { setSelected(''); setServerPage((page) => page + 1); }}>{labels.next}</button>
                    </div>
                  )}
                </div>

                {selectedGuild ? (
                  <section className="admin-server-summary panel">
                    <div className="admin-server-summary-head">
                      <div className="admin-server-summary-title">
                        <span className="admin-server-avatar is-lg">
                          {selectedGuild.name?.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'SV'}
                        </span>
                        <div>
                          <span className="eyebrow">{ar ? 'معلومات الخادم' : 'SERVER DETAILS'}</span>
                          <h2>{selectedGuild.name}</h2>
                          <button
                            type="button"
                            className="admin-copy-id-btn"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(selectedGuild.guildId);
                                setCopiedGuildId(selectedGuild.guildId);
                                window.setTimeout(() => setCopiedGuildId(''), 1600);
                              } catch {
                                // Clipboard unavailable.
                              }
                            }}
                          >
                            <code>{selectedGuild.guildId}</code>
                            {copiedGuildId === selectedGuild.guildId ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                          </button>
                        </div>
                      </div>
                      <a
                        className="landing-primary-button admin-open-guild-btn"
                        href={`/guilds/${selectedGuild.guildId}/overview`}
                        onClick={(event) => { event.preventDefault(); onNavigate(`/guilds/${selectedGuild.guildId}/overview`); }}
                      >
                        <span>{ar ? 'فتح لوحة الخادم' : 'Open Dashboard'}</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    </div>

                    <div className="admin-server-summary-grid">
                      <span>{ar ? 'حالة التسجيل' : 'Registration'}<strong>{selectedGuild.active ? labels.on : labels.off}</strong></span>
                      <span>
                        {labels.plan}
                        <strong>{selectedGuild.control?.plan === 'paid' ? labels.paid : labels.free}</strong>
                      </span>
                      <span>
                        {ar ? 'خدمات Argus' : 'Argus services'}
                        <strong>{selectedGuild.control?.enabled === false ? labels.off : labels.on}</strong>
                      </span>
                    </div>

                    <div className="admin-server-quick-controls">
                      <button
                        type="button"
                        className="tracking-reset-button"
                        disabled={busy}
                        onClick={() => {
                          const nextEnabled = selectedGuild.control?.enabled === false;
                          if (!nextEnabled && !window.confirm(labels.confirmGuildDisable)) return;
                          void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { enabled: nextEnabled } });
                        }}
                      >
                        {selectedGuild.control?.enabled === false ? (ar ? 'تفعيل Argus في الخادم' : 'Enable Argus') : (ar ? 'إيقاف Argus في الخادم' : 'Pause Argus')}
                      </button>
                      <button
                        type="button"
                        className="tracking-reset-button"
                        disabled={busy}
                        onClick={() => {
                          const nextPlan = selectedGuild.control?.plan === 'paid' ? 'free' : 'paid';
                          void save({ scope: 'guild', targetId: selectedGuild.guildId, changes: { plan: nextPlan } });
                        }}
                      >
                        {selectedGuild.control?.plan === 'paid' ? (ar ? 'تحويل للخطة المجانية' : 'Switch to Free') : (ar ? 'ترقية للخطة المدفوعة' : 'Upgrade to Paid')}
                      </button>
                      <a className="tracking-reset-button" href={sectionPaths.plans} onClick={(event) => { event.preventDefault(); onNavigate(sectionPaths.plans); }}>{ar ? 'إدارة الخطة' : 'Manage plan'}</a>
                      <a className="tracking-reset-button" href={sectionPaths.services} onClick={(event) => { event.preventDefault(); onNavigate(sectionPaths.services); }}>{ar ? 'إدارة الخدمات' : 'Manage services'}</a>
                    </div>

                    <div className="admin-server-features-box">
                      <div className="admin-server-subhead">
                        <h3>{ar ? 'حالة الميزات لهذا الخادم' : 'Server Feature Status'}</h3>
                        <small>{ar ? 'اضغط لتبديل أي ميزة مباشرة' : 'Click any module to toggle'}</small>
                      </div>
                      <div className="admin-server-feature-pills">
                        {features.map(([key, en, arLabel]) => {
                          const active = selectedGuild.control?.enabled !== false && effective(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={busy || selectedGuild.control?.enabled === false}
                              className={`admin-server-feat-chip${active ? ' is-on' : ' is-off'}`}
                              onClick={() => {
                                if (active && !window.confirm(labels.confirmFeatureDisable)) return;
                                void save({
                                  scope: 'guild',
                                  targetId: selectedGuild.guildId,
                                  changes: { feature: { key, value: !active } }
                                });
                              }}
                            >
                              <span className="status-indicator" />
                              <span>{ar ? arLabel : en}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="admin-server-audit-box">
                      <div className="admin-server-subhead">
                        <h3>{ar ? 'أحدث التغييرات على هذا الخادم' : 'Recent Server Changes'}</h3>
                        <small>{serverAuditRows.length}</small>
                      </div>
                      {serverAuditRows.length ? (
                        <div className="admin-audit-list">
                          {serverAuditRows.map((entry) => (
                            <article className="admin-audit-row compact" key={entry.id}>
                              <span className="admin-audit-scope">{entry.scope}</span>
                              <span>{entry.action}</span>
                              <time>{formatDashboardTimestamp(entry.created_at, language, t.timestampInvalid)}</time>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="admin-server-audit-empty">{ar ? 'لا توجد تغييرات مسجلة لهذا الخادم مؤخرًا.' : 'No recent changes recorded for this server.'}</p>
                      )}
                    </div>
                  </section>
                ) : <p className="live-empty-state">{labels.noServers}</p>}
              </div>
            </section>
          )}
          {section === 'plans' && (
            <section className="admin-plans-page">
              <p className="admin-note">{ar ? 'اختر خطة لكل خادم، ثم افتح السهم لتخصيص ميزاته وحده.' : 'Choose a plan for each server, then expand its row to customize individual features.'}</p>
              <section className="read-info-card panel">
                <div className="read-section-heading">
                  <div><h2>{ar ? 'ربط الخوادم بالخطط' : 'Assign server plans'}</h2><p>{ar ? 'اختر الخطة المجانية أو المدفوعة لكل خادم (Pro حتى سيرفرين، Max حتى 5 سيرفرات).' : 'Choose a Free or Paid plan for each server (Pro up to 2 servers, Max up to 5 servers).'}</p></div>
                  <a className="tracking-reset-button" href="/plans" onClick={(e) => { e.preventDefault(); onNavigate('/plans'); }}>{ar ? 'معاينة صفحة /plans' : 'Preview /plans'}</a>
                </div>
                <div className="admin-server-toolbar">
                  <label className="admin-search-field"><span className="sr-only">{labels.searchPage}</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.searchPage} aria-label={labels.searchPage} /></label>
                  <span className="admin-server-total">{data.serverPage?.total ?? 0} {labels.servers}</span>
                </div>
                {serverPlanRows}
                {!visibleGuilds.length && <p className="live-empty-state">{labels.noServers}</p>}
                {data.serverPage?.total > data.serverPage?.pageSize && <div className="admin-pagination"><button className="tracking-reset-button" type="button" disabled={busy || serverPage <= 1} onClick={() => setServerPage((page) => Math.max(1, page - 1))}>{labels.previous}</button><span>{serverPage} / {Math.ceil(data.serverPage.total / data.serverPage.pageSize)}</span><button className="tracking-reset-button" type="button" disabled={busy || serverPage >= Math.ceil(data.serverPage.total / data.serverPage.pageSize)} onClick={() => setServerPage((page) => page + 1)}>{labels.next}</button></div>}
              </section>
              <h2 className="admin-page-subheading">{labels.planFeatures}</h2>
              {planMatrix}
            </section>
          )}
          {section === 'services' && <section className="admin-servers-page"><div className="admin-server-toolbar"><label className="admin-search-field"><span className="sr-only">{labels.searchPage}</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.searchPage} aria-label={labels.searchPage} /></label><span className="admin-server-total">{data.serverPage?.total ?? 0} {labels.servers}</span></div><div className="admin-server-layout"><div className="admin-server-picker">{serverRows}{!visibleGuilds.length && <p className="live-empty-state">{labels.noServers}</p>}{data.serverPage?.total > data.serverPage?.pageSize && <div className="admin-pagination"><button className="tracking-reset-button" type="button" disabled={busy || serverPage <= 1} onClick={() => setServerPage((page) => Math.max(1, page - 1))}>{labels.previous}</button><span>{serverPage} / {Math.ceil(data.serverPage.total / data.serverPage.pageSize)}</span><button className="tracking-reset-button" type="button" disabled={busy || serverPage >= Math.ceil(data.serverPage.total / data.serverPage.pageSize)} onClick={() => setServerPage((page) => page + 1)}>{labels.next}</button></div>}</div>{guildEditor}</div></section>}
          {section === 'codes' && (() => {
            const activeCodesCount = promoCodes.filter((c) => c.active).length;
            const totalRedemptions = promoCodes.reduce((sum, c) => sum + (Number(c.usedCount) || 0), 0);
            const q = codeSearch.trim().toLowerCase();
            const filteredCodes = promoCodes.filter((c) => {
              if (codeFilter === 'creator' && c.mode !== 'creator') return false;
              if (codeFilter === 'random' && c.mode !== 'random') return false;
              if (codeFilter === 'active' && !c.active) return false;
              if (q && !c.code.toLowerCase().includes(q) && !(c.creatorName || '').toLowerCase().includes(q)) return false;
              return true;
            });
            const previewCode = (codeInput.trim() || 'ARGUS-PRO-XXXX-XXXX').toUpperCase();
            const previewDur = DURATION_OPTIONS.find((d) => d.id === codeDurationId);
            const previewPct = Math.max(5, Math.min(100, Number(discountPercent) || 30));

            return (
            <section className="admin-codes-page">
              <div className="admin-plan-summary-strip">
                <article className="panel admin-plan-stat">
                  <span>{ar ? 'إجمالي الأكواد' : 'Total Codes'}</span>
                  <strong>{promoCodes.length}</strong>
                </article>
                <article className="panel admin-plan-stat is-paid">
                  <span>{ar ? 'الأكواد النشطة' : 'Active Codes'}</span>
                  <strong>{activeCodesCount}</strong>
                </article>
                <article className="panel admin-plan-stat is-off">
                  <span>{ar ? 'مرات الاستخدام' : 'Total Redemptions'}</span>
                  <strong>{totalRedemptions}</strong>
                </article>
              </div>

              <div className="admin-codes-studio">
                <section className="read-info-card panel admin-code-builder">
                  <div className="read-section-heading">
                    <div>
                      <h2>{ar ? 'منشئ الأكواد' : 'Code Studio'}</h2>
                      <p>{ar ? 'اختر التوليد العشوائي للهدايا والتراخيص، أو كود مخصص لصانع محتوى.' : 'Generate random gift keys or custom creator promo codes.'}</p>
                    </div>
                    <Ticket size={18} aria-hidden="true" />
                  </div>

                  <div className="admin-code-mode-switch" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={codeMode === 'random'}
                      className={`admin-code-mode-btn${codeMode === 'random' ? ' is-active' : ''}`}
                      onClick={() => {
                        setCodeMode('random');
                        setDiscountPercent(100);
                        setCodeMaxUses(1);
                        setCodeInput(generateRandomPromoCode(targetPlan));
                      }}
                    >
                      <Sparkles size={15} aria-hidden="true" />
                      <div>
                        <strong>{ar ? 'توليد عشوائي' : 'Random Key'}</strong>
                        <small>{ar ? 'للهدايا والاشتراكات الفردية' : 'Single-use gifts & keys'}</small>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={codeMode === 'creator'}
                      className={`admin-code-mode-btn${codeMode === 'creator' ? ' is-active' : ''}`}
                      onClick={() => {
                        setCodeMode('creator');
                        setDiscountPercent(30);
                        setCodeMaxUses(100);
                        setCodeInput('');
                      }}
                    >
                      <Ticket size={15} aria-hidden="true" />
                      <div>
                        <strong>{ar ? 'كود صانع محتوى' : 'Creator Code'}</strong>
                        <small>{ar ? 'كود خصم مخصص للمتابعين' : 'Custom partner promo'}</small>
                      </div>
                    </button>
                  </div>

                  <form
                    className="admin-code-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanCode = (codeInput.trim() || generateRandomPromoCode(targetPlan)).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                      if (!cleanCode) return;
                      const newEntry = {
                        id: `code-${Date.now()}`,
                        code: cleanCode,
                        mode: codeMode,
                        creatorName: codeMode === 'creator' ? (creatorName.trim() || 'Creator Partner') : '',
                        discountPercent: previewPct,
                        targetPlan,
                        durationId: codeDurationId,
                        maxUses: codeMaxUses === '' || Number(codeMaxUses) <= 0 ? null : Number(codeMaxUses),
                        usedCount: 0,
                        active: true,
                        createdAt: new Date().toISOString()
                      };
                      const next = [newEntry, ...promoCodes.filter((c) => c.code !== cleanCode)];
                      setPromoCodes(next);
                      savePromoCodes(next);
                      if (codeMode === 'random') {
                        setCodeInput(generateRandomPromoCode(targetPlan));
                      } else {
                        setCodeInput('');
                        setCreatorName('');
                      }
                    }}
                  >
                    <div className="admin-code-grid-2">
                      <label className={codeMode === 'random' ? 'is-full' : ''}>
                        <small>{ar ? 'الكود' : 'Code'}</small>
                        <div className="admin-code-input-row">
                          <input
                            dir="ltr"
                            type="text"
                            value={codeInput}
                            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                            placeholder={codeMode === 'creator' ? 'LEMON30' : 'ARGUS-PRO-XXXX-XXXX'}
                            required
                          />
                          {codeMode === 'random' && (
                            <button type="button" className="admin-regen-btn" onClick={() => setCodeInput(generateRandomPromoCode(targetPlan))}>
                              <RefreshCw size={14} aria-hidden="true" />
                              <span>{ar ? 'توليد جديد' : 'Regenerate'}</span>
                            </button>
                          )}
                        </div>
                      </label>

                      {codeMode === 'creator' && (
                        <label>
                          <small>{ar ? 'اسم صانع المحتوى / الشريك' : 'Creator / Partner name'}</small>
                          <input
                            type="text"
                            value={creatorName}
                            onChange={(e) => setCreatorName(e.target.value)}
                            placeholder={ar ? 'مثال: MrLemon' : 'e.g. MrLemon'}
                          />
                        </label>
                      )}

                      <label className="is-full">
                        <small>{ar ? 'نسبة الخصم (%)' : 'Discount (%)'}</small>
                        <div className="admin-discount-bar">
                          <input
                            type="number"
                            min="5"
                            max="100"
                            value={discountPercent}
                            onChange={(e) => setDiscountPercent(Number(e.target.value))}
                          />
                          <div className="admin-discount-presets">
                            {[10, 30, 50, 100].map((pct) => (
                              <button key={pct} type="button" className={discountPercent === pct ? 'is-active' : ''} onClick={() => setDiscountPercent(pct)}>
                                {pct === 100 ? (ar ? '100% مجاني' : '100% Free') : `${pct}%`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </label>

                      <label>
                        <small>{ar ? 'الخطة المستهدفة' : 'Target plan'}</small>
                        <select value={targetPlan} onChange={(e) => setTargetPlan(e.target.value)}>
                          <option value="pro">Pro (2 Servers)</option>
                          <option value="max">Max (5-Server Bundle)</option>
                          <option value="both">{ar ? 'Pro و Max معاً' : 'Both Pro & Max'}</option>
                        </select>
                      </label>

                      <label>
                        <small>{ar ? 'مدة الاشتراك الممنوحة' : 'Subscription duration'}</small>
                        <select value={codeDurationId} onChange={(e) => setCodeDurationId(e.target.value)}>
                          {DURATION_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>{ar ? opt.ar : opt.en}</option>
                          ))}
                        </select>
                      </label>

                      <label className="is-full">
                        <small>{ar ? 'الحد الأقصى للاستخدام (اتركه فارغاً لعدد غير محدود)' : 'Max uses (leave empty for unlimited)'}</small>
                        <input
                          type="number"
                          min="1"
                          value={codeMaxUses}
                          onChange={(e) => setCodeMaxUses(e.target.value)}
                          placeholder={ar ? 'مثال: 1 للهدايا أو 100 لصناع المحتوى' : 'e.g. 1 for gift or 100 for creator'}
                        />
                      </label>
                    </div>

                    <div className="admin-code-submit-row">
                      <button type="submit" className="landing-primary-button">
                        <Ticket size={15} aria-hidden="true" />
                        <span>{ar ? 'حفظ وإنشاء الكود' : 'Create & Save Code'}</span>
                      </button>
                    </div>
                  </form>
                </section>

                <aside className={`panel admin-ticket-preview is-${targetPlan}`}>
                  <div className="admin-ticket-top">
                    <span className="eyebrow">{ar ? 'معاينة البطاقة' : 'LIVE TICKET PREVIEW'}</span>
                    <span className={`admin-code-discount-pill is-lg`}>
                      {previewPct === 100 ? (ar ? 'هدية 100% مجانية' : '100% FREE GIFT') : (ar ? `خصم ${previewPct}%` : `${previewPct}% OFF`)}
                    </span>
                  </div>
                  <div className="admin-ticket-code-box">
                    <code dir="ltr">{previewCode}</code>
                    {codeMode === 'creator' && (
                      <small>{ar ? `صانع محتوى: ${creatorName.trim() || 'Partner'}` : `Creator: ${creatorName.trim() || 'Partner'}`}</small>
                    )}
                  </div>
                  <div className="admin-ticket-divider" aria-hidden="true" />
                  <dl className="admin-ticket-specs">
                    <div>
                      <dt>{ar ? 'الخطة' : 'Plan'}</dt>
                      <dd>{targetPlan === 'both' ? 'Pro / Max' : targetPlan.toUpperCase()}</dd>
                    </div>
                    <div>
                      <dt>{ar ? 'المدة' : 'Duration'}</dt>
                      <dd>{previewDur ? (ar ? previewDur.ar : previewDur.en) : codeDurationId}</dd>
                    </div>
                    <div>
                      <dt>{ar ? 'الاستخدامات' : 'Max Uses'}</dt>
                      <dd>{codeMaxUses === '' || Number(codeMaxUses) <= 0 ? (ar ? 'غير محدود' : 'Unlimited') : codeMaxUses}</dd>
                    </div>
                  </dl>
                </aside>
              </div>

              <section className="read-info-card panel">
                <div className="read-section-heading">
                  <div>
                    <h2>{ar ? 'الأكواد النشطة والمسجلة' : 'Active & Saved Codes'}</h2>
                    <p>{ar ? `عرض ${filteredCodes.length} من أصل ${promoCodes.length}` : `Showing ${filteredCodes.length} of ${promoCodes.length}`}</p>
                  </div>
                  <div className="admin-server-filter-chips" role="tablist">
                    {[
                      ['all', ar ? 'الكل' : 'All'],
                      ['active', ar ? 'نشط' : 'Active'],
                      ['creator', ar ? 'صناع محتوى' : 'Creators'],
                      ['random', ar ? 'عشوائي' : 'Random']
                    ].map(([fid, flabel]) => (
                      <button key={fid} type="button" role="tab" aria-selected={codeFilter === fid} className={`admin-filter-chip${codeFilter === fid ? ' is-active' : ''}`} onClick={() => setCodeFilter(fid)}>
                        {flabel}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="admin-search-field admin-codes-search">
                  <span className="sr-only">{ar ? 'ابحث بالكود أو اسم صانع المحتوى' : 'Search code or creator'}</span>
                  <input value={codeSearch} onChange={(e) => setCodeSearch(e.target.value)} placeholder={ar ? 'ابحث بالكود أو اسم صانع المحتوى…' : 'Search by code or creator name…'} />
                </label>

                {filteredCodes.length ? (
                  <div className="admin-codes-list">
                    {filteredCodes.map((item) => {
                      const durObj = DURATION_OPTIONS.find((d) => d.id === item.durationId);
                      return (
                        <article key={item.id} className={`admin-code-row${item.active ? '' : ' is-inactive'}`}>
                          <div className="admin-code-main">
                            <code dir="ltr">{item.code}</code>
                            <span className={`admin-code-mode-badge is-${item.mode}`}>
                              {item.mode === 'creator' ? (ar ? `صانع محتوى${item.creatorName ? `: ${item.creatorName}` : ''}` : `Creator${item.creatorName ? `: ${item.creatorName}` : ''}`) : (ar ? 'توليد عشوائي' : 'Random Key')}
                            </span>
                            <span className="admin-code-discount-pill">{item.discountPercent}%</span>
                          </div>
                          <div className="admin-code-meta">
                            <span className="admin-code-plan-tag">{item.targetPlan === 'both' ? 'Pro / Max' : item.targetPlan.toUpperCase()}</span>
                            <span>{durObj ? (ar ? durObj.ar : durObj.en) : item.durationId}</span>
                            <span>{ar ? 'الاستخدام:' : 'Uses:'} <strong>{item.usedCount || 0} / {item.maxUses ?? '∞'}</strong></span>
                          </div>
                          <div className="admin-code-actions">
                            <button
                              type="button"
                              className="tracking-reset-button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(item.code);
                                  setCopiedCodeId(item.id);
                                  window.setTimeout(() => setCopiedCodeId(''), 1500);
                                } catch {}
                              }}
                            >
                              {copiedCodeId === item.id ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedCodeId === item.id ? (ar ? 'نُسخ' : 'Copied') : (ar ? 'نسخ' : 'Copy')}</span>
                            </button>
                            <button
                              type="button"
                              className="tracking-reset-button"
                              onClick={() => {
                                const next = promoCodes.map((c) => (c.id === item.id ? { ...c, active: !c.active } : c));
                                setPromoCodes(next);
                                savePromoCodes(next);
                              }}
                            >
                              <Power size={13} />
                              <span>{item.active ? (ar ? 'تعطيل' : 'Disable') : (ar ? 'تفعيل' : 'Enable')}</span>
                            </button>
                            <button
                              type="button"
                              className="tracking-reset-button is-danger"
                              aria-label={ar ? 'حذف الكود' : 'Delete code'}
                              onClick={() => {
                                const next = promoCodes.filter((c) => c.id !== item.id);
                                setPromoCodes(next);
                                savePromoCodes(next);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="live-empty-state">{ar ? 'لا توجد أكواد مطابقة.' : 'No matching promo codes.'}</p>
                )}
              </section>
            </section>
            );
          })()}
          {section === 'audit' && <section className="read-info-card panel"><div className="read-section-heading"><div><h2>{labels.audit}</h2><p>{data.audit?.length || 0} / 30 · {labels.auditDescription}</p></div><ScrollText size={17} /></div>{auditList}</section>}
          {section === 'planFeatures' && (
            <section className="admin-plans-page">
              <p className="admin-note">{ar ? 'كل ميزة تتبع خطة واحدة فقط. تفعيلها في خطة يطفئها تلقائيًا في الخطة الأخرى؛ وإطفاؤها يزيلها من الخطتين.' : 'Each feature belongs to one plan only. Enabling it in one plan turns it off in the other; disabling it removes it from both.'}</p>
              {planMatrix}
              <section className="read-info-card panel admin-limits-matrix-card">
                <div className="read-section-heading">
                  <div>
                    <h2>{ar ? 'جدول حدود الخطط الثلاث (Basic / Pro / Max)' : '3-Tier Plan Limits Matrix (Basic / Pro / Max)'}</h2>
                    <p>{ar ? 'معاينة وتعديل الحدود الرقمية لكل خطة (مساحة النسخ الاحتياطي، القنوات، الكلمات، AI، وحزمة السيرفرات).' : 'Preview & tune numeric quotas across Basic, Pro, and Max (storage, channels, words, AI, and bundle size).'}</p>
                  </div>
                  <a className="tracking-reset-button" href="/plans" onClick={(e) => { e.preventDefault(); onNavigate('/plans'); }}>{ar ? 'فتح صفحة /plans' : 'Open /plans'}</a>
                </div>
                <div className="admin-limits-table-wrap">
                  <table className="admin-limits-table">
                    <thead>
                      <tr>
                        <th>{ar ? 'الحد / الحصة' : 'Quota / Limit'}</th>
                        {PLAN_IDS.map((pid) => (
                          <th key={pid}>{PLAN_CATALOG[pid].copy[ar ? 'ar' : 'en'].name} ({PLAN_CATALOG[pid].priceUsd})</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['backupStorageMb', ar ? 'مساحة النسخ الاحتياطي (MB)' : 'Backup Storage (MB)'],
                        ['channelExceptions', ar ? 'القنوات المستثناة (فارغ = غير محدود)' : 'Channel Exceptions (empty = unlimited)'],
                        ['blockedWords', ar ? 'كلمات الفلتر (فارغ = غير محدود)' : 'Blocked Words (empty = unlimited)'],
                        ['aiChecksPerDay', ar ? 'فحوصات AI يومياً (فارغ = غير محدود)' : 'AI Checks / Day (empty = unlimited)'],
                        ['retentionDays', ar ? 'الاحتفاظ بالسجلات (أيام)' : 'Log Retention (Days)'],
                        ['bundleServers', ar ? 'السيرفرات المشمولة (Bundle)' : 'Included Servers (Bundle)']
                      ].map(([fieldKey, fieldLabel]) => (
                        <tr key={fieldKey}>
                          <td>{fieldLabel}</td>
                          {PLAN_IDS.map((pid) => {
                            const val = planLimitsDraft[pid]?.[fieldKey];
                            return (
                              <td key={pid}>
                                <input
                                  type="number"
                                  min="0"
                                  className="admin-limit-input"
                                  value={val === null || val === undefined ? '' : val}
                                  placeholder={ar ? 'غير محدود' : 'Unlimited'}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const parsed = raw === '' ? null : Math.max(0, Number(raw) || 0);
                                    setPlanLimitsDraft((prev) => {
                                      const next = { ...prev, [pid]: { ...prev[pid], [fieldKey]: parsed } };
                                      try { window.localStorage.setItem('argus-plan-limits-preview', JSON.stringify(next)); } catch {}
                                      return next;
                                    });
                                  }}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </section>
          )}
        </>}
        <footer className="page-footer"><span><Shield size={14} />{copy.adminHealthNote}</span><span>ARGUS SECURITY · {new Date().getUTCFullYear()}</span></footer>
      </main>
    </div>
  </div>;
}
